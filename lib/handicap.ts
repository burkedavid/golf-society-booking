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

  // Booking.memberHandicap is the cut-adjusted index at booking time (see POST /api/bookings),
  // so keep the same meaning here: subtract active cuts unless the outing ignores them.
  const [bookings, cuts] = await Promise.all([
    prisma.booking.findMany({
      where: { userId, outing: { date: { gte: today } } },
      select: { id: true, outing: { select: { id: true, applyHandicapCuts: true } } }
    }),
    prisma.handicapCut.findMany({
      where: { userId, expiresAt: { gt: new Date() } },
      select: { amount: true, outingId: true }
    })
  ])

  for (const booking of bookings) {
    const cut = booking.outing.applyHandicapCuts
      ? cuts.filter(c => c.outingId !== booking.outing.id).reduce((sum, c) => sum + c.amount, 0)
      : 0
    await prisma.booking.update({
      where: { id: booking.id },
      data: { memberHandicap: parseFloat(Math.max(0, newHandicap - cut).toFixed(1)) }
    })
  }

  return bookings.length
}

// ============================================
// Handicap Cut Helper Functions
// ============================================

/**
 * Calculate effective handicap for outings (with cut applied).
 * Used for Stableford scoring at society events.
 * Matchplay uses official handicap (no cut).
 *
 * @param officialHandicap - The member's official handicap
 * @param handicapCut - The cut amount (positive = reduction)
 * @returns Effective playing handicap (minimum 0)
 */
export function getEffectiveHandicap(officialHandicap: number, handicapCut: number): number {
  return Math.max(0, officialHandicap - handicapCut)
}

/**
 * Format handicap display with cut indicator for member-facing views.
 * Shows celebratory format for winners.
 *
 * @param officialHandicap - The member's official handicap
 * @param handicapCut - The cut amount
 * @returns Formatted string, e.g., "16.5 (↓2)" or "18.5" if no cut
 */
export function formatHandicapWithCut(officialHandicap: number, handicapCut: number): string {
  if (handicapCut === 0) {
    return officialHandicap.toFixed(1)
  }
  const effective = getEffectiveHandicap(officialHandicap, handicapCut)
  return `${effective.toFixed(1)} (↓${handicapCut})`
}

/**
 * Format compact handicap display for admin list views.
 * Returns just the badge part if cut exists.
 *
 * @param handicapCut - The cut amount
 * @returns Compact badge string, e.g., "↓2" or empty string if no cut
 */
export function formatHandicapCutBadge(handicapCut: number): string {
  if (handicapCut === 0) {
    return ''
  }
  return `↓${handicapCut}`
}
