import { describe, expect, it } from "vitest";
import { sortAndFilterOffers, type OfferProduct } from "@/components/storefront/offer-utils";
import type { CatalogProductDto } from "@/features/catalog/types";

function product(id: string, slug: string, name: string, categorySlug: string, categoryName: string, priceFromCents: number | null): CatalogProductDto {
  return {
    id,
    name,
    slug,
    description: "A product.",
    category: { id: categorySlug, name: categoryName, slug: categorySlug, description: null },
    brand: { id: "brand", name: "Brand", slug: "brand" },
    currency: "USD",
    priceFromCents,
    available: 5,
    offerPercent: null,
    offerLabel: null,
    offerEndsAt: null,
    variants: [],
  };
}

function offer(endsAt: string, discountPercent: number, label: string): OfferProduct["offer"] {
  return { endsAt, discountPercent, label };
}

// Shared fixture: three offers across two categories and two deal types.
const offers: OfferProduct[] = [
  // A: 20% flash deal, carry category, ends soonest
  { product: product("a", "pack-a", "Pack A", "carry", "Everyday carry", 5000), offer: offer("2026-01-01T00:00:00Z", 20, "Flash deal") },
  // B: 30% clearance, home category, ends last
  { product: product("b", "lamp-b", "Lamp B", "home", "Home", 3000), offer: offer("2026-01-03T00:00:00Z", 30, "Clearance") },
  // C: 10% bundle, carry category, ends in the middle
  { product: product("c", "tote-c", "Tote C", "carry", "Everyday carry", 8000), offer: offer("2026-01-02T00:00:00Z", 10, "Bundle") },
];

describe("sortAndFilterOffers", () => {
  it("sorts by discount (default) descending", () => {
    const result = sortAndFilterOffers(offers, { sortBy: "discount", category: "all", dealType: "all" });
    expect(result.map((item) => item.offer.discountPercent)).toEqual([30, 20, 10]);
  });

  it("sorts by price low to high", () => {
    const result = sortAndFilterOffers(offers, { sortBy: "price-low", category: "all", dealType: "all" });
    expect(result.map((item) => item.product.priceFromCents)).toEqual([3000, 5000, 8000]);
  });

  it("sorts by price high to low", () => {
    const result = sortAndFilterOffers(offers, { sortBy: "price-high", category: "all", dealType: "all" });
    expect(result.map((item) => item.product.priceFromCents)).toEqual([8000, 5000, 3000]);
  });

  it("sorts by ending soon (earliest endsAt first)", () => {
    const result = sortAndFilterOffers(offers, { sortBy: "ending-soon", category: "all", dealType: "all" });
    expect(result.map((item) => item.product.id)).toEqual(["a", "c", "b"]);
  });

  it("filters by category slug", () => {
    const result = sortAndFilterOffers(offers, { sortBy: "discount", category: "home", dealType: "all" });
    expect(result.map((item) => item.product.id)).toEqual(["b"]);
  });

  it("filters by deal type label", () => {
    const result = sortAndFilterOffers(offers, { sortBy: "discount", category: "all", dealType: "Flash deal" });
    expect(result.map((item) => item.product.id)).toEqual(["a"]);
  });

  it("applies category and deal type filters together", () => {
    const result = sortAndFilterOffers(offers, { sortBy: "discount", category: "carry", dealType: "Bundle" });
    expect(result.map((item) => item.product.id)).toEqual(["c"]);
  });

  it("returns an empty array when nothing matches", () => {
    const result = sortAndFilterOffers(offers, { sortBy: "discount", category: "home", dealType: "Flash deal" });
    expect(result).toEqual([]);
  });

  it("does not mutate the input array", () => {
    const before = offers.map((item) => item.product.id);
    sortAndFilterOffers(offers, { sortBy: "discount", category: "all", dealType: "all" });
    expect(offers.map((item) => item.product.id)).toEqual(before);
  });
});
