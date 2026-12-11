"use client";

import { useEffect, useState } from "react";
import { outlineActionClass } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Skeleton } from "@/components/shared/skeletons";
import { getSalesReport, type SalesReport } from "@/features/reporting/api";
import { formatMoney } from "@/lib/money";

const RANGES = [
  { days: 7, label: "7 days" },
  { days: 30, label: "30 days" },
  { days: 90, label: "90 days" },
];

export default function AdminReportsPage() {
  const [days, setDays] = useState(30);
  const [report, setReport] = useState<SalesReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    getSalesReport(days)
      .then((data) => { if (active) setReport(data); })
      .catch(() => { if (active) setError("Couldn't load the report."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [days]);

  return (
    <>
      <PageHeader
        eyebrow="yourMate / insights"
        title="Reports"
        description="Sales, revenue, and stock signals over a trailing window."
        action={
          <div className="flex gap-2" role="group" aria-label="Report range">
            {RANGES.map((range) => (
              <button
                key={range.days}
                type="button"
                aria-pressed={days === range.days}
                className={days === range.days
                  ? "inline-flex min-h-11 items-center rounded-full bg-accent px-4 text-sm font-semibold text-accent-foreground"
                  : outlineActionClass}
                onClick={() => setDays(range.days)}
              >
                {range.label}
              </button>
            ))}
          </div>
        }
      />

      {error && <p role="alert" className="mb-4 text-sm text-destructive">{error}</p>}

      {loading && !report ? (
        <div role="status" className="space-y-3">
          <span className="sr-only">Loading report</span>
          <Skeleton className="h-24" />
          <Skeleton className="h-48" />
        </div>
      ) : report ? (
        <>
          <section aria-label="Summary" className="mb-6 grid gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-border bg-card p-5">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Revenue</p>
              <p className="mt-2 font-display text-3xl tabular-nums">{formatMoney(report.revenueCents)}</p>
            </div>
            <div className="rounded-2xl border border-border bg-card p-5">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Orders</p>
              <p className="mt-2 font-display text-3xl tabular-nums">{report.orders}</p>
            </div>
            <div className="rounded-2xl border border-border bg-card p-5">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Avg order</p>
              <p className="mt-2 font-display text-3xl tabular-nums">{formatMoney(report.averageOrderCents)}</p>
            </div>
          </section>

          <div className="grid gap-6 lg:grid-cols-2">
            <section aria-labelledby="top-products" className="rounded-2xl border border-border bg-card p-5">
              <h2 id="top-products" className="mb-4 text-base font-semibold">Top products</h2>
              {report.topProducts.length === 0 ? (
                <p className="text-sm text-muted-foreground">No sales in this window.</p>
              ) : (
                <ul className="space-y-2">
                  {report.topProducts.map((product) => (
                    <li key={product.sku} className="flex items-center justify-between gap-3 rounded-xl border border-border bg-background p-3 text-sm">
                      <div className="min-w-0">
                        <p className="truncate font-semibold">{product.name}</p>
                        <p className="font-mono text-xs text-muted-foreground">{product.sku}</p>
                      </div>
                      <div className="text-right">
                        <p className="font-semibold tabular-nums">{formatMoney(product.revenueCents)}</p>
                        <p className="text-xs text-muted-foreground">{product.units} sold</p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section aria-labelledby="low-stock" className="rounded-2xl border border-border bg-card p-5">
              <h2 id="low-stock" className="mb-4 text-base font-semibold">Low stock</h2>
              {report.lowStock.length === 0 ? (
                <p className="text-sm text-muted-foreground">All variants are well stocked.</p>
              ) : (
                <ul className="space-y-2">
                  {report.lowStock.map((item) => (
                    <li key={item.sku} className="flex items-center justify-between gap-3 rounded-xl border border-border bg-background p-3 text-sm">
                      <div className="min-w-0">
                        <p className="truncate font-semibold">{item.name}</p>
                        <p className="font-mono text-xs text-muted-foreground">{item.sku}</p>
                      </div>
                      <span className="font-semibold tabular-nums text-destructive">{item.onHand} left</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          <p className="mt-6 text-xs text-muted-foreground">
            Window: last {report.days} days. Revenue counts confirmed-through-completed orders.
          </p>
        </>
      ) : null}
    </>
  );
}
