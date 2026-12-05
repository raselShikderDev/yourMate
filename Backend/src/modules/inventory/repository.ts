import { MovementType, Prisma } from "@prisma/client";

export type LockedInventoryLevel = {
  variantId: string;
  warehouseId: string;
  onHand: number;
  reserved: number;
};

/**
 * All inventory writers must use this ordering.
 * Variant and warehouse identity columns must not be changed in place.
 */
export async function lockInventoryLevels(
  tx: Prisma.TransactionClient,
  variantIds: string[],
): Promise<LockedInventoryLevel[]> {
  const ids = [...new Set(variantIds)].sort();

  if (ids.length === 0) return [];

  return tx.$queryRaw<LockedInventoryLevel[]>`
    SELECT
      "variant_id" AS "variantId",
      "warehouse_id" AS "warehouseId",
      "on_hand" AS "onHand",
      "reserved" AS "reserved"
    FROM "inventory_levels"
    WHERE "variant_id" IN (${Prisma.join(ids)})
    ORDER BY "variant_id", "warehouse_id"
    FOR UPDATE
  `;
}

/**
 * The caller holds the inventory row lock and has checked availability.
 * Both changes occur within the caller's existing transaction.
 */
export async function reserveLevel(
  tx: Prisma.TransactionClient,
  input: {
    variantId: string;
    warehouseId: string;
    quantity: number;
    orderId: string;
  },
): Promise<void> {
  await tx.inventoryLevel.update({
    where: {
      variantId_warehouseId: {
        variantId: input.variantId,
        warehouseId: input.warehouseId,
      },
    },
    data: {
      reserved: { increment: input.quantity },
    },
  });

  await tx.inventoryMovement.create({
    data: {
      variantId: input.variantId,
      warehouseId: input.warehouseId,
      quantity: input.quantity,
      type: MovementType.RESERVE,
      referenceType: "order",
      referenceId: input.orderId,
      reason: "Checkout reservation",
    },
  });
}