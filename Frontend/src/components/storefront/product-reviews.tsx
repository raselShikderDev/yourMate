"use client";

import { useState } from "react";
import useSWR from "swr";
import { actionClass } from "@/components/shared/empty-state";
import {
  createReview,
  deleteReview,
  listProductReviews,
} from "@/features/reviews/api";
import type { ReviewInput } from "@/features/reviews/types";
import { useAppSelector } from "@/store/hooks";

function Stars({ rating }: { rating: number }) {
  return (
    <span aria-label={`Rated ${rating} out of 5`} className="text-accent-foreground">
      {"★".repeat(rating)}
      {"☆".repeat(5 - rating)}
    </span>
  );
}

/**
 * Public product review list plus a review form for signed-in customers who
 * have purchased the product. Server enforces the purchase gate; the form is
 * simply hidden from anonymous visitors.
 */
export function ProductReviews({ slug }: { slug: string }) {
  const auth = useAppSelector((state) => state.auth);
  const [page, setPage] = useState(1);
  const [problem, setProblem] = useState("");
  const [message, setMessage] = useState("");
  const { data, error, mutate } = useSWR(
    ["product-reviews", slug, page],
    () => listProductReviews(slug, { page, pageSize: 5 }),
  );

  const canReview = auth.data?.role === "CUSTOMER";

  return (
    <section className="mt-12 border-t border-border pt-8" aria-labelledby="reviews-heading">
      <h2 id="reviews-heading" className="font-display text-2xl">Reviews</h2>
      {data?.averageRating != null && (
        <p className="mt-1 text-sm text-muted-foreground">
          <Stars rating={Math.round(data.averageRating)} />{" "}
          {data.averageRating.toFixed(1)} from {data.total} review{data.total === 1 ? "" : "s"}
        </p>
      )}

      {canReview && <ReviewForm slug={slug} onDone={() => void mutate()} setProblem={setProblem} setMessage={setMessage} />}

      {error ? (
        <p role="alert" className="mt-4 text-sm text-destructive">Couldn’t load reviews.</p>
      ) : !data ? (
        <p role="status" className="mt-4 text-sm text-muted-foreground">Loading reviews…</p>
      ) : data.items.length === 0 ? (
        <p className="mt-4 text-sm text-muted-foreground">No reviews yet.</p>
      ) : (
        <ul className="mt-6 flex flex-col gap-5">
          {data.items.map((review) => (
            <li key={review.id} className="rounded-2xl border border-border bg-card p-5 text-card-foreground">
              <div className="flex items-center justify-between gap-3">
                <Stars rating={review.rating} />
                <time className="text-xs text-muted-foreground" dateTime={review.createdAt}>
                  {new Date(review.createdAt).toLocaleDateString()}
                </time>
              </div>
              {review.title && <p className="mt-2 font-semibold">{review.title}</p>}
              {review.body && <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{review.body}</p>}
              <p className="mt-2 text-xs text-muted-foreground">— {review.authorFirstName}</p>
              {auth.data?.role === "CUSTOMER" && (
                <button
                  type="button"
                  className="mt-2 text-xs underline text-muted-foreground"
                  onClick={async () => {
                    try {
                      await deleteReview(slug, review.id);
                      await mutate();
                    } catch {
                      setProblem("Couldn’t delete this review.");
                    }
                  }}
                >
                  Delete my review
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      {data && data.total > page * data.pageSize && (
        <button type="button" className={`${actionClass} mt-6`} onClick={() => setPage(page + 1)}>
          Load more reviews
        </button>
      )}
      {message && <p role="status" className="mt-4 text-sm text-accent-foreground">{message}</p>}
      {problem && <p role="alert" className="mt-4 text-sm text-destructive">{problem}</p>}
    </section>
  );
}

function ReviewForm({
  slug,
  onDone,
  setProblem,
  setMessage,
}: {
  slug: string;
  onDone: () => void;
  setProblem: (value: string) => void;
  setMessage: (value: string) => void;
}) {
  const [rating, setRating] = useState(5);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setProblem("");
    const input: ReviewInput = { rating, ...(title.trim() ? { title: title.trim() } : {}), ...(body.trim() ? { body: body.trim() } : {}) };
    try {
      await createReview(slug, input);
      setMessage("Thanks for your review.");
      setTitle("");
      setBody("");
      setRating(5);
      onDone();
    } catch (error) {
      setProblem(typeof error === "object" && error !== null && "detail" in error && typeof error.detail === "string" ? error.detail : "Couldn’t save your review.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="mt-6 flex max-w-lg flex-col gap-3 rounded-2xl border border-border bg-card p-5 text-card-foreground">
      <h3 className="font-semibold">Write a review</h3>
      <label className="flex flex-col gap-1 text-sm font-semibold">
        Rating
        <select
          className="min-h-11 rounded-xl border border-border bg-background px-3"
          value={rating}
          onChange={(event) => setRating(Number(event.target.value))}
        >
          {[5, 4, 3, 2, 1].map((value) => (
            <option key={value} value={value}>{value}</option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-sm font-semibold">
        Title (optional)
        <input className="min-h-11 rounded-xl border border-border bg-background px-3" value={title} maxLength={120} onChange={(event) => setTitle(event.target.value)} />
      </label>
      <label className="flex flex-col gap-1 text-sm font-semibold">
        Review (optional)
        <textarea className="min-h-24 rounded-xl border border-border bg-background px-3" value={body} maxLength={2000} onChange={(event) => setBody(event.target.value)} />
      </label>
      <button type="submit" className={actionClass} disabled={saving}>{saving ? "Saving…" : "Submit review"}</button>
    </form>
  );
}
