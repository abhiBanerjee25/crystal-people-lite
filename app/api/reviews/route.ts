import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { getAdminClient } from "@/lib/supabase";
import { isUuid, normalizeReviewMonth, parseScore } from "@/lib/reviews";
import { getManagedEmployee } from "@/lib/reviews-server";

const MAX_COMMENT_LENGTH = 2000;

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
      { error: "Only managers can submit reviews." },
      { status: 403 },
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
  const comment = typeof body.comment === "string" ? body.comment.trim() : "";

  if (!employeeId) {
    return NextResponse.json(
      { error: "Select a valid employee." },
      { status: 400 },
    );
  }
  if (!reviewMonth) {
    return NextResponse.json(
      { error: "Select a valid review month." },
      { status: 400 },
    );
  }
  if (outputQuality === null || attendance === null || teamwork === null) {
    return NextResponse.json(
      { error: "All three scores must be whole numbers from 1 to 5." },
      { status: 400 },
    );
  }
  if (!comment) {
    return NextResponse.json(
      { error: "Enter a written comment for this review." },
      { status: 400 },
    );
  }
  if (comment.length > MAX_COMMENT_LENGTH) {
    return NextResponse.json(
      { error: `Comment must be ${MAX_COMMENT_LENGTH} characters or fewer.` },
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
      { error: "You can only review employees assigned to you." },
      { status: 403 },
    );
  }

  const supabase = getAdminClient();
  const { data: review, error: insertError } = await supabase
    .from("reviews")
    .insert({
      employee_id: employee.id,
      manager_id: session.userId,
      review_month: reviewMonth,
      output_quality: outputQuality,
      attendance,
      teamwork,
      comment,
    })
    .select(
      "id, employee_id, manager_id, review_month, output_quality, attendance, teamwork, comment, created_at",
    )
    .single();

  if (insertError) {
    if (insertError.code === "23505") {
      return NextResponse.json(
        { error: "A review for this employee and month already exists." },
        { status: 409 },
      );
    }
    return NextResponse.json(
      { error: "Failed to save review. Try again." },
      { status: 500 },
    );
  }

  return NextResponse.json({ review }, { status: 201 });
}
