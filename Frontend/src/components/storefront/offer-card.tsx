import Link from "next/link";
import type { CatalogProductDto } from "@/features/catalog/types";
import { formatMoney } from "@/lib/money";
import { Badge } from "../ui/badge";
import { ProductArt } from "./product-art";
import { timeLeftLabel } from "./offer-time";

export type Offer = {
  discountPercent: number;      // e.g. 25 means 25% off
  endsAt: string;               // ISO timestamp for the deal's end
  label: string;                // e.g. "Flash deal"
};

export function OfferCard({ product, offer }: { product: CatalogProductDto; offer: Offer }) {
  const priceFromCents = product.priceFromCents;

  return (
    <Link
      href={`/products/${encodeURIComponent(product.slug)}`}
      className="group flex min-w-0 flex-col overflow-hidden rounded-lg border border-border bg-card text-card-foreground shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-(--shadow)"
    >
      <div className="relative aspect-square overflow-hidden bg-accent">
        <ProductArt
          subject={`${product.name} ${product.category.name}`}
          className="size-full transition-transform duration-300 group-hover:scale-105"
        />
        <div className="absolute top-3 left-3">
          <Badge tone="warning">{offer.label}</Badge>
        </div>
        <div className="absolute top-3 right-3">
          <Badge tone="negative">-{offer.discountPercent}%</Badge>
        </div>
      </div>
      <div className="flex flex-1 flex-col p-4">
        <p className="text-xs font-semibold text-muted-foreground">
          {product.brand.name} · {product.category.name}
        </p>
        <h3 className="mt-1 text-base font-semibold">{product.name}</h3>
        <div className="mt-auto flex items-baseline gap-2 pt-3">
          {priceFromCents === null ? (
            <span className="text-sm font-semibold text-muted-foreground">Price unavailable</span>
          ) : (
            <>
              <span className="text-base font-semibold">
                {formatMoney(Math.floor((priceFromCents * (100 - offer.discountPercent)) / 100))}
              </span>
              <span className="text-sm text-muted-foreground line-through">
                {formatMoney(priceFromCents)}
              </span>
            </>
          )}
        </div>
        <p className="mt-2 text-xs font-semibold text-accent-foreground">
          Ends in {timeLeftLabel(offer.endsAt)}
        </p>
      </div>
    </Link>
  );
}
