"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { EmptyState, actionClass, outlineActionClass } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Skeleton } from "@/components/shared/skeletons";
import { StatusBadge } from "@/components/shared/status-badge";
import { loadOrders } from "@/features/orders/slice";
import { formatMoney } from "@/lib/money";
import { useAppDispatch, useAppSelector } from "@/store/hooks";

const PAGE_SIZE = 10;

export default function OrdersPage() {
  const dispatch = useAppDispatch();
  const [page, setPage] = useState(1);
  const { data, status, error } = useAppSelector((state) => state.orders.list);

  useEffect(() => {
    void dispatch(loadOrders({ page, pageSize: PAGE_SIZE }));
  }, [dispatch, page]);

  const showingPage = data?.page === page && data.pageSize === PAGE_SIZE;
  const loading = status === "loading" || (status === "idle" && !showingPage);
  const visible = showingPage ? data : null;
  const pages = visible ? Math.ceil(visible.total / PAGE_SIZE) : 0;

  return (
    <>
      <PageHeader
        eyebrow="Your purchases"
        title="Order history"
        description="Track each purchase from placement through delivery."
      />

      {loading ? (
        <div role="status" aria-label="Loading orders" className="space-y-3">
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
        </div>
      ) : status === "failed" ? (
        <EmptyState
          variant="error"
          title="Couldn’t load your orders"
          description={error?.detail ?? "Please try again."}
          action={<button type="button" className={actionClass} onClick={() => void dispatch(loadOrders({ page, pageSize: PAGE_SIZE }))}>Retry</button>}
        />
      ) : !visible?.items.length ? (
        <EmptyState
          title="No orders on this page"
          description={page > 1 ? "Go back to the first page to see your purchases." : "Your first order will appear here."}
          action={page > 1
            ? <button type="button" className={actionClass} onClick={() => setPage(1)}>First page</button>
            : <Link href="/products" className={actionClass}>Explore products</Link>}
        />
      ) : (
        <>
          <p className="mb-4 text-sm text-muted-foreground">
            {visible.total} {visible.total === 1 ? "order" : "orders"} · Page {page} of {pages}
          </p>
          <ul className="grid gap-3">
            {visible.items.map((order) => (
              <li key={order.id}>
                <Link
                  href={`/account/orders/${encodeURIComponent(order.orderNumber)}`}
                  className="flex min-h-24 flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-card p-4 text-card-foreground transition hover:-translate-y-0.5 hover:shadow-[var(--shadow)]"
                >
                  <span className="min-w-0">
                    <strong className="block">{order.orderNumber}</strong>
                    <span className="mt-1 block text-xs text-muted-foreground">
                      {new Date(order.createdAt).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" })}
                    </span>
                    <span className="mt-2 inline-block">
                      <StatusBadge tone={order.status === "cancelled" ? "negative" : order.status === "completed" ? "positive" : "accent"}>
                        {order.status}
                      </StatusBadge>
                    </span>
                  </span>
                  <span className="flex items-center gap-3">
                    <strong className="tabular-nums">{formatMoney(order.totalCents)}</strong>
                    <ArrowRight size={17} aria-hidden="true" />
                  </span>
                </Link>
              </li>
            ))}
          </ul>

          {pages > 1 && (
            <nav aria-label="Order pages" className="mt-6 flex items-center justify-between gap-3">
              <button type="button" className={outlineActionClass} disabled={page <= 1} onClick={() => setPage((current) => current - 1)}>Previous</button>
              <span className="text-sm text-muted-foreground">{page} / {pages}</span>
              <button type="button" className={outlineActionClass} disabled={page >= pages} onClick={() => setPage((current) => current + 1)}>Next</button>
            </nav>
          )}
        </>
      )}
    </>
  );
}