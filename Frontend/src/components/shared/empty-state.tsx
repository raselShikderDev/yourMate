import { CircleAlert, PackageOpen } from "lucide-react";
import type { ReactNode } from "react";

export const actionClass =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground transition hover:-translate-y-px hover:bg-primary-hover active:translate-y-0 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-60";

export const outlineActionClass =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-border bg-card px-4 text-sm font-semibold text-card-foreground transition hover:-translate-y-px hover:border-ring hover:bg-accent hover:text-accent-foreground active:translate-y-0 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-60";

export function EmptyState({
  title,
  description,
  action,
  variant = "empty",
}: {
  title: string;
  description: string;
  action: ReactNode;
  variant?: "empty" | "error";
}) {
  const Icon = variant === "error" ? CircleAlert : PackageOpen;
  return (
    <div className="grid justify-items-center rounded-2xl border border-border bg-card px-5 py-10 text-center sm:py-14">
      <span className="mb-4 grid size-11 place-items-center rounded-full bg-accent text-accent-foreground">
        <Icon size={21} aria-hidden="true" />
      </span>
      <h2 className="text-base font-semibold">{title}</h2>
      <p className="mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground" role={variant === "error" ? "alert" : undefined}>
        {description}
      </p>
      <div className="mt-5">{action}</div>
    </div>
  );
}