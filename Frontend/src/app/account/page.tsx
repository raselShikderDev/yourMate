"use client";

import { ArrowRight, Package, UserRound } from "lucide-react";
import Link from "next/link";
import { useEffect } from "react";
import { EmptyState, actionClass, outlineActionClass } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Skeleton } from "@/components/shared/skeletons";
import { loadOrders } from "@/features/orders/slice";
import { formatMoney } from "@/lib/money";
import { useAppDispatch, useAppSelector } from "@/store/hooks";

export default function AccountPage() {
  const dispatch = useAppDispatch();
  const user = useAppSelector((state) => state.auth.data);
  const orders = useAppSelector((state) => state.orders.list);

  useEffect(() => {
    if (orders.status === "idle") void dispatch(loadOrders({ page: 1, pageSize: 3 }));
  }, [dispatch, orders.status]);

  return (
    <>
      <PageHeader
        eyebrow="Your account"
        title={`Hello, ${user?.firstName ?? "there"}.`}
        description="Your details and recent purchases, together in one place."
      />

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        <section className="rounded-2xl border border-border bg-card p-5 shadow-[var(--shadow)] sm:p-6">
          <div className="mb-4 grid size-10 place-items-center rounded-xl bg-accent text-accent-foreground">
            <UserRound size={19} aria-hidden="true" />
          </div>
          <h2 className="text-base font-semibold">Profile</h2>
          <p className="mt-3 font-medium">{user?.firstName} {user?.lastName}</p>
          <p className="mt-1 break-all text-sm text-muted-foreground">{user?.email}</p>
          <p className="mt-5 text-xs text-muted-foreground">
            Profile editing is not available in this build.
          </p>
        </section>

        <section className="rounded-2xl border border-border bg-card p-5 shadow-[var(--shadow)] sm:p-6">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold tracking-widest text-accent-foreground uppercase">Activity</p>
              <h2 className="mt-1 font-display text-2xl">Recent orders</h2>
            </div>
            <Package size={22} className="text-accent-foreground" aria-hidden="true" />
          </div>

          {orders.status === "loading" && !orders.data ? (
            <div role="status" aria-label="Loading recent orders" className="space-y-3">
              <Skeleton className="h-16" />
              <Skeleton className="h-16" />
            </div>
          ) : orders.status === "failed" && !orders.data ? (
            <EmptyState
              variant="error"
              title="Orders unavailable"
              description={orders.error?.detail ?? "Try loading your orders again."}
              action={<button type="button" className={actionClass} onClick={() => void dispatch(loadOrders({ page: 1, pageSize: 3 }))}>Retry</button>}
            />
          ) : orders.data?.items.length ? (
            <>
              <ul className="divide-y divide-border">
                {orders.data.items.slice(0, 3).map((order) => (
                  <li key={order.id}>
                    <Link
                      href={`/account/orders/${encodeURIComponent(order.orderNumber)}`}
                      className="flex min-h-16 items-center justify-between gap-3 py-3 hover:text-accent-foreground"
                    >
                      <span>
                        <strong className="block text-sm">{order.orderNumber}</strong>
                        <span className="text-xs text-muted-foreground">{order.status} · {new Date(order.createdAt).toLocaleDateString("en-US")}</span>
                      </span>
                      <span className="text-sm font-semibold tabular-nums">{formatMoney(order.totalCents)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
              <Link href="/account/orders" className={`${outlineActionClass} mt-5`}>
                All orders <ArrowRight size={16} className="ml-2" aria-hidden="true" />
              </Link>
            </>
          ) : (
            <EmptyState
              title="No orders yet"
              description="When you place an order, you’ll find it here."
              action={<Link href="/products" className={actionClass}>Browse products</Link>}
            />
          )}
        </section>
      </div>
    </>
  );
}