-- AlterTable
ALTER TABLE "bookings" ADD COLUMN     "adminNotes" TEXT,
ADD COLUMN     "bookedByAdminId" TEXT;

-- AddForeignKey
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_bookedByAdminId_fkey" FOREIGN KEY ("bookedByAdminId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
