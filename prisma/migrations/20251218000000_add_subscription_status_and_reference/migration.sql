-- Add subscription status and reference fields
ALTER TABLE "users" ADD COLUMN "subscriptionStatus" TEXT NOT NULL DEFAULT 'unpaid';
ALTER TABLE "users" ADD COLUMN "subscriptionPendingDate" TIMESTAMP(3);
ALTER TABLE "users" ADD COLUMN "subscriptionReference" TEXT;

-- Migrate existing data: if subscriptionPaid is true, set status to 'paid'
UPDATE "users" SET "subscriptionStatus" = 'paid' WHERE "subscriptionPaid" = true;

-- Update subscription year to 2026
UPDATE "users" SET "subscriptionYear" = 2026;
