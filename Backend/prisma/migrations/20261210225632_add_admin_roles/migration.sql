-- Add the ADMIN and SUPER_ADMIN tiers to the Role enum.
-- Appending at the end keeps the existing ordinal values for CUSTOMER and
-- STAFF stable, so no backfill of existing rows is required.
ALTER TYPE "Role" ADD VALUE 'ADMIN';
ALTER TYPE "Role" ADD VALUE 'SUPER_ADMIN';