-- AlterTable
ALTER TABLE "users" ADD COLUMN     "mfa_enabled" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "recovery_codes" TEXT[],
ADD COLUMN     "totp_secret" TEXT;
