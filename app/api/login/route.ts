import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { getAdminClient } from "@/lib/supabase";
import {
  createSessionToken,
  SESSION_COOKIE,
  SESSION_MAX_AGE_SECONDS,
} from "@/lib/session";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const username = typeof body?.username === "string" ? body.username.trim() : "";
  const password = typeof body?.password === "string" ? body.password : "";

  if (!username || !password) {
    return NextResponse.json(
      { error: "Enter your username and password." },
      { status: 400 },
    );
  }

  const supabase = getAdminClient();
  const { data: user, error } = await supabase
    .from("users")
    .select("id, name, role, password_hash")
    .eq("username", username)
    .maybeSingle();

  if (error) {
    console.error("LOGIN DB ERROR:", error);
    return NextResponse.json(
      { error: "Something went wrong. Try again." },
      { status: 500 },
    );
  }

  const passwordOk = user
    ? await bcrypt.compare(password, user.password_hash)
    : false;

  if (!user || !passwordOk) {
    // Same message for unknown user and wrong password, so usernames can't be probed.
    return NextResponse.json(
      { error: "Invalid username or password." },
      { status: 401 },
    );
  }

  const token = createSessionToken({
    userId: user.id,
    name: user.name,
    role: user.role,
  });

  const response = NextResponse.json({ role: user.role });
  response.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
  return response;
}
