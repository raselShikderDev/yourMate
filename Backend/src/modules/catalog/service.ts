import { Prisma } from "@prisma/client";
import { NotFoundError } from "../../lib/errors.js";
import { prisma } from "../../lib/prisma.js";
import {
  countProducts,
  findCategories,
  findProductBySlug,
  findProducts,
  type CatalogProductRow,
  type CategoryRow,
} from "./repository.js";
import type { CatalogQuery } from "./schemas.js";

export type CategoryDto = CategoryRow;

export type CatalogVariantDto = {
  id: string;
  sku: string;
  name: string;
  priceCents: number;
  isDefault: boolean;
  available: number;
};

export type CatalogProductDto = {
  id: string;
  name: string;
  slug: string;
  description: string;
  category: CategoryDto;
  brand: {
    id: string;
    name: string;
    slug: string;
  };
  currency: "USD";
  priceFromCents: number | null;
  available: number;
  variants: CatalogVariantDto[];
};

export type CatalogPageDto = {
  items: CatalogProductDto[];
  total: number;
  page: number;
  pageSize: number;
};

function productDto(product: CatalogProductRow): CatalogProductDto {
  const variants: CatalogVariantDto[] = product.variants.map((variant) => ({
    id: variant.id,
    sku: variant.sku,
    name: variant.name,
    priceCents: variant.priceCents,
    isDefault: variant.isDefault,
    available: variant.inventoryLevels.reduce(
      (sum, level) => sum + level.onHand - level.reserved,
      0,
    ),
  }));

  const priceFromCents = variants.reduce<number | null>(
    (lowest, variant) => lowest === null
      ? variant.priceCents
      : Math.min(lowest, variant.priceCents),
    null,
  );

  return {
    id: product.id,
    name: product.name,
    slug: product.slug,
    description: product.description,
    category: product.category,
    brand: product.brand,
    currency: "USD",
    priceFromCents,
    available: variants.reduce((sum, variant) => sum + variant.available, 0),
    variants,
  };
}

export async function listCategories(): Promise<{ items: CategoryDto[] }> {
  return prisma.$transaction(async (tx) => ({
    items: await findCategories(tx),
  }));
}

export async function listProducts(query: CatalogQuery): Promise<CatalogPageDto> {
  return prisma.$transaction(async (tx) => {
    const total = await countProducts(tx, query);
    const products = await findProducts(tx, query);

    return {
      items: products.map(productDto),
      total,
      page: query.page,
      pageSize: query.pageSize,
    };
  }, {
    isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
  });
}

export async function getProduct(slug: string): Promise<CatalogProductDto> {
  return prisma.$transaction(async (tx) => {
    const product = await findProductBySlug(tx, slug);
    if (!product) {
      throw new NotFoundError("Product not found");
    }
    return productDto(product);
  }, {
    isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
  });
}