-- AlterTable
ALTER TABLE "outings" ADD COLUMN     "teamAnnouncedAt" TIMESTAMP(3);

-- AlterTable (drift sync: schema default was bumped to 2026 without a migration)
ALTER TABLE "users" ALTER COLUMN "subscriptionYear" SET DEFAULT 2026;

-- CreateTable
CREATE TABLE "outing_interests" (
    "id" TEXT NOT NULL,
    "outingId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "registeredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "addedByAdmin" BOOLEAN NOT NULL DEFAULT false,
    "withdrawn" BOOLEAN NOT NULL DEFAULT false,
    "withdrawnAt" TIMESTAMP(3),
    "withdrawnReason" TEXT,
    "picked" BOOLEAN NOT NULL DEFAULT false,
    "pickedAt" TIMESTAMP(3),
    "promotedAt" TIMESTAMP(3),
    "reservePosition" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "outing_interests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "outing_team_email_logs" (
    "id" TEXT NOT NULL,
    "outingId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "emailType" TEXT NOT NULL,
    "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "sentByAdminId" TEXT,
    "batchId" TEXT,

    CONSTRAINT "outing_team_email_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "outing_interests_outingId_idx" ON "outing_interests"("outingId");

-- CreateIndex
CREATE INDEX "outing_interests_userId_idx" ON "outing_interests"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "outing_interests_outingId_userId_key" ON "outing_interests"("outingId", "userId");

-- CreateIndex
CREATE INDEX "outing_team_email_logs_outingId_idx" ON "outing_team_email_logs"("outingId");

-- CreateIndex
CREATE INDEX "outing_team_email_logs_userId_idx" ON "outing_team_email_logs"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "outing_team_email_logs_outingId_userId_emailType_key" ON "outing_team_email_logs"("outingId", "userId", "emailType");

-- AddForeignKey
ALTER TABLE "outing_interests" ADD CONSTRAINT "outing_interests_outingId_fkey" FOREIGN KEY ("outingId") REFERENCES "outings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "outing_interests" ADD CONSTRAINT "outing_interests_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "outing_team_email_logs" ADD CONSTRAINT "outing_team_email_logs_outingId_fkey" FOREIGN KEY ("outingId") REFERENCES "outings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "outing_team_email_logs" ADD CONSTRAINT "outing_team_email_logs_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- RenameIndex (drift sync: the 20260305 migration's 65-char index name was truncated
-- by Postgres to "..._emailType_ke"; rename to the canonical Prisma name. Conditional
-- because databases synced via `db push` already have the canonical name.)
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_indexes
    WHERE indexname = 'competition_announcement_logs_competitionId_userId_emailType_ke'
  ) THEN
    ALTER INDEX "competition_announcement_logs_competitionId_userId_emailType_ke"
      RENAME TO "competition_announcement_logs_competitionId_userId_emailTyp_key";
  END IF;
END $$;
