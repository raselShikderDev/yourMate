import { MovementType, type Prisma } from "@prisma/client";
import { InternalServerError } from "../../lib/errors.js";
import { lockInventoryLevels } from "./repository.js";

type OrderLine = {
  variantId: string | null;
  quantity: number;
};

type InventoryAction = "commit" | "release";

function invalidReservation(): InternalServerError {
  return new InternalServerError("The order's inventory reservation is inconsistent");
}

/**
 * The caller owns the transaction and already holds the order row lock.
 * Checkout's RESERVE movements identify the warehouse for each order line.
 */
export async function settleOrderInventory(
  tx: Prisma.TransactionClient,
  orderId: string,
  lines: readonly OrderLine[],
  action: InventoryAction,
): Promise<void> {
  const expectedByVariant = new Map<string, number>();

  for (const { variantId, quantity } of lines) {
    if (!variantId || quantity < 1 || quantity > 10 || expectedByVariant.has(variantId)) {
      throw invalidReservation();
    }
    expectedByVariant.set(variantId, quantity);
  }

  const movements = await tx.inventoryMovement.findMany({
    where: {
      referenceType: "order",
      referenceId: orderId,
      type: { in: [MovementType.RESERVE, MovementType.COMMIT, MovementType.RELEASE] },
    },
    select: { type: true, variantId: true, warehouseId: true, quantity: true },
  });

  if (expectedByVariant.size === 0 || movements.length !== expectedByVariant.size) {
    throw invalidReservation();
  }

  const reservations = new Map<string, (typeof movements)[number]>();
  for (const movement of movements) {
    if (
      movement.type !== MovementType.RESERVE ||
      expectedByVariant.get(movement.variantId) !== movement.quantity ||
      reservations.has(movement.variantId)
    ) {
      throw invalidReservation();
    }
    reservations.set(movement.variantId, movement);
  }

  // Preserve the same variant/warehouse row-lock ordering as checkout.
  const levels = await lockInventoryLevels(tx, [...reservations.keys()]);
  let matched = 0;

  for (const level of levels) {
    const reservation = reservations.get(level.variantId);
    if (!reservation || level.warehouseId !== reservation.warehouseId) continue;

    const { variantId, warehouseId, quantity } = reservation;
    if (level.reserved < quantity || level.onHand < level.reserved) {
      throw invalidReservation();
    }

    await tx.inventoryLevel.update({
      where: { variantId_warehouseId: { variantId, warehouseId } },
      data: {
        reserved: { decrement: quantity },
        ...(action === "commit" ? { onHand: { decrement: quantity } } : {}),
      },
    });

    await tx.inventoryMovement.create({
      data: {
        variantId,
        warehouseId,
        quantity,
        type: action === "commit" ? MovementType.COMMIT : MovementType.RELEASE,
        referenceType: "order",
        referenceId: orderId,
        reason: action === "commit" ? "Order entered processing" : "Order cancelled",
      },
    });
    matched += 1;
  }

  if (matched !== reservations.size) throw invalidReservation();
}