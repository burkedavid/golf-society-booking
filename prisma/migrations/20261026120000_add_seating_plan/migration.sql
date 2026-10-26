-- CreateTable: Christmas Dinner seating plans (admin only)
CREATE TABLE "seating_plans" (
    "id" TEXT NOT NULL,
    "outingId" TEXT NOT NULL,
    "tables" JSONB NOT NULL DEFAULT '[]',
    "assignments" JSONB NOT NULL DEFAULT '{}',
    "pinned" JSONB NOT NULL DEFAULT '[]',
    "version" INTEGER NOT NULL DEFAULT 1,
    "updatedByName" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "seating_plans_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "seating_plans_outingId_key" ON "seating_plans"("outingId");

-- AddForeignKey
ALTER TABLE "seating_plans" ADD CONSTRAINT "seating_plans_outingId_fkey" FOREIGN KEY ("outingId") REFERENCES "outings"("id") ON DELETE CASCADE ON UPDATE CASCADE;
