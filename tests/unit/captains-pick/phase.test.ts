import { describe, it, expect } from 'vitest'
import { getCaptainsPickPhase, sortReserves } from '@/lib/captains-pick'
import { isGolfEvent, getMaxGuestsForEventType, generatePaymentReference } from '@/lib/booking'

const NOW = new Date('2026-08-03T12:00:00Z')
const PAST = new Date('2026-08-01T12:00:00Z')
const FUTURE = new Date('2026-08-10T12:00:00Z')

describe('getCaptainsPickPhase', () => {
  it('returns closed for draft outings', () => {
    expect(getCaptainsPickPhase(
      { status: 'draft', registrationDeadline: FUTURE, teamAnnouncedAt: null }, NOW
    )).toBe('closed')
  })

  it('returns closed for closed outings', () => {
    expect(getCaptainsPickPhase(
      { status: 'closed', registrationDeadline: FUTURE, teamAnnouncedAt: null }, NOW
    )).toBe('closed')
  })

  it('returns closed for cancelled outings even when announced', () => {
    expect(getCaptainsPickPhase(
      { status: 'cancelled', registrationDeadline: PAST, teamAnnouncedAt: PAST }, NOW
    )).toBe('closed')
  })

  it('returns interest_open when open, before the deadline, not announced', () => {
    expect(getCaptainsPickPhase(
      { status: 'open', registrationDeadline: FUTURE, teamAnnouncedAt: null }, NOW
    )).toBe('interest_open')
  })

  it('returns interest_open when open with no deadline set', () => {
    expect(getCaptainsPickPhase(
      { status: 'open', registrationDeadline: null, teamAnnouncedAt: null }, NOW
    )).toBe('interest_open')
  })

  it('returns picking when open, deadline passed, not announced', () => {
    expect(getCaptainsPickPhase(
      { status: 'open', registrationDeadline: PAST, teamAnnouncedAt: null }, NOW
    )).toBe('picking')
  })

  it('returns team_announced when open and announced, regardless of deadline', () => {
    expect(getCaptainsPickPhase(
      { status: 'open', registrationDeadline: PAST, teamAnnouncedAt: PAST }, NOW
    )).toBe('team_announced')
    expect(getCaptainsPickPhase(
      { status: 'open', registrationDeadline: FUTURE, teamAnnouncedAt: PAST }, NOW
    )).toBe('team_announced')
  })

  it('accepts ISO strings for dates', () => {
    expect(getCaptainsPickPhase(
      { status: 'open', registrationDeadline: FUTURE.toISOString(), teamAnnouncedAt: null }, NOW
    )).toBe('interest_open')
  })

  it('treats the exact deadline moment as still open', () => {
    expect(getCaptainsPickPhase(
      { status: 'open', registrationDeadline: NOW, teamAnnouncedAt: null }, NOW
    )).toBe('interest_open')
  })
})

describe('sortReserves', () => {
  it('orders by explicit reservePosition first, then registeredAt', () => {
    const reserves = [
      { id: 'a', reservePosition: null, registeredAt: '2026-08-01T10:00:00Z' },
      { id: 'b', reservePosition: 2, registeredAt: '2026-08-03T10:00:00Z' },
      { id: 'c', reservePosition: 1, registeredAt: '2026-08-02T10:00:00Z' },
      { id: 'd', reservePosition: null, registeredAt: '2026-07-30T10:00:00Z' }
    ]
    expect(sortReserves(reserves).map(r => r.id)).toEqual(['c', 'b', 'd', 'a'])
  })

  it('falls back to registration order when no positions set', () => {
    const reserves = [
      { id: 'late', reservePosition: null, registeredAt: '2026-08-02T10:00:00Z' },
      { id: 'early', reservePosition: null, registeredAt: '2026-08-01T10:00:00Z' }
    ]
    expect(sortReserves(reserves).map(r => r.id)).toEqual(['early', 'late'])
  })

  it('does not mutate the input array', () => {
    const reserves = [
      { id: 'b', reservePosition: 2, registeredAt: '2026-08-01T10:00:00Z' },
      { id: 'a', reservePosition: 1, registeredAt: '2026-08-01T10:00:00Z' }
    ]
    sortReserves(reserves)
    expect(reserves.map(r => r.id)).toEqual(['b', 'a'])
  })
})

describe('isGolfEvent', () => {
  it('is true for golf_outing and captains_pick only', () => {
    expect(isGolfEvent('golf_outing')).toBe(true)
    expect(isGolfEvent('captains_pick')).toBe(true)
    expect(isGolfEvent('agm')).toBe(false)
    expect(isGolfEvent('christmas_dinner')).toBe(false)
    expect(isGolfEvent('unknown')).toBe(false)
  })
})

describe('captains_pick event config', () => {
  it('allows no guests', () => {
    expect(getMaxGuestsForEventType('captains_pick')).toBe(0)
  })

  it('uses the CP event code in payment references', () => {
    const ref = generatePaymentReference('Sean Murphy', 'IGS042', 'captains_pick', new Date('2026-09-15'))
    expect(ref).toBe('MURP-CP-0915-042')
  })
})
