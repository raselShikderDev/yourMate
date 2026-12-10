"use client";

import { Plus, Search } from "lucide-react";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { EmptyState, outlineActionClass } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Skeleton } from "@/components/shared/skeletons";
import { StatusBadge } from "@/components/shared/status-badge";
import { loadProducts } from "@/features/adminCatalog/slice";
import type { ProductStatus } from "@/features/adminCatalog/types";
import { formatMoney } from "@/lib/money";
import { useAppDispatch, useAppSelector } from "@/store/hooks";

const STATUS_TONE: Record<ProductStatus, "accent" | "positive" | "neutral"> = {
  ACTIVE: "positive",
  DRAFT: "accent",
  ARCHIVED: "neutral",
};

export default function AdminProductsPage() {
  const dispatch = useAppDispatch();
  const { data, status, error } = useAppSelector((state) => state.adminCatalog.list);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<ProductStatus | "">("");

  useEffect(() => {
    void dispatch(loadProducts({
      page,
      pageSize: 20,
      ...(search.trim() ? { q: search.trim() } : {}),
      ...(statusFilter ? { status: statusFilter } : {}),
    }));
  }, [dispatch, page, search, statusFilter]);

  function applySearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPage(1);
  }

  const pageCount = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  return (
    <>
      <PageHeader
        eyebrow="yourMate / catalog"
        title="Products"
        description="Create, edit, and archive products and their variants."
        action={
          <Link href="/admin/products/new" className={outlineActionClass}>
            <Plus size={16} aria-hidden="true" /> New product
          </Link>
        }
      />

      <div className="mb-5 grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
        <form onSubmit={applySearch} role="search" className="flex min-w-0 gap-2">
          <label htmlFor="admin-product-search" className="sr-only">Search products</label>
          <div className="relative min-w-0 flex-1">
            <Search size={17} aria-hidden="true" className="absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground" />
            <input
              id="admin-product-search" type="search" value={search}
              onChange={(event) => setSearch(event.target.value)} placeholder="Search by name"
              className="min-h-11 w-full rounded-xl border border-border bg-card pr-3 pl-10 text-sm text-card-foreground"
            />
          </div>
          <button type="submit" className={outlineActionClass}>Search</button>
        </form>
        <div>
          <label htmlFor="admin-product-status" className="sr-only">Filter by status</label>
          <select
            id="admin-product-status" value={statusFilter}
            onChange={(event) => { setStatusFilter(event.target.value as ProductStatus | ""); setPage(1); }}
            className="min-h-11 w-full rounded-xl border border-border bg-card px-3 text-sm font-semibold text-card-foreground sm:w-40"
          >
            <option value="">All statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="DRAFT">Draft</option>
            <option value="ARCHIVED">Archived</option>
          </select>
        </div>
      </div>

      {status === "loading" && !data ? (
        <div role="status" className="space-y-2">
          <span className="sr-only">Loading products</span>
          {Array.from({ length: 6 }, (_, index) => <Skeleton key={index} className="h-20" />)}
        </div>
      ) : status === "failed" ? (
        <EmptyState variant="error" title="Couldn't load products" description={error?.detail ?? "Please try again."}
          action={<button type="button" className={outlineActionClass} onClick={() => void dispatch(loadProducts({ page, pageSize: 20 }))}>Retry</button>}
        />
      ) : data && data.items.length === 0 ? (
        <EmptyState title="No products found" description="Try a different search or status filter."
          action={<button type="button" className={outlineActionClass} onClick={() => { setSearch(""); setStatusFilter(""); setPage(1); }}>Clear filters</button>}
        />
      ) : data ? (
        <>
          <section aria-label="Products" aria-busy={status === "loading"} className="overflow-hidden rounded-2xl border border-border bg-card text-card-foreground">
            <div className="flex items-center justify-between border-b border-border px-4 py-3 text-xs font-semibold text-muted-foreground sm:px-5">
              <span>{data.total} {data.total === 1 ? "product" : "products"}</span>
              <span>Updated first</span>
            </div>
            <ul>
              {data.items.map((product) => (
                <li key={product.id} className="border-b border-border px-4 py-4 last:border-b-0 sm:px-5">
                  <Link href={`/admin/products/${product.id}`} className="flex flex-wrap items-center justify-between gap-3 hover:text-accent-foreground">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold">{product.name}</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {product.brandName} · {product.categoryName} · {product.variants.length} variant{product.variants.length === 1 ? "" : "s"} · {product.onHand} in stock
                      </p>
                    </div>
                    <StatusBadge tone={STATUS_TONE[product.status]}>{product.status.toLowerCase()}</StatusBadge>
                  </Link>
                </li>
              ))}
            </ul>
          </section>

          <nav aria-label="Product pages" className="mt-5 flex items-center justify-between gap-3">
            <button type="button" className={outlineActionClass} disabled={page <= 1 || status === "loading"} onClick={() => setPage(page - 1)}>Previous</button>
            <span className="text-sm text-muted-foreground">Page {page} of {pageCount}</span>
            <button type="button" className={outlineActionClass} disabled={page >= pageCount || status === "loading"} onClick={() => setPage(page + 1)}>Next</button>
          </nav>
        </>
      ) : null}
    </>
  );
}
