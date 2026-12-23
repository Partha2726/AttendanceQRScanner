"use client";

import { FileUp } from "lucide-react";
import { useRef, useState } from "react";
import { Button, Notice } from "@/components/ui";
import { call, messageOf } from "@/lib/client/call";
import { count } from "@/lib/client/format";
import { type ParsedFile, parseParticipants } from "@/lib/csv/participants";

type Preview = ParsedFile & { file: string; existing: number };

/** Shows exactly what will happen before anything is saved. */
export function Importer({ onDone }: { onDone: (message: string) => Promise<void> }) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const [preview, setPreview] = useState<Preview>();
  const people = (rows: ParsedFile["rows"]) => rows.map(({ name, regNumber, email }) => ({ name, regNumber, email }));

  async function read(file?: File) {
    if (!file) return;
    setBusy(true);
    setProblem("");
    setPreview(undefined);
    try {
      if (/\.(xlsx?|ods|numbers)$/i.test(file.name)) throw new Error("This is a spreadsheet file. Open it, choose Download or Save As, pick CSV, then try again.");
      if (file.size > 4_000_000) throw new Error("This file is too big. Please keep it under 4 MB.");
      let parsed: ParsedFile;
      const bytes = await file.arrayBuffer();
      try {
        parsed = parseParticipants(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
      } catch (e) {
        if (!(e instanceof TypeError)) throw e;
        parsed = parseParticipants(new TextDecoder("windows-1252").decode(bytes)); // older Excel files
      }
      const { existing } = parsed.rows.length ? await call<{ existing: string[] }>("/api/admin/participants", { method: "POST", body: { people: people(parsed.rows), preview: true } }) : { existing: [] };
      setPreview({ ...parsed, file: file.name, existing: existing.length });
    } catch (e) {
      setProblem(e instanceof Error ? e.message : messageOf(e));
    }
    setBusy(false);
    if (input.current) input.current.value = "";
  }

  async function save() {
    setBusy(true);
    setProblem("");
    try {
      const r = await call<{ added: number; existing: number }>("/api/admin/participants", { method: "POST", body: { people: people(preview!.rows), preview: false } });
      await onDone(`${count(r.added, "participant")} added.${r.existing ? ` ${r.existing} already on the list and left unchanged.` : ""}${preview!.rejected.length ? ` ${count(preview!.rejected.length, "row")} skipped.` : ""}`);
    } catch (e) {
      setProblem(messageOf(e));
      setBusy(false);
    }
  }

  if (preview) {
    const fresh = preview.rows.length - preview.existing;
    return (
      <div className="space-y-4">
        <p className="break-all font-mono text-data text-haze">{preview.file}</p>
        <ul className="space-y-1">
          <li><strong>{count(fresh, "new participant")}</strong> will be added.</li>
          {preview.existing > 0 && <li>{preview.existing} already on the list. They&apos;ll be left as they are.</li>}
          {preview.rejected.length > 0 && <li className="text-alert">{count(preview.rejected.length, "row")} can&apos;t be used and will be skipped.</li>}
        </ul>
        {preview.rejected.length > 0 && (
          <div className="max-h-48 overflow-y-auto rounded-xs border border-hairline" tabIndex={0} role="region" aria-label="Skipped rows">
            <ul className="divide-y divide-hairline text-data">{preview.rejected.map((r) => <li key={r.line} className="px-3 py-2"><span className="font-mono text-haze">Line {r.line}</span>{r.name && ` ${r.name}`}<span className="block">{r.reason}</span></li>)}</ul>
          </div>
        )}
        {preview.sharedEmails.length > 0 && (
          <Notice tone="waiting"><p>{count(preview.sharedEmails.length, "email address", "email addresses")} used by more than one person. Each person still gets a pass, all sent to that address.</p><p className="mt-1 break-all text-data text-haze">{preview.sharedEmails.slice(0, 5).join(", ")}{preview.sharedEmails.length > 5 && ` and ${preview.sharedEmails.length - 5} more`}</p></Notice>
        )}
        {problem && <Notice tone="problem">{problem}</Notice>}
        <div className="flex flex-wrap gap-2"><Button look="primary" busy={busy} disabled={!fresh} onClick={save}>Add {count(fresh, "participant")}</Button><Button look="quiet" disabled={busy} onClick={() => setPreview(undefined)}>Choose another file</Button></div>
        <p className="text-data text-haze">Nobody is emailed until you flush the queue.</p>
      </div>
    );
  }
  return (
    <div className="space-y-4">
      <div
        onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); void read(e.dataTransfer.files[0]); }}
        className={`flex flex-col items-center gap-3 rounded-sm border border-dashed px-6 py-10 text-center transition-colors duration-150 ${over ? "border-signal bg-active" : "border-control bg-void"}`}
      >
        <FileUp aria-hidden className="size-8 text-signal" />
        <p className="font-medium">Drop a CSV file here</p>
        <input ref={input} type="file" accept=".csv,text/csv,text/plain" className="sr-only" tabIndex={-1} aria-label="CSV file" onChange={(e) => void read(e.target.files?.[0])} />
        <Button busy={busy} onClick={() => input.current?.click()}>Choose a file</Button>
      </div>
      <p className="text-data text-haze">The first row needs the headings Name, Registration Number and Email. You&apos;ll see a preview before anything is saved.</p>
      {problem && <Notice tone="problem">{problem}</Notice>}
    </div>
  );
}
