-- Source for database invariants that Prisma schema declarations cannot express.
-- This file is NOT a migration. Apply its statements through a NEW, reviewed
-- Prisma migration if they are absent from the applied migration history.

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'inventory_levels'::regclass
      AND conname = 'inventory_levels_nonnegative_and_bounded'
  ) THEN
    ALTER TABLE "inventory_levels"
      ADD CONSTRAINT "inventory_levels_nonnegative_and_bounded"
      CHECK ("on_hand" >= 0 AND "reserved" >= 0 AND "reserved" <= "on_hand");
  END IF;
END
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'cart_items'::regclass
      AND conname = 'cart_items_quantity_range'
  ) THEN
    ALTER TABLE "cart_items"
      ADD CONSTRAINT "cart_items_quantity_range"
      CHECK ("quantity" BETWEEN 1 AND 10);
  END IF;
END
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'product_variants'::regclass
      AND conname = 'product_variants_price_nonnegative'
  ) THEN
    ALTER TABLE "product_variants"
      ADD CONSTRAINT "product_variants_price_nonnegative"
      CHECK ("price_cents" >= 0);
  END IF;
END
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'orders'::regclass
      AND conname = 'orders_amounts_nonnegative'
  ) THEN
    ALTER TABLE "orders"
      ADD CONSTRAINT "orders_amounts_nonnegative"
      CHECK ("subtotal_cents" >= 0 AND "shipping_cents" >= 0 AND "total_cents" >= 0);
  END IF;
END
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'order_items'::regclass
      AND conname = 'order_items_amounts_and_quantity'
  ) THEN
    ALTER TABLE "order_items"
      ADD CONSTRAINT "order_items_amounts_and_quantity"
      CHECK ("unit_price_cents" >= 0 AND "total_cents" >= 0 AND "quantity" > 0);
  END IF;
END
$$;

CREATE SEQUENCE IF NOT EXISTS "yourMate_order_number_seq" AS bigint START
WITH
    100245 INCREMENT BY 1;