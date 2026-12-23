"use client";

import { MessagePage } from "@/components/message-page";
import { Button } from "@/components/ui";

export default function ErrorPage() {
  return (
    <MessagePage title="This page couldn't load">
      <p className="text-haze">It&apos;s a problem on our side, not yours. Try again in a moment.</p>
      <Button look="primary" onClick={() => window.location.reload()}>Try again</Button>
    </MessagePage>
  );
}
