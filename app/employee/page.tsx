import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { formatAverageScore, formatReviewMonth } from "@/lib/reviews";
import { getEmployeeReviews } from "@/lib/reviews-server";
import LogoutButton from "@/components/LogoutButton";

// Session is read per request, so this page must render on the server.
export const instant = false;

export default async function EmployeePage() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (session.role !== "employee") redirect("/manager");

  const reviews = await getEmployeeReviews(session.userId);

  return (
    <main
      style={{
        maxWidth: 760,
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
          <h1 style={{ margin: 0 }}>My reviews</h1>
          <p style={{ margin: "4px 0 0", opacity: 0.75, fontSize: 14 }}>
            Signed in as {session.name} · {reviews.length} monthly{" "}
            {reviews.length === 1 ? "check-in" : "check-ins"}
          </p>
        </div>
        <LogoutButton />
      </header>

      {reviews.length === 0 ? (
        <section
          style={{
            padding: 20,
            borderRadius: 10,
            border:
              "1px solid color-mix(in srgb, currentColor 18%, transparent)",
          }}
        >
          <p style={{ margin: 0, opacity: 0.8 }}>
            No monthly reviews have been recorded for you yet. Check back after
            your manager submits this month&apos;s check-in.
          </p>
        </section>
      ) : (
        <ol
          style={{
            listStyle: "none",
            margin: 0,
            padding: "0 0 0 20px",
            borderLeft:
              "2px solid color-mix(in srgb, currentColor 20%, transparent)",
            display: "grid",
            gap: 20,
          }}
        >
          {reviews.map((review) => {
            const avg = formatAverageScore(
              review.output_quality,
              review.attendance,
              review.teamwork,
            );
            const submittedOn = new Intl.DateTimeFormat("en-US", {
              month: "short",
              day: "numeric",
              year: "numeric",
              timeZone: "UTC",
            }).format(new Date(review.created_at));

            return (
              <li
                key={review.id}
                style={{
                  position: "relative",
                  padding: 18,
                  borderRadius: 10,
                  border:
                    "1px solid color-mix(in srgb, currentColor 18%, transparent)",
                  background:
                    "color-mix(in srgb, currentColor 3%, transparent)",
                  display: "grid",
                  gap: 12,
                }}
              >
                <span
                  aria-hidden="true"
                  style={{
                    position: "absolute",
                    left: -27,
                    top: 22,
                    width: 12,
                    height: 12,
                    borderRadius: "50%",
                    background: "var(--foreground)",
                    border: "2px solid var(--background)",
                  }}
                />

                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "baseline",
                    gap: 12,
                    flexWrap: "wrap",
                  }}
                >
                  <div>
                    <h2 style={{ margin: 0, fontSize: 18 }}>
                      {formatReviewMonth(review.review_month)}
                    </h2>
                    <p
                      style={{
                        margin: "2px 0 0",
                        fontSize: 13,
                        opacity: 0.72,
                      }}
                    >
                      Reviewed by {review.manager_name} · {submittedOn}
                    </p>
                  </div>

                  <span
                    style={{
                      fontSize: 13,
                      fontWeight: 600,
                      padding: "4px 10px",
                      borderRadius: 999,
                      border:
                        "1px solid color-mix(in srgb, currentColor 22%, transparent)",
                    }}
                  >
                    Avg {avg} / 5
                  </span>
                </div>

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
                    gap: 10,
                  }}
                >
                  <div
                    style={{
                      padding: "8px 12px",
                      borderRadius: 6,
                      background:
                        "color-mix(in srgb, currentColor 5%, transparent)",
                      fontSize: 14,
                    }}
                  >
                    <div style={{ fontSize: 12, opacity: 0.75 }}>
                      Output Quality
                    </div>
                    <strong>{review.output_quality} / 5</strong>
                  </div>
                  <div
                    style={{
                      padding: "8px 12px",
                      borderRadius: 6,
                      background:
                        "color-mix(in srgb, currentColor 5%, transparent)",
                      fontSize: 14,
                    }}
                  >
                    <div style={{ fontSize: 12, opacity: 0.75 }}>
                      Attendance
                    </div>
                    <strong>{review.attendance} / 5</strong>
                  </div>
                  <div
                    style={{
                      padding: "8px 12px",
                      borderRadius: 6,
                      background:
                        "color-mix(in srgb, currentColor 5%, transparent)",
                      fontSize: 14,
                    }}
                  >
                    <div style={{ fontSize: 12, opacity: 0.75 }}>Teamwork</div>
                    <strong>{review.teamwork} / 5</strong>
                  </div>
                </div>

                <p
                  style={{
                    margin: 0,
                    fontSize: 15,
                    lineHeight: 1.55,
                    whiteSpace: "pre-wrap",
                  }}
                >
                  {review.comment}
                </p>
              </li>
            );
          })}
        </ol>
      )}
    </main>
  );
}
