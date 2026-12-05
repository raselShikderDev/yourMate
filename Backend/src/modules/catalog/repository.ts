import { Prisma, ProductStatus } from "@prisma/client";
import type { CatalogQuery } from "./schemas.js";

const categorySelect = {
  id: true,
  name: true,
  slug: true,
  description: true,
} satisfies Prisma.CategorySelect;

const productInclude = {
  category: { select: categorySelect },
  brand: {
    select: {
      id: true,
      name: true,
      slug: true,
    },
  },
  variants: {
    orderBy: [
      { isDefault: "desc" },
      { sku: "asc" },
    ],
    include: {
      inventoryLevels: {
        select: {
          onHand: true,
          reserved: true,
        },
      },
    },
  },
} satisfies Prisma.ProductInclude;

export type CatalogProductRow = Prisma.ProductGetPayload<{
  include: typeof productInclude;
}>;

export type CategoryRow = Prisma.CategoryGetPayload<{
  select: typeof categorySelect;
}>;

/** Treat user-supplied %, _ and backslash as literal search characters. */
function escapeLikePattern(value: string): string {
  return value.replace(/[\\%_]/g, "\\$&");
}

function productWhere(query: CatalogQuery): Prisma.ProductWhereInput {
  const where: Prisma.ProductWhereInput = {
    status: ProductStatus.ACTIVE,
  };

  if (query.category) {
    where.category = { slug: query.category };
  }

  if (query.q) {
    const search = escapeLikePattern(query.q);
    where.OR = [
      { name: { contains: search, mode: "insensitive" } },
      { description: { contains: search, mode: "insensitive" } },
    ];
  }

  return where;
}

export function findCategories(tx: Prisma.TransactionClient): Promise<CategoryRow[]> {
  return tx.category.findMany({
    select: categorySelect,
    orderBy: [{ name: "asc" }, { id: "asc" }],
  });
}

export function countProducts(
  tx: Prisma.TransactionClient,
  query: CatalogQuery,
): Promise<number> {
  return tx.product.count({ where: productWhere(query) });
}

export function findProducts(
  tx: Prisma.TransactionClient,
  query: CatalogQuery,
): Promise<CatalogProductRow[]> {
  return tx.product.findMany({
    where: productWhere(query),
    include: productInclude,
    orderBy: [{ name: "asc" }, { id: "asc" }],
    skip: (query.page - 1) * query.pageSize,
    take: query.pageSize,
  });
}

export function findProductBySlug(
  tx: Prisma.TransactionClient,
  slug: string,
): Promise<CatalogProductRow | null> {
  return tx.product.findFirst({
    where: { slug, status: ProductStatus.ACTIVE },
    include: productInclude,
  });
}