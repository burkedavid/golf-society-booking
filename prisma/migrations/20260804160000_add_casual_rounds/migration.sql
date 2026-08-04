-- CreateTable
CREATE TABLE "casual_rounds" (
    "id" TEXT NOT NULL,
    "createdById" TEXT NOT NULL,
    "teeId" TEXT,
    "courseName" TEXT NOT NULL,
    "courseLocation" TEXT,
    "teeName" TEXT NOT NULL,
    "par" INTEGER NOT NULL,
    "courseRating" DOUBLE PRECISION,
    "slopeRating" INTEGER,
    "holes" JSONB NOT NULL,
    "format" TEXT NOT NULL,
    "allowance" INTEGER NOT NULL DEFAULT 100,
    "status" TEXT NOT NULL DEFAULT 'in_progress',
    "players" JSONB NOT NULL,
    "resultSummary" TEXT,
    "playedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "casual_rounds_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "casual_rounds_createdById_playedAt_idx" ON "casual_rounds"("createdById", "playedAt");

-- CreateIndex
CREATE INDEX "casual_rounds_status_idx" ON "casual_rounds"("status");

-- AddForeignKey
ALTER TABLE "casual_rounds" ADD CONSTRAINT "casual_rounds_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "casual_rounds" ADD CONSTRAINT "casual_rounds_teeId_fkey" FOREIGN KEY ("teeId") REFERENCES "tees"("id") ON DELETE SET NULL ON UPDATE CASCADE;
