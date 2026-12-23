import { NextResponse } from "next/server";
import { authClient } from "@/lib/server/session";

export async function GET(request: Request) {
  const { origin, searchParams } = new URL(request.url);
  const code = searchParams.get("code");
  if (code) {
    const { error } = await (await authClient()).auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(`${origin}/`);
    console.error("Sign-in failed:", error.message);
  }
  return NextResponse.redirect(`${origin}/login?problem=1`);
}
