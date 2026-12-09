"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import useSWR from "swr";
import { EmptyState, actionClass, outlineActionClass } from "@/components/shared/empty-state";
import { loadCart } from "@/features/cart/slice";
import { checkoutSchema } from "@/features/checkout/schemas";
import { submitCheckout } from "@/features/checkout/slice";
import type { CheckoutInput } from "@/features/checkout/types";
import { formatMoney } from "@/lib/money";
import { useAppDispatch, useAppSelector } from "@/store/hooks";

const inputClass = "min-h-11 w-full rounded-xl border border-border bg-background px-3 text-sm text-foreground";
export default function CheckoutPage() {
  const dispatch = useAppDispatch();
  const cart = useAppSelector((state) => state.cart);
  const checkout = useAppSelector((state) => state.checkout);
  const [problem, setProblem] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const attempt = useRef<{ fingerprint: string; key: string } | null>(null);
  const { error: loadError, mutate } = useSWR(!cart.data && !checkout.data ? "initial-cart" : null, () => dispatch(loadCart()).unwrap(), { shouldRetryOnError: false, revalidateOnFocus: false });
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    const form = new FormData(event.currentTarget);
    const value = (key: string) => String(form.get(key) ?? "").trim();
    const couponValue = value("couponCode");
    const input: CheckoutInput = { email: value("email"), address: { fullName: value("fullName"), line1: value("line1"), city: value("city"), state: value("state"), postalCode: value("postalCode"), country: value("country").toUpperCase() }, shippingMethod: value("shippingMethod") === "express" ? "express" : "standard", ...(couponValue ? { couponCode: couponValue } : {}) };
    const parsed = checkoutSchema.safeParse(input);
    if (!parsed.success) { setProblem(parsed.error.issues[0]?.message ?? "Please check your details."); return; }
    const validated = parsed.data as CheckoutInput;
    const fingerprint = JSON.stringify(validated);
    if (!attempt.current || attempt.current.fingerprint !== fingerprint) attempt.current = { fingerprint, key: crypto.randomUUID() };
    setProblem(""); setSubmitting(true);
    try { await dispatch(submitCheckout(validated, attempt.current.key)).unwrap(); }
    catch (error) { setProblem(typeof error === "object" && error !== null && "detail" in error && typeof error.detail === "string" ? error.detail : "Couldn’t place the demo order. Please try again."); }
    finally { setSubmitting(false); }
  }
  if (checkout.data) return <main className="mx-auto min-h-[65vh] max-w-3xl px-4 py-16"><p className="text-sm font-semibold text-accent-foreground">Demo order complete</p><h1 className="mt-2 font-display text-4xl">Thank you for trying yourMate.</h1><p className="mt-4 leading-relaxed text-muted-foreground">Demo order {checkout.data.orderNumber} totals {formatMoney(checkout.data.totalCents)}. No payment was collected and no real order was placed.</p><Link className={`${actionClass} mt-6`} href="/products">Continue browsing</Link></main>;
  return <main className="mx-auto min-h-[65vh] max-w-6xl px-4 py-12 sm:px-6"><h1 className="font-display text-4xl">Demo checkout</h1><p className="mt-2 text-sm text-muted-foreground">This is a simulated checkout. Do not enter real personal or payment information.</p><div className="mt-8">{!cart.data && !loadError && cart.status !== "failed" ? <p role="status">Loading cart…</p> : !cart.data ? <EmptyState variant="error" title="Couldn’t load your cart" description={cart.error?.detail ?? "Please try again."} action={<button className={actionClass} onClick={() => void mutate()}>Retry</button>} /> : !cart.data.items.length ? <EmptyState title="Your cart is empty" description="Add an item before checking out." action={<Link href="/products" className={actionClass}>Browse products</Link>} /> : <div className="grid items-start gap-8 lg:grid-cols-[1fr_20rem]">
    <form onSubmit={submit} className="flex flex-col gap-5 rounded-2xl border border-border bg-card p-5 text-card-foreground sm:p-7"><h2 className="text-xl font-semibold">Shipping details</h2><div className="grid gap-4 sm:grid-cols-2">{[{name:"email", label:"Email", type:"email"}, {name:"fullName",label:"Full name"}, {name:"line1",label:"Address"}, {name:"city",label:"City"}, {name:"state",label:"State or region"}, {name:"postalCode",label:"Postal code"}, {name:"country",label:"Country code", placeholder:"US"}].map((field) => <label key={field.name} className="flex flex-col gap-1 text-sm font-semibold">{field.label}<input className={inputClass} name={field.name} type={field.type ?? "text"} placeholder={field.placeholder} required maxLength={field.name === "country" ? 2 : 200} /></label>)}</div><label className="flex flex-col gap-1 text-sm font-semibold">Shipping method<select name="shippingMethod" className={inputClass}><option value="standard">Standard · $5.00</option><option value="express">Express · $15.00</option></select></label><label className="flex flex-col gap-1 text-sm font-semibold">Coupon code (optional)<input className={inputClass} name="couponCode" type="text" placeholder="Enter a discount code" maxLength={40} /></label>{problem && <p role="alert" className="text-sm text-destructive">{problem}</p>}<button type="submit" className={actionClass} disabled={submitting}>{submitting ? "Placing demo order…" : "Place demo order"}</button><Link href="/cart" className={outlineActionClass}>Back to cart</Link></form>
    <aside className="rounded-2xl border border-border bg-card p-5 text-card-foreground"><h2 className="text-lg font-semibold">Your items</h2><ul className="mt-4 flex flex-col gap-3">{cart.data.items.map((item) => <li key={item.variantId} className="flex justify-between gap-3 text-sm"><span>{item.productName} × {item.quantity}</span><strong>{formatMoney(item.lineTotalCents)}</strong></li>)}</ul><div className="mt-5 flex justify-between gap-3 border-t border-border pt-4 text-sm"><span>Subtotal</span><strong>{formatMoney(cart.data.subtotalCents)}</strong></div></aside>
  </div>}</div></main>;
}
