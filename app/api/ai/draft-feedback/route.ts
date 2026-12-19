import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import {
  formatReviewMonth,
  isUuid,
  normalizeReviewMonth,
  parseScore,
} from "@/lib/reviews";
import { getEmployeeReviews, getManagedEmployee } from "@/lib/reviews-server";

const MAX_NOTES_LENGTH = 1500;
const GEMINI_TIMEOUT_MS = 20000;
const DEFAULT_GEMINI_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-2.5-flash-lite",
  "gemini-3.8-flash",
  "gemini-2.5-flash",
];

type GeminiPart = {
  text?: string;
  thought?: boolean;
};

type GeminiResponse = {
  candidates?: Array<{
    content?: {
      parts?: GeminiPart[];
    };
  }>;
  error?: {
    message?: string;
    status?: string;
  };
};

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json(
      { error: "Please sign in to continue." },
      { status: 401 },
    );
  }
  if (session.role !== "manager") {
    return NextResponse.json(
      { error: "Only managers can draft review feedback." },
      { status: 403 },
    );
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === "your-gemini-api-key") {
    return NextResponse.json(
      { error: "Gemini AI is not configured on the server." },
      { status: 500 },
    );
  }

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json(
      { error: "Invalid request payload." },
      { status: 400 },
    );
  }

  const employeeId = isUuid(body.employeeId) ? body.employeeId.trim() : null;
  const reviewMonth = normalizeReviewMonth(body.reviewMonth);
  const outputQuality = parseScore(body.outputQuality);
  const attendance = parseScore(body.attendance);
  const teamwork = parseScore(body.teamwork);
  const notes = typeof body.notes === "string" ? body.notes.trim() : "";

  if (!employeeId) {
    return NextResponse.json(
      { error: "Select an employee before drafting feedback." },
      { status: 400 },
    );
  }
  if (outputQuality === null || attendance === null || teamwork === null) {
    return NextResponse.json(
      { error: "All three scores must be whole numbers from 1 to 5." },
      { status: 400 },
    );
  }
  if (!notes) {
    return NextResponse.json(
      { error: "Enter brief rough notes for AI to expand into feedback." },
      { status: 400 },
    );
  }
  if (notes.length > MAX_NOTES_LENGTH) {
    return NextResponse.json(
      { error: `Notes must be ${MAX_NOTES_LENGTH} characters or fewer.` },
      { status: 400 },
    );
  }

  const { employee, error: lookupError } = await getManagedEmployee(
    employeeId,
    session.userId,
  );
  if (lookupError) {
    return NextResponse.json(
      { error: "Could not verify employee assignment. Try again." },
      { status: 500 },
    );
  }
  if (!employee) {
    return NextResponse.json(
      { error: "You can only draft feedback for employees assigned to you." },
      { status: 403 },
    );
  }

  let historyBlock = "No prior monthly reviews on record.";
  try {
    const priorReviews = await getEmployeeReviews(employee.id, 3);
    if (priorReviews.length > 0) {
      historyBlock = priorReviews
        .map(
          (r) =>
            `- ${formatReviewMonth(r.review_month)}: Output ${r.output_quality}/5, Attendance ${r.attendance}/5, Teamwork ${r.teamwork}/5. Comment: "${r.comment}"`,
        )
        .join("\n");
    }
  } catch {
    // Non-fatal: proceed with current month scores and notes even if history lookup fails.
  }

  const configuredModel = process.env.GEMINI_MODEL?.trim();
  const modelsToTry = configuredModel
    ? [configuredModel]
    : DEFAULT_GEMINI_MODELS;

  const monthLabel = reviewMonth
    ? formatReviewMonth(reviewMonth)
    : "this month";

  const prompt = [
    `Employee: ${employee.name}`,
    `Review Month: ${monthLabel}`,
    `Scores (1-5): Output Quality ${outputQuality}/5, Attendance ${attendance}/5, Teamwork ${teamwork}/5`,
    `Recent Prior Reviews:\n${historyBlock}`,
    `Manager's Rough Notes:\n${notes}`,
    "Write a concise, ready-to-send monthly review comment (3-5 sentences) directly from the manager to the employee.",
  ].join("\n\n");

  const payload = JSON.stringify({
    systemInstruction: {
      parts: [
        {
          text: "You are an internal HR performance review assistant for Crystal Group. Turn the manager's rough notes, numeric 1-5 scores, and any prior review history into 3-5 sentences of clear, respectful, specific, constructive feedback written directly in the manager's voice. Align the tone with the scores (acknowledge strengths >=4, address scores <=2 constructively with a concrete next step), reference real month-over-month progress only if shown in prior reviews, and never invent facts not present in the notes or prior reviews. Return plain text only with no markdown headings or bullet points.",
        },
      ],
    },
    contents: [
      {
        role: "user",
        parts: [{ text: prompt }],
      },
    ],
    generationConfig: {
      maxOutputTokens: 1024,
    },
  });

  let data: GeminiResponse | null = null;
  let lastErrorStatus = 502;
  let lastErrorMessage =
    "Gemini AI could not generate a draft. Write manually or retry.";

  for (const model of modelsToTry) {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

    let geminiRes: Response;
    try {
      geminiRes = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: payload,
        signal: AbortSignal.timeout(GEMINI_TIMEOUT_MS),
      });
    } catch (err) {
      console.error(`Gemini request failed (${model}):`, err);
      lastErrorStatus = 502;
      lastErrorMessage =
        "Could not reach Gemini AI. Check your internet connection or write manually.";
      break;
    }

    if (geminiRes.ok) {
      data = (await geminiRes.json().catch(() => null)) as GeminiResponse | null;
      break;
    }

    const errText = await geminiRes.text().catch(() => "");
    console.error(`Gemini API error (${model}):`, geminiRes.status, errText);

    let apiErrorMessage = "";
    try {
      const parsed = JSON.parse(errText) as GeminiResponse;
      apiErrorMessage = parsed?.error?.message?.trim() ?? "";
    } catch {
      // Ignore non-JSON error bodies.
    }

    if (geminiRes.status === 404) {
      lastErrorStatus = 502;
      lastErrorMessage = apiErrorMessage
        ? `Gemini model unavailable: ${apiErrorMessage}`
        : "Configured Gemini model is unavailable.";
      continue;
    }

    if (geminiRes.status === 429) {
      return NextResponse.json(
        { error: "Gemini rate limit reached. Wait a moment and try again." },
        { status: 429 },
      );
    }

    lastErrorStatus = 502;
    lastErrorMessage = apiErrorMessage
      ? `Gemini error (${geminiRes.status}): ${apiErrorMessage}`
      : `Gemini AI returned status ${geminiRes.status}. Check GEMINI_API_KEY in .env.local.`;
    break;
  }

  if (!data) {
    return NextResponse.json(
      { error: lastErrorMessage },
      { status: lastErrorStatus },
    );
  }

  const parts = data?.candidates?.[0]?.content?.parts ?? [];
  const draft = parts
    .filter((part) => !part.thought && typeof part.text === "string")
    .map((part) => part.text!.trim())
    .filter(Boolean)
    .join("\n\n")
    .trim();

  if (!draft) {
    return NextResponse.json(
      { error: "Gemini returned an empty draft. Please rephrase your notes or write manually." },
      { status: 502 },
    );
  }

  return NextResponse.json({ draft });
}
