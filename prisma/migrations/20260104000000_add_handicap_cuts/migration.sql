-- AlterTable
ALTER TABLE "users" ADD COLUMN "handicapCut" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "users" ADD COLUMN "handicapCutReason" TEXT;
ALTER TABLE "users" ADD COLUMN "handicapCutAt" TIMESTAMP(3);
