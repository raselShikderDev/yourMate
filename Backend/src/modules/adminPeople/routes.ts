import type { Request, Response } from "express";
import { Router } from "express";
import type { AuthPrincipal } from "../../middleware/auth.js";
import { limitAdminWrite } from "../../middleware/rate-limit.js";
import { validate } from "../../middleware/validate.js";
import {
  assignRoleSchema,
  auditQuerySchema,
  customerQuerySchema,
  idParamsSchema,
  inviteStaffSchema,
  staffQuerySchema,
  updateCustomerSchema,
} from "./schemas.js";
import {
  assignRole,
  getCustomer,
  inviteStaff,
  listAuditLog,
  listCustomers,
  listStaff,
  updateCustomer,
} from "./service.js";

export const customerAdminRoutes = Router();

function actorFor(req: Request, res: Response) {
  const { userId } = res.locals.auth as AuthPrincipal;
  return { userId, ip: req.ip ?? req.socket.remoteAddress ?? null };
}

customerAdminRoutes.get(
  "/",
  validate(customerQuerySchema, "query"),
  async (_req, res) => {
    const query = res.locals.validated.query as import("./schemas.js").CustomerQuery;
    res.status(200).json(await listCustomers(query));
  },
);

customerAdminRoutes.get(
  "/:id",
  validate(idParamsSchema, "params"),
  async (req, res) => {
    const { id } = res.locals.validated.params as { id: string };
    res.status(200).json(await getCustomer(id));
  },
);

customerAdminRoutes.patch(
  "/:id",
  validate(idParamsSchema, "params"),
  validate(updateCustomerSchema),
  async (req, res) => {
    const { id } = res.locals.validated.params as { id: string };
    const input = res.locals.validated.body as import("./schemas.js").UpdateCustomerInput;
    res.status(200).json(await updateCustomer(actorFor(req, res), id, input));
  },
);

/** Super-Admin-only: list back-office users, invite, and assign roles. */
export const staffAdminRoutes = Router();

staffAdminRoutes.get(
  "/",
  validate(staffQuerySchema, "query"),
  async (_req, res) => {
    const query = res.locals.validated.query as import("./schemas.js").StaffQuery;
    res.status(200).json(await listStaff(query));
  },
);

staffAdminRoutes.post(
  "/invite",
  limitAdminWrite,
  validate(inviteStaffSchema),
  async (req, res) => {
    const input = res.locals.validated.body as import("./schemas.js").InviteStaffInput;
    res.status(201).json(await inviteStaff(actorFor(req, res), input));
  },
);

staffAdminRoutes.post(
  "/:id/role",
  limitAdminWrite,
  validate(idParamsSchema, "params"),
  validate(assignRoleSchema),
  async (req, res) => {
    const { id } = res.locals.validated.params as { id: string };
    const input = res.locals.validated.body as import("./schemas.js").AssignRoleInput;
    res.status(200).json(await assignRole(actorFor(req, res), id, input));
  },
);

/** ADMIN-gated audit-log viewer. */
export const auditRoutes = Router();

auditRoutes.get(
  "/",
  validate(auditQuerySchema, "query"),
  async (_req, res) => {
    const query = res.locals.validated.query as import("./schemas.js").AuditQuery;
    res.status(200).json(await listAuditLog(query));
  },
);
