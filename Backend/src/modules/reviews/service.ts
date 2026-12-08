import { Prisma } from "@prisma/client";
import { ConflictError, NotFoundError } from "../../lib/errors.js";
import { prisma } from "../../lib/prisma.js";
import type { ProductReviewsQuery, ReviewInput } from "./schemas.js";

/** A review as the storefront sees it. */
export type ReviewDto = {
  id: string;
  rating: number;
  title: string | null;
  body: string | null;
  authorFirstName: string;
  createdAt: string;
};

export type ReviewPageDto = {
  items: ReviewDto[];
  total: number;
  page: number;
  pageSize: number;
  averageRating: number | null;
};

const selectReview = {
  id: true,
  rating: true,
  title: true,
  body: true,
  createdAt: true,
  user: { select: { firstName: true } },
} satisfies Prisma.ReviewSelect;

type ReviewRow = Prisma.ReviewGetPayload<{ select: typeof selectReview }>;

function toDto(row: ReviewRow): ReviewDto {
  return {
    id: row.id,
    rating: row.rating,
    title: row.title,
    body: row.body,
    authorFirstName: row.user.firstName,
    createdAt: row.createdAt.toISOString(),
  };
}

/** Public read path: recent reviews plus an average rating for a product. */
export async function listProductReviews(
  productId: string,
  query: ProductReviewsQuery,
): Promise<ReviewPageDto> {
  const [rows, total, aggregate] = await Promise.all([
    prisma.review.findMany({
      where: { productId },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
      select: selectReview,
    }),
    prisma.review.count({ where: { productId } }),
    prisma.review.aggregate({
      where: { productId },
      _avg: { rating: true },
    }),
  ]);

  return {
    items: rows.map(toDto),
    total,
    page: query.page,
    pageSize: query.pageSize,
    averageRating: aggregate._avg.rating === null ? null : Number(aggregate._avg.rating.toFixed(2)),
  };
}

/**
 * Create or replace the signed-in customer's review of a product. A customer
 * may only review a product they have purchased (a completed order containing
 * it). Reviewing again replaces the prior review (upsert by user+product).
 */
export async function upsertReview(
  userId: string,
  productId: string,
  input: ReviewInput,
): Promise<ReviewDto> {
  const product = await prisma.product.findUnique({ where: { id: productId }, select: { id: true } });
  if (!product) throw new NotFoundError("Product not found");

  // Purchase gate: at least one order the customer placed contains the product.
  const purchased = await prisma.orderItem.findFirst({
    where: {
      variant: { productId },
      order: { userId, status: "COMPLETED" },
    },
    select: { id: true },
  });
  if (!purchased) {
    throw new ConflictError("Only a purchased product can be reviewed");
  }

  const row = await prisma.review.upsert({
    where: { productId_userId: { productId, userId } },
    create: { productId, userId, rating: input.rating, title: input.title, body: input.body },
    update: { rating: input.rating, title: input.title, body: input.body },
    select: selectReview,
  });
  return toDto(row);
}

export async function deleteReview(userId: string, id: string): Promise<{ deleted: true }> {
  const existing = await prisma.review.findUnique({ where: { id } });
  if (!existing) throw new NotFoundError("Review not found");
  if (existing.userId !== userId) throw new ConflictError("You can only delete your own review");
  await prisma.review.delete({ where: { id } });
  return { deleted: true };
}
