import { z } from "zod";

const slug = z
  .string()
  .trim()
  .min(1)
  .max(120)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers, and dashes");

const cents = z.number().int().min(0).max(2_147_483_647);

export const productStatusSchema = z.enum(["DRAFT", "ACTIVE", "ARCHIVED"]);

export const offerLabelSchema = z.enum(["Flash deal", "Clearance", "Bundle"]);

export const offerFields = {
  offerPercent: z.number().int().min(0).max(90).nullable().optional(),
  offerLabel: offerLabelSchema.nullable().optional(),
  offerEndsAt: z.string().datetime().nullable().optional(),
};

export const variantInputSchema = z.object({
  id: z.string().uuid().optional(),
  sku: z
    .string()
    .trim()
    .min(1)
    .max(64)
    .regex(/^[A-Za-z0-9_-]+$/, "Use letters, numbers, dashes, or underscores"),
  name: z.string().trim().min(1).max(120),
  priceCents: cents,
  isDefault: z.boolean().optional(),
}).strict();

export const createProductSchema = z.object({
  name: z.string().trim().min(1).max(200),
  slug,
  description: z.string().trim().min(1).max(4_000),
  status: productStatusSchema.default("DRAFT"),
  categoryId: z.string().uuid(),
  brandId: z.string().uuid(),
  variants: z.array(variantInputSchema).min(1).max(50),
  ...offerFields,
}).strict().refine(
  (p) => p.variants.filter((v) => v.isDefault).length <= 1,
  { message: "At most one variant can be the default" },
);

export const updateProductSchema = z.object({
  name: z.string().trim().min(1).max(200).optional(),
  slug: slug.optional(),
  description: z.string().trim().min(1).max(4_000).optional(),
  status: productStatusSchema.optional(),
  categoryId: z.string().uuid().optional(),
  brandId: z.string().uuid().optional(),
  ...offerFields,
}).strict();

export const createVariantSchema = z.object({
  sku: z
    .string()
    .trim()
    .min(1)
    .max(64)
    .regex(/^[A-Za-z0-9_-]+$/, "Use letters, numbers, dashes, or underscores"),
  name: z.string().trim().min(1).max(120),
  priceCents: cents,
  isDefault: z.boolean().default(false),
}).strict();

export const updateVariantSchema = z.object({
  sku: z
    .string()
    .trim()
    .min(1)
    .max(64)
    .regex(/^[A-Za-z0-9_-]+$/, "Use letters, numbers, dashes, or underscores")
    .optional(),
  name: z.string().trim().min(1).max(120).optional(),
  priceCents: cents.optional(),
  isDefault: z.boolean().optional(),
}).strict();

export const createCategorySchema = z.object({
  name: z.string().trim().min(1).max(120),
  slug,
  description: z.string().trim().max(500).optional(),
  parentId: z.string().uuid().nullable().optional(),
}).strict();

export const updateCategorySchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  slug: slug.optional(),
  description: z.string().trim().max(500).nullable().optional(),
  parentId: z.string().uuid().nullable().optional(),
}).strict();

export const createBrandSchema = z.object({
  name: z.string().trim().min(1).max(120),
  slug,
  description: z.string().trim().max(500).optional(),
}).strict();

export const updateBrandSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  slug: slug.optional(),
  description: z.string().trim().max(500).nullable().optional(),
}).strict();

export const adjustInventorySchema = z.object({
  variantId: z.string().uuid(),
  warehouseId: z.string().uuid(),
  // Positive restocks; negative writes are rejected here — adjustments use an
  // explicit signed delta with a reason, validated below.
  delta: z.number().int().refine((n) => n !== 0, "Adjustment cannot be zero"),
  reason: z.string().trim().min(1).max(300),
}).strict();

export const idParamsSchema = z.object({
  id: z.string().uuid(),
}).strict();

export type CreateProductInput = z.infer<typeof createProductSchema>;
export type UpdateProductInput = z.infer<typeof updateProductSchema>;
export type CreateVariantInput = z.infer<typeof createVariantSchema>;
export type UpdateVariantInput = z.infer<typeof updateVariantSchema>;
export type CreateCategoryInput = z.infer<typeof createCategorySchema>;
export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>;
export type CreateBrandInput = z.infer<typeof createBrandSchema>;
export type UpdateBrandInput = z.infer<typeof updateBrandSchema>;
export type AdjustInventoryInput = z.infer<typeof adjustInventorySchema>;
export type IdParams = z.infer<typeof idParamsSchema>;
