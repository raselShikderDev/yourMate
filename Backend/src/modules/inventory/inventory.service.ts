import type { Prisma } from "@prisma/client";
import { ConflictError, InternalServerError } from "../../lib/errors.js";
import {
  lockInventoryLevels,
  reserveLevel,
  type LockedInventoryLevel,
} from "./repository.js";

export type ReservationLine = {
  variantId: string;
  sku: string;
  quantity: number;
};

type Allocation = ReservationLine & {
  warehouseId: string;
};

type Shortage = {
  variantId: string;
  sku: string;
  requested: number;
  available: number;
  reason: "insufficient_stock" | "single_warehouse_required";
};

/**
 * Does not open a transaction.
 *
 * Checkout owns the interactive transaction and must already hold its
 * identity/cart locks. Movement references persist the chosen warehouse
 * for the later commit/release operation in Batch 6.
 *
 * Each line is allocated wholly to the first warehouse, in warehouse ID
 * order, that can fulfill it. It is not split across warehouses.
 */
export async function reserveInventory(
  tx: Prisma.TransactionClient,
  lines: ReservationLine[],
  orderId: string,
): Promise<void> {
  const seen = new Set<string>();

  for (const line of lines) {
    if (
      seen.has(line.variantId) ||
      !Number.isInteger(line.quantity) ||
      line.quantity < 1 ||
      line.quantity > 10
    ) {
      throw new InternalServerError("Invalid inventory reservation input");
    }

    seen.add(line.variantId);
  }

  const levels = await lockInventoryLevels(
    tx,
    lines.map((line) => line.variantId),
  );

  const levelsByVariant = new Map<string, LockedInventoryLevel[]>();

  for (const level of levels) {
    if (
      level.onHand < 0 ||
      level.reserved < 0 ||
      level.reserved > level.onHand
    ) {
      throw new InternalServerError("Inventory invariant violated");
    }

    const group = levelsByVariant.get(level.variantId) ?? [];
    group.push(level);
    levelsByVariant.set(level.variantId, group);
  }

  const allocations: Allocation[] = [];
  const shortages: Shortage[] = [];

  // The repository already ordered warehouse rows within each variant.
  // Sort lines too, keeping write ordering deterministic.
  const orderedLines = [...lines].sort((left, right) =>
    left.variantId < right.variantId
      ? -1
      : left.variantId > right.variantId
        ? 1
        : 0,
  );

  for (const line of orderedLines) {
    const candidates = levelsByVariant.get(line.variantId) ?? [];
    const available = candidates.reduce(
      (sum, level) => sum + level.onHand - level.reserved,
      0,
    );

    const warehouse = candidates.find(
      (level) => level.onHand - level.reserved >= line.quantity,
    );

    if (available < line.quantity || !warehouse) {
      shortages.push({
        variantId: line.variantId,
        sku: line.sku,
        requested: line.quantity,
        available,
        reason: available < line.quantity
          ? "insufficient_stock"
          : "single_warehouse_required",
      });
      continue;
    }

    allocations.push({
      ...line,
      warehouseId: warehouse.warehouseId,
    });
  }

  // Report every affected SKU before making any reservation writes.
  if (shortages.length > 0) {
    throw new ConflictError(
      "One or more cart lines cannot be fulfilled",
      {
        shortSkus: shortages.map((shortage) => shortage.sku),
        shortages,
      },
    );
  }

  for (const allocation of allocations) {
    await reserveLevel(tx, {
      ...allocation,
      orderId,
    });
  }
}