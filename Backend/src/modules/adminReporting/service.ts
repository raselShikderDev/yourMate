import { OrderStatus } from "@prisma/client";
import { prisma } from "../../lib/prisma.js";
import type { ReportQuery, UpdateSettingsInput } from "./schemas.js";

/** Order statuses that count as revenue (exclude cancelled/refunded/pending). */
const REVENUE_STATUSES: OrderStatus[] = [
  OrderStatus.CONFIRMED,
  OrderStatus.PROCESSING,
  OrderStatus.SHIPPED,
  OrderStatus.DELIVERED,
  OrderStatus.COMPLETED,
];

// Settings stored as key/value rows with typed accessors and defaults so the
// storefront behaves sensibly before an admin touches anything.
const SETTING_KEYS = {
  storeName: "store.name",
  taxRateBps: "checkout.tax_rate_bps",
  shippingStandardCents: "checkout.shipping_standard_cents",
  shippingExpressCents: "checkout.shipping_express_cents",
} as const;

const DEFAULTS = {
  [SETTING_KEYS.storeName]: "yourMate",
  [SETTING_KEYS.taxRateBps]: "725",
  [SETTING_KEYS.shippingStandardCents]: "500",
  [SETTING_KEYS.shippingExpressCents]: "1500",
} as const;

export type StoreSettings = {
  storeName: string;
  taxRateBps: number;
  shippingStandardCents: number;
  shippingExpressCents: number;
};

/** All settings merged over their defaults; always returns a complete object. */
export async function getSettings(): Promise<StoreSettings> {
  const rows = await prisma.storeSetting.findMany();
  const map = new Map(rows.map((row) => [row.key, row.value]));
  const read = (key: string) => map.get(key) ?? DEFAULTS[key as keyof typeof DEFAULTS];
  return {
    storeName: read(SETTING_KEYS.storeName),
    taxRateBps: Number.parseInt(read(SETTING_KEYS.taxRateBps), 10) || 0,
    shippingStandardCents: Number.parseInt(read(SETTING_KEYS.shippingStandardCents), 10) || 0,
    shippingExpressCents: Number.parseInt(read(SETTING_KEYS.shippingExpressCents), 10) || 0,
  };
}

/**
 * Update only the supplied keys. Every change writes an audit row so the money
 * config has a trail (who changed tax/shipping and to what).
 */
export async function updateSettings(
  actor: { userId: string; ip: string | null },
  input: UpdateSettingsInput,
): Promise<StoreSettings> {
  const updates: { key: string; value: string }[] = [];
  if (input.storeName !== undefined) updates.push({ key: SETTING_KEYS.storeName, value: input.storeName });
  if (input.taxRateBps !== undefined) updates.push({ key: SETTING_KEYS.taxRateBps, value: String(input.taxRateBps) });
  if (input.shippingStandardCents !== undefined) updates.push({ key: SETTING_KEYS.shippingStandardCents, value: String(input.shippingStandardCents) });
  if (input.shippingExpressCents !== undefined) updates.push({ key: SETTING_KEYS.shippingExpressCents, value: String(input.shippingExpressCents) });

  if (updates.length > 0) {
    await prisma.$transaction(async (tx) => {
      for (const update of updates) {
        await tx.storeSetting.upsert({
          where: { key: update.key },
          update: { value: update.value },
          create: { key: update.key, value: update.value },
        });
      }
      await tx.auditLog.create({
        data: {
          userId: actor.userId,
          action: "settings.update",
          entityType: "store_setting",
          ipAddress: actor.ip,
          metadata: { changes: input },
        },
      });
    });
  }

  return getSettings();
}

export type SalesReport = {
  days: number;
  orders: number;
  revenueCents: number;
  averageOrderCents: number;
  topProducts: { sku: string; name: string; units: number; revenueCents: number }[];
  lowStock: { sku: string; name: string; onHand: number }[];
};

/**
 * Aggregate sales over the trailing window. Revenue counts only paid-through
 * statuses; top products sum order-item quantity and line revenue; low stock
 * flags variants whose total on-hand across warehouses is at or below five.
 */
export async function getSalesReport(query: ReportQuery): Promise<SalesReport> {
  const since = new Date(Date.now() - query.days * 24 * 60 * 60 * 1000);

  const [orders, revenueAgg, topItems, lowStockLevels] = await Promise.all([
    prisma.order.count({
      where: { status: { in: REVENUE_STATUSES }, createdAt: { gte: since } },
    }),
    prisma.order.aggregate({
      _sum: { totalCents: true },
      where: { status: { in: REVENUE_STATUSES }, createdAt: { gte: since } },
    }),
    prisma.orderItem.groupBy({
      by: ["sku", "productName"],
      _sum: { quantity: true, totalCents: true },
      where: { order: { status: { in: REVENUE_STATUSES }, createdAt: { gte: since } } },
      orderBy: { _sum: { quantity: "desc" } },
      take: 5,
    }),
    // Variants whose summed on-hand is low, computed in SQL to avoid loading
    // every level into memory.
    prisma.$queryRaw<{ sku: string; name: string; onHand: number }[]>`
      SELECT pv.sku, pv.name AS name, COALESCE(SUM(il.on_hand), 0)::int AS "onHand"
      FROM product_variants pv
      JOIN inventory_levels il ON il.variant_id = pv.id
      GROUP BY pv.id, pv.sku, pv.name
      HAVING COALESCE(SUM(il.on_hand), 0) <= 5
      ORDER BY "onHand" ASC, pv.sku ASC
      LIMIT 10
    `,
  ]);

  const revenueCents = revenueAgg._sum.totalCents ?? 0;

  return {
    days: query.days,
    orders,
    revenueCents,
    averageOrderCents: orders > 0 ? Math.round(revenueCents / orders) : 0,
    topProducts: topItems.map((item) => ({
      sku: item.sku,
      name: item.productName,
      units: item._sum.quantity ?? 0,
      revenueCents: item._sum.totalCents ?? 0,
    })),
    lowStock: lowStockLevels,
  };
}
