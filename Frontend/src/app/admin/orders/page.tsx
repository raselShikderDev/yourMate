"use client";

import { ArrowRight, Search } from "lucide-react";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { EmptyState, outlineActionClass } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Skeleton } from "@/components/shared/skeletons";
import { StatusBadge } from "@/components/shared/status-badge";
import { loadStaffOrders } from "@/features/admin/slice";
import type { StaffOrderQuery } from "@/features/admin/types";
import type { OrderSummaryDto } from "@/features/orders/types";
import { ORDER_STATUSES, type OrderStatusValue } from "@/lib/order-state";
import { formatMoney } from "@/lib/money";
import { useAppDispatch, useAppSelector } from "@/store/hooks";

const statusTone = {
  pending: "warning",
  confirmed: "accent",
  processing: "accent",
  shipped: "accent",
  delivered: "positive",
  completed: "positive",
  cancelled: "negative",
} as const;

function readableStatus(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function OrderRow({ order }: { order: OrderSummaryDto }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-4 border-b border-border px-4 py-4 last:border-b-0 sm:px-5">
      <div className="min-w-0">
        <Link
          href={`/admin/orders/${encodeURIComponent(order.orderNumber)}`}
          className="inline-flex min-h-9 items-center gap-1 text-sm font-semibold hover:text-accent-foreground hover:underline"
        >
          {order.orderNumber}
          <ArrowRight size={15} aria-hidden="true" />
        </Link>
        <p className="text-xs text-muted-foreground">
          {new Intl.DateTimeFormat("en-US", { dateStyle: "medium" }).format(
            new Date(order.createdAt),
          )}
          {" · "}
          {order.shippingMethod === "express" ? "Express" : "Standard"}
        </p>
      </div>
      <div className="flex items-center gap-3">
        <StatusBadge tone={statusTone[order.status]}>
          {readableStatus(order.status)}
        </StatusBadge>
        <span className="min-w-20 text-right text-sm font-semibold tabular-nums">
          {formatMoney(order.totalCents)}
        </span>
      </div>
    </li>
  );
}

export default function AdminOrdersPage() {
  const dispatch = useAppDispatch();
  const { data, status, error } = useAppSelector((state) => state.adminOrders.list);
  const [query, setQuery] = useState<StaffOrderQuery>({ page: 1 });
  const [search, setSearch] = useState("");

  useEffect(() => {
    void dispatch(loadStaffOrders(query));
  }, [dispatch, query]);

  function applySearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setQuery((previous) => ({ ...previous, q: search.trim() || undefined, page: 1 }));
  }

  const page = data?.page ?? query.page ?? 1;
  const pageCount = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  return (
    <>
      <PageHeader
        eyebrow="yourMate / staff"
        title="Orders"
        description="Find an order, check its progress, and move it to its next legal status."
      />

      <div className="mb-5 grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
        <form onSubmit={applySearch} role="search" className="flex min-w-0 gap-2">
          <label htmlFor="admin-order-search" className="sr-only">
            Search order number or email
          </label>
          <div className="relative min-w-0 flex-1">
            <Search
              size={17}
              aria-hidden="true"
              className="absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground"
            />
            <input
              id="admin-order-search"
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Order number or email"
              className="min-h-11 w-full rounded-xl border border-border bg-card pr-3 pl-10 text-sm text-card-foreground"
            />
          </div>
          <button type="submit" className={outlineActionClass}>
            Search
          </button>
        </form>

        <div>
          <label htmlFor="admin-order-status" className="sr-only">
            Filter orders by status
          </label>
          <select
            id="admin-order-status"
            value={query.status ?? ""}
            onChange={(event) => {
              const value = event.target.value;
              setQuery((previous) => ({
                ...previous,
                status: value ? (value as OrderStatusValue) : undefined,
                page: 1,
              }));
            }}
            className="min-h-11 w-full rounded-xl border border-border bg-card px-3 text-sm font-semibold text-card-foreground sm:w-44"
          >
            <option value="">All statuses</option>
            {ORDER_STATUSES.map((value) => (
              <option key={value} value={value}>
                {readableStatus(value)}
              </option>
            ))}
          </select>
        </div>
      </div>

      {status === "loading" && !data ? (
        <div role="status" className="space-y-2">
          <span className="sr-only">Loading orders</span>
          {Array.from({ length: 5 }, (_, index) => (
            <Skeleton key={index} className="h-20" />
          ))}
        </div>
      ) : status === "failed" ? (
        <EmptyState
          variant="error"
          title="Couldn’t load orders"
          description={error?.detail ?? "Please try again."}
          action={
            <button
              type="button"
              className={outlineActionClass}
              onClick={() => void dispatch(loadStaffOrders(query))}
            >
              Retry
            </button>
          }
        />
      ) : data?.items.length === 0 ? (
        <EmptyState
          title="No matching orders"
          description="Try a different status or clear the search to see all orders."
          action={
            <button
              type="button"
              className={outlineActionClass}
              onClick={() => {
                setSearch("");
                setQuery({ page: 1 });
              }}
            >
              Clear filters
            </button>
          }
        />
      ) : data ? (
        <>
          <section
            aria-label="Staff orders"
            aria-busy={status === "loading"}
            className="overflow-hidden rounded-2xl border border-border bg-card text-card-foreground"
          >
            <div className="flex items-center justify-between border-b border-border px-4 py-3 text-xs font-semibold text-muted-foreground sm:px-5">
              <span>{data.total} {data.total === 1 ? "order" : "orders"}</span>
              <span>Newest first</span>
            </div>
            <ul>
              {data.items.map((order) => <OrderRow key={order.id} order={order} />)}
            </ul>
          </section>

          <nav aria-label="Order pages" className="mt-5 flex items-center justify-between gap-3">
            <button
              type="button"
              className={outlineActionClass}
              disabled={page <= 1 || status === "loading"}
              onClick={() => setQuery((previous) => ({ ...previous, page: page - 1 }))}
            >
              Previous
            </button>
            <span className="text-sm text-muted-foreground">
              Page {page} of {pageCount}
            </span>
            <button
              type="button"
              className={outlineActionClass}
              disabled={page >= pageCount || status === "loading"}
              onClick={() => setQuery((previous) => ({ ...previous, page: page + 1 }))}
            >
              Next
            </button>
          </nav>
        </>
      ) : null}
    </>
  );
}