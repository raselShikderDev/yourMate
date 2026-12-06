import { Router } from "express";
import { ValidationError } from "../../lib/errors.js";
import { requireAuth, requireCustomer, type AuthPrincipal } from "../../middleware/auth.js";
import { requireCsrf } from "../../middleware/csrf.js";
import { validate } from "../../middleware/validate.js";
import { checkoutSchema, idempotencyKeySchema, type CheckoutInput } from "./schemas.js";
import { placeOrder } from "./service.js";

export const checkoutRoutes = Router();

checkoutRoutes.post(
  "/",
  (_req, res, next) => {
    res.setHeader("Cache-Control", "no-store");
    next();
  },
  (req, res, next) => {
    if (req.cookies?.access_token !== undefined) {
      return requireAuth(req, res, next);
    }
    return next();
  },
  (req, res, next) => {
    if (res.locals.auth) return requireCustomer(req, res, next);
    return next();
  },
  requireCsrf,
  validate(checkoutSchema),
  async (req, res) => {
    const key = idempotencyKeySchema.safeParse(req.get("Idempotency-Key"));
    if (!key.success) {
      throw new ValidationError([
        { field: "headers.idempotency-key", message: "Provide a key of 1–128 characters" },
      ]);
    }

    const principal = res.locals.auth as AuthPrincipal | undefined;
    const guestToken: unknown = req.cookies?.cart_token;
    const result = await placeOrder(
      {
        customerId: principal?.userId,
        guestToken: typeof guestToken === "string" ? guestToken : undefined,
      },
      key.data,
      res.locals.validated.body as CheckoutInput,
    );
    res.status(result.status).json(result.body);
  },
);
