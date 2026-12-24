"use client";

import { useEffect, useState } from "react";
import { Button, Notice, Panel } from "@/components/ui";
import { call, messageOf } from "@/lib/client/call";

type State = "checking" | "off" | "on" | "blocked" | "needs-home-screen" | "unsupported";

const keyBytes = (key: string) => Uint8Array.from(atob(key.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

async function currentState(): Promise<State> {
  const iPhone = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.userAgent.includes("Macintosh") && navigator.maxTouchPoints > 1);
  if (iPhone && !window.matchMedia("(display-mode: standalone)").matches) return "needs-home-screen";
  if (!("serviceWorker" in navigator && "PushManager" in window && "Notification" in window)) return "unsupported";
  if (Notification.permission === "denied") return "blocked";
  const subscription = await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription();
  if (!subscription) return "off";
  // The server forgets every device when a new event starts, so tell it about this one on each visit.
  // If that fails, "off" is the honest answer, and the button tries again.
  return register(subscription).then(() => "on" as const, () => "off" as const);
}

function register(subscription: PushSubscription) {
  const { endpoint, keys } = subscription.toJSON();
  return call("/api/student/push", { method: "POST", body: { endpoint, keys } });
}

/** Alerts are an extra. Everything they say is also on this page. */
export function Alerts({ pushKey }: { pushKey: string | null }) {
  const [state, setState] = useState<State>("checking");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  useEffect(() => { currentState().then(setState, () => setState("unsupported")); }, []);
  if (!pushKey || state === "checking" || state === "unsupported") return null;

  async function turnOn() {
    setBusy(true);
    setProblem("");
    try {
      if ((await Notification.requestPermission()) !== "granted") {
        setState(await currentState());
      } else {
        const registration = await navigator.serviceWorker.ready;
        const subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(pushKey!) });
        try {
          await register(subscription);
        } catch (e) {
          await subscription.unsubscribe();
          throw e;
        }
        setState("on");
      }
    } catch (e) {
      setProblem(messageOf(e));
    }
    setBusy(false);
  }

  async function turnOff() {
    setBusy(true);
    setProblem("");
    try {
      const subscription = await (await navigator.serviceWorker.ready).pushManager.getSubscription();
      if (subscription) {
        await call("/api/student/push", { method: "DELETE", body: { endpoint: subscription.endpoint } });
        await subscription.unsubscribe();
      }
      setState("off");
    } catch (e) {
      setProblem(messageOf(e));
    }
    setBusy(false);
  }

  return (
    <Panel title="Alerts on this phone">
      <div className="space-y-4 p-4">
        {state === "needs-home-screen" && <><p>iPhones only allow alerts from apps on your Home Screen. To add this one:</p><ol className="list-decimal space-y-1 pl-5"><li>Open this page in Safari and tap the Share button.</li><li>Choose Add to Home Screen.</li><li>Open Nexus Pass from your Home Screen and turn on alerts here.</li></ol></>}
        {state === "blocked" && <p>Alerts are blocked for this site. You can allow them in your browser&apos;s settings.</p>}
        {state === "off" && <><p>Get a message when you&apos;re checked in, when we answer your question, and when there&apos;s an announcement.</p><Button large busy={busy} onClick={turnOn}>Turn on alerts</Button>{busy && <p role="status" className="text-data text-haze">This can take up to a minute the first time. Keep this page open.</p>}</>}
        {state === "on" && <><p>Alerts are on.</p><Button large busy={busy} onClick={turnOff}>Turn off alerts</Button></>}
        {problem && <Notice tone="problem">{problem}</Notice>}
      </div>
    </Panel>
  );
}
