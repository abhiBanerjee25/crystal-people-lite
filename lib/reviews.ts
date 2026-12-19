export type ManagedEmployee = {
  id: string;
  name: string;
  username: string;
};

export type ReviewRecord = {
  id: string;
  employee_id: string;
  manager_id: string;
  review_month: string;
  output_quality: number;
  attendance: number;
  teamwork: number;
  comment: string;
  created_at: string;
};

export const SCORE_LABELS = [
  { value: 1, label: "1 — Needs urgent improvement" },
  { value: 2, label: "2 — Below expectations" },
  { value: 3, label: "3 — Meets expectations" },
  { value: 4, label: "4 — Exceeds expectations" },
  { value: 5, label: "5 — Outstanding" },
] as const;

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MONTH_PATTERN = /^(\d{4})-(0[1-9]|1[0-2])(?:-01)?$/;

export function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_PATTERN.test(value.trim());
}

/**
 * Normalizes "YYYY-MM" (from <input type="month">) or "YYYY-MM-01"
 * to "YYYY-MM-01", matching the DB check constraint.
 */
export function normalizeReviewMonth(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const match = MONTH_PATTERN.exec(value.trim());
  if (!match) return null;
  return `${match[1]}-${match[2]}-01`;
}

export function parseScore(value: unknown): number | null {
  const num =
    typeof value === "number"
      ? value
      : typeof value === "string" && value.trim() !== ""
        ? Number(value)
        : NaN;
  return Number.isInteger(num) && num >= 1 && num <= 5 ? num : null;
}

export function getCurrentMonthInput(): string {
  const now = new Date();
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

/** Formats "YYYY-MM-01" in UTC so local timezones never shift the month. */
export function formatReviewMonth(reviewMonth: string): string {
  const normalized = normalizeReviewMonth(reviewMonth);
  if (!normalized) return reviewMonth;
  const [yearStr, monthStr] = normalized.split("-");
  const date = new Date(Date.UTC(Number(yearStr), Number(monthStr) - 1, 1));
  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

export function formatAverageScore(
  outputQuality: number,
  attendance: number,
  teamwork: number,
): string {
  return ((outputQuality + attendance + teamwork) / 3).toFixed(1);
}
