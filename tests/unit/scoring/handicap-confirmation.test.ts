import { describe, it, expect } from 'vitest'
import { calculatePlayingHandicap } from '@/lib/stableford'

describe('Handicap Confirmation Logic', () => {
  // Test the fix: when user updates their handicap, the cut should still be applied

  describe('handicapToUse calculation', () => {
    // This mirrors the logic in POST /api/outings/[outingId]/scorecard
    const calculateHandicapToUse = (
      newHandicap: number | undefined,
      memberHandicap: number,
      effectiveCut: number
    ): number => {
      return newHandicap !== undefined
        ? newHandicap - effectiveCut  // Apply cut to new handicap too!
        : memberHandicap - effectiveCut
    }

    it('should apply cut when user confirms existing handicap', () => {
      // User has official 23.8, cut of 4
      const result = calculateHandicapToUse(undefined, 23.8, 4)
      expect(result).toBe(19.8) // 23.8 - 4 = 19.8
    })

    it('should apply cut when user updates handicap', () => {
      // User changes handicap from 23.8 to 25.0, still has cut of 4
      const result = calculateHandicapToUse(25.0, 23.8, 4)
      expect(result).toBe(21.0) // 25.0 - 4 = 21.0 (NOT 25.0!)
    })

    it('should work when user has no cuts', () => {
      // User changes handicap to 25.0, no cuts
      const result = calculateHandicapToUse(25.0, 23.8, 0)
      expect(result).toBe(25.0) // 25.0 - 0 = 25.0
    })

    it('should handle zero handicap with cuts', () => {
      // User enters 0 handicap, has cut of 4
      const result = calculateHandicapToUse(0, 23.8, 4)
      expect(result).toBe(-4) // 0 - 4 = -4 (valid plus handicap)
    })

    it('should handle plus handicap with cuts', () => {
      // User enters -2 (plus handicap), has cut of 4
      const result = calculateHandicapToUse(-2, 23.8, 4)
      expect(result).toBe(-6) // -2 - 4 = -6
    })

    it('should handle same handicap value entered', () => {
      // User enters same handicap they already have
      const result = calculateHandicapToUse(23.8, 23.8, 4)
      expect(result).toBe(19.8) // 23.8 - 4 = 19.8
    })
  })

  describe('Playing handicap calculation with cuts', () => {
    // White Tees: Course Rating 70.5, Slope 120, Par 72
    const courseRating = 70.5
    const slopeRating = 120
    const par = 72

    it('should calculate correct playing handicap after cut is applied', () => {
      // User has official 23.8, cut of 4 -> handicap index 19.8
      const handicapIndex = 19.8
      const playingHandicap = calculatePlayingHandicap(handicapIndex, courseRating, slopeRating, par)

      // Formula: (19.8 × 120/113) + (70.5 - 72) = 21.02 - 1.5 = 19.52 -> rounds to 20
      expect(playingHandicap).toBe(20)
    })

    it('should calculate correct playing handicap when user updates handicap with cut', () => {
      // User updates to 25.0, cut of 4 -> handicap index 21.0
      const handicapIndex = 21.0
      const playingHandicap = calculatePlayingHandicap(handicapIndex, courseRating, slopeRating, par)

      // Formula: (21.0 × 120/113) + (70.5 - 72) = 22.3 - 1.5 = 20.8 -> rounds to 21
      expect(playingHandicap).toBe(21)
    })

    it('BUG SCENARIO: without fix, cut would not be applied', () => {
      // This demonstrates what WOULD happen without the fix
      // User updates to 25.0, but cut NOT applied -> handicap index 25.0 (WRONG!)
      const handicapIndexWithoutFix = 25.0 // BUG: should be 21.0
      const wrongPlayingHandicap = calculatePlayingHandicap(handicapIndexWithoutFix, courseRating, slopeRating, par)

      // Formula: (25.0 × 120/113) + (70.5 - 72) = 26.55 - 1.5 = 25.05 -> rounds to 25
      expect(wrongPlayingHandicap).toBe(25)

      // Compare to correct value
      const handicapIndexWithFix = 21.0 // CORRECT: 25.0 - 4 = 21.0
      const correctPlayingHandicap = calculatePlayingHandicap(handicapIndexWithFix, courseRating, slopeRating, par)
      expect(correctPlayingHandicap).toBe(21)

      // The bug would give 4 extra strokes! (25 vs 21)
      expect(wrongPlayingHandicap - correctPlayingHandicap).toBe(4)
    })
  })
})
