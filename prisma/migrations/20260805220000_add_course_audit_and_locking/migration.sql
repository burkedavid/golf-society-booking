-- AlterTable
ALTER TABLE "courses" ADD COLUMN     "locked" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "createdById" TEXT;

-- CreateTable
CREATE TABLE "course_audit_logs" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "userName" TEXT NOT NULL,
    "userRole" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "courseId" TEXT,
    "courseName" TEXT NOT NULL,
    "teeId" TEXT,
    "teeName" TEXT,
    "changes" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "course_audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "course_audit_logs_createdAt_idx" ON "course_audit_logs"("createdAt");

-- CreateIndex
CREATE INDEX "course_audit_logs_courseId_idx" ON "course_audit_logs"("courseId");

-- CreateIndex
CREATE INDEX "course_audit_logs_userId_idx" ON "course_audit_logs"("userId");

-- AddForeignKey
ALTER TABLE "courses" ADD CONSTRAINT "courses_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course_audit_logs" ADD CONSTRAINT "course_audit_logs_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
