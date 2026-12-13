import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import { env } from "./config/env.js";
import { checkDatabaseConnection } from "./lib/prisma.js";
import { checkRedisConnection } from "./lib/redis.js";
import { requireAdmin, requireAuth, requireCustomer, requireStaff, requireSuperAdmin } from "./middleware/auth.js";
import { requireCsrf } from "./middleware/csrf.js";
import { errorHandler, notFound } from "./middleware/error-handler.js";
import { requestId } from "./middleware/request-id.js";
import { adminOrderRoutes } from "./modules/admin/routes.js";
import { adminCatalogRoutes } from "./modules/adminCatalog/routes.js";
import { adminReportingRoutes } from "./modules/adminReporting/routes.js";
import { auditRoutes, customerAdminRoutes, staffAdminRoutes } from "./modules/adminPeople/routes.js";
import { authRoutes } from "./modules/auth/routes.js";
import { cartRoutes } from "./modules/cart/routes.js";
import { catalogRoutes } from "./modules/catalog/routes.js";
import { checkoutRoutes } from "./modules/checkout/routes.js";
import { customerOrderRoutes } from "./modules/orders/routes.js";
import { liveEventRoutes } from "./modules/live-events/routes.js";
import { paymentRoutes } from "./modules/payments/routes.js";
import { couponRoutes } from "./modules/coupons/routes.js";
import { reviewRoutes } from "./modules/reviews/routes.js";
import { customerTicketRoutes, staffTicketRoutes } from "./modules/tickets/routes.js";
import { provisionSuperAdmin } from "./modules/auth/provision-super-admin.js";

export const app = express();

app.disable("x-powered-by");
app.use(requestId);
app.use(helmet());
app.use(cors({ origin: env.CORS_ORIGIN, credentials: true }));
// The payment webhook needs the raw body to verify the gateway signature, so
// it is mounted before the global JSON parser (which would consume the stream).
app.use("/api/v1/payments", paymentRoutes);
app.use(express.json({ limit: "100kb" }));
app.use(cookieParser());

app.get("/api/v1/healthz", (_req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.status(200).json({ status: "ok" });
});

app.get("/api/v1/readyz", async (_req, res) => {
  const [database, redis] = await Promise.all([
    checkDatabaseConnection(),
    checkRedisConnection(),
  ]);

  res.setHeader("Cache-Control", "no-store");
  res.status(database && redis ? 200 : 503).json({
    status: database && redis ? "ready" : "not_ready",
    checks: {
      database: database ? "up" : "down",
      redis: redis ? "up" : "down",
    },
  });
});

// Landing route for the API-only backend: confirms the deployment is reachable
// when someone opens the root URL in a browser.
app.get("/", (_req, res) => {
  res.send("Welcome to YourMate - Rasel Shikder");
});
app.use("/api/v1/auth", (_req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  next();
}, authRoutes);

app.use("/api/v1/store", catalogRoutes);
app.use("/api/v1/store/cart", cartRoutes);
app.use("/api/v1/store/checkout", checkoutRoutes);
app.use("/api/v1/store/live-events", (_req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  next();
}, liveEventRoutes);

// STAFF-tier order desk. Registered BEFORE the ADMIN-gated /admin mount below:
// Express matches middleware in registration order, so "/admin" would otherwise
// capture "/admin/staff/*" and reject a STAFF user at the ADMIN gate. Keeping
// this on its own prefix gives a seasonal support hire the order desk and
// support queue without any ADMIN-only surface (coupons, catalog, people,
// money config) leaking under it.
app.use("/api/v1/admin/staff", requireAuth, requireStaff, requireCsrf);
app.use("/api/v1/admin/staff/orders", adminOrderRoutes);
app.use("/api/v1/admin/staff/tickets", staffTicketRoutes);

// SUPER_ADMIN-only: back-office user management and role assignment. Registered
// BEFORE the ADMIN-gated /admin mount so the higher-tier gate wins the match.
// The prefix deliberately avoids starting with "/admin/staff": that STAFF-gated
// mount would prefix-match "/admin/staff-*" and reject a Super Admin first.
app.use("/api/v1/admin/team", requireAuth, requireSuperAdmin, requireCsrf);
app.use("/api/v1/admin/team/users", staffAdminRoutes);

// ADMIN-tier back office. Gated at ADMIN+; the SUPER_ADMIN tier passes too.
app.use("/api/v1/admin", requireAuth, requireAdmin, requireCsrf);
app.use("/api/v1/admin/coupons", couponRoutes);
app.use("/api/v1/admin/catalog", adminCatalogRoutes);
app.use("/api/v1/admin/customers", customerAdminRoutes);
app.use("/api/v1/admin/audit-log", auditRoutes);
// Sales report and store settings both live on this router ("/sales", "/settings").
app.use("/api/v1/admin", adminReportingRoutes);
app.use("/api/v1/store", reviewRoutes);

app.use("/api/v1/account", requireAuth, requireCustomer, requireCsrf);
app.use("/api/v1/account/orders", customerOrderRoutes);
app.use("/api/v1/account/tickets", customerTicketRoutes);

app.use(notFound);
app.use(errorHandler);

// Provision the env-configured SUPER_ADMIN owner on startup. Runs on every cold
// start (including Vercel serverless), where the seed never executes. Idempotent.
void provisionSuperAdmin().catch((error) => {
  console.error("Failed to provision SUPER_ADMIN owner account:", error);
});