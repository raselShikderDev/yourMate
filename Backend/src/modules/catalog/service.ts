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
  offerPercent: number | null;
  offerLabel: string | null;
  offerEndsAt: string | null;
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
    offerPercent: product.offerPercent,
    offerLabel: product.offerLabel,
    offerEndsAt: product.offerEndsAt ? product.offerEndsAt.toISOString() : null,
    variants,
  };
}

export async function listCategories(): Promise<{ items: CategoryDto[] }> {
  // Read-only queries run without a wrapping transaction: each find is
  // individually consistent, and opening a RepeatableRead transaction here
  // forces a pooled-connection acquisition + extra round-trips that time out
  // (Prisma P2028) against Neon's transaction-mode pooler under cold pools.
  return { items: await findCategories(prisma) };
}

export async function listProducts(query: CatalogQuery): Promise<CatalogPageDto> {
  const total = await countProducts(prisma, query);
  const products = await findProducts(prisma, query);

  return {
    items: products.map(productDto),
    total,
    page: query.page,
    pageSize: query.pageSize,
  };
}

export async function getProduct(slug: string): Promise<CatalogProductDto> {
  const product = await findProductBySlug(prisma, slug);
  if (!product) {
    throw new NotFoundError("Product not found");
  }
  return productDto(product);
}