-- CreateTable
CREATE TABLE "competition_announcement_logs" (
    "id" TEXT NOT NULL,
    "competitionId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "emailType" TEXT NOT NULL,
    "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "sentByAdminId" TEXT,
    "batchId" TEXT,

    CONSTRAINT "competition_announcement_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "competition_announcement_logs_competitionId_idx" ON "competition_announcement_logs"("competitionId");

-- CreateIndex
CREATE INDEX "competition_announcement_logs_userId_idx" ON "competition_announcement_logs"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "competition_announcement_logs_competitionId_userId_emailType_key" ON "competition_announcement_logs"("competitionId", "userId", "emailType");

-- AddForeignKey
ALTER TABLE "competition_announcement_logs" ADD CONSTRAINT "competition_announcement_logs_competitionId_fkey" FOREIGN KEY ("competitionId") REFERENCES "competitions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "competition_announcement_logs" ADD CONSTRAINT "competition_announcement_logs_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
