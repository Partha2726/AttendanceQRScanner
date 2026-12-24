"use client";

import { useState } from "react";
import { Button, cellClass, Field, headClass, Loading, Modal, Notice, PageTitle, Panel, Select } from "@/components/ui";
import { call, messageOf } from "@/lib/client/call";
import { useLive } from "@/lib/client/use-live";
import type { TeamRow } from "@/lib/server/people";

export function Team() {
  const { data, error, reload } = useLive<{ team: TeamRow[]; you: string }>("/api/admin/team");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("OC");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ tone: "info" | "problem"; text: string }>();
  const [removing, setRemoving] = useState<TeamRow>();

  async function change(work: () => Promise<unknown>, done: string) {
    setBusy(true);
    setNote(undefined);
    try {
      await work();
      setNote({ tone: "info", text: done });
      await reload();
      return true;
    } catch (problem) {
      setNote({ tone: "problem", text: messageOf(problem) });
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (await change(() => call("/api/admin/team", { method: "POST", body: { email, role } }), `${email.trim()} can now sign in as ${role === "OC" ? "an OC" : "an admin"}.`)) setEmail("");
  }

  return (
    <>
      <PageTitle note="Organising Committee members (OCs) can scan passes, search and register walk-ins. Admins can do everything.">Team</PageTitle>
      <Panel title="Add someone" className="mb-6">
        <form onSubmit={add} className="grid items-end gap-4 p-4 md:grid-cols-[1fr_12rem_auto] md:p-6">
          <Field label="Google account email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          <Select label="Role" value={role} onChange={(e) => setRole(e.target.value)}><option value="OC">OC</option><option value="ADMIN">Admin</option></Select>
          <Button type="submit" look="primary" busy={busy}>Add to team</Button>
        </form>
      </Panel>
      {(note || error) && <Notice tone={note?.tone ?? "problem"} className="mb-6">{note?.text ?? error}</Notice>}
      <Panel title="Who has access">
        {!data ? <Loading /> : (
          <div className="relative overflow-x-auto" tabIndex={0} role="region" aria-label="Team members">
            <table className="w-full">
              <thead><tr className="border-b border-hairline">{["Email", "Role", ""].map((h) => <th key={h} scope="col" className={headClass}>{h || <span className="sr-only">Actions</span>}</th>)}</tr></thead>
              <tbody className="divide-y divide-hairline">
                {data.team.map((t) => (
                  <tr key={t.email}>
                    <td className={`${cellClass} break-all`}>{t.email}{t.email === data.you && <span className="text-haze"> (you)</span>}</td>
                    <td className={cellClass}>{t.role === "OC" ? "OC" : "Admin"}</td>
                    <td className={`${cellClass} text-right`}>
                      {t.fixed ? <span className="text-data text-haze">Set in site settings</span> : t.email !== data.you && <Button look="quiet" className="-my-2 !text-alert" onClick={() => setRemoving(t)} aria-label={`Remove ${t.email}`}>Remove</Button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
      <Modal open={!!removing} onClose={() => setRemoving(undefined)} title="Remove from the team">
        <p className="mb-6"><strong className="break-all">{removing?.email}</strong> will lose access straight away, even if they&apos;re scanning right now. Check-ins they made are kept.</p>
        <div className="flex gap-2">
          <Button look="danger" busy={busy} onClick={async () => { const t = removing!; await change(() => call("/api/admin/team", { method: "DELETE", body: { email: t.email } }), `${t.email} no longer has access.`); setRemoving(undefined); }}>Remove</Button>
          <Button look="quiet" onClick={() => setRemoving(undefined)}>Cancel</Button>
        </div>
      </Modal>
    </>
  );
}
