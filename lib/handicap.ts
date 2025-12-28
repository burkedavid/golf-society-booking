import { prisma } from '@/lib/db'

/**
 * Update memberHandicap on all future outing bookings when a member's handicap changes.
 * Past bookings retain their historical handicap.
 */
export async function updateFutureBookingHandicaps(
  userId: string,
  newHandicap: number
): Promise<number> {
  const today = new Date()
  today.setHours(0, 0, 0, 0)

  const result = await prisma.booking.updateMany({
    where: {
      userId,
      outing: {
        date: { gte: today }
      }
    },
    data: {
      memberHandicap: newHandicap
    }
  })

  return result.count
}
