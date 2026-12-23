"use client";

import type { Html5Qrcode } from "html5-qrcode";
import { ArrowLeft, Camera, Check, UserPlus } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { SignOut } from "@/components/sign-out";
import { Button, Empty, Field, LiveDot, Modal, Notice, Segmented } from "@/components/ui";
import { call, messageOf, Problem } from "@/lib/client/call";
import { showTime } from "@/lib/client/format";
import { Attempts, ScanGuard } from "@/lib/client/scan-guard";
import { signal, unlockSound } from "@/lib/client/signals";
import { useLive } from "@/lib/client/use-live";
import type { CheckInResult, SearchRow, WalkInResult } from "@/lib/server/checkin";
import { type Outcome, OutcomeScreen } from "./outcome";

type CameraState = "off" | "starting" | "on" | "blocked" | "missing" | "broken";
const CAMERA_HELP = {
  blocked: "This page isn't allowed to use the camera. Allow it in your browser's settings for this site, then try again.",
  missing: "We couldn't find a camera on this device. You can still check people in with Manual Search.",
  broken: "The camera didn't start. Close any other app that's using it, then try again.",
};

/** Long enough for a slow phone connection, short enough that nobody waits at the door wondering. */
const REPLY_MS = 8_000;

export function Scanner({ isAdmin }: { isAdmin: boolean }) {
  const [mode, setMode] = useState<"scan" | "search">("scan");
  const [camera, setCamera] = useState<CameraState>("off");
  const [checking, setChecking] = useState(false);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [last, setLast] = useState<{ name: string; regNumber: string }>();
  const [registering, setRegistering] = useState(false);
  const round = useLive<{ round: { name: string; checkIns: number } | null }>("/api/scan/state", 10_000);
  const { reload: reloadRound } = round;

  const reader = useRef<Html5Qrcode | null>(null);
  const frame = useRef<HTMLDivElement>(null);
  const guard = useRef(new ScanGuard());
  const [attempts] = useState(() => new Attempts());
  const occupied = useRef(false);

  const show = useCallback((o: Outcome) => {
    occupied.current = true;
    signal(o.result === "CHECKED_IN");
    if (o.result === "CHECKED_IN") setLast({ name: o.name, regNumber: o.regNumber });
    if (o.result === "NOT_SAVED" || o.result === "NO_ACTIVE_ROUND") guard.current.allowAgain();
    setOutcome(o);
    void reloadRound();
  }, [reloadRound]);

  const done = useCallback(() => { occupied.current = false; setOutcome(null); }, []);

  /** Green only ever comes from the server's own answer. Silence, errors and timeouts are "not saved". */
  const send = useCallback(async (key: string, body: { code: string } | { participantId: string }) => {
    occupied.current = true;
    setChecking(true);
    try {
      const result = await call<CheckInResult>("/api/scan/check-in", { method: "POST", body: { ...body, requestId: attempts.idFor(key) }, timeout: REPLY_MS });
      attempts.settled(key);
      show(result);
    } catch (error) {
      show({ result: "NOT_SAVED", reason: error instanceof Problem && error.status === 0 ? "There was no reply. Check your internet connection." : messageOf(error) });
    }
    setChecking(false);
  }, [show, attempts]);

  const startCamera = useCallback(async () => {
    setCamera("starting");
    try {
      const { Html5Qrcode, Html5QrcodeSupportedFormats } = await import("html5-qrcode");
      if (reader.current?.isScanning) await reader.current.stop();
      reader.current ??= new Html5Qrcode("viewfinder", { formatsToSupport: [Html5QrcodeSupportedFormats.QR_CODE], useBarCodeDetectorIfSupported: true, verbose: false });
      await reader.current.start(
        { facingMode: "environment" },
        { fps: 12, disableFlip: true, videoConstraints: { facingMode: "environment", width: { ideal: 1280 }, height: { ideal: 720 } } },
        (code) => {
          if (guard.current.accept(code, Date.now(), occupied.current)) void send(code, { code });
        },
        () => {}, // called for every frame without a code
      );
      setCamera("on");
    } catch (error) {
      const text = String(error);
      setCamera(/NotAllowed|Permission|denied/i.test(text) ? "blocked" : /NotFound|DevicesNotFound|no camera/i.test(text) ? "missing" : "broken");
    }
  }, [send]);

  // Phones stop the camera when the screen locks or another app opens, and leave a frozen picture.
  useEffect(() => {
    if (camera !== "on") return;
    let lock: WakeLockSentinel | undefined;
    const stayAwake = () => { navigator.wakeLock?.request("screen").then((l) => { lock = l; }, () => {}); };
    const back = () => {
      if (document.visibilityState !== "visible") return;
      stayAwake();
      const video = document.querySelector<HTMLVideoElement>("#viewfinder video");
      const track = (video?.srcObject as MediaStream | null)?.getVideoTracks()[0];
      if (!track || track.readyState === "ended" || track.muted) void startCamera();
    };
    stayAwake();
    document.addEventListener("visibilitychange", back);
    return () => { document.removeEventListener("visibilitychange", back); void lock?.release(); };
  }, [camera, startCamera]);

  // Scale the camera picture to cover the screen, whichever way the phone is held. See #viewfinder in globals.css.
  useEffect(() => {
    const box = frame.current;
    const video = box?.querySelector("video");
    if (camera !== "on" || !box || !video) return;
    const fill = () => box.style.setProperty("--fill", String(Math.max(box.clientWidth / video.clientWidth, box.clientHeight / video.clientHeight)));
    const watch = new ResizeObserver(fill);
    watch.observe(box);
    watch.observe(video);
    return () => watch.disconnect();
  }, [camera]);

  useEffect(() => () => { if (reader.current?.isScanning) void reader.current.stop().catch(() => {}); }, []);

  // While searching or filling in a form, codes in view are ignored.
  useEffect(() => { occupied.current = mode === "search" || registering || outcome !== null || checking; }, [mode, registering, outcome, checking]);

  const active = round.data?.round;
  return (
    <div className="fixed inset-0 flex flex-col overflow-hidden bg-void">
      <header className="z-10 flex min-h-16 items-center gap-3 border-b border-hairline bg-panel px-4 pt-[env(safe-area-inset-top)]">
        {isAdmin && <Link href="/admin" aria-label="Back to admin" className="-ml-3 grid size-12 place-items-center rounded-xs text-signal"><ArrowLeft aria-hidden className="size-5" /></Link>}
        <h1 className="sr-only">Scanner</h1>
        <div className="min-w-0 flex-1" aria-live="polite">
          {active ? (
            <><p className="flex items-center gap-2 font-medium"><LiveDot /><span className="truncate">{active.name}</span></p><p className="font-mono text-data text-haze">{active.checkIns.toLocaleString("en-IN")} checked in</p></>
          ) : round.data ? <p className="text-amber">No active round. Ask an admin to start one.</p> : <p className="text-haze">{round.error ? "Not connected" : "Loading"}</p>}
        </div>
        {!isAdmin && <SignOut quiet />}
      </header>

      <main className="relative min-h-0 flex-1">
        <div ref={frame} className={`absolute inset-0 overflow-hidden ${mode === "scan" && camera === "on" ? "" : "invisible"}`}><div id="viewfinder" /></div>
        {mode === "scan" && camera !== "on" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-6 overflow-y-auto px-6 text-center">
            <Camera aria-hidden className="size-12 text-signal" />
            {camera === "off" || camera === "starting" ? <p className="max-w-xs text-haze">Point the camera at someone&apos;s pass. It checks them in by itself.</p> : <Notice tone="problem" className="max-w-sm text-left">{CAMERA_HELP[camera]}</Notice>}
            <Button look="primary" large busy={camera === "starting"} onClick={() => { unlockSound(); void startCamera(); }}>{camera === "off" || camera === "starting" ? "Start scanning" : "Try again"}</Button>
          </div>
        )}
        {mode === "scan" && camera === "on" && (
          <>
            <div aria-hidden className="pointer-events-none absolute left-1/2 top-[45%] aspect-square w-[min(72vw,20rem)] -translate-x-1/2 -translate-y-1/2 rounded-sm border-2 border-white shadow-[0_0_0_100vmax_rgb(5_8_13/0.55)]" />
            <p className="absolute inset-x-4 top-4 text-center" aria-live="polite">
              <span className="inline-block max-w-full truncate rounded-xs bg-panel px-3 py-2 text-data">
                {checking ? "Checking..." : last ? <span className="flex items-center gap-2"><Check aria-hidden className="size-4 shrink-0 text-go" /><span className="truncate">Last in: {last.name}</span></span> : "Hold the pass inside the square"}
              </span>
            </p>
          </>
        )}
        {mode === "search" && <Search busy={checking} onMark={(p) => send(p.id, { participantId: p.id })} refresh={outcome === null} />}
      </main>

      <footer className="z-10 flex items-center justify-between gap-3 border-t border-hairline bg-panel px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3">
        <Segmented large label="How to check in" value={mode} onChange={setMode} options={[{ value: "scan", label: "Scan" }, { value: "search", label: "Manual Search" }]} />
        <button type="button" onClick={() => { unlockSound(); setRegistering(true); }} aria-label="Spot Registration" title="Spot Registration"
          className="flex min-h-12 shrink-0 items-center gap-2 rounded-xs bg-signal px-4 font-mono text-data font-bold text-signal-ink"><UserPlus aria-hidden className="size-5" /><span className="max-sm:hidden">Spot Registration</span></button>
      </footer>

      <Modal open={registering} onClose={() => setRegistering(false)} title="Spot Registration">
        <WalkIn attempts={attempts} onResult={(r) => { setRegistering(false); show(r); }} onMark={(id) => { setRegistering(false); void send(id, { participantId: id }); }} />
      </Modal>
      {outcome && <OutcomeScreen outcome={outcome} onDone={done} />}
    </div>
  );
}

function Search({ onMark, busy, refresh }: { onMark: (p: SearchRow) => void; busy: boolean; refresh: boolean }) {
  const [q, setQ] = useState("");
  const [found, setFound] = useState<{ q: string; people: SearchRow[] }>();
  const [problem, setProblem] = useState("");
  const wanted = q.trim();
  useEffect(() => {
    if (wanted.length < 2 || !refresh) return;
    let old = false;
    const timer = setTimeout(async () => {
      try {
        const { people } = await call<{ people: SearchRow[] }>(`/api/scan/search?${new URLSearchParams({ q: wanted })}`, { timeout: REPLY_MS });
        if (!old) { setFound({ q: wanted, people }); setProblem(""); }
      } catch (e) {
        if (!old) setProblem(messageOf(e));
      }
    }, 250);
    return () => { old = true; clearTimeout(timer); };
  }, [wanted, refresh]);

  return (
    <div className="absolute inset-0 flex flex-col bg-void">
      <div className="border-b border-hairline p-4"><Field label="Registration number, name or email" type="search" autoFocus autoCapitalize="off" autoCorrect="off" spellCheck={false} value={q} onChange={(e) => setQ(e.target.value)} /></div>
      <div className="min-h-0 flex-1 overflow-y-auto" aria-live="polite">
        {problem && <Notice tone="problem" className="m-4">{problem}</Notice>}
        {wanted.length < 2 ? <Empty title="Find someone whose pass won't scan.">Type at least two characters.</Empty>
          : found?.q === wanted && !found.people.length ? <Empty title="Nobody matches.">Check the spelling. If they never registered, use Spot Registration.</Empty>
          : found && (
            <ul className="divide-y divide-hairline">
              {found.people.map((p) => (
                <li key={p.id} className="flex items-center gap-4 px-4 py-3">
                  <div className="min-w-0 flex-1"><p className="break-words font-medium">{p.name}</p><p className="font-mono text-data">{p.regNumber}</p><p className="truncate text-data text-haze">{p.email}</p></div>
                  {p.checkedInAt ? <span className="flex shrink-0 items-center gap-1 text-data text-haze"><Check aria-hidden className="size-4" /> In at {showTime(p.checkedInAt)}</span>
                    : <Button large className="shrink-0 !px-4" disabled={busy} onClick={() => onMark(p)} aria-label={`Mark present: ${p.name}`}>Mark present</Button>}
                </li>
              ))}
            </ul>
          )}
      </div>
    </div>
  );
}

function WalkIn({ attempts, onResult, onMark }: { attempts: Attempts; onResult: (r: CheckInResult) => void; onMark: (id: string) => void }) {
  const [person, setPerson] = useState({ name: "", regNumber: "", email: "" });
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const [exists, setExists] = useState<Extract<WalkInResult, { result: "EXISTS" }>>();
  const field = (key: keyof typeof person) => ({ value: person[key], required: true, onChange: (e: React.ChangeEvent<HTMLInputElement>) => { setPerson({ ...person, [key]: e.target.value }); setExists(undefined); } });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setProblem("");
    const key = `walk-in:${person.regNumber.replace(/\s/g, "").toUpperCase()}`;
    try {
      const r = await call<WalkInResult>("/api/scan/walk-in", { method: "POST", body: { person, requestId: attempts.idFor(key) }, timeout: REPLY_MS });
      attempts.settled(key);
      if (r.result === "EXISTS") setExists(r);
      else if (r.result === "NO_ACTIVE_ROUND") setProblem("There's no active round, so nothing was saved. Ask an admin to start one, then try again.");
      else return onResult(r);
    } catch (x) {
      setProblem(x instanceof Problem && x.status === 0 ? "There was no reply, so this may not be saved. Check your internet connection and press the button again." : messageOf(x));
    }
    setBusy(false);
  }

  if (exists) {
    return (
      <div className="space-y-6">
        <p><strong>{exists.name}</strong> ({exists.regNumber}) is already registered. If this is them, mark them present instead.</p>
        <div className="flex flex-wrap gap-2"><Button look="primary" large onClick={() => onMark(exists.participantId)}>Mark present</Button><Button look="quiet" large onClick={() => setExists(undefined)}>Go back</Button></div>
      </div>
    );
  }
  return (
    <form onSubmit={submit} className="space-y-4">
      <p className="text-haze">They&apos;ll be checked in now, and their pass will be emailed to them.</p>
      <Field label="Name" autoComplete="off" autoCapitalize="words" maxLength={120} {...field("name")} />
      <Field label="Registration number" autoComplete="off" autoCapitalize="characters" autoCorrect="off" spellCheck={false} maxLength={40} {...field("regNumber")} />
      <Field label="Email" type="email" inputMode="email" autoComplete="off" autoCapitalize="off" {...field("email")} />
      {problem && <Notice tone="problem">{problem}</Notice>}
      <Button type="submit" look="primary" large busy={busy} className="w-full">Register and check in</Button>
    </form>
  );
}
