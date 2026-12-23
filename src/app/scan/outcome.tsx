"use client";

import { Check, Clock, CloudOff, X } from "lucide-react";
import { useEffect, useRef } from "react";
import { showTime } from "@/lib/client/format";
import type { CheckInResult } from "@/lib/server/checkin";

export type Outcome = CheckInResult | { result: "NOT_SAVED"; reason: string };

/** Long enough to read a name and check it against an ID, short enough to keep the queue moving. */
const GREEN_MS = 2_000;

function words(o: Outcome): { title: string; lines: string[]; facts?: string; Icon: typeof Check } {
  switch (o.result) {
    case "CHECKED_IN": return { title: "Checked in", lines: [o.name], facts: `${o.regNumber}\n${o.round}`, Icon: Check };
    case "ALREADY": return { title: "Already checked in", lines: [o.name, `At ${showTime(o.checkedInAt)} by ${o.scannedBy}`], facts: `${o.regNumber}\n${o.round}`, Icon: Clock };
    case "UNKNOWN": return { title: "Not a valid pass", lines: ["Try Manual Search with their registration number."], Icon: X };
    case "NO_ACTIVE_ROUND": return { title: "No active round", lines: ["Nothing was saved. Ask an admin to start a round."], Icon: X };
    case "NOT_SAVED": return { title: "Not saved, scan again", lines: [o.reason], Icon: CloudOff };
  }
}

/** Covers the whole screen, so the answer can be read at arm's length. Tapping anywhere moves on. */
export function OutcomeScreen({ outcome, onDone }: { outcome: Outcome; onDone: () => void }) {
  const button = useRef<HTMLButtonElement>(null);
  const good = outcome.result === "CHECKED_IN";
  const { title, lines, facts, Icon } = words(outcome);
  useEffect(() => {
    button.current?.focus();
    if (!good) return;
    const timer = setTimeout(onDone, GREEN_MS);
    return () => clearTimeout(timer);
  }, [good, onDone]);

  return (
    <div data-outcome={outcome.result} onClick={onDone}
      className={`fixed inset-0 z-20 flex flex-col items-center justify-between gap-6 overflow-y-auto px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[max(3rem,env(safe-area-inset-top))] text-center ${good ? "bg-go text-go-ink" : "bg-stop text-white"}`}>
      <div role="alert" className="my-auto w-full max-w-lg">
        <Icon aria-hidden strokeWidth={3} className="mx-auto size-28" />
        <p className="mt-6 text-balance font-display text-display font-bold tracking-tight">{title}</p>
        {lines.map((line, i) => <p key={line} className={`mt-4 break-words text-balance ${i === 0 && "name" in outcome ? "font-display text-headline font-bold" : "text-title"}`}>{line}</p>)}
        {facts && <p className="mt-4 whitespace-pre-line break-words font-mono text-title">{facts}</p>}
      </div>
      <button ref={button} type="button" onClick={onDone}
        className={`min-h-14 w-full max-w-lg rounded-xs border-2 border-current font-mono text-title font-bold !outline-current`}>Scan next</button>
    </div>
  );
}
