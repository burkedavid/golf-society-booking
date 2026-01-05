-- Remove legacy handicap cut fields from users table
-- These have been replaced by the handicap_cuts table with individual expiry

ALTER TABLE "users" DROP COLUMN IF EXISTS "handicapCut";
ALTER TABLE "users" DROP COLUMN IF EXISTS "handicapCutReason";
ALTER TABLE "users" DROP COLUMN IF EXISTS "handicapCutAt";
