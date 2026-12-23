import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { MessagePage } from "@/components/message-page";
import { SignOut } from "@/components/sign-out";
import { sessionEmail } from "@/lib/server/session";

export const metadata: Metadata = { title: "Not registered" };

export default async function NoAccess() {
  const email = await sessionEmail();
  if (!email) redirect("/login");
  return (
    <MessagePage title="We don't have this email on our list">
      <p>You signed in as <strong className="break-all font-mono text-data">{email}</strong>.</p>
      <p className="text-haze">If you registered with a different email, sign out and use that one. If you think this is a mistake, please ask a Nexus organiser to check your details.</p>
      <SignOut />
    </MessagePage>
  );
}
