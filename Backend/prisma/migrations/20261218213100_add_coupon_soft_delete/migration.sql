-- AlterTable
ALTER TABLE "coupons" ADD COLUMN     "created_by_id" TEXT,
ADD COLUMN     "deleted_at" TIMESTAMP(3);
