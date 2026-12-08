import { z } from "zod";

const requiredText = (max: number) =>
  z.string()
    .min(1)
    .max(max)
    .refine((value) => value.trim().length > 0, "Must not be blank");

/**
 * These schemas intentionally do not trim, lowercase, or add defaults.
 * The canonical request hash preserves the submitted field values.
 */
export const checkoutAddressSchema = z.object({
  fullName: requiredText(160),
  line1: requiredText(200),
  line2: z.string().max(200).optional(),
  city: requiredText(100),
  state: requiredText(100),
  postalCode: requiredText(24),
  country: z.string().regex(
    /^[A-Z]{2}$/,
    "Use a two-letter uppercase country code",
  ),
  phone: z.string().min(3).max(32).optional(),
}).strict();

export const checkoutSchema = z.object({
  address: checkoutAddressSchema,
  shippingMethod: z.enum(["standard", "express"]),
  email: z.string().email().max(254).optional(),
  // Optional discount code. An unrecognized code is rejected at checkout.
  couponCode: z.string().trim().min(1).max(40).optional(),
}).strict();

export const idempotencyKeySchema = z.string().min(1).max(128);

const centsSchema = z.number().int().min(0).max(2_147_483_647);

export const checkoutOrderItemSchema = z.object({
  variantId: z.string().uuid(),
  productName: z.string(),
  sku: z.string(),
  unitPriceCents: centsSchema,
  quantity: z.number().int().min(1).max(10),
  totalCents: centsSchema,
}).strict();

/**
 * Public wire format uses lowercase status/method values.
 * PostgreSQL/Prisma enums remain uppercase.
 *
 * A checkout summary is a historical response snapshot, not a live
 * order-detail response. Replaying it does not reflect later transitions.
 */
export const checkoutResponseSchema = z.object({
  id: z.string().uuid(),
  orderNumber: z.string().regex(/^SM-[0-9]+$/),
  status: z.literal("pending"),
  // A real gateway leaves the payment pending until its webhook confirms it,
  // so the checkout snapshot can report "pending" as well as a settled result.
  paymentStatus: z.enum(["paid", "failed", "pending"]),
  currency: z.literal("USD"),
  shippingMethod: z.enum(["standard", "express"]),
  subtotalCents: centsSchema,
  shippingCents: centsSchema,
  taxCents: centsSchema,
  discountCents: centsSchema,
  totalCents: centsSchema,
  items: z.array(checkoutOrderItemSchema).min(1),
  createdAt: z.string().datetime(),
}).strict();

export type CheckoutInput = z.infer<typeof checkoutSchema>;
export type CheckoutOrderItem = z.infer<typeof checkoutOrderItemSchema>;
export type CheckoutResponse = z.infer<typeof checkoutResponseSchema>;

export type CheckoutResult = {
  status: 201;
  body: CheckoutResponse;
  replayed: boolean;
};