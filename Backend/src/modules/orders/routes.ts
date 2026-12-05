import { Router, type RequestHandler } from "express";
import type { AuthPrincipal } from "../../middleware/auth.js";
import { validate } from "../../middleware/validate.js";
import {
  customerOrderQuerySchema,
  orderParamsSchema,
  type CustomerOrderQuery,
  type OrderParams,
} from "./schemas.js";
import {
  cancelCustomerOrder,
  getCustomerOrder,
  listCustomerOrders,
} from "./service.js";

export const customerOrderRoutes = Router();

const noStore: RequestHandler = (_req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  next();
};

customerOrderRoutes.use(noStore);

customerOrderRoutes.get(
  "/",
  validate(customerOrderQuerySchema, "query"),
  async (_req, res) => {
    const { userId } = res.locals.auth as AuthPrincipal;
    const query = res.locals.validated.query as CustomerOrderQuery;
    res.status(200).json(await listCustomerOrders(userId, query));
  },
);

customerOrderRoutes.get(
  "/:orderNumber",
  validate(orderParamsSchema, "params"),
  async (_req, res) => {
    const { userId } = res.locals.auth as AuthPrincipal;
    const { orderNumber } = res.locals.validated.params as OrderParams;
    res.status(200).json(await getCustomerOrder(userId, orderNumber));
  },
);

customerOrderRoutes.post(
  "/:orderNumber/cancel",
  validate(orderParamsSchema, "params"),
  async (req, res) => {
    const { userId } = res.locals.auth as AuthPrincipal;
    const { orderNumber } = res.locals.validated.params as OrderParams;
    const actor = { userId, ip: req.ip ?? req.socket.remoteAddress ?? null };
    res.status(200).json(await cancelCustomerOrder(actor, orderNumber));
  },
);