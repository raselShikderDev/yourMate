-- AlterTable
ALTER TABLE "orders" ADD COLUMN     "coupon_code" TEXT,
ADD COLUMN     "discount_cents" INTEGER NOT NULL DEFAULT 0;
