import type { CatalogProductDto } from "@/features/catalog/types";
import type { Offer } from "./offer-card";

export type OfferProduct = {
  product: CatalogProductDto;
  offer: Offer;
};

export type SortBy = "discount" | "price-low" | "price-high" | "ending-soon";

export type OfferFilter = {
  sortBy: SortBy;
  category: string; // category slug, or "all"
  dealType: string; // offer label, or "all"
};

/**
 * Pure client-side filtering and sorting of pre-paired offers.
 *
 * - `category` and `dealType` are exact matches; "all" disables the filter.
 * - Sorting mutates nothing: it returns a new array.
 */
export function sortAndFilterOffers(offers: OfferProduct[], filter: OfferFilter): OfferProduct[] {
  const { sortBy, category, dealType } = filter;

  return offers
    .filter((item) => category === "all" || item.product.category.slug === category)
    .filter((item) => dealType === "all" || item.offer.label === dealType)
    .sort((a, b) => {
      switch (sortBy) {
        case "price-low":
          return (a.product.priceFromCents ?? 0) - (b.product.priceFromCents ?? 0);
        case "price-high":
          return (b.product.priceFromCents ?? 0) - (a.product.priceFromCents ?? 0);
        case "ending-soon":
          return new Date(a.offer.endsAt).getTime() - new Date(b.offer.endsAt).getTime();
        default:
          return b.offer.discountPercent - a.offer.discountPercent;
      }
    });
}
