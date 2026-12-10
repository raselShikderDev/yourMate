-- Add the suspension flag used to deactivate customers and back-office users.
ALTER TABLE "users" ADD COLUMN     "suspended" BOOLEAN NOT NULL DEFAULT false;
