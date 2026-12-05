import type { ReactNode } from "react";

type Tone = "neutral" | "accent" | "positive" | "warning" | "negative";

const tones: Record<Tone, string> = {
  neutral: "border-border bg-card text-card-foreground",
  accent: "border-transparent bg-accent text-accent-foreground",
  positive: "border-transparent bg-emerald-100 text-emerald-900",
  warning: "border-transparent bg-amber-100 text-amber-950",
  negative: "border-transparent bg-rose-100 text-rose-900",
};

export function StatusBadge({ children, tone = "neutral" }: { children: ReactNode; tone?: Tone }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${tones[tone]}`}>
      <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />
      {children}
    </span>
  );
}