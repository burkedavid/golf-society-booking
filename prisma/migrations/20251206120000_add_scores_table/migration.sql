-- CreateTable
CREATE TABLE "scores" (
    "id" TEXT NOT NULL,
    "outingId" TEXT NOT NULL,
    "bookingId" TEXT,
    "playerId" TEXT,
    "guestName" TEXT,
    "isGuest" BOOLEAN NOT NULL DEFAULT false,
    "totalPoints" INTEGER,
    "back9Points" INTEGER,
    "back6Points" INTEGER,
    "back3Points" INTEGER,
    "lastHolePoints" INTEGER,
    "position" INTEGER,
    "isTied" BOOLEAN NOT NULL DEFAULT false,
    "isWinner" BOOLEAN NOT NULL DEFAULT false,
    "isRunnerUp" BOOLEAN NOT NULL DEFAULT false,
    "isThird" BOOLEAN NOT NULL DEFAULT false,
    "isBestGuest" BOOLEAN NOT NULL DEFAULT false,
    "isLongestDrive" BOOLEAN NOT NULL DEFAULT false,
    "isNearestPin" BOOLEAN NOT NULL DEFAULT false,
    "playingHandicap" DOUBLE PRECISION,
    "didNotPlay" BOOLEAN NOT NULL DEFAULT false,
    "recordedById" TEXT NOT NULL,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "scores_pkey" PRIMARY KEY ("id")
);

-- Add scores fields to outings table
ALTER TABLE "outings" ADD COLUMN "scoresStatus" TEXT NOT NULL DEFAULT 'no_scores';
ALTER TABLE "outings" ADD COLUMN "scoresFinalized" TIMESTAMP(3);
ALTER TABLE "outings" ADD COLUMN "guestsEligibleForPodium" BOOLEAN NOT NULL DEFAULT false;

-- CreateIndex
CREATE INDEX "scores_outingId_idx" ON "scores"("outingId");

-- CreateIndex
CREATE INDEX "scores_outingId_playerId_idx" ON "scores"("outingId", "playerId");

-- CreateIndex
CREATE INDEX "scores_outingId_guestName_idx" ON "scores"("outingId", "guestName");

-- AddForeignKey
ALTER TABLE "scores" ADD CONSTRAINT "scores_outingId_fkey" FOREIGN KEY ("outingId") REFERENCES "outings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "scores" ADD CONSTRAINT "scores_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "bookings"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "scores" ADD CONSTRAINT "scores_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "scores" ADD CONSTRAINT "scores_recordedById_fkey" FOREIGN KEY ("recordedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
