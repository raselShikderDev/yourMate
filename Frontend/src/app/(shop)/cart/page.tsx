"use client";

import Link from "next/link";
import { useState } from "react";
import useSWR from "swr";
import { EmptyState, actionClass, outlineActionClass } from "@/components/shared/empty-state";
import { ProductArt } from "@/components/storefront/product-art";
import { loadCart, removeItem, updateItem } from "@/features/cart/slice";
import { formatMoney } from "@/lib/money";
import { useAppDispatch, useAppSelector } from "@/store/hooks";

type Change = { variantId: string; quantity: number } | { variantId: string; remove: true };
export default function CartPage() {
  const dispatch = useAppDispatch();
  const cart = useAppSelector((state) => state.cart);
  const [failedChange, setFailedChange] = useState<Change | null>(null);
  const [busy, setBusy] = useState(false);
  const { error: loadError, mutate } = useSWR(cart.data ? null : "initial-cart", () => dispatch(loadCart()).unwrap(), { shouldRetryOnError: false, revalidateOnFocus: false });
  async function change(input: Change) {
    if (busy) return;
    setBusy(true); setFailedChange(null);
    try { if ("remove" in input) await dispatch(removeItem(input.variantId)).unwrap(); else await dispatch(updateItem(input)).unwrap(); }
    catch { setFailedChange(input); } finally { setBusy(false); }
  }
  return <main className="mx-auto min-h-[65vh] max-w-6xl px-4 py-12 sm:px-6"><h1 className="font-display text-4xl">Your cart</h1><p className="mt-2 text-sm text-muted-foreground">Review your items before checkout.</p>
    <div className="mt-8">{!cart.data && !loadError && cart.status !== "failed" ? <p role="status">Loading cart…</p> : !cart.data ? <EmptyState variant="error" title="Couldn’t load your cart" description={cart.error?.detail ?? "Please try again."} action={<button className={actionClass} onClick={() => void mutate()}>Retry</button>} /> : cart.data.items.length === 0 ? <EmptyState title="Your cart is empty" description="Find something useful for your everyday." action={<Link className={actionClass} href="/products">Browse products</Link>} /> : <div className="grid items-start gap-8 lg:grid-cols-[1fr_20rem]">
      <div className="flex flex-col gap-4">{failedChange && <div role="alert" className="rounded-xl border border-destructive p-4 text-sm text-destructive">{cart.error?.detail ?? "Couldn’t update your cart."} <button className="font-semibold underline" onClick={() => void change(failedChange)}>Retry change</button></div>}
        {cart.data.items.map((item) => { const label = `${item.productName} — ${item.variantName}`; return <article key={item.variantId} className="flex flex-wrap gap-4 rounded-2xl border border-border bg-card p-4 text-card-foreground"><div className="w-24 overflow-hidden rounded-xl bg-accent"><ProductArt subject={item.productName} className="aspect-square w-full" /></div><div className="flex min-w-40 flex-1 flex-col gap-2"><Link href={`/products/${encodeURIComponent(item.slug)}`} className="font-semibold hover:underline">{item.productName}</Link><p className="text-sm text-muted-foreground">{item.variantName} · {formatMoney(item.unitPriceCents)}</p>{!item.isAvailable && <p className="text-sm text-destructive">This item is unavailable.</p>}<div role="group" aria-label={`Cart controls for ${label}`} className="flex flex-wrap items-center gap-2"><button className={outlineActionClass} disabled={busy || item.quantity <= 1} onClick={() => void change({ variantId: item.variantId, quantity: item.quantity - 1 })} aria-label={`Decrease quantity of ${label}`}>−</button><span aria-label={`Quantity ${item.quantity}`}>{item.quantity}</span><button className={outlineActionClass} disabled={busy || item.quantity >= Math.min(10, item.available)} onClick={() => void change({ variantId: item.variantId, quantity: item.quantity + 1 })} aria-label={`Increase quantity of ${label}`}>+</button><button className="min-h-11 px-2 text-sm font-semibold underline" disabled={busy} onClick={() => void change({ variantId: item.variantId, remove: true })} aria-label={`Remove ${label} from cart`}>Remove</button></div></div><strong>{formatMoney(item.lineTotalCents)}</strong></article>; })}
      </div><aside className="rounded-2xl border border-border bg-card p-5 text-card-foreground"><h2 className="text-lg font-semibold">Order summary</h2><div className="mt-4 flex justify-between gap-3 text-sm"><span>Subtotal</span><strong>{formatMoney(cart.data.subtotalCents)}</strong></div><p className="mt-3 text-sm text-muted-foreground">Shipping is calculated at checkout.</p><Link href="/checkout" className={`${actionClass} mt-5 w-full`}>Continue to checkout</Link></aside>
    </div>}</div></main>;
}
