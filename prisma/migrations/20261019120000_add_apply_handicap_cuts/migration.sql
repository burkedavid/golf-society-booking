-- AlterTable: per-outing switch so inter-society matches ignore handicap cuts
ALTER TABLE "outings" ADD COLUMN "applyHandicapCuts" BOOLEAN NOT NULL DEFAULT true;
