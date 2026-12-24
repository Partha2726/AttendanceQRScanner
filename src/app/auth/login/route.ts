import { NextResponse } from "next/server";
import { authClient } from "@/lib/server/session";

/** Sends the person to Google, and Google sends them back to /auth/callback. */
export async function GET(request: Request) {
  const { origin } = new URL(request.url);
  const { data, error } = await (await authClient()).auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${origin}/auth/callback`, queryParams: { prompt: "select_account" } },
  });
  return NextResponse.redirect(error || !data.url ? `${origin}/login?problem=1` : data.url);
}
