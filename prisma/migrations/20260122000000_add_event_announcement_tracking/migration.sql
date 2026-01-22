-- CreateTable
CREATE TABLE "event_announcement_logs" (
    "id" TEXT NOT NULL,
    "outingId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "sentByAdminId" TEXT,
    "batchId" TEXT,

    CONSTRAINT "event_announcement_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "event_announcement_logs_outingId_idx" ON "event_announcement_logs"("outingId");

-- CreateIndex
CREATE INDEX "event_announcement_logs_userId_idx" ON "event_announcement_logs"("userId");

-- CreateIndex
CREATE INDEX "event_announcement_logs_batchId_idx" ON "event_announcement_logs"("batchId");

-- CreateIndex
CREATE UNIQUE INDEX "event_announcement_logs_outingId_userId_key" ON "event_announcement_logs"("outingId", "userId");

-- AddForeignKey
ALTER TABLE "event_announcement_logs" ADD CONSTRAINT "event_announcement_logs_outingId_fkey" FOREIGN KEY ("outingId") REFERENCES "outings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_announcement_logs" ADD CONSTRAINT "event_announcement_logs_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
