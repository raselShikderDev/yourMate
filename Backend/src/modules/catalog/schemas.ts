import { z } from "zod";

export const catalogQuerySchema = z.object({
  category: z.string().trim().max(120).optional(),
  q: z.string().trim().max(120).optional(),
  page: z.coerce.number().int().min(1).max(1_000_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(12),
}).strict();

export const productParamsSchema = z.object({
  slug: z.string().min(1).max(200).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
}).strict();

export type CatalogQuery = z.infer<typeof catalogQuerySchema>;
export type ProductParams = z.infer<typeof productParamsSchema>;