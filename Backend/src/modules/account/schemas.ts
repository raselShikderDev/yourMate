import { z } from "zod";
import { checkoutAddressSchema } from "../checkout/schemas.js";

/**
 * Profile update allows firstName/lastName only. Email is deliberately NOT
 * part of the schema: `.strict()` rejects any unknown key, so a request that
 * tries to change email fails validation before it reaches the service.
 */
const nameField = z.string().trim().min(1).max(80);

export const updateProfileSchema = z
  .object({
    firstName: nameField.optional(),
    lastName: nameField.optional(),
  })
  .strict()
  .refine(
    (value) => value.firstName !== undefined || value.lastName !== undefined,
    "At least one field is required",
  );

/**
 * The checkout address shape, copied verbatim. `addressUpsertSchema` is the
 * same schema (already `.strict()`), so an unknown key is rejected.
 */
export const addressSchema = checkoutAddressSchema;
export const addressUpsertSchema = addressSchema;

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type AddressInput = z.infer<typeof addressSchema>;
export type AddressUpsertInput = z.infer<typeof addressUpsertSchema>;
