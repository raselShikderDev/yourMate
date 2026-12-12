"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect } from "react";
import { outlineActionClass } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Skeleton } from "@/components/shared/skeletons";
import { StatusBadge } from "@/components/shared/status-badge";
import { formatMoney } from "@/lib/money";

import { loadOrder } from "@/features/orders/slice";
import { useAppDispatch, useAppSelector } from "@/store/hooks";

function readableStatus(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export default function AccountOrderDetailPage() {
  const dispatch = useAppDispatch();
  const params = useParams<{ orderNumber: string }>();
  const orderNumber = typeof params?.orderNumber === "string" ? params.orderNumber : "";
  const { data: order, status } = useAppSelector((state) => state.orders.detail);

  useEffect(() => {
    if (orderNumber) void dispatch(loadOrder(orderNumber));
  }, [dispatch, orderNumber]);

  if (status === "loading" && !order) {
    return (
      <div role="status" className="space-y-3">
        <Skeleton className="h-8 w-1/2" />
        <Skeleton className="h-4 w-3/4" />
        <Skeleton className="h-32" />
        <Skeleton className="h-20" />
      </div>
    );
  }

  if (status === "failed" || !order) {
    return (
      <div>
        <Link href="/account/orders" className={outlineActionClass}>
          <ArrowLeft size={16} aria-hidden="true" /> Back to orders
        </Link>
        <p role="alert" className="mt-5 text-sm text-destructive">
          Couldn’t load this order.
        </p>
      </div>
    );
  }

  return (
    <>
      <Link href="/account/orders" className={`${outlineActionClass} mb-5`}>
        <ArrowLeft size={16} aria-hidden="true" /> Back to orders
      </Link>

      <PageHeader
        eyebrow="Your purchases"
        title={order.orderNumber}
        description={`${new Date(order.createdAt).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" })}`}
        action={
          <StatusBadge
            tone={
              order.status === "cancelled" || order.status === "refunded"
                ? "negative"
                : order.status === "completed"
                  ? "positive"
                  : "accent"
            }
          >
            {readableStatus(order.status)}
          </StatusBadge>
        }
      />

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
                <p className="font-semibold">{order.paymentStatus || "Pending"}</p>
              </div>
            </div>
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
      </div>
    </>
  );
}