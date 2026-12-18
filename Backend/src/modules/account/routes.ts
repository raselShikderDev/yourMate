import { Router, type RequestHandler } from "express";
import type { AuthPrincipal } from "../../middleware/auth.js";
import { validate } from "../../middleware/validate.js";
import {
  addressUpsertSchema,
  updateProfileSchema,
  type AddressUpsertInput,
  type UpdateProfileInput,
} from "./schemas.js";
import { listAddresses, updateProfile, upsertAddress } from "./service.js";

/**
 * Customer profile/address routes. Mounted under the existing
 * `/api/v1/account` middleware chain (`requireAuth, requireCustomer,
 * requireUnsuspended, requireCsrf`) in app.ts — the principal and CSRF proof
 * are already established before this router runs, so there is no inline gate
 * here.
 */
export const accountProfileRoutes = Router();
export const accountAddressRoutes = Router();

const noStore: RequestHandler = (_req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  next();
};

accountProfileRoutes.patch(
  "/",
  noStore,
  validate(updateProfileSchema),
  async (_req, res) => {
    const { userId } = res.locals.auth as AuthPrincipal;
    const input = res.locals.validated.body as UpdateProfileInput;
    res.status(200).json({ user: await updateProfile(userId, input) });
  },
);

accountAddressRoutes.get("/", noStore, async (_req, res) => {
  const { userId } = res.locals.auth as AuthPrincipal;
  res.status(200).json({ items: await listAddresses(userId) });
});

accountAddressRoutes.put(
  "/",
  noStore,
  validate(addressUpsertSchema),
  async (_req, res) => {
    const { userId } = res.locals.auth as AuthPrincipal;
    const input = res.locals.validated.body as AddressUpsertInput;
    res.status(200).json({ address: await upsertAddress(userId, input) });
  },
);
