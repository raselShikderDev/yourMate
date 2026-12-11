import type { Request, Response } from "express";
import { Router } from "express";
import type { AuthPrincipal } from "../../middleware/auth.js";
import { limitAdminWrite } from "../../middleware/rate-limit.js";
import { validate } from "../../middleware/validate.js";
import { reportQuerySchema, updateSettingsSchema } from "./schemas.js";
import { getSalesReport, getSettings, updateSettings } from "./service.js";

export const adminReportingRoutes = Router();

function actorFor(req: Request, res: Response) {
  const { userId } = res.locals.auth as AuthPrincipal;
  return { userId, ip: req.ip ?? req.socket.remoteAddress ?? null };
}

adminReportingRoutes.get(
  "/sales",
  validate(reportQuerySchema, "query"),
  async (_req, res) => {
    const query = res.locals.validated.query as import("./schemas.js").ReportQuery;
    res.status(200).json(await getSalesReport(query));
  },
);

adminReportingRoutes.get("/settings", async (_req, res) => {
  res.status(200).json(await getSettings());
});

adminReportingRoutes.patch(
  "/settings",
  limitAdminWrite,
  validate(updateSettingsSchema),
  async (req, res) => {
    const input = res.locals.validated.body as import("./schemas.js").UpdateSettingsInput;
    res.status(200).json(await updateSettings(actorFor(req, res), input));
  },
);
