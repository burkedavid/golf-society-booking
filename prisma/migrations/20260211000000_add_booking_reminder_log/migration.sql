-- CreateTable
CREATE TABLE "booking_reminder_logs" (
    "id" TEXT NOT NULL,
    "outingId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "sentByAdminId" TEXT,
    "batchId" TEXT,

    CONSTRAINT "booking_reminder_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "booking_reminder_logs_outingId_idx" ON "booking_reminder_logs"("outingId");

-- CreateIndex
CREATE INDEX "booking_reminder_logs_userId_idx" ON "booking_reminder_logs"("userId");

-- CreateIndex
CREATE INDEX "booking_reminder_logs_batchId_idx" ON "booking_reminder_logs"("batchId");

-- CreateIndex
CREATE UNIQUE INDEX "booking_reminder_logs_outingId_userId_key" ON "booking_reminder_logs"("outingId", "userId");

-- AddForeignKey
ALTER TABLE "booking_reminder_logs" ADD CONSTRAINT "booking_reminder_logs_outingId_fkey" FOREIGN KEY ("outingId") REFERENCES "outings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "booking_reminder_logs" ADD CONSTRAINT "booking_reminder_logs_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
