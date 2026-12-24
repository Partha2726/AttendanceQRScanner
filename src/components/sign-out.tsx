"use client";

import { clearPasses } from "@/lib/client/passes";
import { buttonClass } from "./button-class";

async function stopAlerts() {
  const registration = await navigator.serviceWorker?.getRegistration();
  await (await registration?.pushManager?.getSubscription())?.unsubscribe();
}

/** Also removes saved passes and stops alerts on this device, in case the phone is shared. */
export function SignOut({ quiet }: { quiet?: boolean }) {
  return (
    <form action="/auth/logout" method="post" onSubmit={async (e) => {
      e.preventDefault();
      const form = e.currentTarget;
      clearPasses();
      // Signing out must work even if the browser is slow to answer.
      await Promise.race([stopAlerts().catch(() => {}), new Promise((done) => setTimeout(done, 2_000))]);
      form.submit();
    }}>
      <button className={`${buttonClass(quiet ? "quiet" : "secondary")} ${quiet ? "-ml-4" : ""}`}>Sign out</button>
    </form>
  );
}
