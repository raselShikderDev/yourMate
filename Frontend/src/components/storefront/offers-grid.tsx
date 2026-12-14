import { useState } from "react";
import Link from "next/link";
import { OfferCard } from "./offer-card";
import { sortAndFilterOffers, type OfferProduct, type SortBy } from "./offer-utils";
import { Select } from "../ui/select";
import { EmptyState, outlineActionClass } from "../shared/empty-state";

export type { OfferProduct } from "./offer-utils";

const labelClass = "flex min-w-40 flex-col gap-1 text-sm font-semibold";

export function OffersGrid({ offers }: { offers: OfferProduct[] }) {
  const [sortBy, setSortBy] = useState<SortBy>("discount");
  const [category, setCategory] = useState("all");
  const [dealType, setDealType] = useState("all");

  // If there are no offers at all, show the shared empty state.
  if (offers.length === 0) {
    return (
      <EmptyState
        title="No offers right now"
        description="Check back soon for new deals."
        action={
          <Link href="/products" className={outlineActionClass}>
            Shop all products
          </Link>
        }
      />
    );
  }

  const categories = Array.from(new Set(offers.map((item) => item.product.category.slug)));
  const dealTypes = Array.from(new Set(offers.map((item) => item.offer.label)));

  const visible = sortAndFilterOffers(offers, { sortBy, category, dealType });

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <label className={labelClass}>
          Sort by
          <Select
            aria-label="Sort by"
            value={sortBy}
            onChange={(event) => setSortBy(event.target.value as SortBy)}
          >
            <option value="discount">Biggest discount</option>
            <option value="price-low">Price: low to high</option>
            <option value="price-high">Price: high to low</option>
            <option value="ending-soon">Ending soon</option>
          </Select>
        </label>
        <label className={labelClass}>
          Category
          <Select
            aria-label="Filter by category"
            value={category}
            onChange={(event) => setCategory(event.target.value)}
          >
            <option value="all">All categories</option>
            {categories.map((slug) => (
              <option key={slug} value={slug}>
                {offers.find((item) => item.product.category.slug === slug)?.product.category.name}
              </option>
            ))}
          </Select>
        </label>
        <label className={labelClass}>
          Deal type
          <Select
            aria-label="Filter by deal type"
            value={dealType}
            onChange={(event) => setDealType(event.target.value)}
          >
            <option value="all">All deals</option>
            {dealTypes.map((label) => (
              <option key={label} value={label}>
                {label}
              </option>
            ))}
          </Select>
        </label>
      </div>

      {visible.length === 0 ? (
        <EmptyState
          title="No offers match your filters"
          description="Try a different category or deal type."
          action={
            <button
              type="button"
              className={outlineActionClass}
              onClick={() => {
                setCategory("all");
                setDealType("all");
              }}
            >
              Clear filters
            </button>
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((item) => (
            <OfferCard key={item.product.id} product={item.product} offer={item.offer} />
          ))}
        </div>
      )}
    </>
  );
}
