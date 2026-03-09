import { describe, it, expect, vi, beforeEach } from 'vitest'

// Mock prisma before importing the module
vi.mock('@/lib/db', () => ({
  prisma: {
    booking: {
      updateMany: vi.fn()
    }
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
    beforeEach(() => {
      vi.useFakeTimers()
      vi.setSystemTime(new Date('2025-06-15T12:00:00.000Z'))
      vi.mocked(prisma.booking.updateMany).mockReset()
    })

    afterEach(() => {
      vi.useRealTimers()
    })

    it('should call prisma.booking.updateMany with correct filters', async () => {
      vi.mocked(prisma.booking.updateMany).mockResolvedValue({ count: 3 })

      const result = await updateFutureBookingHandicaps('user-123', 16.5)

      expect(prisma.booking.updateMany).toHaveBeenCalledWith({
        where: {
          userId: 'user-123',
          outing: {
            date: { gte: expect.any(Date) }
          }
        },
        data: {
          memberHandicap: 16.5
        }
      })
      expect(result).toBe(3)
    })

    it('should use start of today as the date filter', async () => {
      vi.mocked(prisma.booking.updateMany).mockResolvedValue({ count: 0 })

      await updateFutureBookingHandicaps('user-123', 20)

      const call = vi.mocked(prisma.booking.updateMany).mock.calls[0][0]
      const dateFilter = (call as any).where.outing.date.gte as Date
      expect(dateFilter.getHours()).toBe(0)
      expect(dateFilter.getMinutes()).toBe(0)
      expect(dateFilter.getSeconds()).toBe(0)
      expect(dateFilter.getMilliseconds()).toBe(0)
    })

    it('should return 0 when no bookings updated', async () => {
      vi.mocked(prisma.booking.updateMany).mockResolvedValue({ count: 0 })

      const result = await updateFutureBookingHandicaps('user-456', 10)
      expect(result).toBe(0)
    })

    it('should pass the new handicap value to the update', async () => {
      vi.mocked(prisma.booking.updateMany).mockResolvedValue({ count: 1 })

      await updateFutureBookingHandicaps('user-789', 25.3)

      const call = vi.mocked(prisma.booking.updateMany).mock.calls[0][0]
      expect((call as any).data.memberHandicap).toBe(25.3)
    })
  })
})
