"use client";

import { CircleAlert, Info, X } from "lucide-react";
import { type ComponentProps, type ReactNode, useEffect, useId, useRef } from "react";
import { buttonClass, cx, type LOOKS } from "./button-class";

type ButtonProps = ComponentProps<"button"> & { look?: keyof typeof LOOKS; large?: boolean; busy?: boolean };

export function Button({ look = "secondary", large, busy, disabled, className, children, ...rest }: ButtonProps) {
  const off = disabled || busy;
  return (
    <button
      type="button" disabled={off} aria-busy={busy || undefined}
      className={cx(buttonClass(look, large), off && "!cursor-not-allowed !border-hairline !bg-transparent !text-haze", className)} {...rest}
    >
      {busy ? "Working..." : children}
    </button>
  );
}

const CONTROL = "w-full rounded-xs border border-control bg-void px-3 text-base text-frost disabled:border-hairline disabled:text-haze aria-invalid:border-alert";

export function Field({ label, hint, error, ...rest }: ComponentProps<"input"> & { label: string; hint?: ReactNode; error?: string }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-data font-medium">{label}</label>
      <input id={id} className={cx(CONTROL, "h-12 md:h-10")} aria-invalid={error ? true : undefined} aria-describedby={hint || error ? `${id}-note` : undefined} {...rest} />
      {(error || hint) && <p id={`${id}-note`} className={cx("mt-1 text-data", error ? "text-alert" : "text-haze")}>{error || hint}</p>}
    </div>
  );
}

export function TextArea({ label, hint, ...rest }: ComponentProps<"textarea"> & { label: string; hint?: ReactNode }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-data font-medium">{label}</label>
      <textarea id={id} rows={3} className={cx(CONTROL, "py-2")} aria-describedby={hint ? `${id}-note` : undefined} {...rest} />
      {hint && <p id={`${id}-note`} className="mt-1 text-data text-haze">{hint}</p>}
    </div>
  );
}

export function Select({ label, hideLabel, children, ...rest }: ComponentProps<"select"> & { label: string; hideLabel?: boolean }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className={hideLabel ? "sr-only" : "mb-1 block text-data font-medium"}>{label}</label>
      <select id={id} className={cx(CONTROL, "h-12 md:h-10")} {...rest}>{children}</select>
    </div>
  );
}

export function Check({ children, note, ...rest }: ComponentProps<"input"> & { note?: string }) {
  return (
    <label className="flex gap-3 py-2">
      <input type="checkbox" className="mt-1 size-4 shrink-0" {...rest} />
      <span>{children}{note && <span className="block text-data text-haze">{note}</span>}</span>
    </label>
  );
}

/** Joined boxes for choosing one of a few views or filters. */
export function Segmented<T extends string>({ label, options, value, onChange, large }: { label: string; options: { value: T; label: string }[]; value: T; onChange: (v: T) => void; large?: boolean }) {
  return (
    <div role="group" aria-label={label} className="inline-flex max-w-full overflow-x-auto rounded-xs border border-control bg-panel">
      {options.map((o) => (
        <button
          key={o.value} type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)}
          className={cx("flex-1 whitespace-nowrap px-4 font-mono text-data font-bold -outline-offset-2 transition-colors duration-150", large ? "min-h-12" : "min-h-10", o.value === value ? "bg-signal text-signal-ink" : "text-frost hover:bg-active")}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Panel({ title, action, children, className }: { title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cx("rounded-sm border border-hairline bg-panel", className)}>
      {title && (
        <div className="flex min-h-14 flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-hairline px-4 py-2 md:px-6">
          <h2>{title}</h2>{action}
        </div>
      )}
      {children}
    </section>
  );
}

export function PageTitle({ children, note, action }: { children: ReactNode; note?: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div><h1>{children}</h1>{note && <p className="mt-1 max-w-[65ch] text-haze">{note}</p>}</div>
      {action && <div className="flex flex-wrap gap-2">{action}</div>}
    </div>
  );
}

/** A message in the page. Problems are announced to screen readers straight away. */
export function Notice({ tone = "info", children, className }: { tone?: "info" | "problem" | "waiting"; children: ReactNode; className?: string }) {
  const Icon = tone === "info" ? Info : CircleAlert;
  return (
    <div role={tone === "problem" ? "alert" : "status"} className={cx("flex gap-3 rounded-sm border bg-raised px-4 py-3", { info: "border-control", problem: "border-alert", waiting: "border-amber" }[tone], className)}>
      <Icon aria-hidden className={cx("mt-0.5 size-5 shrink-0", { info: "text-signal", problem: "text-alert", waiting: "text-amber" }[tone])} />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return <div className="px-6 py-12 text-center"><p className="font-medium">{title}</p>{children && <div className="mx-auto mt-1 max-w-[48ch] text-haze">{children}</div>}</div>;
}

export function Loading({ rows = 4 }: { rows?: number }) {
  return (
    <div role="status" className="space-y-3 p-6">
      <span className="sr-only">Loading</span>
      {Array.from({ length: rows }, (_, i) => <div key={i} className="h-5 animate-pulse rounded-xs bg-active" style={{ width: `${90 - ((i * 17) % 40)}%` }} />)}
    </div>
  );
}

const CHIPS: Record<string, [string, string]> = {
  PENDING: ["Pending", "border-amber text-amber"], QUEUED: ["Queued", "border-amber text-amber"], SENT: ["Sent", "border-signal text-signal"], FAILED: ["Failed", "border-alert text-alert"],
  OPEN: ["Open", "border-amber text-amber"], IN_PROGRESS: ["In progress", "border-signal text-signal"], RESOLVED: ["Resolved", "border-control text-haze"],
};
export function Chip({ status }: { status: string }) {
  const [label, look] = CHIPS[status] ?? [status, "border-control text-haze"];
  return <span className={cx("inline-block whitespace-nowrap rounded-xs border px-2 py-0.5 font-mono text-label", look)}>{label}</span>;
}

export function LiveDot() {
  return <span aria-hidden className="inline-block size-2 shrink-0 rounded-full bg-signal shadow-[0_0_8px_rgba(96,165,250,0.9)]" />;
}

/** Uses the browser's own dialog, which traps focus, closes on Escape and gives focus back. */
export function Modal({ open, onClose, title, children, locked }: { open: boolean; onClose: () => void; title: string; children: ReactNode; locked?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const dialog = ref.current;
    if (open && !dialog?.open) dialog?.showModal();
    if (!open && dialog?.open) dialog.close();
  }, [open]);
  return (
    <dialog
      ref={ref} aria-labelledby={id} onClose={onClose} onCancel={(e) => { if (locked) e.preventDefault(); }}
      className="max-h-[90dvh] w-[min(32rem,calc(100vw-2rem))] overflow-y-auto rounded-sm border border-control bg-panel text-frost"
    >
      {open && (
        <>
          <div className="flex items-center justify-between gap-4 border-b border-hairline py-2 pl-6 pr-2">
            <h2 id={id}>{title}</h2>
            <button type="button" onClick={onClose} disabled={locked} aria-label="Close" className="grid size-12 place-items-center rounded-xs text-haze hover:bg-active hover:text-frost"><X aria-hidden className="size-5" /></button>
          </div>
          <div className="p-6">{children}</div>
        </>
      )}
    </dialog>
  );
}

export function Pager({ page, pageSize, total, onPage }: { page: number; pageSize: number; total: number; onPage: (p: number) => void }) {
  if (total <= pageSize) return null;
  const pages = Math.ceil(total / pageSize);
  return (
    <nav aria-label="Pages" className="flex items-center justify-between gap-4 border-t border-hairline px-4 py-2 md:px-6">
      <Button look="quiet" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</Button>
      <span className="font-mono text-data text-haze">Page {page} of {pages}</span>
      <Button look="quiet" disabled={page >= pages} onClick={() => onPage(page + 1)}>Next</Button>
    </nav>
  );
}

export const cellClass = "px-4 py-3 text-left align-top first:pl-4 md:first:pl-6 md:last:pr-6";
export const headClass = "px-4 py-2 text-left font-mono text-label font-normal text-haze first:pl-4 md:first:pl-6 md:last:pr-6";
