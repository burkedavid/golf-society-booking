import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

const { findBookings, findCuts } = vi.hoisted(() => ({ findBookings: vi.fn(), findCuts: vi.fn() }))
vi.mock('@/lib/db', () => ({
  prisma: {
    booking: { findMany: findBookings, update: vi.fn() },
    handicapCut: { findMany: findCuts }
  }
}))

import {
  getEffectiveHandicap,
  formatHandicapWithCut,
  formatHandicapCutBadge,
  updateFutureBookingHandicaps
} from '@/lib/handicap'
import { prisma } from '@/lib/db'

describe('handicap.ts', () => {
  describe('getEffectiveHandicap', () => {
    it('should subtract cut from official handicap', () => {
      expect(getEffectiveHandicap(18.5, 2)).toBe(16.5)
    })

    it('should return 0 when cut exceeds handicap', () => {
      expect(getEffectiveHandicap(3, 5)).toBe(0)
    })

    it('should return 0 when cut equals handicap', () => {
      expect(getEffectiveHandicap(5, 5)).toBe(0)
    })

    it('should return the handicap unchanged when cut is 0', () => {
      expect(getEffectiveHandicap(18.5, 0)).toBe(18.5)
    })

    it('should handle decimal handicaps', () => {
      expect(getEffectiveHandicap(23.8, 4)).toBeCloseTo(19.8)
    })

    it('should floor at 0 for large cuts on low handicaps', () => {
      expect(getEffectiveHandicap(1, 10)).toBe(0)
    })

    it('should handle zero handicap with zero cut', () => {
      expect(getEffectiveHandicap(0, 0)).toBe(0)
    })

    it('should handle zero handicap with a cut', () => {
      // Math.max(0, 0 - 2) = 0
      expect(getEffectiveHandicap(0, 2)).toBe(0)
    })

    it('should handle a cut of 1 (most common)', () => {
      expect(getEffectiveHandicap(18.5, 1)).toBe(17.5)
    })
  })

  describe('formatHandicapWithCut', () => {
    it('should return plain handicap when no cut', () => {
      expect(formatHandicapWithCut(18.5, 0)).toBe('18.5')
    })

    it('should format with down arrow when cut applied', () => {
      expect(formatHandicapWithCut(18.5, 2)).toBe('16.5 (↓2)')
    })

    it('should show effective handicap (not official) with cut indicator', () => {
      // Official 23.8, cut 4 => effective 19.8
      expect(formatHandicapWithCut(23.8, 4)).toBe('19.8 (↓4)')
    })

    it('should show 0.0 when cut exceeds handicap', () => {
      expect(formatHandicapWithCut(3, 5)).toBe('0.0 (↓5)')
    })

    it('should format with one decimal place', () => {
      expect(formatHandicapWithCut(10, 0)).toBe('10.0')
    })

    it('should format effective value with one decimal place', () => {
      expect(formatHandicapWithCut(10, 1)).toBe('9.0 (↓1)')
    })

    it('should handle cut of 1', () => {
      expect(formatHandicapWithCut(15.3, 1)).toBe('14.3 (↓1)')
    })
  })

  describe('formatHandicapCutBadge', () => {
    it('should return empty string when no cut', () => {
      expect(formatHandicapCutBadge(0)).toBe('')
    })

    it('should return down arrow with amount for cut of 1', () => {
      expect(formatHandicapCutBadge(1)).toBe('↓1')
    })

    it('should return down arrow with amount for cut of 4', () => {
      expect(formatHandicapCutBadge(4)).toBe('↓4')
    })

    it('should return down arrow with amount for large cut', () => {
      expect(formatHandicapCutBadge(10)).toBe('↓10')
    })
  })

  describe('updateFutureBookingHandicaps', () => {
    // A change to the member's index updates each future booking using
    // that outing's cut policy. Past bookings are excluded by the query.
    beforeEach(() => {
      vi.useFakeTimers()
      vi.setSystemTime(new Date('2025-06-15T12:00:00.000Z'))
      vi.clearAllMocks()
      findBookings.mockResolvedValue([
        { id: 'a', outing: { id: 'first', applyHandicapCuts: true } },
        { id: 'b', outing: { id: 'second', applyHandicapCuts: false } },
        { id: 'c', outing: { id: 'third', applyHandicapCuts: true } },
      ])
      findCuts.mockResolvedValue([])
    })

    afterEach(() => {
      vi.useRealTimers()
    })

    it('updates each future booking for the specified member', async () => {
      const result = await updateFutureBookingHandicaps('user-123', 16.5)
      expect(findBookings).toHaveBeenCalledWith(expect.objectContaining({
        where: { userId: 'user-123', outing: { date: { gte: expect.any(Date) } } },
      }))
      expect(prisma.booking.update).toHaveBeenCalledTimes(3)
      expect(result).toBe(3)
    })

    it('uses the start of today as the date filter', async () => {
      await updateFutureBookingHandicaps('user-123', 20)
      const today = new Date()
      today.setHours(0, 0, 0, 0)
      expect(findBookings.mock.calls[0][0].where.outing.date.gte).toEqual(today)
    })

    it('returns zero when there are no future bookings', async () => {
      findBookings.mockResolvedValue([])
      expect(await updateFutureBookingHandicaps('user-456', 10)).toBe(0)
      expect(prisma.booking.update).not.toHaveBeenCalled()
    })

    it('applies eligible cuts and keeps the official index for outings without cuts', async () => {
      findCuts.mockResolvedValue([{ amount: 2, outingId: 'first' }, { amount: 1, outingId: 'previous' }])
      await updateFutureBookingHandicaps('user-789', 25.3)
      expect(prisma.booking.update).toHaveBeenCalledWith({ where: { id: 'a' }, data: { memberHandicap: 24.3 } })
      expect(prisma.booking.update).toHaveBeenCalledWith({ where: { id: 'b' }, data: { memberHandicap: 25.3 } })
      expect(prisma.booking.update).toHaveBeenCalledWith({ where: { id: 'c' }, data: { memberHandicap: 22.3 } })
    })
  })
})
