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

export default function OffersPage() {
  const products = useSWR("store-offers", () => listProducts({ pageSize: 50 }));

  // Pair every priced product that has an admin-set offer with its offer.
  // Products without an offer are excluded — deals are backend-driven, not
  // client-derived.
  const offerProducts: OfferProduct[] = (products.data?.items ?? [])
    .filter((product) => product.priceFromCents !== null && product.offerPercent !== null && product.offerEndsAt !== null)
    .map((product) => ({
      product,
      offer: {
        discountPercent: product.offerPercent as number,
        label: product.offerLabel ?? "Offer",
        endsAt: product.offerEndsAt as string,
      },
    }));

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
