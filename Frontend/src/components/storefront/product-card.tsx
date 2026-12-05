import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import type { CatalogProductDto } from "@/features/catalog/types";
import { formatMoney } from "@/lib/money";
import { StatusBadge } from "../shared/status-badge";
import { ProductArt } from "./product-art";

export function ProductCard({ product }: { product: CatalogProductDto }) {
  const price = product.priceFromCents;
  return (
    <Link
      href={`/products/${encodeURIComponent(product.slug)}`}
      className="group flex min-w-0 flex-col overflow-hidden rounded-2xl border border-border bg-card text-card-foreground transition duration-200 hover:-translate-y-0.5 hover:shadow-[var(--shadow)]"
    >
      <div className="relative aspect-[4/3] overflow-hidden bg-accent">
        <ProductArt
          subject={`${product.name} ${product.category.name}`}
          className="size-full transition-transform duration-300 group-hover:scale-105"
        />
        <div className="absolute top-3 left-3">
          <StatusBadge tone={product.available > 0 ? "neutral" : "warning"}>
            {product.available > 0 ? "In stock" : "Out of stock"}
          </StatusBadge>
        </div>
      </div>
      <div className="flex flex-1 flex-col p-4">
        <p className="text-xs font-semibold text-muted-foreground">{product.brand.name} · {product.category.name}</p>
        <h2 className="mt-1 flex items-start justify-between gap-3 text-base font-semibold">
          {product.name}
          <ArrowUpRight size={17} className="mt-0.5 shrink-0 text-muted-foreground" aria-hidden="true" />
        </h2>
        <p className="mt-auto pt-3 text-sm font-semibold">
          {price === null ? "Price unavailable" : `${product.variants.length > 1 ? "From " : ""}${formatMoney(price)}`}
        </p>
      </div>
    </Link>
  );
}