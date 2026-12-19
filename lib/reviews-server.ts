import { getAdminClient } from "@/lib/supabase";
import type { ManagedEmployee, ReviewRecord } from "@/lib/reviews";

export type ManagerReviewSummary = ReviewRecord & {
  employee_name: string;
  employee_username: string;
};

export type EmployeeTimelineReview = ReviewRecord & {
  manager_name: string;
};

export async function getManagedEmployee(
  employeeId: string,
  managerId: string,
): Promise<{ employee: ManagedEmployee | null; error: boolean }> {
  const supabase = getAdminClient();
  const { data, error } = await supabase
    .from("users")
    .select("id, name, username")
    .eq("id", employeeId)
    .eq("role", "employee")
    .eq("manager_id", managerId)
    .maybeSingle();

  if (error) {
    return { employee: null, error: true };
  }
  return { employee: data, error: false };
}

export async function getManagedEmployees(
  managerId: string,
): Promise<ManagedEmployee[]> {
  const supabase = getAdminClient();
  const { data, error } = await supabase
    .from("users")
    .select("id, name, username")
    .eq("role", "employee")
    .eq("manager_id", managerId)
    .order("username", { ascending: true });

  if (error) {
    throw new Error("Failed to load assigned employees.");
  }
  return data ?? [];
}

export async function getManagerRecentReviews(
  managerId: string,
  limit = 10,
): Promise<ManagerReviewSummary[]> {
  const supabase = getAdminClient();
  const { data: reviews, error } = await supabase
    .from("reviews")
    .select(
      "id, employee_id, manager_id, review_month, output_quality, attendance, teamwork, comment, created_at",
    )
    .eq("manager_id", managerId)
    .order("review_month", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) {
    throw new Error("Failed to load recent reviews.");
  }

  const rows = reviews ?? [];
  if (rows.length === 0) return [];

  const employeeIds = [...new Set(rows.map((r) => r.employee_id))];
  const { data: employees, error: usersError } = await supabase
    .from("users")
    .select("id, name, username")
    .in("id", employeeIds);

  if (usersError) {
    throw new Error("Failed to load employee details.");
  }

  const byId = new Map((employees ?? []).map((emp) => [emp.id, emp]));
  return rows.map((row) => {
    const emp = byId.get(row.employee_id);
    return {
      ...row,
      employee_name: emp?.name ?? "Unknown employee",
      employee_username: emp?.username ?? "",
    };
  });
}

export async function getEmployeeReviews(
  employeeId: string,
  limit?: number,
): Promise<EmployeeTimelineReview[]> {
  const supabase = getAdminClient();
  let query = supabase
    .from("reviews")
    .select(
      "id, employee_id, manager_id, review_month, output_quality, attendance, teamwork, comment, created_at",
    )
    .eq("employee_id", employeeId)
    .order("review_month", { ascending: false })
    .order("created_at", { ascending: false });

  if (typeof limit === "number") {
    query = query.limit(limit);
  }

  const { data: reviews, error } = await query;
  if (error) {
    throw new Error("Failed to load review history.");
  }

  const rows = reviews ?? [];
  if (rows.length === 0) return [];

  const managerIds = [...new Set(rows.map((r) => r.manager_id))];
  const { data: managers, error: usersError } = await supabase
    .from("users")
    .select("id, name")
    .in("id", managerIds);

  if (usersError) {
    throw new Error("Failed to load manager details.");
  }

  const byId = new Map((managers ?? []).map((mgr) => [mgr.id, mgr.name]));
  return rows.map((row) => ({
    ...row,
    manager_name: byId.get(row.manager_id) ?? "Manager",
  }));
}
