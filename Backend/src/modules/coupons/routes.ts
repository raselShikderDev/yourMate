import { Router } from "express";
import { z } from "zod";
import { validate } from "../../middleware/validate.js";
import {
  createCouponSchema,
  idParamsSchema,
  updateCouponSchema,
} from "./schemas.js";
import {
  createCoupon,
  deleteCoupon,
  listCouponActivity,
  listCoupons,
  updateCoupon,
} from "./service.js";
import type { AuthPrincipal } from "../../middleware/auth.js";
import type { Request, Response } from "express";

export const couponRoutes = Router();

function actorFor(req: Request, res: Response) {
  const { userId, role } = res.locals.auth as AuthPrincipal;
  return { userId, role, ip: req.ip ?? req.socket.remoteAddress ?? null };
}

const listSchema = z.object({
  scope: z.enum(["available", "deleted"]).optional().default("available"),
}).strict();

couponRoutes.get(
  "/",
  validate(listSchema, "query"),
  async (_req, res) => {
    const { scope } = res.locals.validated.query as { scope: "available" | "deleted" };
    res.status(200).json({ items: await listCoupons(scope) });
  },
);

couponRoutes.post(
  "/",
  validate(createCouponSchema),
  async (req, res) => {
    const coupon = await createCoupon(res.locals.validated.body, actorFor(req, res));
    res.status(201).json(coupon);
  },
);

couponRoutes.patch(
  "/:id",
  validate(updateCouponSchema),
  async (req, res) => {
    const id = String(req.params.id);
    const coupon = await updateCoupon(id, res.locals.validated.body, actorFor(req, res));
    res.status(200).json(coupon);
  },
);

couponRoutes.delete("/:id", async (req, res) => {
  const id = String(req.params.id);
  res.status(200).json(await deleteCoupon(id, actorFor(req, res)));
});

/** Activity trail for a single coupon: create, update, deactivate, delete. */
couponRoutes.get(
  "/:id/activity",
  validate(idParamsSchema, "params"),
  async (req, res) => {
    const { id } = res.locals.validated.params as { id: string };
    res.status(200).json({ items: await listCouponActivity(id) });
  },
);
