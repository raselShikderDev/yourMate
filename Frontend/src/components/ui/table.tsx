import type { HTMLAttributes, TdHTMLAttributes, ThHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

/**
 * Responsive table. On small screens (< md) the table falls back to a stacked
 * "card" layout via the `data-mobile-label` attribute on cells: each row becomes
 * a card and each cell shows its label above its value. Put a short label in
 * `data-mobile-label` on each `<Td>` to enable this; omit it to hide the cell on
 * mobile (or use `data-mobile-hide`).
 */
export function Table({ className, ...props }: HTMLAttributes<HTMLTableElement>) {
  return (
    <div className="w-full overflow-hidden rounded-lg border border-border bg-card">
      <table className={cn("w-full caption-bottom text-sm", className)} {...props} />
    </div>
  );
}

export function TableHeader({ className, ...props }: HTMLAttributes<HTMLTableSectionElement>) {
  return <thead className={cn("[&_tr]:border-b [&_tr]:border-border", className)} {...props} />;
}

export function TableBody({ className, ...props }: HTMLAttributes<HTMLTableSectionElement>) {
  return <tbody className={cn("[&_tr:last-child]:border-0", className)} {...props} />;
}

export function TableRow({ className, ...props }: HTMLAttributes<HTMLTableRowElement>) {
  return (
    <tr
      className={cn(
        "border-b border-border transition-colors last:border-0 hover:bg-accent/40",
        "md:grid md:grid-cols-[repeat(var(--cols,1),minmax(0,1fr))]",
        className,
      )}
      {...props}
    />
  );
}

export function TableHead({ className, ...props }: ThHTMLAttributes<HTMLTableCellElement>) {
  return (
    <th
      className={cn(
        "h-10 px-4 text-left align-middle text-xs font-semibold text-muted-foreground",
        className,
      )}
      {...props}
    />
  );
}

export function TableCell({ className, ...props }: TdHTMLAttributes<HTMLTableCellElement>) {
  return (
    <td
      className={cn(
        "px-4 py-3 align-middle",
        "[data-mobile-hide]:hidden md:[data-mobile-hide]:table-cell",
        "[&[data-mobile-label]]:block md:[&[data-mobile-label]]:table-cell",
        "[&[data-mobile-label]]:before:block [&[data-mobile-label]]:before:text-xs [&[data-mobile-label]]:before:font-semibold [&[data-mobile-label]]:before:text-muted-foreground [&[data-mobile-label]]:before:content-[attr(data-mobile-label)] md:[&[data-mobile-label]]:before:content-none",
        className,
      )}
      {...props}
    />
  );
}
