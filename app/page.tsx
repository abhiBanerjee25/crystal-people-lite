import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";

// Session is read per request, so this page must render on the server.
export const instant = false;

export default async function Home() {
  const session = await getSession();
  if (!session) redirect("/login");
  redirect(session.role === "manager" ? "/manager" : "/employee");
}
