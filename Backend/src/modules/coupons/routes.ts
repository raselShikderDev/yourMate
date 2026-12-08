import { Router } from "express";
import { validate } from "../../middleware/validate.js";
import {
  createCouponSchema,
  updateCouponSchema,
} from "./schemas.js";
import {
  createCoupon,
  deleteCoupon,
  listCoupons,
  updateCoupon,
} from "./service.js";

export const couponRoutes = Router();

couponRoutes.get("/", async (_req, res) => {
  res.status(200).json({ items: await listCoupons() });
});

couponRoutes.post(
  "/",
  validate(createCouponSchema),
  async (req, res) => {
    const coupon = await createCoupon(res.locals.validated.body);
    res.status(201).json(coupon);
  },
);

couponRoutes.patch(
  "/:id",
  validate(updateCouponSchema),
  async (req, res) => {
    const id = String(req.params.id);
    const coupon = await updateCoupon(id, res.locals.validated.body);
    res.status(200).json(coupon);
  },
);

couponRoutes.delete("/:id", async (req, res) => {
  const id = String(req.params.id);
  res.status(200).json(await deleteCoupon(id));
});
