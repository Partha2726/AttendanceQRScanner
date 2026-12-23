"use client";

import { useState } from "react";
import { Button, Chip, Empty, Loading, Notice, PageTitle, Panel, Segmented, Select, TextArea } from "@/components/ui";
import { call, messageOf } from "@/lib/client/call";
import { count, showDay } from "@/lib/client/format";
import { useLive } from "@/lib/client/use-live";
import type { listQueries, QueryStatus, SupportQuery } from "@/lib/server/people";

export const CATEGORY = { LOGISTICS: "Logistics", ATTENDANCE_ERROR: "Attendance Error", GENERAL: "General" };

export function Queries() {
  const [status, setStatus] = useState<"" | QueryStatus>("");
  const { data, error, reload } = useLive<Awaited<ReturnType<typeof listQueries>>>(`/api/admin/queries?status=${status}`, 15_000);
  const n = (s: QueryStatus) => (data?.counts[s] ? ` (${data.counts[s]})` : "");
  return (
    <>
      <PageTitle note="Questions students send from their dashboard, oldest first.">Queries</PageTitle>
      <Announce />
      <div className="mb-4">
        <Segmented label="Show" value={status} onChange={setStatus} options={[{ value: "", label: "All" }, { value: "OPEN", label: `Open${n("OPEN")}` }, { value: "IN_PROGRESS", label: `In progress${n("IN_PROGRESS")}` }, { value: "RESOLVED", label: `Resolved${n("RESOLVED")}` }]} />
      </div>
      {error && <Notice tone="problem" className="mb-4">{error}</Notice>}
      <Panel>
        {!data ? <Loading /> : data.queries.length ? <ul className="divide-y divide-hairline">{data.queries.map((q) => <Item key={`${q.id}-${q.updatedAt}`} query={q} onSaved={reload} />)}</ul>
          : <Empty title={status ? "Nothing here." : "No questions yet."}>{!status && "When a student asks something, it'll appear here."}</Empty>}
      </Panel>
    </>
  );
}

function Item({ query, onSaved }: { query: SupportQuery; onSaved: () => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<QueryStatus>(query.status === "OPEN" ? "RESOLVED" : query.status);
  const [response, setResponse] = useState(query.response ?? "");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  return (
    <li className="px-4 py-5 md:px-6">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1"><span className="font-medium">{query.name}</span><Chip status={query.status} /><span className="text-data text-haze">{CATEGORY[query.category]}, {showDay(query.createdAt)}</span></div>
      <p className="mt-1 break-all text-data text-haze">{query.email}</p>
      <p className="mt-3 max-w-[70ch] whitespace-pre-wrap break-words">{query.message}</p>
      {query.response && !open && <div className="mt-3 max-w-[70ch] rounded-xs bg-raised px-4 py-3"><p className="text-data text-haze">Reply{query.respondedBy && ` from ${query.respondedBy}`}</p><p className="mt-1 whitespace-pre-wrap break-words">{query.response}</p></div>}
      {!open ? <Button className="mt-3" onClick={() => setOpen(true)} aria-label={`${query.response ? "Edit reply to" : "Reply to"} ${query.name}`}>{query.response ? "Edit reply" : "Reply"}</Button> : (
        <form className="mt-4 max-w-2xl space-y-4" onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setProblem("");
          try { await call(`/api/admin/queries/${query.id}`, { method: "PATCH", body: { status, response } }); await onSaved(); } catch (x) { setProblem(messageOf(x)); setBusy(false); }
        }}>
          <TextArea label="Reply" autoFocus maxLength={1000} value={response} onChange={(e) => setResponse(e.target.value)} hint="The student sees this on their dashboard." />
          <div className="sm:w-56"><Select label="Status" value={status} onChange={(e) => setStatus(e.target.value as QueryStatus)}><option value="OPEN">Open</option><option value="IN_PROGRESS">In progress</option><option value="RESOLVED">Resolved</option></Select></div>
          {problem && <Notice tone="problem">{problem}</Notice>}
          <div className="flex gap-2"><Button type="submit" look="primary" busy={busy}>Save reply</Button><Button look="quiet" onClick={() => setOpen(false)}>Cancel</Button></div>
        </form>
      )}
    </li>
  );
}

function Announce() {
  const { data, reload } = useLive<{ announcements: { id: string; message: string; at: string }[]; devices: number }>("/api/admin/announcements");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ tone: "info" | "problem"; text: string }>();
  const latest = data?.announcements[0];
  return (
    <Panel title="Send an announcement" className="mb-6">
      <form className="space-y-4 p-4 md:p-6" onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setNote(undefined);
        try { await call("/api/admin/announcements", { method: "POST", body: { message } }); setMessage(""); setNote({ tone: "info", text: "Announcement sent." }); await reload(); } catch (x) { setNote({ tone: "problem", text: messageOf(x) }); }
        setBusy(false);
      }}>
        <TextArea label="Message" required maxLength={200} rows={2} value={message} onChange={(e) => setMessage(e.target.value)}
          hint={`Every student sees it on their dashboard. It also goes as an alert to ${data ? count(data.devices, "device") : "devices"} with alerts on.`} />
        <Button type="submit" busy={busy} disabled={!message.trim()}>Send to everyone</Button>
        {note && <Notice tone={note.tone}>{note.text}</Notice>}
        {latest && <p className="text-data text-haze">Last sent {showDay(latest.at)}: {latest.message}</p>}
      </form>
    </Panel>
  );
}
