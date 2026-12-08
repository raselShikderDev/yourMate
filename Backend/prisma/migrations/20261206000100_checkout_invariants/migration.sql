-- yourMate_checkout_invariants_v1
-- For an existing database, verify these objects and the sequence position before
-- baselining this migration. Never reset an existing sequence to the start value.
BEGIN;

ALTER TABLE "inventory_levels"
  ADD CONSTRAINT "inventory_levels_nonnegative_and_bounded"
  CHECK ("on_hand" >= 0 AND "reserved" >= 0 AND "reserved" <= "on_hand");

ALTER TABLE "cart_items"
  ADD CONSTRAINT "cart_items_quantity_range"
  CHECK ("quantity" BETWEEN 1 AND 10);

ALTER TABLE "product_variants"
  ADD CONSTRAINT "product_variants_price_nonnegative"
  CHECK ("price_cents" >= 0);

ALTER TABLE "orders"
  ADD CONSTRAINT "orders_amounts_nonnegative"
  CHECK ("subtotal_cents" >= 0 AND "shipping_cents" >= 0 AND "total_cents" >= 0);

ALTER TABLE "order_items"
  ADD CONSTRAINT "order_items_amounts_and_quantity"
  CHECK ("unit_price_cents" >= 0 AND "total_cents" >= 0 AND "quantity" > 0);

CREATE SEQUENCE "yourMate_order_number_seq" AS bigint START WITH 100245 INCREMENT BY 1;

COMMIT;
