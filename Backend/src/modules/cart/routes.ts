import {
  Router,
  type Request,
  type Response,
} from "express";
import { env } from "../../config/env.js";
import {
  createOpaqueToken,
  isOpaqueToken,
} from "../../lib/ids.js";
import {
  requireAuth,
  requireCustomer,
  type AuthPrincipal,
} from "../../middleware/auth.js";
import { requireCsrf } from "../../middleware/csrf.js";
import { validate } from "../../middleware/validate.js";
import {
  addCartItemSchema,
  cartItemParamsSchema,
  updateCartItemSchema,
  type AddCartItemInput,
  type CartItemParams,
  type UpdateCartItemInput,
} from "./schemas.js";
import {
  addCartItem,
  cartLifetimeMs,
  getCart,
  removeCartItem,
  updateCartItem,
  type CartIdentity,
  type CartResult,
} from "./service.js";

/** Mounted at /api/v1/store/cart in Batch 4, Part 2. */
export const cartRoutes = Router();

cartRoutes.use((_req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  next();
});

/**
 * No access cookie means guest access.
 * An invalid or expired access cookie returns 401, never silently downgrades
 * an authenticated shopper into a guest. The client may refresh and retry.
 */
cartRoutes.use((req, res, next) => {
  const accessToken: unknown = req.cookies?.access_token;

  if (accessToken !== undefined) {
    return requireAuth(req, res, next);
  }

  return next();
});

cartRoutes.use((req, res, next) => {
  const principal = res.locals.auth as AuthPrincipal | undefined;

  if (principal) {
    return requireCustomer(req, res, next);
  }

  return next();
});

/**
 * Guest cart tokens are cookie credentials too, so guest mutations also
 * require double-submit CSRF. GET /cart bootstraps both cookies.
 */
cartRoutes.use(requireCsrf);

function identity(req: Request, res: Response): CartIdentity {
  const principal = res.locals.auth as AuthPrincipal | undefined;
  const guestToken: unknown = req.cookies?.cart_token;

  return {
    customerId: principal?.userId,
    guestToken: typeof guestToken === "string" ? guestToken : undefined,
  };
}

function sendCart(res: Response, result: CartResult): void {
  if (result.newGuestToken) {
    res.cookie("cart_token", result.newGuestToken, {
      httpOnly: true,
      secure: env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: cartLifetimeMs,
    });
  }

  // Only the public DTO is serialized, never the guest token.
  res.status(200).json(result.cart);
}

cartRoutes.get("/", async (req, res) => {
  const result = await getCart(identity(req, res));

  if (!isOpaqueToken(req.cookies?.csrf_token)) {
    res.cookie("csrf_token", createOpaqueToken(), {
      httpOnly: false,
      secure: env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: cartLifetimeMs,
    });
  }

  sendCart(res, result);
});

cartRoutes.post(
  "/items",
  validate(addCartItemSchema),
  async (req, res) => {
    const input = res.locals.validated.body as AddCartItemInput;
    sendCart(res, await addCartItem(identity(req, res), input));
  },
);

cartRoutes.patch(
  "/items/:variantId",
  validate(cartItemParamsSchema, "params"),
  validate(updateCartItemSchema),
  async (req, res) => {
    const params = res.locals.validated.params as CartItemParams;
    const input = res.locals.validated.body as UpdateCartItemInput;

    sendCart(
      res,
      await updateCartItem(identity(req, res), params.variantId, input.quantity),
    );
  },
);

cartRoutes.delete(
  "/items/:variantId",
  validate(cartItemParamsSchema, "params"),
  async (req, res) => {
    const params = res.locals.validated.params as CartItemParams;
    sendCart(res, await removeCartItem(identity(req, res), params.variantId));
  },
);
