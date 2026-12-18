import { z } from "zod";

const centsSchema = z.number().int().min(0).max(2_147_483_647);

/** At most one of percentOffBps / amountOffCents must be provided. */
export const createCouponSchema = z.object({
  code: z.string().trim().min(1).max(40)
    .regex(/^[A-Z0-9_-]+$/i, "Use letters, numbers, dashes, or underscores"),
  percentOffBps: z.number().int().min(1).max(10_000).optional(),
  amountOffCents: centsSchema.optional(),
  minSubtotalCents: centsSchema.default(0),
  maxRedemptions: z.number().int().min(1).max(1_000_000).optional(),
  expiresAt: z.string().datetime().optional(),
  active: z.boolean().default(true),
}).strict().refine(
  (c) => (c.percentOffBps !== undefined) !== (c.amountOffCents !== undefined),
  { message: "Provide exactly one of percentOffBps or amountOffCents" },
);

export const updateCouponSchema = z.object({
  active: z.boolean().optional(),
  minSubtotalCents: centsSchema.optional(),
  maxRedemptions: z.number().int().min(1).max(1_000_000).nullable().optional(),
  expiresAt: z.string().datetime().nullable().optional(),
}).strict();

export const idParamsSchema = z.object({
  id: z.string().uuid(),
}).strict();

export type CreateCouponInput = z.infer<typeof createCouponSchema>;
export type UpdateCouponInput = z.infer<typeof updateCouponSchema>;
