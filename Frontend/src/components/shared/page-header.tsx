import type { ReactNode } from "react";

export function PageHeader({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow: string;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <header className="mb-7 flex flex-wrap items-end justify-between gap-4 sm:mb-9">
      <div>
        <p className="mb-2 text-xs font-semibold tracking-[0.18em] text-accent-foreground uppercase">
          {eyebrow}
        </p>
        <h1 className="font-display text-4xl leading-none tracking-tight sm:text-6xl">{title}</h1>
        {description && <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted-foreground">{description}</p>}
      </div>
      {action}
    </header>
  );
}