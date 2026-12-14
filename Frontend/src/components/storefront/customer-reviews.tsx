import { Star } from "lucide-react";

// Local review shape for the home-page section. The reviews feature DTO has a
// different shape (no authorName/comment/productName), so we define it here.
export type ReviewDto = {
  id: string;
  authorName: string;
  rating: number; // 1-5
  comment: string;
  productName: string;
};

export function CustomerReviews({ reviews }: { reviews: ReviewDto[] }) {
  return (
    <section aria-label="Customer reviews" className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
      <h2 className="font-display text-3xl tracking-tight">What customers say</h2>
      <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {reviews.map((review) => (
          <article
            key={review.id}
            className="rounded-lg border border-border bg-card p-6 text-card-foreground"
          >
            <div className="flex items-center gap-3">
              <span
                aria-hidden="true"
                className="grid size-10 place-items-center rounded-full bg-accent text-accent-foreground"
              >
                {review.authorName.charAt(0).toUpperCase()}
              </span>
              <div>
                <p className="font-semibold">{review.authorName}</p>
                <p className="text-sm text-muted-foreground">{review.productName}</p>
              </div>
            </div>
            <div className="mt-3 flex items-center gap-0.5" role="img" aria-label={`${review.rating} out of 5 stars`}>
              {Array.from({ length: 5 }, (_, index) => (
                <Star
                  key={index}
                  size={14}
                  aria-hidden="true"
                  className={index < review.rating ? "fill-current" : "text-muted-foreground"}
                />
              ))}
            </div>
            <p className="mt-4 text-sm leading-relaxed text-muted-foreground">{review.comment}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
