import { isRegistrationOpen } from '@/lib/booking'

/**
 * Captain's Pick lifecycle phases (derived - never stored).
 *
 * - interest_open:  outing is open and the interest deadline (registrationDeadline)
 *                   has not passed - members can register/withdraw interest
 * - picking:        deadline passed, team not yet announced - captain is picking
 * - team_announced: team announced - picked members can book; others are reserves
 * - closed:         outing is draft/closed/cancelled
 */
export type CaptainsPickPhase = 'interest_open' | 'picking' | 'team_announced' | 'closed'

export interface CaptainsPickOutingState {
  status: string
  registrationDeadline: Date | string | null
  teamAnnouncedAt: Date | string | null
}

export function getCaptainsPickPhase(
  outing: CaptainsPickOutingState,
  currentDate: Date = new Date()
): CaptainsPickPhase {
  if (outing.status !== 'open') return 'closed'
  if (outing.teamAnnouncedAt) return 'team_announced'
  const deadline = outing.registrationDeadline ? new Date(outing.registrationDeadline) : null
  return isRegistrationOpen(deadline, currentDate) ? 'interest_open' : 'picking'
}

/**
 * Ordering rule for the reserve list: explicit position first (nulls last),
 * then interest registration order.
 */
export function sortReserves<T extends { reservePosition: number | null; registeredAt: Date | string }>(
  reserves: T[]
): T[] {
  return [...reserves].sort((a, b) => {
    if (a.reservePosition !== null && b.reservePosition !== null) {
      return a.reservePosition - b.reservePosition
    }
    if (a.reservePosition !== null) return -1
    if (b.reservePosition !== null) return 1
    return new Date(a.registeredAt).getTime() - new Date(b.registeredAt).getTime()
  })
}
