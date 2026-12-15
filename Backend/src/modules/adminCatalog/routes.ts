import type { Request, Response } from "express";
import { Router } from "express";
import { z } from "zod";
import type { AuthPrincipal } from "../../middleware/auth.js";
import { limitAdminWrite } from "../../middleware/rate-limit.js";
import { validate } from "../../middleware/validate.js";
import {
  adjustInventorySchema,
  createBrandSchema,
  createCategorySchema,
  createProductSchema,
  createVariantSchema,
  idParamsSchema,
  updateBrandSchema,
  updateCategorySchema,
  updateProductSchema,
  updateVariantSchema,
} from "./schemas.js";
import {
  adjustInventory,
  archiveProduct,
  createBrand,
  createCategory,
  createProduct,
  createVariant,
  getAdminProduct,
  listAdminProducts,
  listBrands,
  listCategories,
  listMovements,
  listProductActivity,
  listWarehouses,
  updateBrand,
  updateCategory,
  updateProduct,
  updateVariant,
} from "./service.js";

export const adminCatalogRoutes = Router();

const listQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(1_000_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
  status: z.enum(["DRAFT", "ACTIVE", "ARCHIVED"]).optional(),
  q: z.string().trim().max(120).optional(),
}).strict();

const movementQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).default(50),
}).strict();

/** Build the audit actor from the authenticated principal and the request IP. */
function actorFor(req: Request, res: Response) {
  const { userId } = res.locals.auth as AuthPrincipal;
  return { userId, ip: req.ip ?? req.socket.remoteAddress ?? null };
}

// ---- Products ----
adminCatalogRoutes.get(
  "/products",
  validate(listQuerySchema, "query"),
  async (_req, res) => {
    // Coerced defaults mean page/pageSize are always present; the status enum
    // literal matches Prisma's ProductStatus.
    const query = res.locals.validated.query as {
      page: number;
      pageSize: number;
      status?: "DRAFT" | "ACTIVE" | "ARCHIVED";
      q?: string;
    };
    res.status(200).json(await listAdminProducts(query));
  },
);

adminCatalogRoutes.get(
  "/products/:id",
  validate(idParamsSchema, "params"),
  async (req, res) => {
    const { id } = res.locals.validated.params as { id: string };
    res.status(200).json(await getAdminProduct(id));
  },
);

adminCatalogRoutes.post(
  "/products",
  validate(createProductSchema),
  async (req, res) => {
    const created = await createProduct(
      actorFor(req, res),
      res.locals.validated.body as import("./schemas.js").CreateProductInput,
    );
    res.status(201).json(created);
  },
);

adminCatalogRoutes.patch(
  "/products/:id",
  validate(idParamsSchema, "params"),
  validate(updateProductSchema),
  async (req, res) => {
    const { id } = res.locals.validated.params as { id: string };
    const input = res.locals.validated.body as import("./schemas.js").UpdateProductInput;
    res.status(200).json(await updateProduct(actorFor(req, res), id, input));
  },
);

// Archiving is the soft delete; it never hard-deletes a product row.
adminCatalogRoutes.post(
  "/products/:id/archive",
  validate(idParamsSchema, "params"),
  async (req, res) => {
    const { id } = res.locals.validated.params as { id: string };
    res.status(200).json(await archiveProduct(actorFor(req, res), id));
  },
);

// The audit trail for a product (its own changes plus its variants' changes).
adminCatalogRoutes.get(
  "/products/:id/activity",
  validate(idParamsSchema, "params"),
  async (req, res) => {
    const { id } = res.locals.validated.params as { id: string };
    res.status(200).json(await listProductActivity(actorFor(req, res), id));
  },
);

// ---- Variants ----
adminCatalogRoutes.post(
  "/products/:id/variants",
  validate(idParamsSchema, "params"),
  validate(createVariantSchema),
  async (req, res) => {
    const { id } = res.locals.validated.params as { id: string };
    const input = res.locals.validated.body as import("./schemas.js").CreateVariantInput;
    res.status(201).json(await createVariant(actorFor(req, res), id, input));
  },
);

adminCatalogRoutes.patch(
  "/variants/:id",
  validate(idParamsSchema, "params"),
  validate(updateVariantSchema),
  async (req, res) => {
    const { id } = res.locals.validated.params as { id: string };
    const input = res.locals.validated.body as import("./schemas.js").UpdateVariantInput;
    res.status(200).json(await updateVariant(actorFor(req, res), id, input));
  },
);

// ---- Categories ----
adminCatalogRoutes.get("/categories", async (_req, res) => {
  res.status(200).json(await listCategories());
});

adminCatalogRoutes.post(
  "/categories",
  validate(createCategorySchema),
  async (req, res) => {
    const input = res.locals.validated.body as import("./schemas.js").CreateCategoryInput;
    res.status(201).json(await createCategory(actorFor(req, res), input));
  },
);

adminCatalogRoutes.patch(
  "/categories/:id",
  validate(idParamsSchema, "params"),
  validate(updateCategorySchema),
  async (req, res) => {
    const { id } = res.locals.validated.params as { id: string };
    const input = res.locals.validated.body as import("./schemas.js").UpdateCategoryInput;
    res.status(200).json(await updateCategory(actorFor(req, res), id, input));
  },
);

// ---- Brands ----
adminCatalogRoutes.get("/brands", async (_req, res) => {
  res.status(200).json(await listBrands());
});

adminCatalogRoutes.post(
  "/brands",
  validate(createBrandSchema),
  async (req, res) => {
    const input = res.locals.validated.body as import("./schemas.js").CreateBrandInput;
    res.status(201).json(await createBrand(actorFor(req, res), input));
  },
);

adminCatalogRoutes.patch(
  "/brands/:id",
  validate(idParamsSchema, "params"),
  validate(updateBrandSchema),
  async (req, res) => {
    const { id } = res.locals.validated.params as { id: string };
    const input = res.locals.validated.body as import("./schemas.js").UpdateBrandInput;
    res.status(200).json(await updateBrand(actorFor(req, res), id, input));
  },
);

// ---- Inventory ----
adminCatalogRoutes.get("/warehouses", async (_req, res) => {
  res.status(200).json(await listWarehouses());
});

adminCatalogRoutes.get(
  "/variants/:id/movements",
  validate(idParamsSchema, "params"),
  validate(movementQuerySchema, "query"),
  async (req, res) => {
    const { id } = res.locals.validated.params as { id: string };
    const { limit } = res.locals.validated.query as { limit: number };
    res.status(200).json(await listMovements(id, limit));
  },
);

adminCatalogRoutes.post(
  "/inventory/adjust",
  limitAdminWrite,
  validate(adjustInventorySchema),
  async (req, res) => {
    const input = res.locals.validated.body as import("./schemas.js").AdjustInventoryInput;
    res.status(200).json(await adjustInventory(actorFor(req, res), input));
  },
);
