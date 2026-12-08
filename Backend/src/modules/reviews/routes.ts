import { Router } from "express";
import { ProductStatus } from "@prisma/client";
import { requireAuth, requireCustomer } from "../../middleware/auth.js";
import { requireCsrf } from "../../middleware/csrf.js";
import { validate } from "../../middleware/validate.js";
import { NotFoundError } from "../../lib/errors.js";
import { prisma } from "../../lib/prisma.js";
import {
  productParamsSchema,
  productReviewsQuerySchema,
  reviewInputSchema,
  type ProductParams,
} from "./schemas.js";
import {
  deleteReview,
  listProductReviews,
  upsertReview,
} from "./service.js";

export const reviewRoutes = Router();

/** Resolve an active product by slug, or signal a 404. */
async function requireProductBySlug(slug: string): Promise<string> {
  const product = await prisma.product.findFirst({
    where: { slug, status: ProductStatus.ACTIVE },
    select: { id: true },
  });
  if (!product) throw new NotFoundError("Product not found");
  return product.id;
}

/** Public: read reviews for a product by slug. */
reviewRoutes.get(
  "/products/:slug/reviews",
  validate(productParamsSchema, "params"),
  validate(productReviewsQuerySchema, "query"),
  async (req, res) => {
    const { slug } = res.locals.validated.params as ProductParams;
    const productId = await requireProductBySlug(slug);
    res.status(200).json(await listProductReviews(productId, res.locals.validated.query));
  },
);

/** Customer: create or update your review of a product. */
reviewRoutes.post(
  "/products/:slug/reviews",
  requireAuth,
  requireCustomer,
  requireCsrf,
  validate(productParamsSchema, "params"),
  validate(reviewInputSchema),
  async (req, res) => {
    const { slug } = res.locals.validated.params as ProductParams;
    const productId = await requireProductBySlug(slug);
    const { userId } = res.locals.auth;
    const review = await upsertReview(userId, productId, res.locals.validated.body);
    res.status(201).json(review);
  },
);

/** Customer: delete your own review. */
reviewRoutes.delete(
  "/products/:slug/reviews/:id",
  requireAuth,
  requireCustomer,
  requireCsrf,
  async (req, res) => {
    const { userId } = res.locals.auth;
    res.status(200).json(await deleteReview(userId, String(req.params.id)));
  },
);
