import { z } from "zod";

const requiredText = (max: number) =>
  z.string().min(1).max(max).refine((value) => value.trim().length > 0, "Must not be blank");

export const checkoutAddressSchema = z.object({
  fullName: requiredText(160),
  line1: requiredText(200),
  line2: z.string().max(200).optional(),
  city: requiredText(100),
  state: requiredText(100),
  postalCode: requiredText(24),
  country: z.string().regex(/^[A-Z]{2}$/, "Use a two-letter uppercase country code"),
  phone: z.string().min(3).max(32).optional(),
}).strict();

export const checkoutSchema = z.object({
  address: checkoutAddressSchema,
  shippingMethod: z.enum(["standard", "express"]),
  email: z.string().email().max(254).optional(),
}).strict();

export const idempotencyKeySchema = z.string().min(1).max(128);