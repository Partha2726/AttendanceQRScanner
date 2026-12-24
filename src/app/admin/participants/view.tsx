"use client";

import { useDeferredValue, useState } from "react";
import { Button, cellClass, Chip, Empty, Field, headClass, Loading, Modal, Notice, PageTitle, Pager, Panel, Segmented } from "@/components/ui";
import { call, messageOf } from "@/lib/client/call";
import { count } from "@/lib/client/format";
import { useLive } from "@/lib/client/use-live";
import type { EmailStatus, listParticipants, ParticipantRow } from "@/lib/server/participants";
import { Importer } from "./importer";

type Filter = "" | EmailStatus;

export function Participants({ showFailed }: { showFailed: boolean }) {
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<Filter>(showFailed ? "FAILED" : "");
  const [page, setPage] = useState(1);
  const [importing, setImporting] = useState(false);
  const [editing, setEditing] = useState<ParticipantRow>();
  const [note, setNote] = useState("");
  const search = useDeferredValue(q);
  const { data, error, reload } = useLive<Awaited<ReturnType<typeof listParticipants>>>(`/api/admin/participants?${new URLSearchParams({ q: search, status, page: String(page) })}`);
  const filtered = Boolean(q || status);
  const nobody = data && !data.total && !filtered;

  return (
    <>
      <PageTitle action={!nobody && <Button look="primary" onClick={() => setImporting(true)}>Import CSV</Button>}>Participants</PageTitle>
      {note && <Notice className="mb-4">{note}</Notice>}
      {error && <Notice tone="problem" className="mb-4">{error}</Notice>}
      {nobody ? <Panel title="Import participants"><div className="p-4 md:p-6"><Importer onDone={async (m) => { setNote(m); await reload(); }} /></div></Panel> : (
        <>
          <div className="mb-4 flex flex-wrap items-end gap-4">
            <div className="min-w-64 flex-1"><Field label="Search" type="search" placeholder="Name, registration number or email" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} /></div>
            <Segmented label="Pass email" value={status} onChange={(v) => { setStatus(v); setPage(1); }} options={[{ value: "", label: "All" }, { value: "PENDING", label: "Pending" }, { value: "QUEUED", label: "Queued" }, { value: "SENT", label: "Sent" }, { value: "FAILED", label: "Failed" }]} />
          </div>
          <Panel title={data ? count(data.total, "participant") : "Participants"}>
            {!data ? <Loading /> : !data.people.length ? <Empty title="Nobody matches that search." /> : (
              <div className="relative overflow-x-auto" tabIndex={0} role="region" aria-label="Participants">
                <table className="w-full min-w-[48rem]">
                  <thead><tr className="border-b border-hairline">{["Name", "Registration number", "Email", "Pass email", ""].map((h) => <th key={h} scope="col" className={headClass}>{h || <span className="sr-only">Actions</span>}</th>)}</tr></thead>
                  <tbody className="divide-y divide-hairline">
                    {data.people.map((p) => (
                      <tr key={p.id}>
                        <td className={cellClass}>{p.name}{p.isWalkIn && <span className="block text-data text-haze">Walk-in</span>}</td>
                        <td className={`${cellClass} font-mono text-data`}>{p.regNumber}</td>
                        <td className={`${cellClass} break-all text-data`}>{p.email}</td>
                        <td className={cellClass}><Chip status={p.emailStatus} />{p.emailError && <span className="mt-1 block max-w-[32ch] text-data text-haze">{p.emailError}</span>}</td>
                        <td className={`${cellClass} text-right`}><Button look="quiet" className="-my-2" onClick={() => setEditing(p)} aria-label={`Edit ${p.name}`}>Edit</Button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {data && <Pager {...data} onPage={setPage} />}
          </Panel>
        </>
      )}
      <Modal open={importing} onClose={() => setImporting(false)} title="Import participants">
        <Importer onDone={async (m) => { setImporting(false); setNote(m); await reload(); }} />
      </Modal>
      <Modal open={!!editing} onClose={() => setEditing(undefined)} title="Edit participant">
        {editing && <Editor person={editing} onDone={async (m) => { setEditing(undefined); setNote(m); await reload(); }} />}
      </Modal>
    </>
  );
}

function Editor({ person, onDone }: { person: ParticipantRow; onDone: (message: string) => Promise<void> }) {
  const [name, setName] = useState(person.name);
  const [email, setEmail] = useState(person.email);
  const [deleting, setDeleting] = useState(false);
  const [busy, setBusy] = useState("");
  const [problem, setProblem] = useState("");
  const url = `/api/admin/participants/${person.id}`;
  const moved = email.trim().toLowerCase() !== person.email;

  async function act(what: string, work: () => Promise<string>) {
    setBusy(what);
    setProblem("");
    try { await onDone(await work()); } catch (e) { setProblem(messageOf(e)); setBusy(""); }
  }

  if (deleting) {
    return (
      <div className="space-y-6">
        <p><strong>{person.name}</strong> ({person.regNumber}) will be removed and their pass will stop working.{person.checkIns > 0 && ` Their ${count(person.checkIns, "check-in")} will be deleted too.`} This can&apos;t be undone.</p>
        {problem && <Notice tone="problem">{problem}</Notice>}
        <div className="flex gap-2"><Button look="danger" busy={!!busy} onClick={() => act("delete", async () => { await call(url, { method: "DELETE" }); return `${person.name} was removed.`; })}>Remove participant</Button><Button look="quiet" onClick={() => setDeleting(false)}>Back</Button></div>
      </div>
    );
  }
  return (
    <form className="space-y-4" onSubmit={(e) => {
      e.preventDefault();
      void act("save", async () => {
        const r = await call<{ replacedPass: boolean; emailStatus: EmailStatus }>(url, { method: "PATCH", body: { name, email } });
        return r.replacedPass ? `Saved. ${name.trim()}'s old pass no longer works. ${r.emailStatus === "PENDING" ? "Flush the queue to send the new one." : "A new one is in the queue."}` : "Saved.";
      });
    }}>
      <p className="font-mono text-data text-haze">{person.regNumber}</p>
      <Field label="Name" required maxLength={120} value={name} onChange={(e) => setName(e.target.value)} />
      <Field label="Email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} hint={moved && person.emailStatus === "SENT" ? "Their pass already went to the old address. Saving cancels that pass, and they'll need a new email." : undefined} />
      {problem && <Notice tone="problem">{problem}</Notice>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" look="primary" busy={busy === "save"} disabled={!!busy}>Save</Button>
        {!moved && person.emailStatus !== "QUEUED" && <Button busy={busy === "queue"} disabled={!!busy} onClick={() => act("queue", async () => { await call(`${url}/queue`, { method: "POST" }); return `${person.name}'s pass is in the queue.`; })}>{{ PENDING: "Queue pass", SENT: "Resend pass", FAILED: "Retry", QUEUED: "" }[person.emailStatus]}</Button>}
        <Button look="quiet" className="!text-alert sm:ml-auto" disabled={!!busy} onClick={() => setDeleting(true)}>Remove</Button>
      </div>
    </form>
  );
}
