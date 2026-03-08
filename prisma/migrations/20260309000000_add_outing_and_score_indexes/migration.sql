-- CreateIndex
CREATE INDEX IF NOT EXISTS "outings_date_idx" ON "outings"("date");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "outings_status_idx" ON "outings"("status");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "scores_playerId_idx" ON "scores"("playerId");
