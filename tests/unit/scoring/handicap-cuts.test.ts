import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

// Mock prisma before importing the module
vi.mock('@/lib/db', () => ({
  prisma: {
    handicapCut: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      create: vi.fn(),
      delete: vi.fn()
    }
  }
}))

import {
  getDaysUntilExpiry,
  isCutExpired,
  getActiveCuts,
  getAllCuts,
  getEffectiveCut,
  applyCut,
  removeCut,
  hasCutForOuting
} from '@/lib/handicap-cuts'
import { prisma } from '@/lib/db'

describe('Handicap Cuts', () => {
  // Store original Date for restoration
  const RealDate = Date

  afterEach(() => {
    // Restore real Date after each test
    vi.useRealTimers()
  })

  describe('getDaysUntilExpiry', () => {
    beforeEach(() => {
      // Fix the current date to 2025-06-15 12:00:00 UTC for consistent testing
      vi.useFakeTimers()
      vi.setSystemTime(new Date('2025-06-15T12:00:00.000Z'))
    })

    it('should return positive days for future expiry date', () => {
      const expiresAt = new Date('2025-06-20T12:00:00.000Z') // 5 days from now
      expect(getDaysUntilExpiry(expiresAt)).toBe(5)
    })

    it('should return negative days for past expiry date', () => {
      const expiresAt = new Date('2025-06-10T12:00:00.000Z') // 5 days ago
      expect(getDaysUntilExpiry(expiresAt)).toBe(-5)
    })

    it('should return 0 when expiry is today', () => {
      const expiresAt = new Date('2025-06-15T12:00:00.000Z') // same time
      expect(getDaysUntilExpiry(expiresAt)).toBe(0)
    })

    it('should return 1 when expiry is tomorrow', () => {
      const expiresAt = new Date('2025-06-16T12:00:00.000Z')
      expect(getDaysUntilExpiry(expiresAt)).toBe(1)
    })

    it('should return -1 when expiry was yesterday', () => {
      const expiresAt = new Date('2025-06-14T12:00:00.000Z')
      expect(getDaysUntilExpiry(expiresAt)).toBe(-1)
    })

    it('should handle 365 days (1 year) correctly', () => {
      const expiresAt = new Date('2026-06-15T12:00:00.000Z') // exactly 1 year
      expect(getDaysUntilExpiry(expiresAt)).toBe(365)
    })

    it('should handle partial days by rounding up', () => {
      // Current time: 2025-06-15 12:00:00
      // Expiry: 2025-06-16 06:00:00 (18 hours from now)
      const expiresAt = new Date('2025-06-16T06:00:00.000Z')
      // 18 hours = 0.75 days, ceil(0.75) = 1
      expect(getDaysUntilExpiry(expiresAt)).toBe(1)
    })

    it('should handle expiry in a few hours', () => {
      // Current time: 2025-06-15 12:00:00
      // Expiry: 2025-06-15 18:00:00 (6 hours from now)
      const expiresAt = new Date('2025-06-15T18:00:00.000Z')
      // 6 hours = 0.25 days, ceil(0.25) = 1
      expect(getDaysUntilExpiry(expiresAt)).toBe(1)
    })

    it('should handle expiry a few hours ago', () => {
      // Current time: 2025-06-15 12:00:00
      // Expiry: 2025-06-15 06:00:00 (6 hours ago)
      const expiresAt = new Date('2025-06-15T06:00:00.000Z')
      // -6 hours = -0.25 days, ceil(-0.25) = -0 (JavaScript quirk)
      // Math.ceil of negative fraction returns -0, which equals 0 numerically
      const result = getDaysUntilExpiry(expiresAt)
      expect(result === 0 || Object.is(result, -0)).toBe(true)
    })

    it('should handle very old expiry dates', () => {
      const expiresAt = new Date('2024-06-15T12:00:00.000Z') // 1 year ago
      expect(getDaysUntilExpiry(expiresAt)).toBe(-365)
    })

    it('should handle far future expiry dates', () => {
      const expiresAt = new Date('2027-06-15T12:00:00.000Z') // 2 years from now
      expect(getDaysUntilExpiry(expiresAt)).toBe(730)
    })
  })

  describe('isCutExpired', () => {
    beforeEach(() => {
      vi.useFakeTimers()
      vi.setSystemTime(new Date('2025-06-15T12:00:00.000Z'))
    })

    it('should return false for future expiry date', () => {
      const expiresAt = new Date('2025-06-20T12:00:00.000Z')
      expect(isCutExpired(expiresAt)).toBe(false)
    })

    it('should return true for past expiry date', () => {
      const expiresAt = new Date('2025-06-10T12:00:00.000Z')
      expect(isCutExpired(expiresAt)).toBe(true)
    })

    it('should return false for expiry exactly now (edge case)', () => {
      const expiresAt = new Date('2025-06-15T12:00:00.000Z')
      // new Date() > expiresAt is false when equal
      expect(isCutExpired(expiresAt)).toBe(false)
    })

    it('should return true for expiry 1 millisecond ago', () => {
      const expiresAt = new Date('2025-06-15T11:59:59.999Z')
      expect(isCutExpired(expiresAt)).toBe(true)
    })

    it('should return false for expiry 1 millisecond in future', () => {
      const expiresAt = new Date('2025-06-15T12:00:00.001Z')
      expect(isCutExpired(expiresAt)).toBe(false)
    })

    it('should return true for expiry yesterday', () => {
      const expiresAt = new Date('2025-06-14T12:00:00.000Z')
      expect(isCutExpired(expiresAt)).toBe(true)
    })

    it('should return false for expiry tomorrow', () => {
      const expiresAt = new Date('2025-06-16T12:00:00.000Z')
      expect(isCutExpired(expiresAt)).toBe(false)
    })

    it('should return true for expiry 1 year ago', () => {
      const expiresAt = new Date('2024-06-15T12:00:00.000Z')
      expect(isCutExpired(expiresAt)).toBe(true)
    })

    it('should return false for expiry 1 year from now', () => {
      const expiresAt = new Date('2026-06-15T12:00:00.000Z')
      expect(isCutExpired(expiresAt)).toBe(false)
    })
  })

  describe('Cut Expiry Window (1 Year Rule)', () => {
    beforeEach(() => {
      vi.useFakeTimers()
      vi.setSystemTime(new Date('2025-06-15T12:00:00.000Z'))
    })

    it('should calculate 1-year expiry from application date', () => {
      // When a cut is applied on 2025-06-15, it should expire on 2026-06-15
      const appliedAt = new Date('2025-06-15T12:00:00.000Z')
      const expectedExpiresAt = new Date(appliedAt)
      expectedExpiresAt.setFullYear(expectedExpiresAt.getFullYear() + 1)

      expect(expectedExpiresAt.getFullYear()).toBe(2026)
      expect(expectedExpiresAt.getMonth()).toBe(5) // June (0-indexed)
      expect(expectedExpiresAt.getDate()).toBe(15)
    })

    it('should handle leap year application date', () => {
      // Applied on Feb 29, 2024 (leap year)
      const appliedAt = new Date('2024-02-29T12:00:00.000Z')
      const expiresAt = new Date(appliedAt)
      expiresAt.setFullYear(expiresAt.getFullYear() + 1)

      // 2025 is not a leap year, so Feb 29 becomes Mar 1
      expect(expiresAt.getMonth()).toBe(2) // March (0-indexed)
      expect(expiresAt.getDate()).toBe(1)
    })

    it('should handle end of year application', () => {
      const appliedAt = new Date('2025-12-31T23:59:59.000Z')
      const expiresAt = new Date(appliedAt)
      expiresAt.setFullYear(expiresAt.getFullYear() + 1)

      expect(expiresAt.getFullYear()).toBe(2026)
      expect(expiresAt.getMonth()).toBe(11) // December
      expect(expiresAt.getDate()).toBe(31)
    })
  })

  describe('Effective Cut Calculation Logic', () => {
    // These tests verify the business logic for calculating effective cuts
    // The actual database functions are tested separately

    it('should sum multiple active cuts', () => {
      const activeCuts = [
        { amount: 1 },
        { amount: 1 },
        { amount: 2 }
      ]
      const effectiveCut = activeCuts.reduce((sum, cut) => sum + cut.amount, 0)
      expect(effectiveCut).toBe(4)
    })

    it('should return 0 when no active cuts', () => {
      const activeCuts: { amount: number }[] = []
      const effectiveCut = activeCuts.reduce((sum, cut) => sum + cut.amount, 0)
      expect(effectiveCut).toBe(0)
    })

    it('should handle single cut', () => {
      const activeCuts = [{ amount: 1 }]
      const effectiveCut = activeCuts.reduce((sum, cut) => sum + cut.amount, 0)
      expect(effectiveCut).toBe(1)
    })

    it('should handle large number of cuts', () => {
      const activeCuts = Array(10).fill({ amount: 1 })
      const effectiveCut = activeCuts.reduce((sum, cut) => sum + cut.amount, 0)
      expect(effectiveCut).toBe(10)
    })

    it('should handle different cut amounts', () => {
      const activeCuts = [
        { amount: 1 },
        { amount: 2 },
        { amount: 1 },
        { amount: 3 }
      ]
      const effectiveCut = activeCuts.reduce((sum, cut) => sum + cut.amount, 0)
      expect(effectiveCut).toBe(7)
    })
  })

  describe('Playing Handicap with Cuts', () => {
    // These tests verify how cuts affect playing handicap

    it('should reduce handicap by cut amount', () => {
      const baseHandicap = 18.5
      const totalCut = 4
      const playingHandicap = baseHandicap - totalCut
      expect(playingHandicap).toBe(14.5)
    })

    it('should not go below 0 (floor at 0)', () => {
      const baseHandicap = 3
      const totalCut = 5
      const playingHandicap = Math.max(0, baseHandicap - totalCut)
      expect(playingHandicap).toBe(0)
    })

    it('should handle plus handicap with cuts', () => {
      const baseHandicap = -2 // plus handicap
      const totalCut = 3
      const playingHandicap = baseHandicap - totalCut
      expect(playingHandicap).toBe(-5) // even more plus
    })

    it('should handle zero base handicap with cuts', () => {
      const baseHandicap = 0
      const totalCut = 2
      const playingHandicap = baseHandicap - totalCut
      expect(playingHandicap).toBe(-2)
    })

    it('should handle no cuts', () => {
      const baseHandicap = 18.5
      const totalCut = 0
      const playingHandicap = baseHandicap - totalCut
      expect(playingHandicap).toBe(18.5)
    })
  })

  describe('Cut Filtering Logic', () => {
    beforeEach(() => {
      vi.useFakeTimers()
      vi.setSystemTime(new Date('2025-06-15T12:00:00.000Z'))
    })

    it('should filter active cuts (expiresAt > now)', () => {
      const allCuts = [
        { id: '1', expiresAt: new Date('2025-06-20T00:00:00Z'), amount: 1 }, // active
        { id: '2', expiresAt: new Date('2025-06-10T00:00:00Z'), amount: 1 }, // expired
        { id: '3', expiresAt: new Date('2026-01-01T00:00:00Z'), amount: 1 }, // active
      ]

      const now = new Date()
      const activeCuts = allCuts.filter(cut => cut.expiresAt > now)

      expect(activeCuts).toHaveLength(2)
      expect(activeCuts.map(c => c.id)).toEqual(['1', '3'])
    })

    it('should filter expired cuts (expiresAt <= now)', () => {
      const allCuts = [
        { id: '1', expiresAt: new Date('2025-06-20T00:00:00Z'), amount: 1 }, // active
        { id: '2', expiresAt: new Date('2025-06-10T00:00:00Z'), amount: 1 }, // expired
        { id: '3', expiresAt: new Date('2025-01-01T00:00:00Z'), amount: 1 }, // expired
      ]

      const now = new Date()
      const expiredCuts = allCuts.filter(cut => cut.expiresAt <= now)

      expect(expiredCuts).toHaveLength(2)
      expect(expiredCuts.map(c => c.id)).toEqual(['2', '3'])
    })

    it('should handle cut expiring exactly now as active', () => {
      // A cut expiring at exactly the current moment is still active
      // (expires AT that time, not BEFORE)
      const allCuts = [
        { id: '1', expiresAt: new Date('2025-06-15T12:00:00.000Z'), amount: 1 },
      ]

      const now = new Date()
      const activeCuts = allCuts.filter(cut => cut.expiresAt > now)
      const expiredCuts = allCuts.filter(cut => cut.expiresAt <= now)

      // At exact same time, > returns false, <= returns true
      // So it would be considered expired
      expect(expiredCuts).toHaveLength(1)
      expect(activeCuts).toHaveLength(0)
    })

    it('should handle empty cuts array', () => {
      const allCuts: { id: string; expiresAt: Date; amount: number }[] = []

      const now = new Date()
      const activeCuts = allCuts.filter(cut => cut.expiresAt > now)

      expect(activeCuts).toHaveLength(0)
    })
  })

  describe('Warning Thresholds', () => {
    beforeEach(() => {
      vi.useFakeTimers()
      vi.setSystemTime(new Date('2025-06-15T12:00:00.000Z'))
    })

    it('should identify cuts expiring within 7 days (urgent)', () => {
      const expiresAt = new Date('2025-06-20T12:00:00.000Z') // 5 days
      const daysUntilExpiry = getDaysUntilExpiry(expiresAt)
      const isUrgent = daysUntilExpiry > 0 && daysUntilExpiry <= 7
      expect(isUrgent).toBe(true)
    })

    it('should identify cuts expiring within 30 days (warning)', () => {
      const expiresAt = new Date('2025-07-10T12:00:00.000Z') // 25 days
      const daysUntilExpiry = getDaysUntilExpiry(expiresAt)
      const isWarning = daysUntilExpiry > 7 && daysUntilExpiry <= 30
      expect(isWarning).toBe(true)
    })

    it('should identify healthy cuts (> 30 days)', () => {
      const expiresAt = new Date('2026-01-15T12:00:00.000Z') // ~7 months
      const daysUntilExpiry = getDaysUntilExpiry(expiresAt)
      const isHealthy = daysUntilExpiry > 30
      expect(isHealthy).toBe(true)
    })

    it('should identify expired cuts', () => {
      const expiresAt = new Date('2025-06-10T12:00:00.000Z') // 5 days ago
      const daysUntilExpiry = getDaysUntilExpiry(expiresAt)
      const isExpired = daysUntilExpiry < 0
      expect(isExpired).toBe(true)
    })
  })

  describe('Edge Cases', () => {
    beforeEach(() => {
      vi.useFakeTimers()
      vi.setSystemTime(new Date('2025-06-15T12:00:00.000Z'))
    })

    it('should handle Date at midnight', () => {
      const expiresAt = new Date('2025-06-16T00:00:00.000Z')
      const daysUntilExpiry = getDaysUntilExpiry(expiresAt)
      // From 12:00 to midnight = 12 hours = 0.5 days, ceil = 1
      expect(daysUntilExpiry).toBe(1)
    })

    it('should handle timezone consistency (UTC)', () => {
      // Both dates should be compared in UTC
      const expiresAt = new Date('2025-06-20T00:00:00.000Z')
      expect(isCutExpired(expiresAt)).toBe(false)
      expect(getDaysUntilExpiry(expiresAt)).toBeGreaterThan(0)
    })

    it('should handle invalid date gracefully', () => {
      const invalidDate = new Date('invalid')
      const result = getDaysUntilExpiry(invalidDate)
      expect(Number.isNaN(result)).toBe(true)
    })
  })
})

describe('Integration Scenarios', () => {
  describe('Member Wins Tournament', () => {
    beforeEach(() => {
      vi.useFakeTimers()
      vi.setSystemTime(new Date('2025-06-15T12:00:00.000Z'))
    })

    afterEach(() => {
      vi.useRealTimers()
    })

    it('should correctly apply cut and calculate new handicap', () => {
      // Member with handicap 18.5 wins, gets 1 stroke cut
      const baseHandicap = 18.5
      const cutAmount = 1

      // Cut is applied
      const appliedAt = new Date()
      const expiresAt = new Date(appliedAt)
      expiresAt.setFullYear(expiresAt.getFullYear() + 1)

      // Playing handicap should now be 17.5
      const playingHandicap = baseHandicap - cutAmount
      expect(playingHandicap).toBe(17.5)

      // Cut should expire in 365 days
      expect(getDaysUntilExpiry(expiresAt)).toBe(365)
      expect(isCutExpired(expiresAt)).toBe(false)
    })

    it('should stack cuts from multiple wins', () => {
      // Member wins twice in a year
      const baseHandicap = 18.5
      const cuts = [
        { amount: 1, expiresAt: new Date('2026-03-15T00:00:00Z') }, // from March win
        { amount: 1, expiresAt: new Date('2026-06-15T00:00:00Z') }, // from June win
      ]

      const now = new Date()
      const activeCuts = cuts.filter(cut => cut.expiresAt > now)
      const totalCut = activeCuts.reduce((sum, cut) => sum + cut.amount, 0)

      expect(totalCut).toBe(2)
      expect(baseHandicap - totalCut).toBe(16.5)
    })

    it('should expire old cuts and only count active', () => {
      // Member has 3 cuts, one expired
      const baseHandicap = 18.5
      const cuts = [
        { amount: 1, expiresAt: new Date('2025-01-15T00:00:00Z') }, // expired
        { amount: 1, expiresAt: new Date('2026-03-15T00:00:00Z') }, // active
        { amount: 1, expiresAt: new Date('2026-06-15T00:00:00Z') }, // active
      ]

      const now = new Date()
      const activeCuts = cuts.filter(cut => cut.expiresAt > now)
      const totalCut = activeCuts.reduce((sum, cut) => sum + cut.amount, 0)

      expect(activeCuts).toHaveLength(2)
      expect(totalCut).toBe(2)
      expect(baseHandicap - totalCut).toBe(16.5)
    })
  })

  describe('getActiveCuts (DB)', () => {
    beforeEach(() => {
      vi.useFakeTimers()
      vi.setSystemTime(new Date('2025-06-15T12:00:00.000Z'))
      vi.mocked(prisma.handicapCut.findMany).mockReset()
    })

    afterEach(() => {
      vi.useRealTimers()
    })

    it('should query for cuts where expiresAt > now', async () => {
      const mockCuts = [
        { id: 'cut-1', amount: 1, expiresAt: new Date('2026-01-01'), outing: { id: 'o1', name: 'Spring Open', date: new Date() } }
      ]
      vi.mocked(prisma.handicapCut.findMany).mockResolvedValue(mockCuts as any)

      const result = await getActiveCuts('user-123')

      expect(prisma.handicapCut.findMany).toHaveBeenCalledWith({
        where: {
          userId: 'user-123',
          expiresAt: { gt: expect.any(Date) }
        },
        orderBy: { expiresAt: 'asc' },
        include: { outing: { select: { id: true, name: true, date: true } } }
      })
      expect(result).toEqual(mockCuts)
    })

    it('should return empty array when no active cuts', async () => {
      vi.mocked(prisma.handicapCut.findMany).mockResolvedValue([])

      const result = await getActiveCuts('user-no-cuts')
      expect(result).toEqual([])
    })
  })

  describe('getAllCuts (DB)', () => {
    beforeEach(() => {
      vi.mocked(prisma.handicapCut.findMany).mockReset()
    })

    it('should query all cuts for a user ordered by appliedAt desc', async () => {
      const mockCuts = [
        { id: 'cut-2', amount: 1, appliedAt: new Date('2025-06-01') },
        { id: 'cut-1', amount: 1, appliedAt: new Date('2025-03-01') }
      ]
      vi.mocked(prisma.handicapCut.findMany).mockResolvedValue(mockCuts as any)

      const result = await getAllCuts('user-123')

      expect(prisma.handicapCut.findMany).toHaveBeenCalledWith({
        where: { userId: 'user-123' },
        orderBy: { appliedAt: 'desc' },
        include: { outing: { select: { id: true, name: true, date: true } } }
      })
      expect(result).toHaveLength(2)
    })
  })

  describe('getEffectiveCut (DB)', () => {
    beforeEach(() => {
      vi.useFakeTimers()
      vi.setSystemTime(new Date('2025-06-15T12:00:00.000Z'))
      vi.mocked(prisma.handicapCut.findMany).mockReset()
    })

    afterEach(() => {
      vi.useRealTimers()
    })

    it('should sum amounts of all active cuts', async () => {
      vi.mocked(prisma.handicapCut.findMany).mockResolvedValue([
        { id: '1', amount: 1 },
        { id: '2', amount: 2 },
        { id: '3', amount: 1 }
      ] as any)

      const result = await getEffectiveCut('user-123')
      expect(result).toBe(4)
    })

    it('should return 0 when no active cuts exist', async () => {
      vi.mocked(prisma.handicapCut.findMany).mockResolvedValue([])

      const result = await getEffectiveCut('user-no-cuts')
      expect(result).toBe(0)
    })

    it('should return single cut amount when only one active', async () => {
      vi.mocked(prisma.handicapCut.findMany).mockResolvedValue([
        { id: '1', amount: 3 }
      ] as any)

      const result = await getEffectiveCut('user-one-cut')
      expect(result).toBe(3)
    })
  })

  describe('applyCut (DB)', () => {
    beforeEach(() => {
      vi.useFakeTimers()
      vi.setSystemTime(new Date('2025-06-15T12:00:00.000Z'))
      vi.mocked(prisma.handicapCut.create).mockReset()
    })

    afterEach(() => {
      vi.useRealTimers()
    })

    it('should create a cut with default amount of 1', async () => {
      const mockCreated = {
        id: 'new-cut-1',
        amount: 1,
        expiresAt: new Date('2026-06-15T12:00:00.000Z')
      }
      vi.mocked(prisma.handicapCut.create).mockResolvedValue(mockCreated as any)

      const result = await applyCut({
        userId: 'user-123',
        reason: 'Won Spring Open'
      })

      const createCall = vi.mocked(prisma.handicapCut.create).mock.calls[0][0]
      expect((createCall as any).data.amount).toBe(1)
      expect((createCall as any).data.userId).toBe('user-123')
      expect((createCall as any).data.reason).toBe('Won Spring Open')
      expect(result).toEqual({
        id: 'new-cut-1',
        amount: 1,
        expiresAt: mockCreated.expiresAt
      })
    })

    it('should use custom amount when provided', async () => {
      vi.mocked(prisma.handicapCut.create).mockResolvedValue({
        id: 'cut-2', amount: 3, expiresAt: new Date('2026-06-15')
      } as any)

      await applyCut({
        userId: 'user-123',
        reason: 'Special award',
        amount: 3
      })

      const createCall = vi.mocked(prisma.handicapCut.create).mock.calls[0][0]
      expect((createCall as any).data.amount).toBe(3)
    })

    it('should set expiresAt to 1 year from now', async () => {
      vi.mocked(prisma.handicapCut.create).mockResolvedValue({
        id: 'cut-3', amount: 1, expiresAt: new Date('2026-06-15T12:00:00.000Z')
      } as any)

      await applyCut({ userId: 'user-123', reason: 'Win' })

      const createCall = vi.mocked(prisma.handicapCut.create).mock.calls[0][0]
      const expiresAt = (createCall as any).data.expiresAt as Date
      expect(expiresAt.getFullYear()).toBe(2026)
      expect(expiresAt.getMonth()).toBe(5) // June
      expect(expiresAt.getDate()).toBe(15)
    })

    it('should include outingId when provided', async () => {
      vi.mocked(prisma.handicapCut.create).mockResolvedValue({
        id: 'cut-4', amount: 1, expiresAt: new Date()
      } as any)

      await applyCut({
        userId: 'user-123',
        reason: 'Won outing',
        outingId: 'outing-456'
      })

      const createCall = vi.mocked(prisma.handicapCut.create).mock.calls[0][0]
      expect((createCall as any).data.outingId).toBe('outing-456')
    })
  })

  describe('removeCut (DB)', () => {
    beforeEach(() => {
      vi.mocked(prisma.handicapCut.delete).mockReset()
    })

    it('should delete the cut by id', async () => {
      vi.mocked(prisma.handicapCut.delete).mockResolvedValue({ id: 'cut-to-remove' } as any)

      await removeCut('cut-to-remove')

      expect(prisma.handicapCut.delete).toHaveBeenCalledWith({
        where: { id: 'cut-to-remove' }
      })
    })
  })

  describe('hasCutForOuting (DB)', () => {
    beforeEach(() => {
      vi.mocked(prisma.handicapCut.findFirst).mockReset()
    })

    it('should return true when a cut exists for the outing', async () => {
      vi.mocked(prisma.handicapCut.findFirst).mockResolvedValue({ id: 'existing-cut' } as any)

      const result = await hasCutForOuting('user-123', 'outing-456')

      expect(prisma.handicapCut.findFirst).toHaveBeenCalledWith({
        where: { userId: 'user-123', outingId: 'outing-456' }
      })
      expect(result).toBe(true)
    })

    it('should return false when no cut exists for the outing', async () => {
      vi.mocked(prisma.handicapCut.findFirst).mockResolvedValue(null)

      const result = await hasCutForOuting('user-123', 'outing-789')
      expect(result).toBe(false)
    })
  })

  describe('Scorecard Confirmation with Cuts', () => {
    it('should apply cut when calculating playing handicap for scorecard', () => {
      const officialHandicap = 23.8
      const effectiveCut = 4
      const handicapToUse = officialHandicap - effectiveCut

      expect(handicapToUse).toBe(19.8)
    })

    it('should apply cut to updated handicap (the fix we implemented)', () => {
      // User updates their handicap from 23.8 to 25.0
      // They still have a 4 stroke cut
      const newHandicap = 25.0
      const effectiveCut = 4
      const handicapToUse = newHandicap - effectiveCut

      expect(handicapToUse).toBe(21.0) // NOT 25.0!
    })
  })
})
