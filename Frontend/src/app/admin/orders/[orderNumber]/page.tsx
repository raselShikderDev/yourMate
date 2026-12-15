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
import { ErrorBoundary } from "@/components/admin/error-boundary";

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

function formatTime(timeStr: string): string {
  return new Intl.DateTimeFormat("en-US", {
    hour: "2-digit",
    minute: "2-digit"
  }).format(new Date(timeStr));
}

function formatDate(dateStr: string): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric"
  }).format(new Date(dateStr));
}

export default function AdminOrderDetailPage() {
  const dispatch = useAppDispatch();
  const params = useParams<{ orderNumber: string }>();
  const orderNumber = typeof params?.orderNumber === "string" ? params.orderNumber : "";
  const { data: order, status, error: loadError } = useAppSelector((state) => state.adminOrders.detail);
  const mutation = useAppSelector((state) => state.adminOrders.mutation);
  const [moveError, setMoveError] = useState("");
  const [pendingTarget, setPendingTarget] = useState<OrderStatusValue | null>(null);
  const [apiError, setApiError] = useState<{ detail: string; id: string } | null>(null);

  useEffect(() => {
    if (orderNumber) void dispatch(loadStaffOrder(orderNumber));
  }, [dispatch, orderNumber]);

  async function moveOrder(to: OrderStatusValue, reason: string) {
    if (!orderNumber) return;
    setMoveError("");
    setApiError(null);
    try {
      await dispatch(transitionOrder({ orderNumber, to, reason })).unwrap();
    } catch (cause) {
      const detail =
        typeof cause === "object" && cause !== null && "detail" in cause
          ? String((cause as { detail: unknown }).detail)
          : "Couldn't update the order.";
      setApiError({ detail, id: `${Date.now()}` });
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

  // Production-grade error surface: show the API detail, a unique error ID and a
  // Retry action instead of a bare line of text.
  if (status === "failed" || !order) {
    const detail = loadError?.detail ?? "Couldn't load this order.";
    return (
      <div>
        <Link href="/admin/orders" className={outlineActionClass}>
          <ArrowLeft size={16} aria-hidden="true" /> Back to orders
        </Link>
        <div className="mt-5">
          <ErrorBoundary
            errorDetail={detail}
            errorId={`${Date.now()}`}
            onRetry={() => {
              if (orderNumber) void dispatch(loadStaffOrder(orderNumber));
            }}
          />
        </div>
      </div>
    );
  }

  const allowed = ALLOWED[order.status] ?? [];
  const busy = mutation.status === "loading";

  // Extract the latest status log entries for the Status History section.
  // Prefer the immutable staff-only statusLogs (the requested audit trail);
  // fall back to the legacy statusHistory when statusLogs is empty.
  const statusLogs = (order.statusLogs?.length
    ? order.statusLogs.map((log) => {
        // Backend note format: "Shipping Status: <from> → <to>"
        const arrow = /Status:\s*([a-z]+)\s*→\s*([a-z]+)/i.exec(log.note);
        return {
          id: log.id,
          time: log.time,
          date: log.date,
          action: log.action,
          by: log.user ? `${log.user.firstName} ${log.user.lastName}`.trim() : "System",
          note: log.note,
          fromStatus: arrow?.[1] ?? null,
          toStatus: arrow?.[2] ?? log.status,
          total: log.total,
        };
      })
    : (order.statusHistory ?? []).map((entry) => ({
        id: entry.id,
        time: formatTime(entry.createdAt),
        date: formatDate(entry.createdAt),
        action: "Status changed",
        by: "System",
        note: entry.reason ?? "",
        fromStatus: entry.fromStatus,
        toStatus: entry.toStatus,
        total: null,
      }))) ?? [];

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

      {apiError && (
        <ErrorBoundary
          errorDetail={apiError.detail}
          errorId={apiError.id}
          onRetry={() => {
            // Refetch the order to clear the error state
            if (orderNumber) void dispatch(loadStaffOrder(orderNumber));
          }}
        />
      )}

      {moveError && (
        <p role="alert" className="mb-4 rounded-xl border border-border bg-background p-3 text-sm text-destructive">
          {moveError}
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

          {/* Status History Section - Full width, table format */}
          <section className="w-full rounded-2xl border border-border bg-card p-5">
            <h2 className="mb-3 text-sm font-semibold">Status History</h2>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse">
                <thead>
                  <tr className="border-b border-border bg-muted/10 sticky top-0 z-10">
                    <th className="text-left text-xs font-semibold text-muted-foreground px-3 py-2">
                      Time
                    </th>
                    <th className="text-left text-xs font-semibold text-muted-foreground px-3 py-2">
                      Action
                    </th>
                    <th className="text-left text-xs font-semibold text-muted-foreground px-3 py-2">
                      By whom
                    </th>
                    <th className="text-left text-xs font-semibold text-muted-foreground px-3 py-2">
                      Reason
                    </th>
                    <th className="text-left text-xs font-semibold text-muted-foreground px-3 py-2">
                      Previous (with price)
                    </th>
                    <th className="text-left text-xs font-semibold text-muted-foreground px-3 py-2">
                      Current (with price)
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {statusLogs.map((log) => (
                    <tr key={log.id} className="border-b border-border">
                      <td className="text-xs font-medium px-3 py-2">
                        {log.time} {log.date}
                      </td>
                      <td className="text-xs font-medium px-3 py-2">
                        {log.action || "—"}
                      </td>
                      <td className="text-xs font-medium px-3 py-2">
                        {log.by || "—"}
                      </td>
                      <td className="text-xs font-medium px-3 py-2">
                        {log.note || "—"}
                      </td>
                      <td className="text-xs font-medium px-3 py-2">
                        {log.fromStatus
                          ? `${readableStatus(log.fromStatus)} $${((log.total ?? order.totalCents) / 100).toFixed(2)}`
                          : "—"}
                      </td>
                      <td className="text-xs font-medium px-3 py-2">
                        {log.toStatus
                          ? `${readableStatus(log.toStatus)} $${((log.total ?? order.totalCents) / 100).toFixed(2)}`
                          : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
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