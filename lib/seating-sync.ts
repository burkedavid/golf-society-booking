import { Prisma } from '@prisma/client'
import { prisma } from '@/lib/db'
import { remapGuestKeys, type Assignments } from '@/lib/seating'

/**
 * After a booking's guest list changes, keep the saved seating plan's seats and pins
 * with the right guests (see remapGuestKeys). Bumps the plan version when anything
 * moves, so an admin with the plan open gets "changed since you opened it" instead
 * of saving over it. Never throws: a seating hiccup must not fail the booking save.
 */
export async function syncSeatingAfterGuestChange(
  outingId: string,
  bookingId: string,
  oldNames: string[],
  newNames: string[]
): Promise<void> {
  try {
    const plan = await prisma.seatingPlan.findUnique({ where: { outingId } })
    if (!plan) return
    const assignments = (typeof plan.assignments === 'string' ? JSON.parse(plan.assignments) : plan.assignments) as Assignments
    const pinned = (typeof plan.pinned === 'string' ? JSON.parse(plan.pinned) : plan.pinned) as string[]
    const next = remapGuestKeys(assignments || {}, pinned || [], bookingId, oldNames, newNames)
    if (!next.changed) return
    await prisma.seatingPlan.updateMany({
      where: { outingId, version: plan.version },
      data: {
        assignments: next.assignments as unknown as Prisma.InputJsonValue,
        pinned: next.pinned as unknown as Prisma.InputJsonValue,
        version: { increment: 1 },
        updatedByName: 'Bookings',
      },
    })
  } catch (error) {
    console.error('Seating plan sync failed:', error)
  }
}
