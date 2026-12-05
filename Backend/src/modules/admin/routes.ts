import { Router } from "express";
import type { AuthPrincipal } from "../../middleware/auth.js";
import { validate } from "../../middleware/validate.js";
import {
  orderParamsSchema,
  orderTransitionSchema,
  staffOrderQuerySchema,
  type OrderParams,
  type OrderTransitionInput,
  type StaffOrderQuery,
} from "../orders/schemas.js";
import {
  getStaffOrder,
  listStaffOrders,
  transitionStaffOrder,
} from "../orders/service.js";

export const adminOrderRoutes = Router();

adminOrderRoutes.use((_req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  next();
});

adminOrderRoutes.get(
  "/",
  validate(staffOrderQuerySchema, "query"),
  async (_req, res) => {
    const query = res.locals.validated.query as StaffOrderQuery;
    res.status(200).json(await listStaffOrders(query));
  },
);

adminOrderRoutes.get(
  "/:orderNumber",
  validate(orderParamsSchema, "params"),
  async (_req, res) => {
    const { orderNumber } = res.locals.validated.params as OrderParams;
    res.status(200).json(await getStaffOrder(orderNumber));
  },
);

adminOrderRoutes.post(
  "/:orderNumber/transition",
  validate(orderParamsSchema, "params"),
  validate(orderTransitionSchema),
  async (req, res) => {
    const { userId } = res.locals.auth as AuthPrincipal;
    const { orderNumber } = res.locals.validated.params as OrderParams;
    const { to, reason } = res.locals.validated.body as OrderTransitionInput;
    const actor = { userId, ip: req.ip ?? req.socket.remoteAddress ?? null };
    res.status(200).json(await transitionStaffOrder(actor, { orderNumber, to, reason }));
  },
);