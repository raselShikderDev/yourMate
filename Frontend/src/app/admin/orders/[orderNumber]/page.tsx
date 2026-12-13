"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { outlineActionClass } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Skeleton } from "@/components/shared/skeletons";
import { StatusBadge } from "@/components/shared/status-badge";
import { ReasonModal } from "@/components/shared/confirmation-modal";
import { formatMoney } from "@/lib/money";
import { ALLOWED, type OrderStatusValue } from "@/lib/order-state";

import { loadStaffOrder, transitionOrder } from "@/features/admin/slice";
import { useAppDispatch, useAppSelector } from "@/store/hooks";

const statusTone = {
  pending: "warning",
  confirmed: "accent",
  processing: "accent",
  shipped: "accent",
  delivered: "positive",
  completed: "positive",
  cancelled: "negative",
  refunded: "negative",
} as const;

function readableStatus(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export default function AdminOrderDetailPage() {
  const dispatch = useAppDispatch();
  const params = useParams<{ orderNumber: string }>();
  const orderNumber = typeof params?.orderNumber === "string" ? params.orderNumber : "";
  const { data: order, status } = useAppSelector((state) => state.adminOrders.detail);
  const mutation = useAppSelector((state) => state.adminOrders.mutation);
  const [error, setError] = useState("");
  const [pendingTarget, setPendingTarget] = useState<OrderStatusValue | null>(null);

  useEffect(() => {
    if (orderNumber) void dispatch(loadStaffOrder(orderNumber));
  }, [dispatch, orderNumber]);

  async function moveOrder(to: OrderStatusValue, reason: string) {
    if (!orderNumber) return;
    setError("");
    try {
      await dispatch(transitionOrder({ orderNumber, to, reason })).unwrap();
    } catch (cause) {
      const detail =
        typeof cause === "object" && cause !== null && "detail" in cause
          ? String((cause as { detail: unknown }).detail)
          : "Couldn’t update the order.";
      setError(detail);
    } finally {
      setPendingTarget(null);
    }
  }

  if (status === "loading" && !order) {
    return (
      <div role="status" className="space-y-3">
        <Skeleton className="h-8 w-1/2" />
        <Skeleton className="h-4 w-3/4" />
        <Skeleton className="h-32" />
        <Skeleton className="h-20" />
        <Skeleton className="h-20" />
      </div>
    );
  }

  if (status === "failed" || !order) {
    return (
      <div>
        <Link href="/admin/orders" className={outlineActionClass}>
          <ArrowLeft size={16} aria-hidden="true" /> Back to orders
        </Link>
        <p role="alert" className="mt-5 text-sm text-destructive">
          Couldn’t load this order.
        </p>
      </div>
    );
  }

  const allowed = ALLOWED[order.status] ?? [];
  const busy = mutation.status === "loading";

  return (
    <>
      <Link href="/admin/orders" className={`${outlineActionClass} mb-5`}>
        <ArrowLeft size={16} aria-hidden="true" /> Back to orders
      </Link>

      <PageHeader
        eyebrow="yourMate / staff"
        title={order.orderNumber}
        description={`${readableStatus(order.status)} · ${order.shippingMethod === "express" ? "Express" : "Standard"} shipping`}
        action={<StatusBadge tone={statusTone[order.status]}>{readableStatus(order.status)}</StatusBadge>}
      />

      {error && (
        <p role="alert" className="mb-4 rounded-xl border border-border bg-background p-3 text-sm text-destructive">
          {error}
        </p>
      )}

      <div className="grid gap-5 lg:grid-cols-2">
        <div className="space-y-5 lg:col-span-2">
          <section className="rounded-2xl border border-border bg-card p-5">
            <h2 className="mb-3 text-sm font-semibold">Order summary</h2>
            <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
              <div>
                <p className="text-xs text-muted-foreground">Subtotal</p>
                <p className="font-semibold">{formatMoney(order.subtotalCents)}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Shipping</p>
                <p className="font-semibold">{formatMoney(order.shippingCents)}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Total</p>
                <p className="font-semibold tabular-nums">{formatMoney(order.totalCents)}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Payment</p>
                <p className="font-semibold">{order.paymentStatus ? readableStatus(order.paymentStatus) : "Pending"}</p>
              </div>
            </div>
            {order.guestEmail && (
              <p className="mt-3 text-xs text-muted-foreground">Guest email: {order.guestEmail}</p>
            )}
          </section>

          <section className="rounded-2xl border border-border bg-card p-5">
            <h2 className="mb-3 text-sm font-semibold">Items</h2>
            <ul className="space-y-2">
              {order.items.map((item) => (
                <li
                  key={`${item.variantId ?? "item"}-${item.sku}`}
                  className="flex items-center justify-between gap-3 rounded-xl border border-border bg-background p-4"
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{item.productName}</p>
                    <p className="text-xs text-muted-foreground">
                      {item.sku} · {item.quantity} × {formatMoney(item.unitPriceCents)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold tabular-nums">{formatMoney(item.totalCents)}</p>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <section className="rounded-2xl border border-border bg-card p-5">
            <h2 className="mb-3 text-sm font-semibold">Shipping address</h2>
            <p className="text-sm">{order.address.fullName}</p>
            <p className="text-sm">{order.address.line1}</p>
            {order.address.line2 && <p className="text-sm">{order.address.line2}</p>}
            <p className="text-sm">
              {order.address.city}, {order.address.state} {order.address.postalCode}
            </p>
            <p className="text-sm">{order.address.country}</p>
            {order.address.phone && <p className="text-sm">{order.address.phone}</p>}
          </section>
        </div>

        <div className="space-y-5">
          {allowed.length > 0 && (
            <section className="rounded-2xl border border-border bg-card p-5">
              <h2 className="mb-3 text-sm font-semibold">Move order</h2>
              <p className="mb-3 text-xs text-muted-foreground">
                A reason is required for every transition.
              </p>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {allowed.map((to) => (
                  <button
                    key={to}
                    type="button"
                    disabled={busy}
                    onClick={() => setPendingTarget(to)}
                    className={outlineActionClass}
                  >
                    {readableStatus(to)}
                  </button>
                ))}
              </div>
            </section>
          )}

          {order.statusHistory.length > 0 && (
            <section className="rounded-2xl border border-border bg-card p-5">
              <h2 className="mb-3 text-sm font-semibold">Status history</h2>
              <ol className="space-y-3">
                {order.statusHistory.map((entry) => (
                  <li key={entry.id} className="flex items-start gap-3">
                    <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-muted-foreground" aria-hidden="true" />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold">{readableStatus(entry.toStatus)}</p>
                      {entry.reason && <p className="text-xs text-muted-foreground">{entry.reason}</p>}
                      <p className="text-xs text-muted-foreground">
                        {new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short" }).format(new Date(entry.createdAt))}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            </section>
          )}
        </div>
      </div>

      <ReasonModal
        open={pendingTarget !== null}
        onClose={() => setPendingTarget(null)}
        onConfirm={(reason) => {
          if (pendingTarget) void moveOrder(pendingTarget, reason);
        }}
        title={pendingTarget ? `Move to ${readableStatus(pendingTarget)}` : "Move order"}
        description={
          pendingTarget && order
            ? `Move ${order.orderNumber} from ${readableStatus(order.status)} to ${readableStatus(pendingTarget)}?`
            : "A reason is required for every transition."
        }
        confirmLabel="Move order"
        loading={busy}
        reasonLabel="Reason"
        reasonPlaceholder="Why is this order being moved?"
      />
    </>
  );
}