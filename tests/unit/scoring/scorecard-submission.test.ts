import { describe, it, expect } from 'vitest'
import { z } from 'zod'
import {
  calculateStrokesReceived,
  calculateStablefordPoints,
  calculatePlayingHandicap,
  calculateTotalPoints,
  calculateCountback,
  HoleSetup
} from '@/lib/stableford'

/**
 * Scorecard Submission Tests
 *
 * Tests for the scorecard submission flow including:
 * - Schema validation
 * - Handicap confirmation logic
 * - Hole-by-hole score calculation
 * - Stableford points calculation
 * - Countback calculation
 * - Guest scorecard handling
 */

// Schemas extracted from the API route
const holeScoreSchema = z.object({
  holeNumber: z.number().min(1).max(18),
  grossScore: z.number().min(0).max(20).nullable(),
})

const scorecardSchema = z.object({
  holes: z.array(holeScoreSchema).length(18),
  isComplete: z.boolean().default(false),
  isGuest: z.boolean().optional(),
  guestName: z.string().optional(),
  guestIndex: z.number().optional(),
})

const handicapConfirmSchema = z.object({
  confirmed: z.boolean(),
  newHandicap: z.number().min(-10).max(54).optional(),
})

describe('Scorecard Schema Validation', () => {
  describe('holeScoreSchema', () => {
    it('should accept valid hole score', () => {
      const result = holeScoreSchema.safeParse({ holeNumber: 1, grossScore: 5 })
      expect(result.success).toBe(true)
    })

    it('should accept null for unplayed hole', () => {
      const result = holeScoreSchema.safeParse({ holeNumber: 1, grossScore: null })
      expect(result.success).toBe(true)
    })

    it('should accept 0 for blob (picked up)', () => {
      const result = holeScoreSchema.safeParse({ holeNumber: 1, grossScore: 0 })
      expect(result.success).toBe(true)
    })

    it('should reject hole number 0', () => {
      const result = holeScoreSchema.safeParse({ holeNumber: 0, grossScore: 5 })
      expect(result.success).toBe(false)
    })

    it('should reject hole number 19', () => {
      const result = holeScoreSchema.safeParse({ holeNumber: 19, grossScore: 5 })
      expect(result.success).toBe(false)
    })

    it('should reject gross score -1', () => {
      const result = holeScoreSchema.safeParse({ holeNumber: 1, grossScore: -1 })
      expect(result.success).toBe(false)
    })

    it('should reject gross score 21', () => {
      const result = holeScoreSchema.safeParse({ holeNumber: 1, grossScore: 21 })
      expect(result.success).toBe(false)
    })

    it('should accept gross score 20 (maximum)', () => {
      const result = holeScoreSchema.safeParse({ holeNumber: 18, grossScore: 20 })
      expect(result.success).toBe(true)
    })
  })

  describe('scorecardSchema', () => {
    const validHoles = Array.from({ length: 18 }, (_, i) => ({
      holeNumber: i + 1,
      grossScore: 4
    }))

    it('should accept valid complete scorecard', () => {
      const result = scorecardSchema.safeParse({
        holes: validHoles,
        isComplete: true
      })
      expect(result.success).toBe(true)
    })

    it('should accept scorecard with null scores (in progress)', () => {
      const holesWithNulls = validHoles.map((h, i) =>
        i < 9 ? h : { ...h, grossScore: null }
      )
      const result = scorecardSchema.safeParse({
        holes: holesWithNulls,
        isComplete: false
      })
      expect(result.success).toBe(true)
    })

    it('should reject scorecard with less than 18 holes', () => {
      const result = scorecardSchema.safeParse({
        holes: validHoles.slice(0, 17),
        isComplete: false
      })
      expect(result.success).toBe(false)
    })

    it('should reject scorecard with more than 18 holes', () => {
      const result = scorecardSchema.safeParse({
        holes: [...validHoles, { holeNumber: 19, grossScore: 4 }],
        isComplete: false
      })
      expect(result.success).toBe(false)
    })

    it('should accept guest scorecard', () => {
      const result = scorecardSchema.safeParse({
        holes: validHoles,
        isComplete: true,
        isGuest: true,
        guestName: 'John Guest',
        guestIndex: 0
      })
      expect(result.success).toBe(true)
    })

    it('should default isComplete to false', () => {
      const result = scorecardSchema.safeParse({
        holes: validHoles
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.isComplete).toBe(false)
      }
    })
  })

  describe('handicapConfirmSchema', () => {
    it('should accept confirmed without new handicap', () => {
      const result = handicapConfirmSchema.safeParse({ confirmed: true })
      expect(result.success).toBe(true)
    })

    it('should accept confirmed with new handicap', () => {
      const result = handicapConfirmSchema.safeParse({
        confirmed: false,
        newHandicap: 24.5
      })
      expect(result.success).toBe(true)
    })

    it('should accept plus handicap (-10 to 0)', () => {
      const result = handicapConfirmSchema.safeParse({
        confirmed: true,
        newHandicap: -5
      })
      expect(result.success).toBe(true)
    })

    it('should reject handicap below -10', () => {
      const result = handicapConfirmSchema.safeParse({
        confirmed: true,
        newHandicap: -11
      })
      expect(result.success).toBe(false)
    })

    it('should reject handicap above 54', () => {
      const result = handicapConfirmSchema.safeParse({
        confirmed: true,
        newHandicap: 55
      })
      expect(result.success).toBe(false)
    })

    it('should accept maximum handicap 54', () => {
      const result = handicapConfirmSchema.safeParse({
        confirmed: true,
        newHandicap: 54
      })
      expect(result.success).toBe(true)
    })
  })
})

describe('Handicap Confirmation Logic', () => {
  // Extract the handicap-to-use calculation logic
  const calculateHandicapToUse = (
    newHandicap: number | undefined,
    memberHandicap: number,
    effectiveCut: number
  ): number => {
    return newHandicap !== undefined
      ? newHandicap - effectiveCut
      : memberHandicap - effectiveCut
  }

  describe('calculateHandicapToUse', () => {
    it('should use member handicap when no new value', () => {
      const result = calculateHandicapToUse(undefined, 18.5, 0)
      expect(result).toBe(18.5)
    })

    it('should apply cut to member handicap', () => {
      const result = calculateHandicapToUse(undefined, 18.5, 2)
      expect(result).toBe(16.5)
    })

    it('should use new handicap when provided', () => {
      const result = calculateHandicapToUse(20.0, 18.5, 0)
      expect(result).toBe(20.0)
    })

    it('should apply cut to new handicap (bug fix)', () => {
      // This is the critical fix - cuts must apply even when updating handicap
      const result = calculateHandicapToUse(25.0, 18.5, 3)
      expect(result).toBe(22.0) // 25.0 - 3 = 22.0
    })

    it('should handle zero cut', () => {
      const result = calculateHandicapToUse(undefined, 18.5, 0)
      expect(result).toBe(18.5)
    })

    it('should handle plus handicap with cut', () => {
      const result = calculateHandicapToUse(-2, 5.0, 3)
      expect(result).toBe(-5) // -2 - 3 = -5
    })
  })
})

describe('Hole Score Calculation', () => {
  // Sample hole setup for testing
  const sampleHoleSetup: HoleSetup[] = [
    { par: 4, strokeIndex: 7 },
    { par: 5, strokeIndex: 3 },
    { par: 3, strokeIndex: 15 },
    { par: 4, strokeIndex: 1 },
    { par: 4, strokeIndex: 11 },
    { par: 5, strokeIndex: 5 },
    { par: 3, strokeIndex: 17 },
    { par: 4, strokeIndex: 9 },
    { par: 4, strokeIndex: 13 },
    { par: 4, strokeIndex: 8 },
    { par: 4, strokeIndex: 4 },
    { par: 3, strokeIndex: 16 },
    { par: 5, strokeIndex: 2 },
    { par: 4, strokeIndex: 10 },
    { par: 4, strokeIndex: 6 },
    { par: 3, strokeIndex: 18 },
    { par: 5, strokeIndex: 12 },
    { par: 4, strokeIndex: 14 },
  ]

  describe('Strokes received calculation', () => {
    it('should give 1 stroke per hole for 18 handicap', () => {
      // 18 handicap = 1 stroke on each hole
      sampleHoleSetup.forEach(hole => {
        const strokes = calculateStrokesReceived(18, hole.strokeIndex)
        expect(strokes).toBe(1)
      })
    })

    it('should give 2 strokes on hardest holes for 20 handicap', () => {
      // 20 handicap = 2 strokes on SI 1-2, 1 stroke on rest
      expect(calculateStrokesReceived(20, 1)).toBe(2)
      expect(calculateStrokesReceived(20, 2)).toBe(2)
      expect(calculateStrokesReceived(20, 3)).toBe(1)
    })

    it('should give 0 strokes for scratch player', () => {
      sampleHoleSetup.forEach(hole => {
        const strokes = calculateStrokesReceived(0, hole.strokeIndex)
        expect(strokes).toBe(0)
      })
    })

    it('should handle plus handicap correctly', () => {
      // Plus handicap (-2) means giving 1 stroke on SI 1 and SI 2 (the hardest holes)
      // The algorithm uses SI 1-N for the strokes to give, not the easiest holes
      expect(calculateStrokesReceived(-2, 1)).toBe(-1) // Gives 1 stroke on SI 1
      expect(calculateStrokesReceived(-2, 2)).toBe(-1) // Gives 1 stroke on SI 2
      // Note: Function returns -0 for no strokes in plus handicap case
      // JavaScript -0 === 0 is true, but Object.is(-0, 0) is false
      const si3Result = calculateStrokesReceived(-2, 3)
      const si18Result = calculateStrokesReceived(-2, 18)
      expect(si3Result === 0 || Object.is(si3Result, -0)).toBe(true) // No stroke on SI 3+
      expect(si18Result === 0 || Object.is(si18Result, -0)).toBe(true) // No stroke on easiest
    })
  })

  describe('Stableford points calculation', () => {
    it('should give 2 points for par (net)', () => {
      // Par 4, gross 5, 1 stroke received = net 4 = par = 2 points
      const points = calculateStablefordPoints(5, 4, 1)
      expect(points).toBe(2)
    })

    it('should give 3 points for birdie (net)', () => {
      // Par 4, gross 4, 1 stroke received = net 3 = birdie = 3 points
      const points = calculateStablefordPoints(4, 4, 1)
      expect(points).toBe(3)
    })

    it('should give 1 point for bogey (net)', () => {
      // Par 4, gross 6, 1 stroke received = net 5 = bogey = 1 point
      const points = calculateStablefordPoints(6, 4, 1)
      expect(points).toBe(1)
    })

    it('should give 0 points for double bogey or worse', () => {
      // Par 4, gross 7, 1 stroke received = net 6 = double = 0 points
      const points = calculateStablefordPoints(7, 4, 1)
      expect(points).toBe(0)
    })

    it('should give 0 points for blob (picked up)', () => {
      const points = calculateStablefordPoints(0, 4, 1)
      expect(points).toBe(0)
    })

    it('should give 4 points for eagle (net)', () => {
      // Par 5, gross 4, 1 stroke received = net 3 = eagle = 4 points
      const points = calculateStablefordPoints(4, 5, 1)
      expect(points).toBe(4)
    })

    it('should give 5 points for albatross (net)', () => {
      // Par 5, gross 3, 1 stroke received = net 2 = albatross = 5 points
      const points = calculateStablefordPoints(3, 5, 1)
      expect(points).toBe(5)
    })

    it('should handle 2 strokes received correctly', () => {
      // Par 4, gross 6, 2 strokes received = net 4 = par = 2 points
      const points = calculateStablefordPoints(6, 4, 2)
      expect(points).toBe(2)
    })
  })

  describe('Total points calculation', () => {
    it('should sum all hole points', () => {
      const points = [2, 3, 1, 2, 0, 2, 2, 1, 2, 2, 3, 2, 1, 2, 2, 2, 3, 2]
      const total = calculateTotalPoints(points)
      expect(total).toBe(34)
    })

    it('should handle all zeros', () => {
      const points = Array(18).fill(0)
      const total = calculateTotalPoints(points)
      expect(total).toBe(0)
    })

    it('should handle maximum possible points', () => {
      // 5 points per hole (albatross on every hole with strokes)
      const points = Array(18).fill(5)
      const total = calculateTotalPoints(points)
      expect(total).toBe(90)
    })
  })
})

describe('Countback Calculation', () => {
  it('should calculate back 9 correctly', () => {
    const points = [2, 2, 2, 2, 2, 2, 2, 2, 2, 3, 3, 3, 3, 3, 3, 3, 3, 3] // 9x2 + 9x3
    const countback = calculateCountback(points)
    expect(countback.back9Points).toBe(27) // Last 9 holes: 3*9 = 27
  })

  it('should calculate back 6 correctly', () => {
    const points = [2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 4, 4, 4, 4, 4, 4] // 12x2 + 6x4
    const countback = calculateCountback(points)
    expect(countback.back6Points).toBe(24) // Last 6 holes: 4*6 = 24
  })

  it('should calculate back 3 correctly', () => {
    const points = Array(15).fill(2).concat([5, 5, 5]) // 15x2 + 3x5
    const countback = calculateCountback(points)
    expect(countback.back3Points).toBe(15) // Last 3 holes: 5*3 = 15
  })

  it('should calculate last hole correctly', () => {
    const points = Array(17).fill(2).concat([4]) // 17x2 + 1x4
    const countback = calculateCountback(points)
    expect(countback.lastHolePoints).toBe(4)
  })

  it('should handle all zeros', () => {
    const points = Array(18).fill(0)
    const countback = calculateCountback(points)
    expect(countback.back9Points).toBe(0)
    expect(countback.back6Points).toBe(0)
    expect(countback.back3Points).toBe(0)
    expect(countback.lastHolePoints).toBe(0)
  })

  it('should handle all same scores', () => {
    const points = Array(18).fill(2)
    const countback = calculateCountback(points)
    expect(countback.back9Points).toBe(18)
    expect(countback.back6Points).toBe(12)
    expect(countback.back3Points).toBe(6)
    expect(countback.lastHolePoints).toBe(2)
  })
})

describe('Playing Handicap Calculation', () => {
  // White Tees: Course Rating 70.5, Slope 120, Par 72
  const courseRating = 70.5
  const slopeRating = 120
  const par = 72

  it('should calculate playing handicap for 18 index', () => {
    const playingHandicap = calculatePlayingHandicap(18, courseRating, slopeRating, par)
    // Formula: (18 × 120/113) + (70.5 - 72) = 19.11 - 1.5 = 17.61 -> rounds to 18
    expect(playingHandicap).toBe(18)
  })

  it('should calculate playing handicap for 24 index', () => {
    const playingHandicap = calculatePlayingHandicap(24, courseRating, slopeRating, par)
    // Formula: (24 × 120/113) + (70.5 - 72) = 25.49 - 1.5 = 23.99 -> rounds to 24
    expect(playingHandicap).toBe(24)
  })

  it('should calculate playing handicap for scratch', () => {
    const playingHandicap = calculatePlayingHandicap(0, courseRating, slopeRating, par)
    // Formula: (0 × 120/113) + (70.5 - 72) = 0 - 1.5 = -1.5
    // JavaScript Math.round(-1.5) = -1 (rounds toward positive infinity)
    expect(playingHandicap).toBe(-1)
  })

  it('should calculate playing handicap for plus handicap', () => {
    const playingHandicap = calculatePlayingHandicap(-4, courseRating, slopeRating, par)
    // Formula: (-4 × 120/113) + (70.5 - 72) = -4.25 - 1.5 = -5.75 -> rounds to -6
    expect(playingHandicap).toBe(-6)
  })

  it('should handle higher slope rating', () => {
    const highSlopePlaying = calculatePlayingHandicap(18, courseRating, 140, par)
    const normalSlopePlaying = calculatePlayingHandicap(18, courseRating, 120, par)
    // Higher slope means more strokes
    expect(highSlopePlaying).toBeGreaterThan(normalSlopePlaying)
  })

  it('should handle course rating above par', () => {
    // Harder course (CR > Par)
    const playingHandicap = calculatePlayingHandicap(18, 74.5, slopeRating, 72)
    // Formula: (18 × 120/113) + (74.5 - 72) = 19.11 + 2.5 = 21.61 -> rounds to 22
    expect(playingHandicap).toBe(22)
  })
})

describe('Guest Scorecard Validation', () => {
  const validateGuestScorecard = (
    isGuestEntry: boolean,
    guestName: string | undefined,
    bookingGuests: Array<{ name: string }>
  ): { valid: boolean; error?: string } => {
    if (!isGuestEntry) return { valid: true }

    if (!guestName) {
      return { valid: false, error: 'Guest name is required for guest score entry' }
    }

    if (!bookingGuests.some(g => g.name === guestName)) {
      return { valid: false, error: 'This guest is not in your booking' }
    }

    return { valid: true }
  }

  it('should pass for non-guest entry', () => {
    const result = validateGuestScorecard(false, undefined, [])
    expect(result.valid).toBe(true)
  })

  it('should require guest name for guest entry', () => {
    const result = validateGuestScorecard(true, undefined, [{ name: 'John' }])
    expect(result.valid).toBe(false)
    expect(result.error).toBe('Guest name is required for guest score entry')
  })

  it('should reject guest not in booking', () => {
    const result = validateGuestScorecard(true, 'Jane', [{ name: 'John' }])
    expect(result.valid).toBe(false)
    expect(result.error).toBe('This guest is not in your booking')
  })

  it('should accept valid guest from booking', () => {
    const result = validateGuestScorecard(true, 'John', [
      { name: 'John' },
      { name: 'Jane' }
    ])
    expect(result.valid).toBe(true)
  })
})

describe('Score Access Validation', () => {
  const validateScoreAccess = (
    score: { playerId: string | null; bookingId: string },
    sessionUserId: string,
    userBookingId: string
  ): { authorized: boolean; reason?: string } => {
    const isMemberScore = score.playerId === sessionUserId
    const isGuestScore = !score.playerId && score.bookingId === userBookingId

    if (!isMemberScore && !isGuestScore) {
      return { authorized: false, reason: 'You do not have access to this scorecard' }
    }

    return { authorized: true }
  }

  it('should allow member to access own score', () => {
    const result = validateScoreAccess(
      { playerId: 'user-123', bookingId: 'booking-1' },
      'user-123',
      'booking-1'
    )
    expect(result.authorized).toBe(true)
  })

  it('should allow member to access guest score from their booking', () => {
    const result = validateScoreAccess(
      { playerId: null, bookingId: 'booking-1' },
      'user-123',
      'booking-1'
    )
    expect(result.authorized).toBe(true)
  })

  it('should deny access to other member score', () => {
    const result = validateScoreAccess(
      { playerId: 'other-user', bookingId: 'other-booking' },
      'user-123',
      'booking-1'
    )
    expect(result.authorized).toBe(false)
  })

  it('should deny access to guest score from other booking', () => {
    const result = validateScoreAccess(
      { playerId: null, bookingId: 'other-booking' },
      'user-123',
      'booking-1'
    )
    expect(result.authorized).toBe(false)
  })
})

describe('Deadline Validation', () => {
  const isDeadlinePassed = (deadline: Date | null): boolean => {
    if (!deadline) return false
    return new Date() > deadline
  }

  it('should return false when no deadline', () => {
    expect(isDeadlinePassed(null)).toBe(false)
  })

  it('should return false when deadline is in future', () => {
    const futureDeadline = new Date(Date.now() + 86400000) // Tomorrow
    expect(isDeadlinePassed(futureDeadline)).toBe(false)
  })

  it('should return true when deadline is in past', () => {
    const pastDeadline = new Date(Date.now() - 86400000) // Yesterday
    expect(isDeadlinePassed(pastDeadline)).toBe(true)
  })
})

describe('Verified Score Protection', () => {
  const canModifyScore = (score: { isVerified: boolean }): boolean => {
    return !score.isVerified
  }

  it('should allow modification of unverified score', () => {
    expect(canModifyScore({ isVerified: false })).toBe(true)
  })

  it('should prevent modification of verified score', () => {
    expect(canModifyScore({ isVerified: true })).toBe(false)
  })
})

describe('Optimistic Locking', () => {
  const checkVersionConflict = (
    submittedVersion: number | undefined,
    currentVersion: number
  ): boolean => {
    if (submittedVersion === undefined) return false
    return submittedVersion !== currentVersion
  }

  it('should not conflict when no version submitted', () => {
    expect(checkVersionConflict(undefined, 5)).toBe(false)
  })

  it('should not conflict when versions match', () => {
    expect(checkVersionConflict(5, 5)).toBe(false)
  })

  it('should conflict when versions differ', () => {
    expect(checkVersionConflict(4, 5)).toBe(true)
  })
})

describe('Blob (Picked Up) Handling', () => {
  it('should recognize 0 as blob', () => {
    const grossScore = 0
    const isBlob = grossScore === 0
    expect(isBlob).toBe(true)
  })

  it('should give 0 points for blob', () => {
    const points = calculateStablefordPoints(0, 4, 1)
    expect(points).toBe(0)
  })

  it('should have no net score for blob', () => {
    const grossScore = 0
    const isBlob = grossScore === 0
    const strokesReceived = 1
    const netScore = !isBlob ? grossScore - strokesReceived : null
    expect(netScore).toBeNull()
  })

  it('should distinguish blob from null (not entered)', () => {
    const blob: number | null = 0
    const notEntered: number | null = null

    expect(blob !== null).toBe(true) // Blob is entered
    expect(notEntered !== null).toBe(false) // Not entered
    expect(blob === 0).toBe(true) // Blob is 0
  })
})

describe('Net Score Calculation', () => {
  const calculateNetScore = (
    grossScore: number | null,
    strokesReceived: number
  ): number | null => {
    if (grossScore === null) return null
    if (grossScore === 0) return null // Blob
    return grossScore - strokesReceived
  }

  it('should calculate net score correctly', () => {
    expect(calculateNetScore(5, 1)).toBe(4)
    expect(calculateNetScore(6, 2)).toBe(4)
    expect(calculateNetScore(4, 0)).toBe(4)
  })

  it('should return null for not entered', () => {
    expect(calculateNetScore(null, 1)).toBeNull()
  })

  it('should return null for blob', () => {
    expect(calculateNetScore(0, 1)).toBeNull()
  })

  it('should handle negative net scores (plus handicaps)', () => {
    // Plus handicap gives strokes back
    expect(calculateNetScore(4, -1)).toBe(5)
  })
})
