"use client";

import { useState } from "react";
import { Button, Empty, Field, LiveDot, Loading, Modal, Notice, PageTitle, Panel } from "@/components/ui";
import { call, messageOf } from "@/lib/client/call";
import { count } from "@/lib/client/format";
import { useLive } from "@/lib/client/use-live";
import type { RoundRow } from "@/lib/server/checkin";

const clock = (t: string) => { const [h, m] = t.split(":").map(Number); return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`; };

export function Rounds() {
  const { data, error, reload } = useLive<{ rounds: RoundRow[] }>("/api/admin/rounds", 10_000);
  const [name, setName] = useState("");
  const [time, setTime] = useState("");
  const [busy, setBusy] = useState("");
  const [problem, setProblem] = useState("");
  const [asking, setAsking] = useState<{ round: RoundRow; what: "activate" | "delete" }>();
  const rounds = data?.rounds ?? [];
  const active = rounds.find((r) => r.isActive);

  async function act(key: string, work: () => Promise<unknown>) {
    setBusy(key);
    setProblem("");
    let ok = true;
    try { await work(); } catch (e) { setProblem(messageOf(e)); ok = false; }
    await reload();
    setBusy("");
    setAsking(undefined);
    return ok;
  }
  const set = (r: RoundRow, action: "activate" | "stop") => act(r.id, () => call(`/api/admin/rounds/${r.id}`, { method: "POST", body: { action } }));

  return (
    <>
      <PageTitle note="Everyone can check in once per round. Only one round is active at a time, and you start each one yourself; the time is just a reminder.">Rounds</PageTitle>
      <Panel title="Add a round" className="mb-6">
        <form className="grid items-end gap-4 p-4 md:grid-cols-[1fr_12rem_auto] md:p-6"
          onSubmit={async (e) => { e.preventDefault(); if (await act("new", () => call("/api/admin/rounds", { method: "POST", body: { name, time } }))) { setName(""); setTime(""); } }}>
          <Field label="Name" required maxLength={60} placeholder="Lunch" value={name} onChange={(e) => setName(e.target.value)} />
          <Field label="Approximate time (optional)" type="time" value={time} onChange={(e) => setTime(e.target.value)} />
          <Button type="submit" look={rounds.length ? "secondary" : "primary"} busy={busy === "new"}>Add round</Button>
        </form>
      </Panel>
      {(problem || error) && <Notice tone="problem" className="mb-6">{problem || error}</Notice>}
      <Panel title="All rounds">
        {!data ? <Loading /> : !rounds.length ? <Empty title="No rounds yet.">Add one for each time people need to be checked in, such as Entry and Lunch.</Empty> : (
          <ul className="divide-y divide-hairline">
            {rounds.map((r) => (
              <li key={r.id} className={`flex flex-wrap items-center gap-x-6 gap-y-3 px-4 py-4 md:px-6 ${r.isActive ? "bg-active" : ""}`}>
                <div className="min-w-0 flex-1 basis-56">
                  <p className="flex items-center gap-3 font-medium">{r.isActive && <LiveDot />}<span className="break-words">{r.name}</span>{r.isActive && <span className="font-mono text-label text-signal">Active now</span>}</p>
                  <p className="mt-1 text-data text-haze">{count(r.checkIns, "check-in")}{r.scheduledTime && `, around ${clock(r.scheduledTime)}`}</p>
                </div>
                <div className="flex gap-2">
                  {r.isActive ? <Button busy={busy === r.id} onClick={() => set(r, "stop")}>Stop round</Button> : (
                    <>
                      <Button look={active ? "secondary" : "primary"} busy={busy === r.id} onClick={() => (active ? setAsking({ round: r, what: "activate" }) : set(r, "activate"))} aria-label={`Start round: ${r.name}`}>Start round</Button>
                      <Button look="quiet" className="!text-alert" onClick={() => setAsking({ round: r, what: "delete" })} aria-label={`Delete ${r.name}`}>Delete</Button>
                    </>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>
      <Modal open={!!asking} onClose={() => setAsking(undefined)} title={asking?.what === "delete" ? `Delete ${asking.round.name}?` : `Switch to ${asking?.round.name}?`}>
        {asking?.what === "delete" ? (
          <><p className="mb-6">{asking.round.checkIns ? `Its ${count(asking.round.checkIns, "check-in")} will be deleted too. This can't be undone.` : "It has no check-ins, so no records will be lost."}</p>
            <div className="flex gap-2"><Button look="danger" busy={!!busy} onClick={() => act(asking.round.id, () => call(`/api/admin/rounds/${asking.round.id}`, { method: "DELETE" }))}>Delete round</Button><Button look="quiet" onClick={() => setAsking(undefined)}>Cancel</Button></div></>
        ) : asking && (
          <><p className="mb-6">{active?.name} will stop, and every scanner will start checking people in to {asking.round.name}.</p>
            <div className="flex gap-2"><Button look="primary" busy={!!busy} onClick={() => set(asking.round, "activate")}>Switch round</Button><Button look="quiet" onClick={() => setAsking(undefined)}>Cancel</Button></div></>
        )}
      </Modal>
    </>
  );
}
