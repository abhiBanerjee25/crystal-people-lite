"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import {
  formatReviewMonth,
  SCORE_LABELS,
  type ManagedEmployee,
} from "@/lib/reviews";

type ReviewFormProps = {
  employees: ManagedEmployee[];
  defaultMonth: string;
};

function ScoreSelect({
  label,
  value,
  onChange,
  disabled,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  disabled: boolean;
}) {
  return (
    <label style={{ display: "grid", gap: 6, fontSize: 14, fontWeight: 500 }}>
      {label}
      <select
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        disabled={disabled}
        style={{
          padding: "8px 10px",
          fontSize: 14,
          borderRadius: 6,
          border: "1px solid color-mix(in srgb, currentColor 22%, transparent)",
          background: "var(--background)",
          color: "var(--foreground)",
        }}
      >
        {SCORE_LABELS.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export default function ReviewForm({
  employees,
  defaultMonth,
}: ReviewFormProps) {
  const router = useRouter();
  const [employeeId, setEmployeeId] = useState(employees[0]?.id ?? "");
  const [reviewMonth, setReviewMonth] = useState(defaultMonth);
  const [outputQuality, setOutputQuality] = useState(3);
  const [attendance, setAttendance] = useState(3);
  const [teamwork, setTeamwork] = useState(3);
  const [notes, setNotes] = useState("");
  const [comment, setComment] = useState("");

  const [drafting, setDrafting] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [aiStatus, setAiStatus] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [submitStatus, setSubmitStatus] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  if (employees.length === 0) {
    return (
      <section
        style={{
          padding: 20,
          borderRadius: 8,
          border: "1px solid color-mix(in srgb, currentColor 18%, transparent)",
        }}
      >
        <p style={{ margin: 0 }}>
          No employees are currently assigned to your account.
        </p>
      </section>
    );
  }

  const busy = drafting || submitting;

  async function handleDraftWithAi() {
    setAiStatus(null);
    setSubmitStatus(null);

    if (!notes.trim()) {
      setAiStatus({
        type: "error",
        text: "Enter brief rough notes first so Gemini can draft feedback.",
      });
      return;
    }

    setDrafting(true);
    try {
      const res = await fetch("/api/ai/draft-feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          employeeId,
          reviewMonth,
          outputQuality,
          attendance,
          teamwork,
          notes,
        }),
      });
      const data = await res.json().catch(() => null);

      if (!res.ok) {
        setAiStatus({
          type: "error",
          text: data?.error ?? "Could not generate an AI draft.",
        });
        return;
      }

      if (typeof data?.draft === "string" && data.draft.trim()) {
        setComment(data.draft.trim());
        setAiStatus({
          type: "success",
          text: "Draft added below. Review and edit it before submitting.",
        });
      } else {
        setAiStatus({
          type: "error",
          text: "AI returned an empty draft. Please write your comment below.",
        });
      }
    } catch {
      setAiStatus({
        type: "error",
        text: "Network error while contacting Gemini AI.",
      });
    } finally {
      setDrafting(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitStatus(null);
    setAiStatus(null);

    if (!comment.trim()) {
      setSubmitStatus({
        type: "error",
        text: "Enter a written comment before submitting.",
      });
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          employeeId,
          reviewMonth,
          outputQuality,
          attendance,
          teamwork,
          comment,
        }),
      });
      const data = await res.json().catch(() => null);

      if (!res.ok) {
        setSubmitStatus({
          type: "error",
          text: data?.error ?? "Failed to submit review.",
        });
        return;
      }

      const selectedEmployee = employees.find((e) => e.id === employeeId);
      const monthLabel = formatReviewMonth(reviewMonth);
      setSubmitStatus({
        type: "success",
        text: `Saved ${monthLabel} review for ${selectedEmployee?.name ?? "employee"}.`,
      });
      setNotes("");
      setComment("");
      setOutputQuality(3);
      setAttendance(3);
      setTeamwork(3);
      router.refresh();
    } catch {
      setSubmitStatus({
        type: "error",
        text: "Network error while saving review. Try again.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      style={{
        display: "grid",
        gap: 16,
        padding: 20,
        borderRadius: 10,
        border: "1px solid color-mix(in srgb, currentColor 18%, transparent)",
        background: "color-mix(in srgb, currentColor 3%, transparent)",
      }}
    >
      <h2 style={{ margin: 0, fontSize: 18 }}>Submit monthly review</h2>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
          gap: 12,
        }}
      >
        <label style={{ display: "grid", gap: 6, fontSize: 14, fontWeight: 500 }}>
          Employee
          <select
            value={employeeId}
            onChange={(e) => setEmployeeId(e.target.value)}
            disabled={busy}
            required
            style={{
              padding: "8px 10px",
              fontSize: 14,
              borderRadius: 6,
              border: "1px solid color-mix(in srgb, currentColor 22%, transparent)",
              background: "var(--background)",
              color: "var(--foreground)",
            }}
          >
            {employees.map((emp) => (
              <option key={emp.id} value={emp.id}>
                {emp.name} ({emp.username})
              </option>
            ))}
          </select>
        </label>

        <label style={{ display: "grid", gap: 6, fontSize: 14, fontWeight: 500 }}>
          Review month
          <input
            type="month"
            value={reviewMonth}
            onChange={(e) => setReviewMonth(e.target.value)}
            disabled={busy}
            required
            style={{
              padding: "7px 10px",
              fontSize: 14,
              borderRadius: 6,
              border: "1px solid color-mix(in srgb, currentColor 22%, transparent)",
              background: "var(--background)",
              color: "var(--foreground)",
            }}
          />
        </label>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
          gap: 12,
        }}
      >
        <ScoreSelect
          label="Output Quality (1–5)"
          value={outputQuality}
          onChange={setOutputQuality}
          disabled={busy}
        />
        <ScoreSelect
          label="Attendance (1–5)"
          value={attendance}
          onChange={setAttendance}
          disabled={busy}
        />
        <ScoreSelect
          label="Teamwork (1–5)"
          value={teamwork}
          onChange={setTeamwork}
          disabled={busy}
        />
      </div>

      <div
        style={{
          display: "grid",
          gap: 10,
          padding: 14,
          borderRadius: 8,
          border: "1px dashed color-mix(in srgb, currentColor 25%, transparent)",
          background: "color-mix(in srgb, currentColor 2%, transparent)",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 12,
            flexWrap: "wrap",
          }}
        >
          <div>
            <strong style={{ fontSize: 14 }}>
              Optional: Draft comment with AI
            </strong>
            <p
              style={{
                margin: "2px 0 0",
                fontSize: 13,
                opacity: 0.75,
              }}
            >
              Enter rough bullet points. Gemini uses your scores and past reviews
              to draft constructive feedback.
            </p>
          </div>
          <button
            type="button"
            onClick={handleDraftWithAi}
            disabled={busy}
            style={{
              padding: "8px 14px",
              fontSize: 14,
              borderRadius: 6,
              border: "1px solid color-mix(in srgb, currentColor 25%, transparent)",
              background: "var(--background)",
              color: "var(--foreground)",
              cursor: busy ? "not-allowed" : "pointer",
              fontWeight: 500,
            }}
          >
            {drafting ? "Drafting..." : "Draft comment with AI"}
          </button>
        </div>

        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          disabled={busy}
          rows={3}
          maxLength={1500}
          placeholder="e.g., Shipped cold-chain audit report ahead of schedule, missed 2 morning standups, mentored new hire well"
          style={{
            padding: 10,
            fontSize: 14,
            borderRadius: 6,
            border: "1px solid color-mix(in srgb, currentColor 22%, transparent)",
            background: "var(--background)",
            color: "var(--foreground)",
            resize: "vertical",
            fontFamily: "inherit",
          }}
        />

        {aiStatus && (
          <p
            style={{
              margin: 0,
              fontSize: 13,
              color: aiStatus.type === "error" ? "#d32f2f" : "#2e7d32",
            }}
          >
            {aiStatus.text}
          </p>
        )}
      </div>

      <label style={{ display: "grid", gap: 6, fontSize: 14, fontWeight: 500 }}>
        Written comment
        <textarea
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          disabled={busy}
          rows={4}
          maxLength={2000}
          required
          placeholder="Write your feedback for this employee's monthly check-in..."
          style={{
            padding: 10,
            fontSize: 14,
            borderRadius: 6,
            border: "1px solid color-mix(in srgb, currentColor 22%, transparent)",
            background: "var(--background)",
            color: "var(--foreground)",
            resize: "vertical",
            fontFamily: "inherit",
          }}
        />
      </label>

      {submitStatus && (
        <p
          role="status"
          style={{
            margin: 0,
            fontSize: 14,
            fontWeight: 500,
            color: submitStatus.type === "error" ? "#d32f2f" : "#2e7d32",
          }}
        >
          {submitStatus.text}
        </p>
      )}

      <div>
        <button
          type="submit"
          disabled={busy}
          style={{
            padding: "10px 18px",
            fontSize: 15,
            fontWeight: 600,
            borderRadius: 6,
            border: "none",
            background: "var(--foreground)",
            color: "var(--background)",
            cursor: busy ? "not-allowed" : "pointer",
          }}
        >
          {submitting ? "Submitting..." : "Submit review"}
        </button>
      </div>
    </form>
  );
}
