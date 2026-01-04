-- Add performance indexes for frequently queried fields

-- User: role is frequently filtered (where: { role: 'member' })
CREATE INDEX "users_role_idx" ON "users"("role");

-- Booking: userId for user's bookings queries
CREATE INDEX "bookings_userId_idx" ON "bookings"("userId");

-- Booking: outingId for outing's bookings queries
CREATE INDEX "bookings_outingId_idx" ON "bookings"("outingId");

-- Booking: paymentStatus for payment filtering in admin views
CREATE INDEX "bookings_paymentStatus_idx" ON "bookings"("paymentStatus");

-- CompetitionEntry: userId for user's entries queries
CREATE INDEX "competition_entries_userId_idx" ON "competition_entries"("userId");

-- Match: winnerId for finding winner's matches
CREATE INDEX "matches_winnerId_idx" ON "matches"("winnerId");

-- Match: competitionId + status composite for common filter combination
CREATE INDEX "matches_competitionId_status_idx" ON "matches"("competitionId", "status");
