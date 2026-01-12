-- CreateTable
CREATE TABLE "subscription_email_logs" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "emailType" TEXT NOT NULL,
    "subscriptionYear" INTEGER NOT NULL,
    "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "sentByAdminId" TEXT,
    "batchId" TEXT,

    CONSTRAINT "subscription_email_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "subscription_email_logs_userId_idx" ON "subscription_email_logs"("userId");

-- CreateIndex
CREATE INDEX "subscription_email_logs_userId_emailType_subscriptionYear_idx" ON "subscription_email_logs"("userId", "emailType", "subscriptionYear");

-- CreateIndex
CREATE INDEX "subscription_email_logs_batchId_idx" ON "subscription_email_logs"("batchId");

-- AddForeignKey
ALTER TABLE "subscription_email_logs" ADD CONSTRAINT "subscription_email_logs_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
