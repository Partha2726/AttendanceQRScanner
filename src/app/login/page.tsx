import type { Metadata } from "next";
import { MessagePage } from "@/components/message-page";
import { buttonClass } from "@/components/button-class";
import { Notice } from "@/components/ui";

export const metadata: Metadata = { title: "Sign in" };

export default async function Login({ searchParams }: PageProps<"/login">) {
  const { problem } = await searchParams;
  return (
    <MessagePage title="Nexus Attendance">
      {problem && <Notice tone="problem">Sign-in didn&apos;t finish. Please try again. If you came here from another app, open this page in Chrome or Safari first.</Notice>}
      <p className="text-haze">Use the Google account whose email you registered with.</p>
      {/* A plain link: the next stop is Google, not a page of ours. */}
      <a href="/auth/login" className={`${buttonClass("primary", true)} w-full`}>Sign in with Google</a>
    </MessagePage>
  );
}
