-- AlterTable
ALTER TABLE "outings" ALTER COLUMN "memberPrice" DROP NOT NULL,
ALTER COLUMN "status" SET DEFAULT 'draft';

-- Update existing outings from 'active' to 'open' status
UPDATE "outings" SET status = 'open' WHERE status = 'active';
