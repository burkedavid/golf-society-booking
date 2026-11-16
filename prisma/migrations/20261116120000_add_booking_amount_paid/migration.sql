-- AlterTable: record what was paid so a later rise in the total shows as a balance due
ALTER TABLE "bookings" ADD COLUMN "amountPaid" DOUBLE PRECISION;

-- Backfill: bookings already marked paid were paid in full at their current total
UPDATE "bookings" SET "amountPaid" = COALESCE("costOverride", "totalCost") WHERE "paymentStatus" = 'paid';
