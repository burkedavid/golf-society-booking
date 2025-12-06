-- AlterTable
ALTER TABLE "users" ADD COLUMN "profileImageUrl" TEXT;
ALTER TABLE "users" ADD COLUMN "profileImageKey" TEXT;
ALTER TABLE "users" ADD COLUMN "lastPhotoUpload" TIMESTAMP(3);
