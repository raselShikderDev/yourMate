"use client";

import { useState } from "react";
import useSWR from "swr";
import { listCategories, listProducts } from "@/features/catalog/api";
import { ProductCard } from "@/components/storefront/product-card";
import { LiveEventFeed } from "@/components/storefront/live-event-feed";
import { EmptyState, actionClass, outlineActionClass } from "@/components/shared/empty-state";
import { ProductGridSkeleton } from "@/components/shared/skeletons";

export default function ProductsPage() {
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [page, setPage] = useState(1);
  const categories = useSWR("store-categories", listCategories);
  const products = useSWR(["store-products", category, query, page], () => listProducts({ category: category || undefined, q: query || undefined, page, pageSize: 12 }));
  const pages = Math.ceil((products.data?.total ?? 0) / 12);
  const inputClass = "min-h-11 rounded-md border border-border bg-card px-3 text-sm text-card-foreground";

  return (
    <main className="mx-auto min-h-[65vh] max-w-6xl px-4 py-12 sm:px-6">
      <p className="text-sm font-semibold uppercase tracking-widest text-accent-foreground">The collection</p>
      <h1 className="mt-2 font-display text-4xl tracking-tight sm:text-5xl">Everyday essentials</h1>
      <p className="mt-3 text-sm leading-relaxed text-muted-foreground">Thoughtful finds for work, home, and everywhere in between.</p>
      <form className="mt-8 flex flex-wrap items-end gap-3" onSubmit={(event) => { event.preventDefault(); setQuery(search.trim()); setPage(1); }}>
        <label className="flex min-w-52 flex-1 flex-col gap-1 text-sm font-semibold">Search products<input className={inputClass} value={search} maxLength={120} onChange={(event) => setSearch(event.target.value)} placeholder="Search the collection" /></label>
        <label className="flex min-w-40 flex-col gap-1 text-sm font-semibold">Category<select className={inputClass} value={category} onChange={(event) => { setCategory(event.target.value); setPage(1); }}><option value="">All categories</option>{categories.data?.items.map((item) => <option key={item.id} value={item.slug}>{item.name}</option>)}</select></label>
        <button className={actionClass} type="submit">Search</button>
      </form>
      {categories.error && <p role="alert" className="mt-3 text-sm text-destructive">Categories could not be loaded. <button type="button" className="underline" onClick={() => void categories.mutate()}>Retry</button></p>}
      <div className="mt-8" aria-live="polite">
        {products.isLoading ? <ProductGridSkeleton count={6} /> : products.error ? <EmptyState title="Couldn’t load products" description="Please try again." variant="error" action={<button className={actionClass} onClick={() => void products.mutate()}>Retry</button>} /> : !products.data?.items.length ? <EmptyState title="No products found" description="Try another search or category." action={<button className={outlineActionClass} onClick={() => { setSearch(""); setQuery(""); setCategory(""); setPage(1); }}>Clear filters</button>} /> : <><p className="mb-4 text-sm text-muted-foreground">{products.data.total} products</p><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{products.data.items.map((product) => <ProductCard key={product.id} product={product} />)}</div></>}
      </div>
      {pages > 1 && <nav aria-label="Product pages" className="mt-8 flex items-center justify-between gap-3"><button className={outlineActionClass} disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button><span className="text-sm text-muted-foreground">Page {page} of {pages}</span><button className={outlineActionClass} disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</button></nav>}
      <div className="mt-10 max-w-sm"><LiveEventFeed /></div>
    </main>
  );
}
