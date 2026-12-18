import type { Request, Response } from "express";
import { Router } from "express";
import type { AuthPrincipal } from "../../middleware/auth.js";
import { limitAdminWrite } from "../../middleware/rate-limit.js";
import { validate } from "../../middleware/validate.js";
import { requireSuperAdmin } from "../../middleware/auth.js";
import {
  assignRoleSchema,
  auditQuerySchema,
  customerQuerySchema,
  idParamsSchema,
  inviteStaffSchema,
  staffQuerySchema,
  updateUserSchema,
} from "./schemas.js";
import {
  assignRole,
  getCustomer,
  inviteStaff,
  listAuditLog,
  listCustomers,
  listStaff,
  updateUserStatus,
} from "./service.js";

export const customerAdminRoutes = Router();

export const peopleRoutes = Router();

function actorFor(req: Request, res: Response) {
  const { userId, role } = res.locals.auth as AuthPrincipal;
  return { userId, role, ip: req.ip ?? req.socket.remoteAddress ?? null };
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

/** Super-Admin-only: list back-office users, invite, and assign roles. */
export const staffAdminRoutes = Router();

peopleRoutes.patch(
  "/:id/status",
  validate(idParamsSchema, "params"),
  validate(updateUserSchema),
  async (req, res) => {
    const { id } = res.locals.validated.params as { id: string };
    const input = res.locals.validated.body as import("./schemas.js").UpdateUserInput;
    res.status(200).json(await updateUserStatus(actorFor(req, res), id, input));
  },
);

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
  requireSuperAdmin,
  limitAdminWrite,
  validate(inviteStaffSchema),
  async (req, res) => {
    const input = res.locals.validated.body as import("./schemas.js").InviteStaffInput;
    res.status(201).json(await inviteStaff(actorFor(req, res), input));
  },
);

staffAdminRoutes.post(
  "/:id/role",
  requireSuperAdmin,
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
