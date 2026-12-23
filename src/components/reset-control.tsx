"use client";

import { useState } from "react";
import { call, messageOf } from "@/lib/client/call";
import { count } from "@/lib/client/format";
import { buttonClass } from "./button-class";
import { Button, Check, Field, Modal, Notice } from "./ui";

type Scope = "attendance" | "event";

export function ResetControl() {
  const [open, setOpen] = useState(false);
  const [scope, setScope] = useState<Scope>("attendance");
  const [resetEmails, setResetEmails] = useState(false);
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");

  const show = () => { setScope("attendance"); setResetEmails(false); setConfirm(""); setError(""); setDone(""); setOpen(true); };
  const close = () => { setOpen(false); if (done) window.location.reload(); };

  async function reset(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const r = await call<{ checkIns: number; participants: number }>("/api/admin/reset", { method: "POST", body: { confirm, newEvent: scope === "event", resetEmails: scope === "attendance" && resetEmails } });
      setDone(scope === "event" ? `Ready for a new event. ${count(r.participants, "participant")} and ${count(r.checkIns, "check-in")} removed.` : `${count(r.checkIns, "check-in")} removed.`);
    } catch (problem) {
      setError(messageOf(problem));
    }
    setBusy(false);
  }

  return (
    <>
      <Button look="danger" onClick={show}>Clear Progress / Reset Logs</Button>
      <Modal open={open} onClose={close} title="Clear progress" locked={busy}>
        {done ? (
          <div className="space-y-4"><Notice>{done}</Notice><Button look="primary" onClick={close}>Done</Button></div>
        ) : (
          <form onSubmit={reset} className="space-y-4">
            <Notice tone="waiting">
              This can&apos;t be undone. Save a copy of the records first.{" "}
              <a className="font-medium text-signal underline underline-offset-4" href="/api/admin/export" download>Download the CSV</a>
            </Notice>
            <fieldset className="space-y-1">
              <legend className="mb-1 font-medium">What should be cleared?</legend>
              <label className="flex cursor-pointer gap-3 py-2"><input type="radio" name="scope" className="mt-1 size-4" checked={scope === "attendance"} onChange={() => setScope("attendance")} />
                <span>Attendance only<span className="block text-data text-haze">Removes every check-in. Participants, rounds and passes stay.</span></span></label>
              <label className="flex cursor-pointer gap-3 py-2"><input type="radio" name="scope" className="mt-1 size-4" checked={scope === "event"} onChange={() => setScope("event")} />
                <span>Start a new event<span className="block text-data text-haze">Also removes all participants, rounds, questions and announcements. Every pass stops working. The team stays.</span></span></label>
            </fieldset>
            {scope === "attendance" && (
              <Check checked={resetEmails} onChange={(e) => setResetEmails(e.target.checked)} note="The next Flush Queue will email everyone again, including people who already have their pass.">
                Also mark every pass as not sent
              </Check>
            )}
            <Field label="Type RESET to confirm" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="off" autoCapitalize="characters" spellCheck={false} />
            {error && <Notice tone="problem">{error}</Notice>}
            <div className="flex flex-wrap gap-2">
              <button type="submit" disabled={confirm !== "RESET" || busy} className={`${buttonClass("danger")} disabled:cursor-not-allowed disabled:border-hairline disabled:text-haze`}>
                {busy ? "Working..." : scope === "event" ? "Remove everything" : "Remove check-ins"}
              </button>
              <Button look="quiet" onClick={close} disabled={busy}>Cancel</Button>
            </div>
          </form>
        )}
      </Modal>
    </>
  );
}
