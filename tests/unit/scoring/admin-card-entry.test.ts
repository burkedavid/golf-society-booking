import { describe, it, expect } from 'vitest'
import {
  calculateStrokesReceived,
  calculateStablefordPoints,
  calculatePlayingHandicap,
  calculateTotalPoints,
  calculateCountback,
} from '@/lib/stableford'

/**
 * Admin Card Entry Tests
 *
 * Tests the full flow when admin enters a scorecard for a member:
 * 1. Playing handicap calculation (with and without cuts)
 * 2. Strokes received per hole
 * 3. Points calculation matching what the UI shows
 * 4. Total and countback auto-calculation
 * 5. Edge cases: null PH, zero PH, partial cards
 */

// Test course: Par 72, SR 130, CR 72.2 (similar to Dundonald Links)
const TEST_COURSE = {
  par: 72,
  slopeRating: 130,
  courseRating: 72.2,
}

const TEST_HOLES = [
  { hole: 1, par: 4, strokeIndex: 7 },
  { hole: 2, par: 4, strokeIndex: 3 },
  { hole: 3, par: 5, strokeIndex: 15 },
  { hole: 4, par: 3, strokeIndex: 11 },
  { hole: 5, par: 4, strokeIndex: 1 },
  { hole: 6, par: 3, strokeIndex: 17 },
  { hole: 7, par: 4, strokeIndex: 13 },
  { hole: 8, par: 4, strokeIndex: 5 },
  { hole: 9, par: 4, strokeIndex: 9 },
  { hole: 10, par: 4, strokeIndex: 8 },
  { hole: 11, par: 3, strokeIndex: 4 },
  { hole: 12, par: 5, strokeIndex: 16 },
  { hole: 13, par: 4, strokeIndex: 2 },
  { hole: 14, par: 5, strokeIndex: 14 },
  { hole: 15, par: 3, strokeIndex: 12 },
  { hole: 16, par: 4, strokeIndex: 6 },
  { hole: 17, par: 4, strokeIndex: 10 },
  { hole: 18, par: 5, strokeIndex: 18 },
]

describe('Admin Card Entry — Playing Handicap Calculation', () => {
  it('calculates correct PH for a mid-handicapper', () => {
    const ph = calculatePlayingHandicap(17, TEST_COURSE.courseRating, TEST_COURSE.slopeRating, TEST_COURSE.par)
    // 17 × (130/113) + (72.2 - 72) = 17 × 1.1504 + 0.2 = 19.76 → 20
    expect(ph).toBe(20)
  })

  it('calculates correct PH with handicap cuts applied', () => {
    // HI 20, 2 cuts = 18 effective
    const ph = calculatePlayingHandicap(18, TEST_COURSE.courseRating, TEST_COURSE.slopeRating, TEST_COURSE.par)
    // 18 × (130/113) + 0.2 = 20.91 → 21
    expect(ph).toBe(21)
  })

  it('handles scratch golfer (PH = 0)', () => {
    const ph = calculatePlayingHandicap(0, TEST_COURSE.courseRating, TEST_COURSE.slopeRating, TEST_COURSE.par)
    // 0 × (130/113) + 0.2 = 0.2 → 0
    expect(ph).toBe(0)
  })

  it('handles null slope/rating (quick setup mode)', () => {
    const ph = calculatePlayingHandicap(17, null, null, 72)
    // Falls back to rounding: round(17) = 17
    expect(ph).toBe(17)
  })
})

describe('Admin Card Entry — Full Card Calculation', () => {
  it('calculates same points as member entry for identical scores', () => {
    const handicapIndex = 17
    const ph = calculatePlayingHandicap(handicapIndex, TEST_COURSE.courseRating, TEST_COURSE.slopeRating, TEST_COURSE.par)

    // Admin enters all pars
    const grossScores = TEST_HOLES.map(h => h.par)

    // Calculate points for each hole (same logic as member scorecard API)
    const holePoints = grossScores.map((gross, i) => {
      const strokesReceived = calculateStrokesReceived(ph, TEST_HOLES[i].strokeIndex)
      return calculateStablefordPoints(gross, TEST_HOLES[i].par, strokesReceived)
    })

    // With PH 20, player gets strokes on SI 1-20 (i.e., all 18 holes + 2 extra)
    // All pars with strokes = net birdie = 3 pts each on holes with 1 stroke
    // Holes with 2 strokes = net eagle = 4 pts each
    const total = holePoints.reduce((a, b) => a + b, 0)

    // Verify total is reasonable (should be well above 36 with 20 strokes)
    expect(total).toBeGreaterThan(36)

    // Verify countback matches
    const countback = calculateCountback(holePoints)
    expect(countback.totalPoints).toBe(total)
    expect(countback.back9Points).toBe(holePoints.slice(9).reduce((a, b) => a + b, 0))
    expect(countback.lastHolePoints).toBe(holePoints[17])
  })

  it('produces DIFFERENT results with PH 0 vs PH 20 for same gross scores', () => {
    const grossScores = TEST_HOLES.map(h => h.par) // All pars

    // With PH 0 (scratch) — all pars = 2 pts each = 36 total
    const pointsPH0 = grossScores.map((gross, i) => {
      const sr = calculateStrokesReceived(0, TEST_HOLES[i].strokeIndex)
      return calculateStablefordPoints(gross, TEST_HOLES[i].par, sr)
    })
    const totalPH0 = pointsPH0.reduce((a, b) => a + b, 0)
    expect(totalPH0).toBe(36) // All pars, no strokes = 2 pts × 18

    // With PH 20 — all pars with strokes = much more than 36
    const pointsPH20 = grossScores.map((gross, i) => {
      const sr = calculateStrokesReceived(20, TEST_HOLES[i].strokeIndex)
      return calculateStablefordPoints(gross, TEST_HOLES[i].par, sr)
    })
    const totalPH20 = pointsPH20.reduce((a, b) => a + b, 0)
    expect(totalPH20).toBeGreaterThan(36)

    // THIS IS THE BUG WE FIXED: using PH 0 instead of PH 20 gives wrong points
    expect(totalPH0).not.toBe(totalPH20)
  })

  it('handles partial card (only front 9 entered)', () => {
    const ph = 20
    const grossScores: (number | null)[] = [
      4, 4, 5, 3, 4, 3, 4, 4, 4, // Front 9 — all pars
      null, null, null, null, null, null, null, null, null // Back 9 — not entered
    ]

    const holePoints = grossScores.map((gross, i) => {
      if (gross === null) return 0
      const sr = calculateStrokesReceived(ph, TEST_HOLES[i].strokeIndex)
      return calculateStablefordPoints(gross, TEST_HOLES[i].par, sr)
    })

    const total = holePoints.reduce((a, b) => a + b, 0)
    // Front 9 only — should have points
    expect(total).toBeGreaterThan(0)

    // Back 9 countback should be 0 (no scores)
    const countback = calculateCountback(holePoints)
    expect(countback.back9Points).toBe(0)
    expect(countback.lastHolePoints).toBe(0)
    // But total should match front 9 sum
    expect(countback.totalPoints).toBe(total)
  })

  it('handles blob (picked up) correctly — 0 points', () => {
    const ph = 20
    // Blob on hole 1 (grossScore = 0)
    const sr = calculateStrokesReceived(ph, TEST_HOLES[0].strokeIndex)
    const points = calculateStablefordPoints(0, TEST_HOLES[0].par, sr)
    expect(points).toBe(0)
  })

  it('handles null gross score — null points', () => {
    // null = not entered, different from 0 (blob)
    const points = calculateStablefordPoints(null as unknown as number, 4, 1)
    // The function should handle null gracefully
    // In practice the API checks for null before calling
    expect(points).toBe(0) // null input → 0 points (or the caller checks)
  })
})

describe('Admin Card Entry — Countback Auto-Calculation', () => {
  it('calculates correct countback from 18 hole points', () => {
    const points = [3, 2, 3, 2, 3, 2, 3, 2, 3, 2, 3, 2, 3, 2, 3, 2, 3, 2]
    // Total: 45
    // Back 9 (holes 10-18): 2+3+2+3+2+3+2+3+2 = 22
    // Back 6 (holes 13-18): 3+2+3+2+3+2 = 15
    // Back 3 (holes 16-18): 2+3+2 = 7
    // Last hole (18): 2
    const countback = calculateCountback(points)
    expect(countback.totalPoints).toBe(45)
    expect(countback.back9Points).toBe(22)
    expect(countback.back6Points).toBe(15)
    expect(countback.back3Points).toBe(7)
    expect(countback.lastHolePoints).toBe(2)
  })

  it('countback handles all zeros', () => {
    const points = Array(18).fill(0)
    const countback = calculateCountback(points)
    expect(countback.totalPoints).toBe(0)
    expect(countback.back9Points).toBe(0)
    expect(countback.back6Points).toBe(0)
    expect(countback.back3Points).toBe(0)
    expect(countback.lastHolePoints).toBe(0)
  })
})

describe('Admin Card Entry — Score Validation', () => {
  it('max Stableford points per hole is 5 (net albatross)', () => {
    // Gross 1 on par 5 with 1 stroke = net 0 on par 5 = -5 = 5+ pts?
    // Actually net eagle = 4 pts. Net albatross = 5 pts.
    // Gross 1 on par 4 with 0 strokes = net -3 = albatross = 5 pts
    const points = calculateStablefordPoints(1, 4, 0)
    expect(points).toBe(5)
  })

  it('high handicap player can exceed 54 total points', () => {
    // PH 36 = 2 strokes on every hole
    // All gross pars = net eagle on every hole = 4 pts × 18 = 72
    const ph = 36
    const grossScores = TEST_HOLES.map(h => h.par)
    const total = grossScores.reduce((sum, gross, i) => {
      const sr = calculateStrokesReceived(ph, TEST_HOLES[i].strokeIndex)
      return sum + calculateStablefordPoints(gross, TEST_HOLES[i].par, sr)
    }, 0)

    expect(total).toBe(72) // 4 pts × 18 holes
    expect(total).toBeGreaterThan(54) // Proves the old max(54) limit was wrong
  })
})
