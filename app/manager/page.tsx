import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import {
  formatAverageScore,
  formatReviewMonth,
  getCurrentMonthInput,
} from "@/lib/reviews";
import {
  getManagedEmployees,
  getManagerRecentReviews,
} from "@/lib/reviews-server";
import LogoutButton from "@/components/LogoutButton";
import ReviewForm from "@/components/ReviewForm";

// Session is read per request, so this page must render on the server.
export const instant = false;

export default async function ManagerPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (session.role !== "manager") redirect("/employee");

  const [employees, recentReviews] = await Promise.all([
    getManagedEmployees(session.userId),
    getManagerRecentReviews(session.userId, 20),
  ]);

  return (
    <main
      style={{
        maxWidth: 820,
        margin: "40px auto",
        padding: 24,
        fontFamily: "system-ui, sans-serif",
        display: "grid",
        gap: 28,
      }}
    >
      <header
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 16,
          flexWrap: "wrap",
        }}
      >
        <div>
          <h1 style={{ margin: 0 }}>Manager dashboard</h1>
          <p style={{ margin: "4px 0 0", opacity: 0.75, fontSize: 14 }}>
            Signed in as {session.name} · {employees.length} direct{" "}
            {employees.length === 1 ? "report" : "reports"}
          </p>
        </div>
        <LogoutButton />
      </header>

      <ReviewForm
        employees={employees}
        defaultMonth={getCurrentMonthInput()}
      />

      <section style={{ display: "grid", gap: 12 }}>
        <h2 style={{ margin: 0, fontSize: 18 }}>Recent submitted reviews</h2>

        {recentReviews.length === 0 ? (
          <p style={{ margin: 0, opacity: 0.75, fontSize: 14 }}>
            No reviews submitted yet. Use the form above to record your first
            monthly check-in.
          </p>
        ) : (
          <div style={{ display: "grid", gap: 12 }}>
            {recentReviews.map((review) => (
              <article
                key={review.id}
                style={{
                  padding: 16,
                  borderRadius: 8,
                  border:
                    "1px solid color-mix(in srgb, currentColor 16%, transparent)",
                  display: "grid",
                  gap: 8,
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "baseline",
                    gap: 12,
                    flexWrap: "wrap",
                  }}
                >
                  <strong>
                    {review.employee_name} ({review.employee_username}) —{" "}
                    {formatReviewMonth(review.review_month)}
                  </strong>
                  <span style={{ fontSize: 13, opacity: 0.75 }}>
                    Avg{" "}
                    {formatAverageScore(
                      review.output_quality,
                      review.attendance,
                      review.teamwork,
                    )}
                    /5
                  </span>
                </div>

                <div
                  style={{
                    display: "flex",
                    gap: 16,
                    flexWrap: "wrap",
                    fontSize: 13,
                    opacity: 0.85,
                  }}
                >
                  <span>Output Quality: {review.output_quality}/5</span>
                  <span>Attendance: {review.attendance}/5</span>
                  <span>Teamwork: {review.teamwork}/5</span>
                </div>

                <p
                  style={{
                    margin: 0,
                    fontSize: 14,
                    lineHeight: 1.5,
                    whiteSpace: "pre-wrap",
                  }}
                >
                  {review.comment}
                </p>
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
