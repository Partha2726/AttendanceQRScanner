"use client";

import { Check } from "lucide-react";
import Image from "next/image";
import { useEffect, useState } from "react";
import { SignOut } from "@/components/sign-out";
import { Button, Chip, Loading, Notice, Panel, Select, TextArea } from "@/components/ui";
import { call, messageOf } from "@/lib/client/call";
import { showDay, showTime } from "@/lib/client/format";
import { passImages } from "@/lib/client/passes";
import { useLive } from "@/lib/client/use-live";
import type { StudentPass, SupportQuery } from "@/lib/server/people";
import { Alerts } from "./alerts";

type Home = {
  event: { name: string; details: string };
  passes: StudentPass[];
  announcements: { id: string; message: string; at: string }[];
  questions: Omit<SupportQuery, "respondedBy">[];
  pushKey: string | null;
};
const CATEGORY = { LOGISTICS: "Logistics", ATTENDANCE_ERROR: "Attendance Error", GENERAL: "General" };

export function StudentHome({ email }: { email: string }) {
  const { data, error, reload } = useLive<Home>("/api/student/home", 20_000);
  const [images, setImages] = useState<Record<string, string>>({});
  const [drawProblem, setDrawProblem] = useState(false);
  const passKey = data ? JSON.stringify([data.event.name, data.passes.map(({ name, regNumber, token }) => ({ name, regNumber, token }))]) : "";

  useEffect(() => { navigator.serviceWorker?.register("/sw.js").catch(() => {}); }, []);
  useEffect(() => {
    if (!passKey) return;
    const [event, passes] = JSON.parse(passKey);
    let old = false;
    passImages(passes, event).then((made) => { if (!old) setImages(made); }, () => { if (!old) setDrawProblem(true); });
    return () => { old = true; };
  }, [passKey]);

  return (
    <div className="mx-auto max-w-md px-4 pb-[max(3rem,env(safe-area-inset-bottom))] pt-[env(safe-area-inset-top)]">
      <header className="flex items-center gap-3 py-3">
        <Image src="/nexus-logo.svg" alt="Nexus" width={32} height={32} unoptimized />
        <span className="flex-1" /><SignOut quiet />
      </header>
      <main className="space-y-6">
        <div><h1>{data?.event.name || "Your pass"}</h1>{data?.event.details && <p className="mt-1 text-haze">{data.event.details}</p>}</div>
        {error && <Notice tone={data ? "waiting" : "problem"}>{data ? "You're offline. Your pass still works." : error}</Notice>}
        {!data && !error && <Panel><Loading rows={8} /></Panel>}
        {data?.announcements[0] && (
          <Notice><p className="break-words">{data.announcements[0].message}</p><p className="mt-1 text-data text-haze">Announced {showDay(data.announcements[0].at)}</p>
            {data.announcements.length > 1 && <details className="mt-2"><summary className="text-data text-signal">Earlier announcements</summary><ul className="mt-2 space-y-2">{data.announcements.slice(1).map((a) => <li key={a.id} className="break-words text-data">{a.message} <span className="text-haze">({showDay(a.at)})</span></li>)}</ul></details>}</Notice>
        )}
        {data?.passes.map((p) => <PassCard key={p.regNumber} pass={p} image={images[p.regNumber]} problem={drawProblem} />)}
        {data && <Alerts pushKey={data.pushKey} />}
        {data && <Help questions={data.questions} onAsked={reload} />}
        <p className="break-all text-data text-haze">Signed in as {email}</p>
      </main>
    </div>
  );
}

function PassCard({ pass, image, problem }: { pass: StudentPass; image?: string; problem: boolean }) {
  return (
    <section aria-label={`Pass for ${pass.name}`} className="overflow-hidden rounded-sm bg-white text-pass-navy">
      <div className="p-4">
        {image ? (
          // eslint-disable-next-line @next/next/no-img-element -- a data URL made on this phone
          <img src={image} width={600} height={600} alt={`QR pass for ${pass.name}, registration number ${pass.regNumber}`} className="h-auto w-full" />
        ) : <div className="grid aspect-square place-items-center p-6 text-center">{problem ? "We couldn't draw your QR code. Use the pass in your email, or tell the desk your registration number." : "Getting your pass ready..."}</div>}
      </div>
      <div className="px-6 pb-6 text-center">
        <p className="break-words font-display text-headline font-bold">{pass.name}</p>
        <p className="mt-1 font-mono">{pass.regNumber}</p>
        {pass.checkIns.length ? <ul className="mt-4 space-y-1">{pass.checkIns.map((c) => <li key={c.round} className="flex items-center justify-center gap-2"><Check aria-hidden className="size-5 shrink-0" strokeWidth={3} /><span className="break-words">Checked in to {c.round} at {showTime(c.at)}</span></li>)}</ul>
          : <p className="mt-4">You&apos;re in! Show this pass at the entrance.</p>}
      </div>
    </section>
  );
}

function Help({ questions, onAsked }: { questions: Home["questions"]; onAsked: () => Promise<void> }) {
  const [category, setCategory] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ tone: "info" | "problem"; text: string }>();
  return (
    <Panel title="Need help?">
      <form className="space-y-4 p-4" onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setNote(undefined);
        try { await call("/api/student/queries", { method: "POST", body: { category, message } }); setMessage(""); setCategory(""); setNote({ tone: "info", text: "Sent. We'll reply here." }); await onAsked(); } catch (x) { setNote({ tone: "problem", text: messageOf(x) }); }
        setBusy(false);
      }}>
        <Select label="What is it about?" required value={category} onChange={(e) => setCategory(e.target.value)}><option value="" disabled>Choose one</option>{Object.entries(CATEGORY).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select>
        <TextArea label="Your question" required maxLength={1000} value={message} onChange={(e) => setMessage(e.target.value)} />
        <Button type="submit" large busy={busy} className="w-full">Send question</Button>
        {note && <Notice tone={note.tone}>{note.text}</Notice>}
      </form>
      {questions.length > 0 && (
        <ul className="divide-y divide-hairline border-t border-hairline">
          {questions.map((q) => (
            <li key={q.id} className="space-y-2 p-4">
              <p className="flex flex-wrap items-center gap-3"><Chip status={q.status} /><span className="text-data text-haze">{CATEGORY[q.category]}, {showDay(q.createdAt)}</span></p>
              <p className="whitespace-pre-wrap break-words">{q.message}</p>
              {q.response && <div className="rounded-xs bg-raised px-4 py-3"><p className="text-data text-haze">Reply from Nexus</p><p className="mt-1 whitespace-pre-wrap break-words">{q.response}</p></div>}
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
