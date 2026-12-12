"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import useSWR from "swr";
import { EmptyState, actionClass, outlineActionClass } from "@/components/shared/empty-state";
import { Spinner } from "@/components/shared/spinner";
import { ProductArt } from "@/components/storefront/product-art";
import { ProductReviews } from "@/components/storefront/product-reviews";
import { getProduct } from "@/features/catalog/api";
import { addItem, loadCart } from "@/features/cart/slice";
import { clearCheckout } from "@/features/checkout/slice";
import { formatMoney } from "@/lib/money";
import { useAppDispatch, useAppSelector } from "@/store/hooks";

export default function ProductPage() {
  const { slug } = useParams<{ slug: string }>();
  const dispatch = useAppDispatch();
  const cart = useAppSelector((state) => state.cart);
  const { data: product, error, isLoading, mutate } = useSWR(["product", slug], () => getProduct(slug));
  const [selectedId, setSelectedId] = useState("");
  const [message, setMessage] = useState("");
  const [problem, setProblem] = useState("");
  const [adding, setAdding] = useState(false);
  const variant = product?.variants.find((item) => item.id === selectedId) ?? product?.variants.find((item) => item.isDefault) ?? product?.variants[0];

  async function add() {
    if (!product || !variant || adding) return;
    setAdding(true); setProblem(""); setMessage("");
    try {
      if (!cart.data) await dispatch(loadCart()).unwrap();
      await dispatch(addItem({ variantId: variant.id, quantity: 1 })).unwrap();
      dispatch(clearCheckout());
      setMessage(`Added ${product.name} — ${variant.name} to your cart.`);
    } catch (error) {
      setProblem(typeof error === "object" && error !== null && "detail" in error && typeof error.detail === "string" ? error.detail : "Couldn’t add this item. Please try again.");
    } finally { setAdding(false); }
  }

  return <main className="mx-auto min-h-[65vh] max-w-6xl px-4 py-12 sm:px-6">
    <nav aria-label="Breadcrumb" className="text-sm text-muted-foreground">
      <Link href="/" className="font-semibold hover:underline">Home</Link>
      <span aria-hidden="true" className="mx-2">/</span>
      <Link href="/products" className="font-semibold hover:underline">Products</Link>
      {product && (<><span aria-hidden="true" className="mx-2">/</span><span className="font-semibold text-card-foreground">{product.name}</span></>)}
    </nav>
    {isLoading ? <p role="status" className="mt-8">Loading product…</p> : error || !product ? <div className="mt-8"><EmptyState variant="error" title="Product unavailable" description="This product could not be found or loaded." action={<button className={actionClass} onClick={() => void mutate()}>Retry</button>} /></div> :
      <div className="mt-8 grid gap-10 md:grid-cols-2 md:items-start">
        <div className="overflow-hidden rounded-lg bg-accent"><ProductArt subject={`${product.name} ${product.category.name}`} className="aspect-square w-full" /></div>
        <div className="flex flex-col items-start gap-4"><p className="text-sm font-semibold text-accent-foreground">{product.brand.name} · {product.category.name}</p><h1 className="font-display text-4xl tracking-tight">{product.name}</h1><p className="text-xl font-semibold">{variant ? formatMoney(variant.priceCents) : "Price unavailable"}</p><p className="leading-relaxed text-muted-foreground">{product.description}</p>
          {variant && <><label className="flex w-full max-w-xs flex-col gap-2 text-sm font-semibold">Variant<select className="min-h-11 rounded-md border border-border bg-card px-3 text-card-foreground" value={variant.id} onChange={(event) => { setSelectedId(event.target.value); setMessage(""); }} >{product.variants.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label><p className="text-sm text-muted-foreground">{variant.available > 0 ? `${variant.available} available` : "Out of stock"}</p></>}
          <button className={actionClass} onClick={() => void add()} disabled={!variant || variant.available <= 0 || adding}>{adding ? (<><Spinner size={16} /> Adding…</>) : "Add to cart"}</button>
          {message && <div role="status" className="flex animate-fade-in-up flex-wrap items-center gap-3 text-sm"><span>{message}</span><Link href="/cart" className={outlineActionClass}>View cart</Link></div>}{problem && <p role="alert" className="animate-fade-in-up text-sm text-destructive">{problem}</p>}
        </div>
      </div>}
      {product && <div className="mx-auto max-w-3xl"><ProductReviews slug={product.slug} /></div>}
  </main>;
}
