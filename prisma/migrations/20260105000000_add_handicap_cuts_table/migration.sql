-- CreateTable
CREATE TABLE "handicap_cuts" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "amount" INTEGER NOT NULL DEFAULT 1,
    "appliedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "reason" TEXT,
    "outingId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "handicap_cuts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex (compound index for efficient active cuts queries)
CREATE INDEX "handicap_cuts_userId_expiresAt_idx" ON "handicap_cuts"("userId", "expiresAt");

-- AddForeignKey
ALTER TABLE "handicap_cuts" ADD CONSTRAINT "handicap_cuts_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "handicap_cuts" ADD CONSTRAINT "handicap_cuts_outingId_fkey" FOREIGN KEY ("outingId") REFERENCES "outings"("id") ON DELETE SET NULL ON UPDATE CASCADE;
