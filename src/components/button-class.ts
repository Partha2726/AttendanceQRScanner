/** Kept apart from ui.tsx because pages rendered on the server use it for links too. */
export const cx = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(" ");

export const LOOKS = {
  primary: "bg-signal text-signal-ink border-signal hover:bg-[#7db6fb] active:bg-[#4c94ee]",
  secondary: "bg-panel text-signal border-control hover:bg-active active:bg-raised",
  danger: "bg-panel text-alert border-alert hover:bg-active active:bg-raised",
  quiet: "bg-transparent text-signal border-transparent hover:bg-active active:bg-raised",
};

export const buttonClass = (look: keyof typeof LOOKS = "secondary", large = false) =>
  cx("inline-flex items-center justify-center gap-2 rounded-xs border font-mono font-bold text-data transition-colors duration-150", large ? "min-h-12 px-6" : "min-h-10 px-4", LOOKS[look]);
