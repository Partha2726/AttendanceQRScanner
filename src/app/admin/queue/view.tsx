"use client";

import Link from "next/link";
import { useState } from "react";
import { useSender } from "@/components/sender";
import { Button, Field, Loading, Modal, Notice, PageTitle, Panel } from "@/components/ui";
import { call, messageOf } from "@/lib/client/call";
import { count, showDay } from "@/lib/client/format";
import { useLive } from "@/lib/client/use-live";
import type { queueStatus } from "@/lib/server/queue";

type Status = Awaited<ReturnType<typeof queueStatus>>;

export function Queue() {
  const { data, error, reload } = useLive<Status>("/api/admin/queue", 3_000);
  const sender = useSender();
  const [busy, setBusy] = useState("");
  const [problem, setProblem] = useState("");
  const [flushing, setFlushing] = useState(false);

  async function act(name: string, work: () => Promise<unknown>) {
    setBusy(name);
    setProblem("");
    try { await work(); } catch (e) { setProblem(messageOf(e)); }
    await reload();
    setBusy("");
    setFlushing(false);
  }
  const post = (action: string) => () => call("/api/admin/queue", { method: "POST", body: { action } });

  if (!data) return <><PageTitle>Queue</PageTitle>{error ? <Notice tone="problem">{error}</Notice> : <Panel><Loading /></Panel>}</>;
  const left = Math.max(0, data.caps.bulk - data.last24h);
  const minutes = Math.ceil((Math.min(data.QUEUED, left) * 4) / 60);
  const days = data.PENDING + data.QUEUED > left ? Math.ceil((data.PENDING + data.QUEUED - left) / Math.max(1, data.caps.bulk)) : 0;
  const stopped = sender.stoppedBy ?? data.pausedReason;
  const steps = [["PENDING", "Not queued yet"], ["QUEUED", "Waiting to send"], ["SENT", "Sent"], ["FAILED", "Failed"]] as const;

  return (
    <>
      <PageTitle note="Passes are emailed slowly, a few seconds apart, so Gmail doesn't block the account.">Queue</PageTitle>
      {data.mode === "NOT_SET_UP" && <Notice tone="waiting" className="mb-6">Email isn&apos;t set up yet, so passes can&apos;t be sent. Add the Gmail address and App Password in the site&apos;s settings.</Notice>}
      {data.mode === "TEST" && <Notice tone="waiting" className="mb-6">Test mode is on. Passes will be marked as sent, but no real email goes out.</Notice>}
      {error && <Notice tone="waiting" className="mb-6">These numbers may be out of date. {error}</Notice>}
      {problem && <Notice tone="problem" className="mb-6">{problem}</Notice>}

      <EventDetails key={`${data.eventName}|${data.eventDetails}`} data={data} onSaved={reload} />

      <Panel title="Passes" className="mb-6">
        <ol className="grid divide-hairline max-md:divide-y md:grid-cols-4 md:divide-x">
          {steps.map(([status, label]) => (
            <li key={status} className="px-4 py-4 md:px-6">
              <p className="text-data text-haze">{label}</p>
              <p className="mt-1 font-display text-headline font-bold tabular-nums">{data[status].toLocaleString("en-IN")}</p>
              {status === "FAILED" && data.FAILED > 0 && <Link href="/admin/participants?status=FAILED" className="text-data text-signal underline underline-offset-4">See who and why</Link>}
            </li>
          ))}
        </ol>
        <div className="space-y-4 border-t border-hairline p-4 md:p-6">
          <div className="flex flex-wrap gap-2">
            <Button look={data.PENDING ? "primary" : "secondary"} disabled={!data.PENDING || !data.eventName} onClick={() => setFlushing(true)}>Flush Queue</Button>
            {sender.running
              ? <Button busy={busy === "pause"} onClick={() => act("pause", sender.pause)}>Pause sending</Button>
              : <Button look={!data.PENDING && data.QUEUED ? "primary" : "secondary"} disabled={data.mode === "NOT_SET_UP" || !data.eventName} onClick={() => void sender.start()}>{stopped ? "Resume sending" : "Start sending"}</Button>}
            {data.FAILED > 0 && <Button busy={busy === "retry"} onClick={() => act("retry", post("retry"))}>Retry {count(data.FAILED, "failed pass", "failed passes")}</Button>}
          </div>
          {!data.eventName && <p className="text-data text-haze">Save the event name above to begin.</p>}
          {sender.running && (
            <Notice>
              <p>{sender.note}{sender.sent > 0 && ` ${count(sender.sent, "pass", "passes")} sent since you started.`}{sender.failed > 0 && ` ${sender.failed} failed.`}</p>
              <p className="mt-1 text-data text-haze">Keep this tab open and the laptop awake. You can use the other admin pages.{data.QUEUED > 0 && left > 0 && ` About ${count(minutes, "minute")} left.`}</p>
            </Notice>
          )}
          {!sender.running && stopped && <Notice tone="waiting">{stopped}</Notice>}
          {!sender.running && !stopped && data.sending && <Notice>Another tab is sending passes right now.</Notice>}
        </div>
      </Panel>

      <Panel title="Daily limit">
        <div className="space-y-2 p-4 md:p-6">
          <p><strong className="font-mono tabular-nums">{data.last24h}</strong> of {data.caps.bulk} emails used in the last 24 hours. Walk-ins may go up to {data.caps.walkIn}.</p>
          {left === 0 && data.nextFreeAt && <p>The next one can go at {showDay(String(data.nextFreeAt))}.</p>}
          {days > 0 && <p className="text-amber">There are more passes than today&apos;s limit allows. Sending them all will take about {count(days, "more day")}.</p>}
          <p className="max-w-[65ch] text-data text-haze">&ldquo;Sent&rdquo; means Gmail accepted the email. If an address doesn&apos;t exist, Gmail may only say so later, in the sending account&apos;s inbox, so check there for bounced mail.</p>
        </div>
      </Panel>

      <Modal open={flushing} onClose={() => setFlushing(false)} title={`Queue ${count(data.PENDING, "pass", "passes")}?`}>
        <p className="mb-6">{count(data.PENDING, "person", "people")} will be emailed a pass for <strong>{data.eventName}</strong>. People who already have theirs won&apos;t be emailed again.</p>
        <div className="flex gap-2">
          <Button look="primary" busy={busy === "flush"} onClick={() => act("flush", async () => { await post("flush")(); if (data.mode !== "NOT_SET_UP" && !sender.running) void sender.start(); })}>Queue and send</Button>
          <Button look="quiet" onClick={() => setFlushing(false)}>Cancel</Button>
        </div>
      </Modal>
    </>
  );
}

function EventDetails({ data, onSaved }: { data: Status; onSaved: () => Promise<void> }) {
  const [name, setName] = useState(data.eventName);
  const [details, setDetails] = useState(data.eventDetails);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const changed = name.trim() !== data.eventName || details.trim() !== data.eventDetails;
  return (
    <Panel title="Event details in the email" className="mb-6">
      <form className="grid items-start gap-4 p-4 md:grid-cols-[1fr_1fr_auto] md:p-6" onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setProblem("");
        try { await call("/api/admin/event", { method: "PUT", body: { name, details } }); await onSaved(); } catch (x) { setProblem(messageOf(x)); }
        setBusy(false);
      }}>
        <Field label="Event name" required maxLength={100} value={name} onChange={(e) => setName(e.target.value)} error={problem} />
        <Field label="Date, time and place (optional)" maxLength={200} placeholder="Sat 10 Jan, 9 AM, MG Auditorium" value={details} onChange={(e) => setDetails(e.target.value)} />
        <Button type="submit" className="md:mt-7" look={data.eventName ? "secondary" : "primary"} busy={busy} disabled={!changed || !name.trim()}>{data.eventName && !changed ? "Saved" : "Save"}</Button>
      </form>
    </Panel>
  );
}
