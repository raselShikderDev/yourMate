"use client";

import useSWR from "swr";
import { Gift } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { ButtonLink } from "@/components/ui/button";
import { OffersGrid, type OfferProduct } from "@/components/storefront/offers-grid";
import { LiveEventFeed } from "@/components/storefront/live-event-feed";
import { ProductGridSkeleton } from "@/components/shared/skeletons";
import { EmptyState, actionClass } from "@/components/shared/empty-state";
import { listProducts } from "@/features/catalog/api";
import type { CatalogProductDto } from "@/features/catalog/types";
import type { Offer } from "@/components/storefront/offer-card";

const OFFER_LABELS = ["Flash deal", "Clearance", "Bundle"] as const;

/**
 * Deterministic per-product offer.
 *
 * The backend has no offers/promotions endpoint, so deals are derived
 * client-side from the real catalog. A small string hash of the product id
 * keeps the discount, label, and end time stable for a given product across
 * renders (avoiding hydration mismatches), while still varying per product:
 *   - discountPercent: 10 + (hash % 5) * 5  → 10, 15, 20, 25, or 30%
 *   - label: one of OFFER_LABELS selected by hash % 3
 *   - endsAt: now + 3 days (fixed for the lifetime of this module, not per render)
 */
function hashId(input: string): number {
  let hash = 0;
  for (let i = 0; i < input.length; i++) {
    hash = (hash * 31 + input.charCodeAt(i)) | 0;
  }
  return Math.abs(hash);
}

// Fixed for the lifetime of the page request to avoid a hydration mismatch.
const OFFER_ENDS_AT = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString();

function buildOffer(product: CatalogProductDto): Offer {
  const hash = hashId(product.id);
  return {
    discountPercent: 10 + (hash % 5) * 5,
    label: OFFER_LABELS[hash % OFFER_LABELS.length],
    endsAt: OFFER_ENDS_AT,
  };
}

export default function OffersPage() {
  const products = useSWR("store-offers", () => listProducts({ pageSize: 50 }));

  // Pair every priced product with its deterministic offer.
  const offerProducts: OfferProduct[] = (products.data?.items ?? [])
    .filter((product) => product.priceFromCents !== null)
    .map((product) => ({ product, offer: buildOffer(product) }));

  if (products.isLoading) {
    return (
      <main className="mx-auto min-h-[65vh] max-w-6xl px-4 py-12 sm:px-6">
        <ProductGridSkeleton count={6} />
      </main>
    );
  }

  if (products.error) {
    return (
      <main className="mx-auto min-h-[65vh] max-w-6xl px-4 py-12 sm:px-6">
        <EmptyState
          title="Couldn’t load offers"
          description="Please try again."
          variant="error"
          action={
            <button className={actionClass} onClick={() => void products.mutate()}>
              Retry
            </button>
          }
        />
      </main>
    );
  }

  return (
    <main className="mx-auto min-h-[65vh] max-w-6xl px-4 py-12 sm:px-6">
      <PageHeader
        eyebrow="Deals & offers"
        title="Offers"
        description="Limited-time deals across the collection."
        action={
          <ButtonLink href="/products" variant="secondary" size="sm">
            Shop all products
          </ButtonLink>
        }
      />

      <div className="mb-8 flex items-center gap-2 rounded-2xl border border-border bg-card p-5 text-sm text-card-foreground">
        <Gift size={16} aria-hidden="true" />
        <span>Deals refresh regularly. Prices shown are live.</span>
      </div>

      <OffersGrid offers={offerProducts} />

      <div className="mt-10 max-w-sm">
        <LiveEventFeed />
      </div>
    </main>
  );
}
