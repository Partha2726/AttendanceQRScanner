"use client";

import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { call, messageOf, Problem } from "@/lib/client/call";
import { count } from "@/lib/client/format";
import type { BatchResult } from "@/lib/server/queue";

type State = { running: boolean; sent: number; failed: number; note: string; stoppedBy?: string };
type Sender = State & { start: () => Promise<void>; pause: () => Promise<void> };

const Context = createContext<Sender | null>(null);
export const useSender = () => useContext(Context)!;

const GAP = 2_500;
/** What to say, and how long to wait, before asking for the next batch. */
const NEXT: Record<Exclude<BatchResult["result"], "PAUSED">, { note: string; wait: number }> = {
  SENT: { note: "Sending passes.", wait: GAP },
  EMPTY: { note: "The queue is empty. New walk-ins will be sent as they register.", wait: 15_000 },
  BUSY: { note: "Another tab is sending. This one will take over if it stops.", wait: 10_000 },
  CAP_REACHED: { note: "Today's limit is reached. Sending will carry on by itself as Gmail's 24 hours pass.", wait: 300_000 },
  TRY_LATER: { note: "We couldn't reach Gmail. Trying again in 30 seconds.", wait: 30_000 },
};

/** Lives in the admin layout, so sending carries on while the admin moves between pages. */
export function SenderProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>({ running: false, sent: 0, failed: 0, note: "" });
  const turn = useRef(0);

  const start = useCallback(async () => {
    const mine = ++turn.current;
    const alive = () => turn.current === mine;
    setState({ running: true, sent: 0, failed: 0, note: "Starting." });
    try {
      await call("/api/admin/queue", { method: "POST", body: { action: "resume" } });
      while (alive()) {
        let wait = 30_000;
        try {
          const r = await call<BatchResult>("/api/admin/queue/batch", { method: "POST", timeout: 130_000 });
          if (!alive()) return;
          const tally = (s: State) => ({ sent: s.sent + r.sent, failed: s.failed + r.failed });
          if (r.result === "PAUSED") {
            setState((s) => ({ ...tally(s), running: false, note: "", stoppedBy: r.reason }));
            return;
          }
          const next = NEXT[r.result];
          wait = next.wait;
          setState((s) => ({ ...tally(s), running: true, note: next.note }));
        } catch (error) {
          if (!alive()) return;
          // Our own "you can't do this" answers won't fix themselves. Anything else might.
          if (error instanceof Problem && error.status >= 400 && error.status < 500) throw error;
          setState((s) => ({ ...s, note: "We lost the connection. Trying again in 30 seconds." }));
        }
        await new Promise((done) => setTimeout(done, wait));
      }
    } catch (error) {
      if (alive()) setState((s) => ({ ...s, running: false, note: "", stoppedBy: messageOf(error) }));
    }
  }, []);

  const pause = useCallback(async () => {
    await call("/api/admin/queue", { method: "POST", body: { action: "pause" } });
    turn.current += 1;
    setState((s) => ({ ...s, running: false, note: "", stoppedBy: undefined }));
  }, []);

  useEffect(() => () => { turn.current += 1; }, []);
  useEffect(() => {
    if (!state.running) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [state.running]);

  const value = useMemo(() => ({ ...state, start, pause }), [state, start, pause]);
  return <Context value={value}>{children}</Context>;
}

export function SenderBadge() {
  const { running, sent } = useSender();
  if (!running) return null;
  return <span className="font-mono text-label text-amber">{sent ? `${count(sent, "sent", "sent")}` : "Sending"}</span>;
}
