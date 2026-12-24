import Link from "next/link";
import { MessagePage } from "@/components/message-page";
import { buttonClass } from "@/components/button-class";

export default function NotFound() {
  return (
    <MessagePage title="This page doesn't exist">
      <p className="text-haze">The link may be old or mistyped.</p>
      <Link href="/" className={buttonClass("primary")}>Go to the start</Link>
    </MessagePage>
  );
}
