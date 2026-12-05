import { Router } from "express";
import { validate } from "../../middleware/validate.js";
import {
  catalogQuerySchema,
  productParamsSchema,
  type CatalogQuery,
  type ProductParams,
} from "./schemas.js";
import { getProduct, listCategories, listProducts } from "./service.js";

/** Mounted at /api/v1/store in Batch 4, Part 2. */
export const catalogRoutes = Router();

catalogRoutes.get("/categories", async (_req, res) => {
  res.status(200).json(await listCategories());
});

catalogRoutes.get(
  "/products",
  validate(catalogQuerySchema, "query"),
  async (_req, res) => {
    const query = res.locals.validated.query as CatalogQuery;
    res.status(200).json(await listProducts(query));
  },
);

catalogRoutes.get(
  "/products/:slug",
  validate(productParamsSchema, "params"),
  async (_req, res) => {
    const params = res.locals.validated.params as ProductParams;
    res.status(200).json(await getProduct(params.slug));
  },
);