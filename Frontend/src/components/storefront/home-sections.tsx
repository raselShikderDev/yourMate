"use client";

import useSWR from "swr";
import { listCategories, listProducts } from "@/features/catalog/api";
import { CategoriesGrid } from "@/components/storefront/categories-grid";
import { CustomerReviews, type ReviewDto } from "@/components/storefront/customer-reviews";
import { FeaturedProducts } from "@/components/storefront/featured-products";
import { HowItWorks } from "@/components/storefront/how-it-works";
import { NewsletterSignup } from "@/components/storefront/newsletter-signup";
import { PopularBrands } from "@/components/storefront/popular-brands";
import { ProductGridSkeleton } from "@/components/shared/skeletons";
import { EmptyState, actionClass } from "@/components/shared/empty-state";

// The app has no reviews list endpoint for the home page, so we provide a small,
// deterministic set here. The shape matches CustomerReviews' ReviewDto.
const sampleReviews: ReviewDto[] = [
  {
    id: "review-1",
    authorName: "Priya",
    rating: 5,
    comment:
      "The everyday carry bag is exactly what I needed — well made, roomy, and just the right size for my commute.",
    productName: "Everyday Carry Bag",
  },
  {
    id: "review-2",
    authorName: "Daniel",
    rating: 4,
    comment:
      "Fast shipping and a great fit. The finish feels premium for the price, and it keeps my desk tidy.",
    productName: "Desk Organizer",
  },
  {
    id: "review-3",
    authorName: "Sofia",
    rating: 5,
    comment:
      "Customer service was quick to help me exchange sizes. The quality is excellent — I’ll be back for more.",
    productName: "Travel Toiletry Kit",
  },
];

export function HomeSections() {
  const categories = useSWR("store-categories", listCategories);
  const featured = useSWR("store-featured", () => listProducts({ pageSize: 6 }));

  const isError = Boolean(categories.error || featured.error);

  if (isError) {
    return (
      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <EmptyState
          title="Couldn’t load storefront sections"
          description="Please try again."
          variant="error"
          action={
            <button
              className={actionClass}
              onClick={() => {
                void categories.mutate();
                void featured.mutate();
              }}
            >
              Retry
            </button>
          }
        />
      </section>
    );
  }

  return (
    <>
      {categories.data?.items.length ? <CategoriesGrid categories={categories.data.items} /> : null}

      {featured.isLoading ? (
        <section aria-label="Featured products" className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
          <p className="text-sm font-semibold uppercase tracking-widest text-accent-foreground">
            Handpicked for you
          </p>
          <h2 className="mt-2 font-display text-3xl tracking-tight">Featured products</h2>
          <p className="text-sm text-muted-foreground">A curated selection of customer favorites.</p>
          <div className="mt-6">
            <ProductGridSkeleton count={6} />
          </div>
        </section>
      ) : featured.data?.items.length ? (
        <FeaturedProducts products={featured.data.items} />
      ) : null}

      <HowItWorks />
      <CustomerReviews reviews={sampleReviews} />
      <PopularBrands />
      <NewsletterSignup />
    </>
  );
}
