-- AlterTable
ALTER TABLE "products" ADD COLUMN     "offer_ends_at" TIMESTAMP(3),
ADD COLUMN     "offer_label" TEXT,
ADD COLUMN     "offer_percent" INTEGER;
