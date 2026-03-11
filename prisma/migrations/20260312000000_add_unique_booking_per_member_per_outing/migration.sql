-- CreateIndex
CREATE UNIQUE INDEX "bookings_userId_outingId_key" ON "bookings"("userId", "outingId");
