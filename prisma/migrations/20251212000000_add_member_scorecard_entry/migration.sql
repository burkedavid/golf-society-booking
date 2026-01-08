-- CreateTable: courses (reusable course library)
CREATE TABLE "courses" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "location" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "courses_pkey" PRIMARY KEY ("id")
);

-- CreateTable: tees (each course has multiple tee options)
CREATE TABLE "tees" (
    "id" TEXT NOT NULL,
    "courseId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "colour" TEXT,
    "gender" TEXT NOT NULL DEFAULT 'mens',
    "courseRating" DOUBLE PRECISION,
    "slopeRating" INTEGER,
    "par" INTEGER NOT NULL,
    "holes" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tees_pkey" PRIMARY KEY ("id")
);

-- CreateTable: course_setups (links outing to specific tee)
CREATE TABLE "course_setups" (
    "id" TEXT NOT NULL,
    "outingId" TEXT NOT NULL,
    "teeId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "course_setups_pkey" PRIMARY KEY ("id")
);

-- CreateTable: hole_scores (individual hole scores for scorecard entry)
CREATE TABLE "hole_scores" (
    "id" TEXT NOT NULL,
    "scoreId" TEXT NOT NULL,
    "holeNumber" INTEGER NOT NULL,
    "par" INTEGER NOT NULL,
    "strokeIndex" INTEGER NOT NULL,
    "grossScore" INTEGER,
    "strokesReceived" INTEGER NOT NULL,
    "netScore" INTEGER,
    "points" INTEGER,

    CONSTRAINT "hole_scores_pkey" PRIMARY KEY ("id")
);

-- Add member scorecard entry fields to outings
ALTER TABLE "outings" ADD COLUMN "allowMemberScoreEntry" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "outings" ADD COLUMN "memberEntryDeadline" TIMESTAMP(3);

-- Add entry tracking fields to scores
ALTER TABLE "scores" ADD COLUMN "entryMethod" TEXT NOT NULL DEFAULT 'admin';
ALTER TABLE "scores" ADD COLUMN "enteredByMember" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "scores" ADD COLUMN "memberEntryAt" TIMESTAMP(3);

-- Add verification fields to scores
ALTER TABLE "scores" ADD COLUMN "isVerified" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "scores" ADD COLUMN "verifiedById" TEXT;
ALTER TABLE "scores" ADD COLUMN "verifiedAt" TIMESTAMP(3);
ALTER TABLE "scores" ADD COLUMN "verificationNote" TEXT;

-- Add admin override tracking to scores
ALTER TABLE "scores" ADD COLUMN "adminOverride" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "scores" ADD COLUMN "adminOverrideNote" TEXT;

-- Add optimistic locking to scores
ALTER TABLE "scores" ADD COLUMN "version" INTEGER NOT NULL DEFAULT 0;

-- CreateIndex: unique constraint on tees
CREATE UNIQUE INDEX "tees_courseId_name_gender_key" ON "tees"("courseId", "name", "gender");

-- CreateIndex: unique constraint on course_setups
CREATE UNIQUE INDEX "course_setups_outingId_key" ON "course_setups"("outingId");

-- CreateIndex: unique constraint on hole_scores
CREATE UNIQUE INDEX "hole_scores_scoreId_holeNumber_key" ON "hole_scores"("scoreId", "holeNumber");

-- CreateIndex: index on hole_scores for querying
CREATE INDEX "hole_scores_scoreId_idx" ON "hole_scores"("scoreId");

-- AddForeignKey: tees -> courses
ALTER TABLE "tees" ADD CONSTRAINT "tees_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "courses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey: course_setups -> outings
ALTER TABLE "course_setups" ADD CONSTRAINT "course_setups_outingId_fkey" FOREIGN KEY ("outingId") REFERENCES "outings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey: course_setups -> tees
ALTER TABLE "course_setups" ADD CONSTRAINT "course_setups_teeId_fkey" FOREIGN KEY ("teeId") REFERENCES "tees"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey: hole_scores -> scores
ALTER TABLE "hole_scores" ADD CONSTRAINT "hole_scores_scoreId_fkey" FOREIGN KEY ("scoreId") REFERENCES "scores"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey: scores -> users (verifiedBy)
ALTER TABLE "scores" ADD CONSTRAINT "scores_verifiedById_fkey" FOREIGN KEY ("verifiedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
