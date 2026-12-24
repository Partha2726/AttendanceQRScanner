import type { Metadata } from "next";
import { MessagePage } from "@/components/message-page";
import { SignOut } from "@/components/sign-out";
import { requireRole } from "@/lib/server/page";
import { studentDashboardOn } from "@/lib/server/roles";
import { StudentHome } from "./view";

export const metadata: Metadata = { title: "Your pass" };

export default async function StudentPage() {
  const { email } = await requireRole(["STUDENT"]);
  if (!studentDashboardOn()) {
    return (
      <MessagePage title="Dashboard is currently disabled for this event">
        <p className="text-haze">You don&apos;t need it to attend. Your QR pass is in the email we sent to <strong className="break-all text-frost">{email}</strong>. Show that at the entrance.</p>
        <SignOut />
      </MessagePage>
    );
  }
  return <StudentHome email={email} />;
}
