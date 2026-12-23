"use client";

import Link from "next/link";
import { buttonClass } from "@/components/button-class";
import { cellClass, Empty, headClass, LiveDot, Loading, Notice, PageTitle, Panel } from "@/components/ui";
import { count, showSeconds } from "@/lib/client/format";
import { useLive } from "@/lib/client/use-live";
import type { dashboard, LogRow } from "@/lib/server/reports";

export const METHOD: Record<LogRow["method"], string> = { SCAN: "Scan", MANUAL: "Manual Search", WALK_IN: "Spot Registration" };

function Stat({ label, value, children }: { label: string; value: string; children?: React.ReactNode }) {
  return (
    <div className="px-4 py-5 md:px-6">
      <dt className="text-haze">{label}</dt>
      <dd className="mt-2 font-display text-display font-bold tabular-nums">{value}</dd>
      <dd className="mt-2 min-h-6 text-data">{children}</dd>
    </div>
  );
}

export function Dashboard() {
  const { data, error } = useLive<Awaited<ReturnType<typeof dashboard>>>("/api/admin/dashboard", 3_000);
  if (!data) return <><PageTitle>Dashboard</PageTitle>{error ? <Notice tone="problem">{error}</Notice> : <Panel><Loading /></Panel>}</>;
  const n = (x: number) => x.toLocaleString("en-IN");
  const setUp = !data.eventName ? ["/admin/queue", "Name the event"] : !data.registered ? ["/admin/participants", "Import participants"] : !data.round ? ["/admin/rounds", "Start a round"] : null;
  return (
    <>
      <PageTitle action={setUp && <Link href={setUp[0]} className={buttonClass("primary")}>{setUp[1]}</Link>}>{data.eventName || "Dashboard"}</PageTitle>
      {error && <Notice tone="waiting" className="mb-4">These numbers may be out of date. {error}</Notice>}
      <Panel className="mb-6">
        <dl className="grid divide-hairline max-md:divide-y md:grid-cols-3 md:divide-x">
          <Stat label="Total Checked-In" value={data.round ? n(data.checkedIn) : "-"}>
            {data.round ? <span className="flex items-center gap-2"><LiveDot /><span className="truncate">{data.round}</span></span> : <span className="text-amber">No active round</span>}
          </Stat>
          <Stat label="Total Registered" value={n(data.registered)}>
            {data.round && data.registered > 0 && <span className="text-haze">{n(data.registered - data.checkedIn)} still to arrive</span>}
          </Stat>
          <Stat label="Pending Emails" value={n(data.pendingEmails)}>
            {data.pausedReason && data.pendingEmails > 0 ? <Link href="/admin/queue" className="text-amber underline underline-offset-4">Queue is paused</Link>
              : data.failedEmails > 0 ? <Link href="/admin/participants?status=FAILED" className="text-alert underline underline-offset-4">{n(data.failedEmails)} failed</Link> : null}
          </Stat>
        </dl>
      </Panel>
      {data.openQueries > 0 && <Notice className="mb-6"><Link href="/admin/queries" className="text-signal underline underline-offset-4">{count(data.openQueries, "student question")} waiting for a reply</Link></Notice>}
      <Panel title={<span className="flex items-center gap-3"><LiveDot /> Live check-ins</span>} action={<Link href="/admin/logs" className="text-data text-signal underline-offset-4 hover:underline">See all logs</Link>}>
        {data.feed.length ? <LogTable rows={data.feed} /> : <Empty title="No check-ins yet.">They&apos;ll appear here within a few seconds of each scan.</Empty>}
      </Panel>
    </>
  );
}

export function LogTable({ rows, dates }: { rows: LogRow[]; dates?: (iso: string) => string }) {
  return (
    <div className="relative overflow-x-auto" tabIndex={0} role="region" aria-label="Check-ins">
      <table className="w-full min-w-[44rem]">
        <thead><tr className="border-b border-hairline">{["Time", "Name", "Registration number", "Round", "Scanned by"].map((h) => <th key={h} scope="col" className={headClass}>{h}</th>)}</tr></thead>
        <tbody className="divide-y divide-hairline">
          {rows.map((r) => (
            <tr key={r.id}>
              <td className={`${cellClass} whitespace-nowrap font-mono text-data tabular-nums`}>{(dates ?? showSeconds)(r.at)}</td>
              <td className={cellClass}>{r.name}</td>
              <td className={`${cellClass} font-mono text-data`}>{r.regNumber}</td>
              <td className={cellClass}>{r.round}</td>
              <td className={`${cellClass} text-data`}><span className="break-all">{r.by}</span><span className="block text-haze">{METHOD[r.method]}</span></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
