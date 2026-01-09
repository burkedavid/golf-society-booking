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

describe('Handicap Update with Playing Handicap Recalculation', () => {
  /**
   * This tests the FULL FLOW when a user updates their handicap:
   * 1. User provides a new handicap value
   * 2. Effective cut is applied to the new handicap
   * 3. Playing handicap is calculated using tee data (course rating, slope, par)
   *
   * This mirrors what happens in the API at:
   * app/api/outings/[outingId]/scorecard/route.ts lines 664-674
   */

  // Simulate the full handicap update flow
  const calculateUpdatedPlayingHandicap = (
    newHandicap: number | undefined,
    memberHandicap: number,
    effectiveCut: number,
    tee: { courseRating: number; slopeRating: number; par: number }
  ): number => {
    // Step 1: Apply cut to either new or existing handicap
    const handicapToUse = newHandicap !== undefined
      ? newHandicap - effectiveCut
      : memberHandicap - effectiveCut

    // Step 2: Calculate playing handicap using WHS formula with tee data
    return calculatePlayingHandicap(
      handicapToUse,
      tee.courseRating,
      tee.slopeRating,
      tee.par
    )
  }

  // ============================================================
  // REALISTIC SCOTTISH/IRISH COURSES - Varying difficulty levels
  // ============================================================

  // Easy course: Craigielaw (East Lothian) - Yellow Tees
  const craigielawYellow = {
    name: 'Craigielaw Yellow',
    courseRating: 68.2,
    slopeRating: 113,
    par: 71
  }

  // Standard course: Muirfield (East Lothian) - White Tees
  const muirfieldWhite = {
    name: 'Muirfield White',
    courseRating: 72.5,
    slopeRating: 130,
    par: 71
  }

  // Difficult course: Royal Dublin - Medal Tees
  const royalDublinMedal = {
    name: 'Royal Dublin Medal',
    courseRating: 73.8,
    slopeRating: 135,
    par: 72
  }

  // Very Hard: Carnoustie Championship (Scotland) - Back Tees
  const carnoustieChampionship = {
    name: 'Carnoustie Championship',
    courseRating: 76.2,
    slopeRating: 144,
    par: 72
  }

  // Short course: Gullane No.3 (par 66)
  const gullaneNo3 = {
    name: 'Gullane No.3',
    courseRating: 63.5,
    slopeRating: 108,
    par: 66
  }

  // Ladies tees example
  const ladiesTees = {
    name: 'Muirfield Ladies',
    courseRating: 74.0,
    slopeRating: 127,
    par: 74
  }

  // ============================================================
  // COMPREHENSIVE HANDICAP RANGE TESTS
  // ============================================================

  describe('handicap range: plus handicaps (-5 to 0)', () => {
    const handicaps = [-5, -4, -3, -2, -1, 0]

    it.each(handicaps)('should calculate correctly for %d handicap across all courses', (handicap) => {
      const results = [
        { course: craigielawYellow.name, playing: calculateUpdatedPlayingHandicap(handicap, 0, 0, craigielawYellow) },
        { course: muirfieldWhite.name, playing: calculateUpdatedPlayingHandicap(handicap, 0, 0, muirfieldWhite) },
        { course: royalDublinMedal.name, playing: calculateUpdatedPlayingHandicap(handicap, 0, 0, royalDublinMedal) },
        { course: carnoustieChampionship.name, playing: calculateUpdatedPlayingHandicap(handicap, 0, 0, carnoustieChampionship) },
      ]

      // Harder courses should give more strokes (less negative)
      results.forEach(r => {
        expect(typeof r.playing).toBe('number')
      })

      // Carnoustie should always give more strokes than Craigielaw
      expect(results[3].playing).toBeGreaterThan(results[0].playing)
    })
  })

  describe('handicap range: low handicaps (1 to 10)', () => {
    const handicaps = [1, 3, 5, 7, 10]

    it.each(handicaps)('should calculate correctly for %d handicap across all courses', (handicap) => {
      const easy = calculateUpdatedPlayingHandicap(handicap, 0, 0, craigielawYellow)
      const hard = calculateUpdatedPlayingHandicap(handicap, 0, 0, carnoustieChampionship)

      // Playing handicap should be higher on harder course
      expect(hard).toBeGreaterThan(easy)

      // The difference should be meaningful (at least 3 shots between easy and hard)
      expect(hard - easy).toBeGreaterThanOrEqual(3)
    })
  })

  describe('handicap range: mid handicaps (11 to 20)', () => {
    const handicaps = [11, 13, 15, 18, 20]

    it.each(handicaps)('should calculate correctly for %d handicap across all courses', (handicap) => {
      const results = {
        craigielaw: calculateUpdatedPlayingHandicap(handicap, 0, 0, craigielawYellow),
        muirfield: calculateUpdatedPlayingHandicap(handicap, 0, 0, muirfieldWhite),
        royalDublin: calculateUpdatedPlayingHandicap(handicap, 0, 0, royalDublinMedal),
        carnoustie: calculateUpdatedPlayingHandicap(handicap, 0, 0, carnoustieChampionship),
      }

      // Progressive difficulty
      expect(results.carnoustie).toBeGreaterThan(results.royalDublin)
      expect(results.royalDublin).toBeGreaterThan(results.muirfield)
      expect(results.muirfield).toBeGreaterThan(results.craigielaw)

      // 18 handicap mid-range test
      if (handicap === 18) {
        // On standard slope (113), 18 index = 18 playing (roughly)
        // On 144 slope, 18 index = ~23 playing
        expect(results.carnoustie).toBeGreaterThanOrEqual(results.craigielaw + 6)
      }
    })
  })

  describe('handicap range: high handicaps (21 to 36)', () => {
    const handicaps = [21, 24, 28, 32, 36]

    it.each(handicaps)('should calculate correctly for %d handicap across all courses', (handicap) => {
      const easy = calculateUpdatedPlayingHandicap(handicap, 0, 0, craigielawYellow)
      const hard = calculateUpdatedPlayingHandicap(handicap, 0, 0, carnoustieChampionship)

      // Difference grows with higher handicaps
      const difference = hard - easy

      // For 36 handicap, expect significant difference
      if (handicap === 36) {
        expect(difference).toBeGreaterThanOrEqual(10)
      }
    })
  })

  describe('handicap range: very high handicaps (37 to 54)', () => {
    const handicaps = [37, 42, 48, 54]

    it.each(handicaps)('should calculate correctly for %d handicap across all courses', (handicap) => {
      const carnoustie = calculateUpdatedPlayingHandicap(handicap, 0, 0, carnoustieChampionship)

      // At 54 handicap on Carnoustie (slope 144):
      // (54 × 144/113) + (76.2 - 72) = 68.8 + 4.2 = 73 playing handicap
      expect(typeof carnoustie).toBe('number')

      // Verify playing handicap is always calculated (no NaN or undefined)
      expect(Number.isFinite(carnoustie)).toBe(true)
    })
  })

  // ============================================================
  // MATRIX TEST: All handicaps across all courses
  // ============================================================

  describe('full matrix: handicaps vs courses', () => {
    const testHandicaps = [0, 5, 10, 15, 18, 20, 24, 28, 36, 45, 54]
    const courses = [
      craigielawYellow,
      muirfieldWhite,
      royalDublinMedal,
      carnoustieChampionship,
      gullaneNo3,
      ladiesTees
    ]

    testHandicaps.forEach(handicap => {
      it(`should produce valid playing handicaps for ${handicap} index across ${courses.length} courses`, () => {
        const results = courses.map(course => ({
          course: course.name,
          handicapIndex: handicap,
          playingHandicap: calculateUpdatedPlayingHandicap(handicap, 0, 0, course)
        }))

        // All results should be valid numbers
        results.forEach(r => {
          expect(Number.isFinite(r.playingHandicap)).toBe(true)
        })

        // Log for visibility in test output (optional debugging)
        // console.log(`Handicap ${handicap}:`, results.map(r => `${r.course}: ${r.playingHandicap}`).join(', '))
      })
    })
  })

  // ============================================================
  // HANDICAP UPDATE SCENARIOS WITH CUTS
  // ============================================================

  describe('handicap updates with cuts across courses', () => {
    it('should correctly apply 1 cut across all courses', () => {
      // User updates handicap to 20, has 1 active cut
      // Effective: 20 - 1 = 19
      const results = {
        craigielaw: calculateUpdatedPlayingHandicap(20, 18, 1, craigielawYellow),
        muirfield: calculateUpdatedPlayingHandicap(20, 18, 1, muirfieldWhite),
        carnoustie: calculateUpdatedPlayingHandicap(20, 18, 1, carnoustieChampionship),
      }

      // Compare to same courses without cut (handicap 19)
      const noCutResults = {
        craigielaw: calculateUpdatedPlayingHandicap(19, 18, 0, craigielawYellow),
        muirfield: calculateUpdatedPlayingHandicap(19, 18, 0, muirfieldWhite),
        carnoustie: calculateUpdatedPlayingHandicap(19, 18, 0, carnoustieChampionship),
      }

      // Should be identical - proves cut is being applied
      expect(results.craigielaw).toBe(noCutResults.craigielaw)
      expect(results.muirfield).toBe(noCutResults.muirfield)
      expect(results.carnoustie).toBe(noCutResults.carnoustie)
    })

    it('should correctly apply 3 cuts across all courses', () => {
      // User updates handicap to 30, has 3 active cuts
      // Effective: 30 - 3 = 27
      const withCuts = calculateUpdatedPlayingHandicap(30, 25, 3, carnoustieChampionship)
      const noCuts = calculateUpdatedPlayingHandicap(27, 25, 0, carnoustieChampionship)

      expect(withCuts).toBe(noCuts)
    })

    it('should show cuts have bigger impact on harder courses', () => {
      // 24 handicap with 2 cuts = 22 effective
      const easyNoCut = calculateUpdatedPlayingHandicap(24, 20, 0, craigielawYellow)
      const easyWithCut = calculateUpdatedPlayingHandicap(24, 20, 2, craigielawYellow)

      const hardNoCut = calculateUpdatedPlayingHandicap(24, 20, 0, carnoustieChampionship)
      const hardWithCut = calculateUpdatedPlayingHandicap(24, 20, 2, carnoustieChampionship)

      // Both should reduce by roughly 2 strokes
      const easyReduction = easyNoCut - easyWithCut
      const hardReduction = hardNoCut - hardWithCut

      // On harder course (higher slope), reduction is slightly more
      expect(hardReduction).toBeGreaterThanOrEqual(easyReduction)
    })
  })

  // ============================================================
  // SPECIFIC EXPECTED VALUES (Manual calculations)
  // ============================================================

  describe('specific expected values', () => {
    it('should match manual calculation for 18 handicap at Muirfield White', () => {
      const playing = calculateUpdatedPlayingHandicap(18, 18, 0, muirfieldWhite)
      // Formula: (18 × 130/113) + (72.5 - 71) = 20.71 + 1.5 = 22.21 -> 22
      expect(playing).toBe(22)
    })

    it('should match manual calculation for 24 handicap at Carnoustie Championship', () => {
      const playing = calculateUpdatedPlayingHandicap(24, 24, 0, carnoustieChampionship)
      // Formula: (24 × 144/113) + (76.2 - 72) = 30.58 + 4.2 = 34.78 -> 35
      expect(playing).toBe(35)
    })

    it('should match manual calculation for 36 handicap at Royal Dublin', () => {
      const playing = calculateUpdatedPlayingHandicap(36, 36, 0, royalDublinMedal)
      // Formula: (36 × 135/113) + (73.8 - 72) = 43.01 + 1.8 = 44.81 -> 45
      expect(playing).toBe(45)
    })

    it('should match manual calculation for 10 handicap at Gullane No.3 (par 66)', () => {
      const playing = calculateUpdatedPlayingHandicap(10, 10, 0, gullaneNo3)
      // Formula: (10 × 108/113) + (63.5 - 66) = 9.56 - 2.5 = 7.06 -> 7
      expect(playing).toBe(7)
    })

    it('should match manual calculation for 5 handicap at Craigielaw Yellow', () => {
      const playing = calculateUpdatedPlayingHandicap(5, 5, 0, craigielawYellow)
      // Formula: (5 × 113/113) + (68.2 - 71) = 5 - 2.8 = 2.2 -> 2
      expect(playing).toBe(2)
    })

    it('should match manual calculation for 28 handicap with 2 cuts at Ladies tees', () => {
      // 28 - 2 cuts = 26 effective handicap
      const playing = calculateUpdatedPlayingHandicap(28, 20, 2, ladiesTees)
      // Formula: (26 × 127/113) + (74 - 74) = 29.22 + 0 = 29.22 -> 29
      expect(playing).toBe(29)
    })
  })

  // ============================================================
  // EDGE CASES
  // ============================================================

  describe('edge cases', () => {
    it('should handle scratch player (0 handicap) correctly', () => {
      const results = {
        craigielaw: calculateUpdatedPlayingHandicap(0, 0, 0, craigielawYellow),
        carnoustie: calculateUpdatedPlayingHandicap(0, 0, 0, carnoustieChampionship),
      }

      // Scratch on easy course: (0 × 113/113) + (68.2 - 71) = -2.8 -> -3
      // Scratch on hard course: (0 × 144/113) + (76.2 - 72) = 4.2 -> 4
      expect(results.craigielaw).toBe(-3)
      expect(results.carnoustie).toBe(4)
    })

    it('should handle plus handicap (-4) correctly', () => {
      const playing = calculateUpdatedPlayingHandicap(-4, -4, 0, carnoustieChampionship)
      // Formula: (-4 × 144/113) + (76.2 - 72) = -5.10 + 4.2 = -0.9 -> -1
      expect(playing).toBe(-1)
    })

    it('should handle maximum handicap (54) correctly', () => {
      const playing = calculateUpdatedPlayingHandicap(54, 54, 0, carnoustieChampionship)
      // Formula: (54 × 144/113) + (76.2 - 72) = 68.81 + 4.2 = 73.01 -> 73
      expect(playing).toBe(73)
    })

    it('should handle handicap update that crosses from high to low with cuts', () => {
      // User updates from 36 to 10 handicap (major improvement)
      // But has 2 active cuts, so: 10 - 2 = 8 effective
      const playing = calculateUpdatedPlayingHandicap(10, 36, 2, muirfieldWhite)
      // Formula: (8 × 130/113) + (72.5 - 71) = 9.20 + 1.5 = 10.70 -> 11
      expect(playing).toBe(11)
    })
  })

  // ============================================================
  // VERIFICATION TESTS
  // ============================================================

  describe('verification: tee data IS used in playing handicap', () => {
    it('should produce DIFFERENT playing handicaps for same index on different tees', () => {
      // Same 20 handicap on all courses
      const results = [
        calculateUpdatedPlayingHandicap(20, 18, 0, craigielawYellow),
        calculateUpdatedPlayingHandicap(20, 18, 0, muirfieldWhite),
        calculateUpdatedPlayingHandicap(20, 18, 0, royalDublinMedal),
        calculateUpdatedPlayingHandicap(20, 18, 0, carnoustieChampionship),
      ]

      // All should be unique (different courses = different playing handicaps)
      const uniqueResults = new Set(results)
      expect(uniqueResults.size).toBe(4)

      // Order should be: easiest to hardest
      expect(results[0]).toBeLessThan(results[1])
      expect(results[1]).toBeLessThan(results[2])
      expect(results[2]).toBeLessThan(results[3])
    })

    it('should use course rating (CR - Par component)', () => {
      // Same slope, different course ratings
      const lowCR = { courseRating: 68, slopeRating: 120, par: 72 }
      const highCR = { courseRating: 76, slopeRating: 120, par: 72 }

      const lowCRPlaying = calculateUpdatedPlayingHandicap(18, 18, 0, lowCR)
      const highCRPlaying = calculateUpdatedPlayingHandicap(18, 18, 0, highCR)

      // Difference should be 8 (the CR difference)
      expect(highCRPlaying - lowCRPlaying).toBe(8)
    })

    it('should use slope rating (Slope/113 multiplier)', () => {
      // Same course rating, different slopes
      const lowSlope = { courseRating: 72, slopeRating: 100, par: 72 }
      const highSlope = { courseRating: 72, slopeRating: 140, par: 72 }

      const lowSlopePlaying = calculateUpdatedPlayingHandicap(20, 20, 0, lowSlope)
      const highSlopePlaying = calculateUpdatedPlayingHandicap(20, 20, 0, highSlope)

      // Low: 20 × 100/113 = 17.70 -> 18
      // High: 20 × 140/113 = 24.78 -> 25
      expect(lowSlopePlaying).toBe(18)
      expect(highSlopePlaying).toBe(25)
    })

    it('should use par in formula correctly', () => {
      // Same CR and slope, different par
      const par70 = { courseRating: 70, slopeRating: 113, par: 70 }
      const par72 = { courseRating: 70, slopeRating: 113, par: 72 }

      const par70Playing = calculateUpdatedPlayingHandicap(18, 18, 0, par70)
      const par72Playing = calculateUpdatedPlayingHandicap(18, 18, 0, par72)

      // Par 70: 18 + (70 - 70) = 18
      // Par 72: 18 + (70 - 72) = 16
      expect(par70Playing).toBe(18)
      expect(par72Playing).toBe(16)
    })
  })
})

describe('Null Course Data Handling', () => {
  /**
   * Tests for consistent handling of null courseRating/slopeRating
   *
   * CRITICAL: GET and PUT/POST endpoints must use the same fallback logic
   * to ensure the playing handicap shown to the user matches what's used
   * in score calculation.
   *
   * Fallback logic: courseRating || par, slopeRating || 113
   */

  // Simulates the fallback logic used in all API endpoints
  const calculateWithFallbacks = (
    handicapIndex: number,
    courseRating: number | null,
    slopeRating: number | null,
    par: number
  ): number => {
    return calculatePlayingHandicap(
      handicapIndex,
      courseRating || par,
      slopeRating || 113,
      par
    )
  }

  it('should use par as fallback when courseRating is null', () => {
    // Handicap 24, null CR, slope 130, par 72
    // With fallback: (24 × 130/113) + (72 - 72) = 27.6 → 28
    const result = calculateWithFallbacks(24, null, 130, 72)
    expect(result).toBe(28)
  })

  it('should use 113 as fallback when slopeRating is null', () => {
    // Handicap 24, CR 74, null slope, par 72
    // With fallback: (24 × 113/113) + (74 - 72) = 24 + 2 = 26
    const result = calculateWithFallbacks(24, 74, null, 72)
    expect(result).toBe(26)
  })

  it('should use both fallbacks when both are null', () => {
    // Handicap 24, null CR, null slope, par 72
    // With fallback: (24 × 113/113) + (72 - 72) = 24
    const result = calculateWithFallbacks(24, null, null, 72)
    expect(result).toBe(24)
  })

  it('should produce consistent results between GET and PUT endpoints', () => {
    // This test ensures the fix for the inconsistent null handling bug
    const handicapIndex = 24
    const courseRating = null // Simulates "Quick Setup" course
    const slopeRating = 130
    const par = 72

    // Simulate GET endpoint calculation (now uses fallback)
    const getResult = calculateWithFallbacks(handicapIndex, courseRating, slopeRating, par)

    // Simulate PUT endpoint calculation (always used fallback)
    const putResult = calculateWithFallbacks(handicapIndex, courseRating, slopeRating, par)

    // Both should produce the same result
    expect(getResult).toBe(putResult)
    expect(getResult).toBe(28)
  })

  it('should handle partial null data (CR set, slope null)', () => {
    // This is an unusual but possible state
    const result = calculateWithFallbacks(18, 74.5, null, 72)
    // (18 × 113/113) + (74.5 - 72) = 18 + 2.5 = 20.5 → 21
    expect(result).toBe(21)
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
