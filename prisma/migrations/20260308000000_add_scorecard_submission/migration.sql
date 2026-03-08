-- AlterTable
ALTER TABLE "scores" ADD COLUMN "isSubmitted" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "scores" ADD COLUMN "submittedAt" TIMESTAMP(3);
