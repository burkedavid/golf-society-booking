-- AlterTable: Make userId nullable and add placeholder fields
ALTER TABLE "competition_entries" ALTER COLUMN "userId" DROP NOT NULL;

-- Add placeholder fields
ALTER TABLE "competition_entries" ADD COLUMN "placeholderName" TEXT;
ALTER TABLE "competition_entries" ADD COLUMN "placeholderHandicap" DOUBLE PRECISION;
