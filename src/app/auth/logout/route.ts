import { NextResponse } from "next/server";
import { authClient } from "@/lib/server/session";

/** Signs out this device only. */
export async function POST(request: Request) {
  await (await authClient()).auth.signOut({ scope: "local" });
  return NextResponse.redirect(`${new URL(request.url).origin}/login`, 303);
}
