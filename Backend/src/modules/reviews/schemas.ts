import { z } from "zod";

const reviewText = (max: number) =>
  z.string().trim().min(1).max(max);

export const reviewInputSchema = z.object({
  rating: z.number().int().min(1).max(5),
  title: reviewText(120).optional(),
  body: reviewText(2000).optional(),
}).strict();

export const productReviewsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(1_000_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(10),
}).strict();

export const productParamsSchema = z.object({
  slug: z.string().min(1).max(200).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
}).strict();

export type ReviewInput = z.infer<typeof reviewInputSchema>;
export type ProductReviewsQuery = z.infer<typeof productReviewsQuerySchema>;
export type ProductParams = z.infer<typeof productParamsSchema>;
