import { MovementType, Prisma, ProductStatus } from "@prisma/client";
import {
  ConflictError,
  NotFoundError,
  ValidationError,
} from "../../lib/errors.js";
import { prisma } from "../../lib/prisma.js";
import { lockInventoryLevels } from "../inventory/repository.js";
import type {
  AdjustInventoryInput,
  CreateBrandInput,
  CreateCategoryInput,
  CreateProductInput,
  CreateVariantInput,
  UpdateBrandInput,
  UpdateCategoryInput,
  UpdateProductInput,
  UpdateVariantInput,
} from "./schemas.js";

const productInclude = {
  category: { select: { id: true, name: true, slug: true } },
  brand: { select: { id: true, name: true, slug: true } },
  variants: {
    orderBy: [{ isDefault: "desc" }, { sku: "asc" }],
    include: {
      inventoryLevels: { select: { onHand: true, reserved: true, warehouseId: true } },
    },
  },
} satisfies Prisma.ProductInclude;

export type AdminProductRow = Prisma.ProductGetPayload<{
  include: typeof productInclude;
}>;

function onHandOf(row: AdminProductRow): number {
  return row.variants.reduce(
    (sum, variant) =>
      sum + variant.inventoryLevels.reduce((s, level) => s + level.onHand, 0),
    0,
  );
}

export function productDto(row: AdminProductRow) {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    description: row.description,
    status: row.status,
    categoryId: row.categoryId,
    categoryName: row.category.name,
    brandId: row.brandId,
    brandName: row.brand.name,
    offerPercent: row.offerPercent,
    offerLabel: row.offerLabel,
    offerEndsAt: row.offerEndsAt ? row.offerEndsAt.toISOString() : null,
    variants: row.variants.map((variant) => ({
      id: variant.id,
      sku: variant.sku,
      name: variant.name,
      priceCents: variant.priceCents,
      isDefault: variant.isDefault,
      available: variant.inventoryLevels.reduce(
        (sum, level) => sum + level.onHand - level.reserved,
        0,
      ),
    })),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function withOnHand(row: AdminProductRow) {
  return { ...productDto(row), onHand: onHandOf(row) };
}

export type AdminProductDto = ReturnType<typeof withOnHand>;

// Reads use the same tolerated cold-pool options as the storefront catalog.
const readOptions = {
  isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
  maxWait: 15_000,
  timeout: 20_000,
};

const listOptions = {
  isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
  maxWait: 15_000,
  timeout: 20_000,
};

export async function listAdminProducts(query: {
  page: number;
  pageSize: number;
  status?: ProductStatus;
  q?: string;
}): Promise<{ items: AdminProductDto[]; total: number; page: number; pageSize: number }> {
  const where: Prisma.ProductWhereInput = {
    ...(query.status ? { status: query.status } : {}),
    ...(query.q
      ? { name: { contains: query.q, mode: "insensitive" } }
      : {}),
  };

  const [rows, total] = await Promise.all([
    prisma.product.findMany({
      where,
      include: productInclude,
      orderBy: [{ updatedAt: "desc" }, { id: "asc" }],
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
    prisma.product.count({ where }),
  ]);

  return {
    items: rows.map(withOnHand),
    total,
    page: query.page,
    pageSize: query.pageSize,
  };
}

export async function getAdminProduct(id: string): Promise<AdminProductDto> {
  const row = await prisma.product.findUnique({
    where: { id },
    include: productInclude,
  });
  if (!row) throw new NotFoundError("Product not found");
  return withOnHand(row);
}

function assertUniqueVariantDefaults(variants: CreateProductInput["variants"]): void {
  const defaults = variants.filter((v) => v.isDefault).length;
  if (defaults > 1) {
    throw new ValidationError([
      { field: "variants", message: "At most one variant can be the default" },
    ]);
  }
}

/** Does the unique SKU belong to some variant other than the one being saved? */
async function assertSkuAvailable(
  sku: string,
  excludeVariantId?: string,
): Promise<void> {
  const existing = await prisma.productVariant.findUnique({ where: { sku } });
  if (existing && existing.id !== excludeVariantId) {
    throw new ConflictError(`A variant with SKU ${sku} already exists`);
  }
}

export async function createProduct(
  actor: { userId: string; ip: string | null },
  input: CreateProductInput,
): Promise<AdminProductDto> {
  assertUniqueVariantDefaults(input.variants);

  const [category, brand] = await Promise.all([
    prisma.category.findUnique({ where: { id: input.categoryId } }),
    prisma.brand.findUnique({ where: { id: input.brandId } }),
  ]);
  if (!category) throw new NotFoundError("Category not found");
  if (!brand) throw new NotFoundError("Brand not found");

  const slugTaken = await prisma.product.findUnique({ where: { slug: input.slug } });
  if (slugTaken) throw new ConflictError("A product with this slug already exists");

  for (const variant of input.variants) {
    await assertSkuAvailable(variant.sku);
  }

  const product = await prisma.product.create({
    data: {
      name: input.name,
      slug: input.slug,
      description: input.description,
      status: input.status,
      categoryId: input.categoryId,
      brandId: input.brandId,
      offerPercent: input.offerPercent ?? null,
      offerLabel: input.offerLabel ?? null,
      offerEndsAt: input.offerEndsAt ? new Date(input.offerEndsAt) : null,
      variants: {
        create: input.variants.map((variant, index) => ({
          sku: variant.sku,
          name: variant.name,
          priceCents: variant.priceCents,
          isDefault: variant.isDefault ?? index === 0,
        })),
      },
    },
    include: productInclude,
  });

  await prisma.auditLog.create({
    data: {
      userId: actor.userId,
      action: "catalog.product.create",
      entityType: "product",
      entityId: product.id,
      ipAddress: actor.ip,
      metadata: { name: product.name, slug: product.slug, status: product.status },
    },
  });

  return withOnHand(product);
}

export async function updateProduct(
  actor: { userId: string; ip: string | null },
  id: string,
  input: UpdateProductInput,
): Promise<AdminProductDto> {
  const existing = await prisma.product.findUnique({ where: { id } });
  if (!existing) throw new NotFoundError("Product not found");

  if (input.slug && input.slug !== existing.slug) {
    const slugTaken = await prisma.product.findUnique({ where: { slug: input.slug } });
    if (slugTaken) throw new ConflictError("A product with this slug already exists");
  }

  const product = await prisma.product.update({
    where: { id },
    data: {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.slug !== undefined ? { slug: input.slug } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.status !== undefined ? { status: input.status } : {}),
      ...(input.categoryId !== undefined ? { categoryId: input.categoryId } : {}),
      ...(input.brandId !== undefined ? { brandId: input.brandId } : {}),
      ...(input.offerPercent !== undefined ? { offerPercent: input.offerPercent } : {}),
      ...(input.offerLabel !== undefined ? { offerLabel: input.offerLabel } : {}),
      ...(input.offerEndsAt !== undefined ? { offerEndsAt: input.offerEndsAt ? new Date(input.offerEndsAt) : null } : {}),
    },
    include: productInclude,
  });

  await prisma.auditLog.create({
    data: {
      userId: actor.userId,
      action: "catalog.product.update",
      entityType: "product",
      entityId: product.id,
      ipAddress: actor.ip,
      metadata: { before: { status: existing.status }, after: input },
    },
  });

  return withOnHand(product);
}

/** Archive is the soft delete for products: no hard delete, history stays valid. */
export async function archiveProduct(
  actor: { userId: string; ip: string | null },
  id: string,
): Promise<AdminProductDto> {
  const existing = await prisma.product.findUnique({ where: { id } });
  if (!existing) throw new NotFoundError("Product not found");

  const product = await prisma.product.update({
    where: { id },
    data: { status: ProductStatus.ARCHIVED },
    include: productInclude,
  });

  await prisma.auditLog.create({
    data: {
      userId: actor.userId,
      action: "catalog.product.archive",
      entityType: "product",
      entityId: product.id,
      ipAddress: actor.ip,
      metadata: { before: { status: existing.status }, after: { status: ProductStatus.ARCHIVED } },
    },
  });

  return withOnHand(product);
}

export async function createVariant(
  actor: { userId: string; ip: string | null },
  productId: string,
  input: CreateVariantInput,
): Promise<AdminProductDto> {
  const product = await prisma.product.findUnique({ where: { id: productId } });
  if (!product) throw new NotFoundError("Product not found");

  await assertSkuAvailable(input.sku);

  if (input.isDefault) {
    await prisma.productVariant.updateMany({
      where: { productId, isDefault: true },
      data: { isDefault: false },
    });
  }

  await prisma.productVariant.create({
    data: {
      productId,
      sku: input.sku,
      name: input.name,
      priceCents: input.priceCents,
      isDefault: input.isDefault,
    },
  });

  await prisma.auditLog.create({
    data: {
      userId: actor.userId,
      action: "catalog.variant.create",
      entityType: "product_variant",
      entityId: productId,
      ipAddress: actor.ip,
      metadata: { sku: input.sku, priceCents: input.priceCents },
    },
  });

  return getAdminProduct(productId);
}

export async function updateVariant(
  actor: { userId: string; ip: string | null },
  variantId: string,
  input: UpdateVariantInput,
): Promise<AdminProductDto> {
  const existing = await prisma.productVariant.findUnique({ where: { id: variantId } });
  if (!existing) throw new NotFoundError("Variant not found");

  if (input.sku && input.sku !== existing.sku) {
    await assertSkuAvailable(input.sku, variantId);
  }

  await prisma.$transaction(async (tx) => {
    if (input.isDefault) {
      await tx.productVariant.updateMany({
        where: { productId: existing.productId, isDefault: true },
        data: { isDefault: false },
      });
    }
    await tx.productVariant.update({
      where: { id: variantId },
      data: {
        ...(input.sku !== undefined ? { sku: input.sku } : {}),
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.priceCents !== undefined ? { priceCents: input.priceCents } : {}),
        ...(input.isDefault !== undefined ? { isDefault: input.isDefault } : {}),
      },
    });
  });

  await prisma.auditLog.create({
    data: {
      userId: actor.userId,
      action: "catalog.variant.update",
      entityType: "product_variant",
      entityId: variantId,
      ipAddress: actor.ip,
      metadata: { before: { sku: existing.sku, priceCents: existing.priceCents }, after: input },
    },
  });

  return getAdminProduct(existing.productId);
}

export async function listCategories() {
  const rows = await prisma.category.findMany({
    orderBy: [{ name: "asc" }, { id: "asc" }],
    include: { _count: { select: { products: true } } },
  });
  return {
    items: rows.map((row) => ({
      id: row.id,
      name: row.name,
      slug: row.slug,
      description: row.description,
      parentId: row.parentId,
      productCount: row._count.products,
    })),
  };
}

export async function createCategory(
  actor: { userId: string; ip: string | null },
  input: CreateCategoryInput,
) {
  const slugTaken = await prisma.category.findUnique({ where: { slug: input.slug } });
  if (slugTaken) throw new ConflictError("A category with this slug already exists");

  if (input.parentId) {
    const parent = await prisma.category.findUnique({ where: { id: input.parentId } });
    if (!parent) throw new NotFoundError("Parent category not found");
  }

  const category = await prisma.category.create({
    data: {
      name: input.name,
      slug: input.slug,
      description: input.description ?? null,
      parentId: input.parentId ?? null,
    },
  });

  await prisma.auditLog.create({
    data: {
      userId: actor.userId,
      action: "catalog.category.create",
      entityType: "category",
      entityId: category.id,
      ipAddress: actor.ip,
      metadata: { name: category.name, slug: category.slug },
    },
  });

  return category;
}

export async function updateCategory(
  actor: { userId: string; ip: string | null },
  id: string,
  input: UpdateCategoryInput,
) {
  const existing = await prisma.category.findUnique({ where: { id } });
  if (!existing) throw new NotFoundError("Category not found");

  if (input.slug && input.slug !== existing.slug) {
    const slugTaken = await prisma.category.findUnique({ where: { slug: input.slug } });
    if (slugTaken) throw new ConflictError("A category with this slug already exists");
  }
  if (input.parentId === id) {
    throw new ValidationError([
      { field: "parentId", message: "A category cannot be its own parent" },
    ]);
  }

  const category = await prisma.category.update({
    where: { id },
    data: {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.slug !== undefined ? { slug: input.slug } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.parentId !== undefined ? { parentId: input.parentId } : {}),
    },
  });

  await prisma.auditLog.create({
    data: {
      userId: actor.userId,
      action: "catalog.category.update",
      entityType: "category",
      entityId: category.id,
      ipAddress: actor.ip,
      metadata: { before: { name: existing.name }, after: input },
    },
  });

  return category;
}

export async function listBrands() {
  const rows = await prisma.brand.findMany({
    orderBy: [{ name: "asc" }, { id: "asc" }],
    include: { _count: { select: { products: true } } },
  });
  return {
    items: rows.map((row) => ({
      id: row.id,
      name: row.name,
      slug: row.slug,
      description: row.description,
      productCount: row._count.products,
    })),
  };
}

export async function createBrand(
  actor: { userId: string; ip: string | null },
  input: CreateBrandInput,
) {
  const slugTaken = await prisma.brand.findUnique({ where: { slug: input.slug } });
  if (slugTaken) throw new ConflictError("A brand with this slug already exists");

  const brand = await prisma.brand.create({
    data: {
      name: input.name,
      slug: input.slug,
      description: input.description ?? null,
    },
  });

  await prisma.auditLog.create({
    data: {
      userId: actor.userId,
      action: "catalog.brand.create",
      entityType: "brand",
      entityId: brand.id,
      ipAddress: actor.ip,
      metadata: { name: brand.name, slug: brand.slug },
    },
  });

  return brand;
}

export async function updateBrand(
  actor: { userId: string; ip: string | null },
  id: string,
  input: UpdateBrandInput,
) {
  const existing = await prisma.brand.findUnique({ where: { id } });
  if (!existing) throw new NotFoundError("Brand not found");

  if (input.slug && input.slug !== existing.slug) {
    const slugTaken = await prisma.brand.findUnique({ where: { slug: input.slug } });
    if (slugTaken) throw new ConflictError("A brand with this slug already exists");
  }

  const brand = await prisma.brand.update({
    where: { id },
    data: {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.slug !== undefined ? { slug: input.slug } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
    },
  });

  await prisma.auditLog.create({
    data: {
      userId: actor.userId,
      action: "catalog.brand.update",
      entityType: "brand",
      entityId: brand.id,
      ipAddress: actor.ip,
      metadata: { before: { name: existing.name }, after: input },
    },
  });

  return brand;
}

export async function listWarehouses() {
  const rows = await prisma.warehouse.findMany({ orderBy: [{ code: "asc" }] });
  return { items: rows.map((row) => ({ id: row.id, code: row.code, name: row.name })) };
}

export type InventoryMovementDto = {
  id: string;
  variantId: string;
  warehouseId: string;
  quantity: number;
  type: MovementType;
  reason: string | null;
  createdAt: string;
};

/** The movement ledger for a variant, newest first. Auditable stock history. */
export async function listMovements(
  variantId: string,
  limit = 50,
): Promise<{ items: InventoryMovementDto[] }> {
  const rows = await prisma.inventoryMovement.findMany({
    where: { variantId },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: Math.min(Math.max(limit, 1), 200),
  });
  return {
    items: rows.map((row) => ({
      id: row.id,
      variantId: row.variantId,
      warehouseId: row.warehouseId,
      quantity: row.quantity,
      type: row.type,
      reason: row.reason,
      createdAt: row.createdAt.toISOString(),
    })),
  };
}

/**
 * Adjust stock by a signed delta: positive restocks, negative writes down.
 * Always writes an InventoryMovement ledger row and updates InventoryLevel
 * under the same row lock as checkout, so the ledger stays consistent.
 */
export async function adjustInventory(
  actor: { userId: string; ip: string | null },
  input: AdjustInventoryInput,
) {
  const { variantId, warehouseId, delta, reason } = input;

  const [variant, warehouse] = await Promise.all([
    prisma.productVariant.findUnique({ where: { id: variantId } }),
    prisma.warehouse.findUnique({ where: { id: warehouseId } }),
  ]);
  if (!variant) throw new NotFoundError("Variant not found");
  if (!warehouse) throw new NotFoundError("Warehouse not found");

  return prisma.$transaction(async (tx) => {
    const levels = await lockInventoryLevels(tx, [variantId]);
    const existing = levels.find((candidate) => candidate.warehouseId === warehouseId);

    // A variant may have no level row at this warehouse yet (e.g. a new product).
    // Initialize it to zero so the adjustment below can apply and the ledger
    // stays consistent; existing rows are already locked FOR UPDATE.
    if (!existing) {
      await tx.inventoryLevel.create({
        data: { variantId, warehouseId, onHand: 0, reserved: 0 },
      });
    }

    const current = existing?.onHand ?? 0;
    const nextOnHand = current + delta;
    if (nextOnHand < 0) {
      throw new ValidationError([
        {
          field: "delta",
          message: `Adjustment would take on-hand below zero (${current} + ${delta})`,
        },
      ]);
    }

    await tx.inventoryLevel.update({
      where: { variantId_warehouseId: { variantId, warehouseId } },
      data: { onHand: nextOnHand },
    });

    await tx.inventoryMovement.create({
      data: {
        variantId,
        warehouseId,
        quantity: delta,
        type: delta > 0 ? MovementType.RESTOCK : MovementType.ADJUSTMENT,
        referenceType: "manual",
        reason,
      },
    });

    await tx.auditLog.create({
      data: {
        userId: actor.userId,
        action: "inventory.adjust",
        entityType: "inventory_level",
        entityId: `${variantId}:${warehouseId}`,
        ipAddress: actor.ip,
        metadata: {
          variantSku: variant.sku,
          before: current,
          after: nextOnHand,
          delta,
          reason,
        },
      },
    });

    return {
      variantId,
      warehouseId,
      onHand: nextOnHand,
      delta,
    };
  }, {
    isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
    maxWait: 5_000,
    timeout: 10_000,
  });
}

export type ProductActivityDto = {
  id: string;
  createdAt: string;
  action: string;
  actor: { firstName: string; lastName: string; email: string } | null;
  before: unknown;
  after: unknown;
  note: string | null;
};

/**
 * The audit trail for a product, newest first. Includes the product's own rows
 * (entityType "product"), every variant row (entityType "product_variant"), and
 * every inventory adjustment row (entityType "inventory_level", keyed by
 * "<variantId>:<warehouseId>").
 *
 * Note: variant-create rows are keyed by productId, while variant-update rows
 * are keyed by the variant's own id, so the entityId set is the product id plus
 * the ids of every variant under it.
 */
export async function listProductActivity(
  _actor: { userId: string; ip: string | null },
  productId: string,
): Promise<{ items: ProductActivityDto[] }> {
  const product = await prisma.product.findUnique({ where: { id: productId } });
  if (!product) throw new NotFoundError("Product not found");

  const variants = await prisma.productVariant.findMany({
    where: { productId },
    select: { id: true },
  });
  const entityIds = [productId, ...variants.map((variant) => variant.id)];

  const rows = await prisma.auditLog.findMany({
    where: {
      OR: [
        { entityType: "product", entityId: productId },
        { entityType: "product_variant", entityId: { in: entityIds } },
        ...variants.map((variant) => ({
          entityType: "inventory_level",
          entityId: { startsWith: `${variant.id}:` },
        })),
      ],
    },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    include: { user: { select: { firstName: true, lastName: true, email: true } } },
  });

  return {
    items: rows.map((row) => {
      const metadata = (row.metadata ?? {}) as Record<string, unknown>;
      // Rows with a before/after wrapper (updates, archives, inventory) expose
      // those directly. Create rows keep their created values in `metadata`, so
      // surface them as `after` so the UI can show what was created.
      const hasBefore = Object.prototype.hasOwnProperty.call(metadata, "before");
      const hasAfter = Object.prototype.hasOwnProperty.call(metadata, "after");
      return {
        id: row.id,
        createdAt: row.createdAt.toISOString(),
        action: row.action,
        actor: row.user
          ? {
              firstName: row.user.firstName,
              lastName: row.user.lastName,
              email: row.user.email,
            }
          : null,
        before: hasBefore ? metadata.before : null,
        after: hasAfter ? metadata.after : hasBefore ? null : metadata,
        note: typeof metadata.reason === "string" ? metadata.reason : null,
      };
    }),
  };
}
