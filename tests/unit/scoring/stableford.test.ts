import { describe, it, expect } from 'vitest'
import {
  calculateStablefordPoints,
  calculateStrokesReceived,
  calculatePlayingHandicap,
  calculateCountback,
  calculateAllHoleScores,
  calculateTotalPoints,
  validateHoleSetup,
  getMaxScore,
  isRoundComplete,
  getNetScoreDisplay,
  getPointsClass,
  formatPoints,
  getPointsDisplay,
  generatePar72Template,
  generatePar70Template,
  DEFAULT_PAR_TEMPLATE,
  HoleSetup,
} from '@/lib/stableford'

// ============================================
// TEST COURSE DATA
// ============================================

const dundonaldLinks: HoleSetup[] = [
  { hole: 1, par: 4, strokeIndex: 13 },
  { hole: 2, par: 3, strokeIndex: 17 },
  { hole: 3, par: 4, strokeIndex: 3 },
  { hole: 4, par: 4, strokeIndex: 7 },
  { hole: 5, par: 5, strokeIndex: 11 },
  { hole: 6, par: 4, strokeIndex: 1 },
  { hole: 7, par: 3, strokeIndex: 15 },
  { hole: 8, par: 4, strokeIndex: 5 },
  { hole: 9, par: 5, strokeIndex: 9 },
  { hole: 10, par: 4, strokeIndex: 4 },
  { hole: 11, par: 3, strokeIndex: 18 },
  { hole: 12, par: 4, strokeIndex: 14 },
  { hole: 13, par: 5, strokeIndex: 10 },
  { hole: 14, par: 4, strokeIndex: 2 },
  { hole: 15, par: 3, strokeIndex: 16 },
  { hole: 16, par: 4, strokeIndex: 8 },
  { hole: 17, par: 4, strokeIndex: 12 },
  { hole: 18, par: 5, strokeIndex: 6 },
]

// ============================================
// STABLEFORD POINTS CALCULATION
// ============================================

describe('calculateStablefordPoints', () => {
  describe('without strokes received', () => {
    it('returns 0 for triple bogey or worse', () => {
      expect(calculateStablefordPoints(7, 4, 0)).toBe(0) // +3
      expect(calculateStablefordPoints(8, 4, 0)).toBe(0) // +4
      expect(calculateStablefordPoints(10, 5, 0)).toBe(0) // +5
    })

    it('returns 0 for double bogey', () => {
      expect(calculateStablefordPoints(6, 4, 0)).toBe(0)
      expect(calculateStablefordPoints(5, 3, 0)).toBe(0)
      expect(calculateStablefordPoints(7, 5, 0)).toBe(0)
    })

    it('returns 1 for bogey', () => {
      expect(calculateStablefordPoints(5, 4, 0)).toBe(1)
      expect(calculateStablefordPoints(4, 3, 0)).toBe(1)
      expect(calculateStablefordPoints(6, 5, 0)).toBe(1)
    })

    it('returns 2 for par', () => {
      expect(calculateStablefordPoints(4, 4, 0)).toBe(2)
      expect(calculateStablefordPoints(3, 3, 0)).toBe(2)
      expect(calculateStablefordPoints(5, 5, 0)).toBe(2)
    })

    it('returns 3 for birdie', () => {
      expect(calculateStablefordPoints(3, 4, 0)).toBe(3)
      expect(calculateStablefordPoints(2, 3, 0)).toBe(3)
      expect(calculateStablefordPoints(4, 5, 0)).toBe(3)
    })

    it('returns 4 for eagle', () => {
      expect(calculateStablefordPoints(2, 4, 0)).toBe(4)
      expect(calculateStablefordPoints(1, 3, 0)).toBe(4) // Hole in one on par 3
      expect(calculateStablefordPoints(3, 5, 0)).toBe(4)
    })

    it('returns 5 for albatross or better', () => {
      expect(calculateStablefordPoints(1, 4, 0)).toBe(5) // Hole in one on par 4
      expect(calculateStablefordPoints(2, 5, 0)).toBe(5) // Albatross on par 5
    })
  })

  describe('with 1 stroke received', () => {
    it('returns 2 for gross bogey (net par)', () => {
      expect(calculateStablefordPoints(5, 4, 1)).toBe(2)
    })

    it('returns 3 for gross par (net birdie)', () => {
      expect(calculateStablefordPoints(4, 4, 1)).toBe(3)
    })

    it('returns 1 for gross double bogey (net bogey)', () => {
      expect(calculateStablefordPoints(6, 4, 1)).toBe(1)
    })

    it('returns 0 for gross triple bogey (net double bogey)', () => {
      expect(calculateStablefordPoints(7, 4, 1)).toBe(0)
    })
  })

  describe('with 2 strokes received', () => {
    it('returns 2 for gross double bogey (net par)', () => {
      expect(calculateStablefordPoints(6, 4, 2)).toBe(2)
    })

    it('returns 3 for gross bogey (net birdie)', () => {
      expect(calculateStablefordPoints(5, 4, 2)).toBe(3)
    })

    it('returns 4 for gross par (net eagle)', () => {
      expect(calculateStablefordPoints(4, 4, 2)).toBe(4)
    })
  })

  describe('with negative strokes (plus handicap)', () => {
    it('returns 1 for gross par (net bogey) with -1 stroke', () => {
      expect(calculateStablefordPoints(4, 4, -1)).toBe(1)
    })

    it('returns 0 for gross bogey (net double bogey) with -1 stroke', () => {
      expect(calculateStablefordPoints(5, 4, -1)).toBe(0)
    })
  })

  describe('null scores (picked up)', () => {
    it('returns 0 for null gross score', () => {
      expect(calculateStablefordPoints(null, 4, 0)).toBe(0)
      expect(calculateStablefordPoints(null, 4, 2)).toBe(0)
    })
  })

  describe('blob scores (picked up - stored as 0)', () => {
    it('returns 0 for blob (grossScore = 0)', () => {
      expect(calculateStablefordPoints(0, 4, 0)).toBe(0)
      expect(calculateStablefordPoints(0, 3, 0)).toBe(0)
      expect(calculateStablefordPoints(0, 5, 0)).toBe(0)
    })

    it('returns 0 for blob even with strokes received', () => {
      expect(calculateStablefordPoints(0, 4, 1)).toBe(0)
      expect(calculateStablefordPoints(0, 4, 2)).toBe(0)
      expect(calculateStablefordPoints(0, 5, 3)).toBe(0)
    })

    it('returns 0 for blob with plus handicap (negative strokes)', () => {
      expect(calculateStablefordPoints(0, 4, -1)).toBe(0)
      expect(calculateStablefordPoints(0, 4, -2)).toBe(0)
    })
  })
})

// ============================================
// STROKES RECEIVED CALCULATION
// ============================================

describe('calculateStrokesReceived', () => {
  describe('scratch player (0 handicap)', () => {
    it('receives 0 strokes on all holes', () => {
      for (let si = 1; si <= 18; si++) {
        expect(calculateStrokesReceived(0, si)).toBe(0)
      }
    })
  })

  describe('9 handicap', () => {
    it('receives 1 stroke on SI 1-9', () => {
      for (let si = 1; si <= 9; si++) {
        expect(calculateStrokesReceived(9, si)).toBe(1)
      }
    })

    it('receives 0 strokes on SI 10-18', () => {
      for (let si = 10; si <= 18; si++) {
        expect(calculateStrokesReceived(9, si)).toBe(0)
      }
    })
  })

  describe('18 handicap', () => {
    it('receives 1 stroke on every hole', () => {
      for (let si = 1; si <= 18; si++) {
        expect(calculateStrokesReceived(18, si)).toBe(1)
      }
    })
  })

  describe('24 handicap', () => {
    it('receives 2 strokes on SI 1-6', () => {
      for (let si = 1; si <= 6; si++) {
        expect(calculateStrokesReceived(24, si)).toBe(2)
      }
    })

    it('receives 1 stroke on SI 7-18', () => {
      for (let si = 7; si <= 18; si++) {
        expect(calculateStrokesReceived(24, si)).toBe(1)
      }
    })

    it('total strokes received equals 24', () => {
      let total = 0
      for (let si = 1; si <= 18; si++) {
        total += calculateStrokesReceived(24, si)
      }
      expect(total).toBe(24)
    })
  })

  describe('36 handicap', () => {
    it('receives 2 strokes on every hole', () => {
      for (let si = 1; si <= 18; si++) {
        expect(calculateStrokesReceived(36, si)).toBe(2)
      }
    })
  })

  describe('54 handicap (max WHS)', () => {
    it('receives 3 strokes on every hole', () => {
      for (let si = 1; si <= 18; si++) {
        expect(calculateStrokesReceived(54, si)).toBe(3)
      }
    })
  })

  describe('plus handicap (negative)', () => {
    it('-2 handicap gives strokes on SI 1-2', () => {
      expect(calculateStrokesReceived(-2, 1)).toBe(-1)
      expect(calculateStrokesReceived(-2, 2)).toBe(-1)
      // For SI 3, extraStrokes=2, SI 3 > 2, so -(0 + 0) = -0
      // In JS, -0 === 0 is true, but Object.is(-0, 0) is false
      // Check that the result equals 0 using loose equality
      expect(calculateStrokesReceived(-2, 3) === 0).toBe(true)
    })
  })
})

// ============================================
// PLAYING HANDICAP CALCULATION (WHS)
// ============================================

describe('calculatePlayingHandicap', () => {
  describe('standard WHS formula', () => {
    // Formula: (HI × Slope / 113) + (CR - Par)

    it('calculates correctly for standard slope 113', () => {
      // HI 18, Slope 113, CR 72, Par 72
      // (18 × 113/113) + (72-72) = 18 + 0 = 18
      expect(calculatePlayingHandicap(18, 72, 113, 72)).toBe(18)
    })

    it('calculates correctly for high slope (145)', () => {
      // HI 18, Slope 145, CR 74, Par 72
      // (18 × 145/113) + (74-72) = 23.1 + 2 = 25.1 → 25
      expect(calculatePlayingHandicap(18, 74, 145, 72)).toBe(25)
    })

    it('calculates correctly for low slope (100)', () => {
      // HI 18, Slope 100, CR 70, Par 72
      // (18 × 100/113) + (70-72) = 15.93 - 2 = 13.93 → 14
      expect(calculatePlayingHandicap(18, 70, 100, 72)).toBe(14)
    })

    it('calculates Dundonald Links correctly (24.4 handicap)', () => {
      // HI 24.4, Slope 130, CR 73.1, Par 72
      // (24.4 × 130/113) + (73.1-72) = 28.07 + 1.1 = 29.17 → 29
      const result = calculatePlayingHandicap(24.4, 73.1, 130, 72)
      expect(result).toBe(29)
    })

    it('calculates correctly for scratch player', () => {
      expect(calculatePlayingHandicap(0, 72, 113, 72)).toBe(0)
    })

    it('handles plus handicaps correctly', () => {
      // HI -2, Slope 113, CR 72, Par 72
      // (-2 × 113/113) + (72-72) = -2
      expect(calculatePlayingHandicap(-2, 72, 113, 72)).toBe(-2)
    })
  })

  describe('quick setup mode (no slope/rating)', () => {
    it('uses handicap index directly when slope is null', () => {
      expect(calculatePlayingHandicap(18, null, null, 72)).toBe(18)
    })

    it('rounds handicap index when no slope', () => {
      expect(calculatePlayingHandicap(18.4, null, null, 72)).toBe(18)
      expect(calculatePlayingHandicap(18.6, null, null, 72)).toBe(19)
    })
  })
})

// ============================================
// COUNTBACK CALCULATION
// ============================================

describe('calculateCountback', () => {
  it('calculates all countback values correctly', () => {
    // 18 holes with known points
    const points = [2, 2, 2, 2, 2, 2, 2, 2, 2, 3, 3, 3, 3, 3, 3, 4, 4, 4]
    // Total: 9×2 + 6×3 + 3×4 = 18 + 18 + 12 = 48

    const result = calculateCountback(points)

    expect(result.totalPoints).toBe(48)
    expect(result.back9Points).toBe(30) // holes 10-18: 3+3+3+3+3+3+4+4+4
    expect(result.back6Points).toBe(21) // holes 13-18: 3+3+3+4+4+4
    expect(result.back3Points).toBe(12) // holes 16-18: 4+4+4
    expect(result.lastHolePoints).toBe(4) // hole 18
  })

  it('handles all pars (2 points each)', () => {
    const points = Array(18).fill(2)

    const result = calculateCountback(points)

    expect(result.totalPoints).toBe(36)
    expect(result.back9Points).toBe(18)
    expect(result.back6Points).toBe(12)
    expect(result.back3Points).toBe(6)
    expect(result.lastHolePoints).toBe(2)
  })

  it('handles zeros (blobs)', () => {
    const points = [...Array(9).fill(2), ...Array(9).fill(0)]

    const result = calculateCountback(points)

    expect(result.totalPoints).toBe(18)
    expect(result.back9Points).toBe(0)
    expect(result.back6Points).toBe(0)
    expect(result.back3Points).toBe(0)
    expect(result.lastHolePoints).toBe(0)
  })

  it('works with HoleScoreData array', () => {
    const holes = dundonaldLinks
    const scores = [4, 3, 5, 5, 6, 5, 3, 5, 7, 5, 4, 6, 7, 6, 4, 5, 6, 7]
    const playingHandicap = 29

    const holeScores = calculateAllHoleScores(holes, scores, playingHandicap)
    const result = calculateCountback(holeScores)

    // With 29 hcap: SI 1-11 get 2 strokes, SI 12-18 get 1 stroke
    // Verified calculation: 44 points total
    expect(result.totalPoints).toBe(44)
    expect(result.back9Points).toBeDefined()
    expect(result.back6Points).toBeDefined()
    expect(result.back3Points).toBeDefined()
    expect(result.lastHolePoints).toBeDefined()
  })

  it('throws error for non-18 hole array', () => {
    expect(() => calculateCountback([2, 2, 2])).toThrow('Must have exactly 18 hole scores')
  })
})

// ============================================
// FULL ROUND CALCULATION
// ============================================

describe('calculateAllHoleScores', () => {
  it('calculates correct points for each hole', () => {
    const holes = dundonaldLinks
    const scores = [4, 3, 5, 5, 6, 5, 3, 5, 7, 5, 4, 6, 7, 6, 4, 5, 6, 7]
    const playingHandicap = 29

    const result = calculateAllHoleScores(holes, scores, playingHandicap)

    expect(result).toHaveLength(18)
    expect(result[0].holeNumber).toBe(1)
    expect(result[0].par).toBe(4)
    expect(result[0].strokeIndex).toBe(13)
    expect(result[0].grossScore).toBe(4)
    // 29 hcap: fullStrokes=1, extraStrokes=11. SI 13 > 11 → 1 stroke
    expect(result[0].strokesReceived).toBe(1)
    expect(result[0].netScore).toBe(3) // 4 - 1 = 3
    expect(result[0].points).toBe(3) // Net birdie (3 vs par 4 = -1)
  })

  it('handles null scores (picked up)', () => {
    const holes = dundonaldLinks
    const scores: (number | null)[] = [4, null, 5, 5, 6, 5, 3, 5, 7, 5, 4, 6, 7, 6, 4, 5, 6, 7]
    const playingHandicap = 18

    const result = calculateAllHoleScores(holes, scores, playingHandicap)

    expect(result[1].grossScore).toBeNull()
    expect(result[1].netScore).toBeNull()
    expect(result[1].points).toBe(0)
  })

  it('handles blob scores (grossScore = 0)', () => {
    const holes = dundonaldLinks
    const scores: (number | null)[] = [4, 0, 5, 5, 6, 5, 3, 5, 7, 5, 4, 6, 7, 6, 4, 5, 6, 7]
    const playingHandicap = 18

    const result = calculateAllHoleScores(holes, scores, playingHandicap)

    // Blob should have grossScore = 0, netScore = null, points = 0
    expect(result[1].grossScore).toBe(0)
    expect(result[1].netScore).toBeNull()
    expect(result[1].points).toBe(0)
  })

  it('handles multiple blobs in a round', () => {
    const holes = dundonaldLinks
    // Blobs on holes 2, 5, 9, 14, 18
    const scores: (number | null)[] = [4, 0, 5, 5, 0, 5, 3, 5, 0, 5, 4, 6, 7, 0, 4, 5, 6, 0]
    const playingHandicap = 24

    const result = calculateAllHoleScores(holes, scores, playingHandicap)

    // Check all blob holes
    const blobIndices = [1, 4, 8, 13, 17]
    blobIndices.forEach(idx => {
      expect(result[idx].grossScore).toBe(0)
      expect(result[idx].netScore).toBeNull()
      expect(result[idx].points).toBe(0)
    })

    // Non-blob holes should have valid net scores
    expect(result[0].netScore).not.toBeNull()
    expect(result[2].netScore).not.toBeNull()
  })

  it('calculates total points correctly', () => {
    const holes = dundonaldLinks
    const scores = [4, 3, 5, 5, 6, 5, 3, 5, 7, 5, 4, 6, 7, 6, 4, 5, 6, 7]
    const playingHandicap = 29

    const holeScores = calculateAllHoleScores(holes, scores, playingHandicap)
    const total = calculateTotalPoints(holeScores)

    // With 29 hcap: SI 1-11 get 2 strokes, SI 12-18 get 1 stroke
    // Verified calculation: 44 points total
    expect(total).toBe(44)
  })
})

// ============================================
// REAL WORLD TEST CASES
// ============================================

describe('Real World Scenarios', () => {
  describe('Dundonald Links - 24.4 Handicap', () => {
    // This is the verified test case from actual usage
    const holes = dundonaldLinks
    const handicapIndex = 24.4
    const courseRating = 73.1
    const slopeRating = 130
    const par = 72

    it('calculates playing handicap as 29', () => {
      const playingHandicap = calculatePlayingHandicap(
        handicapIndex,
        courseRating,
        slopeRating,
        par
      )
      expect(playingHandicap).toBe(29)
    })

    it('distributes 29 strokes correctly', () => {
      let totalStrokes = 0
      for (let si = 1; si <= 18; si++) {
        totalStrokes += calculateStrokesReceived(29, si)
      }
      expect(totalStrokes).toBe(29)
    })

    it('calculates 44 points for the test round', () => {
      const scores = [4, 3, 5, 5, 6, 5, 3, 5, 7, 5, 4, 6, 7, 6, 4, 5, 6, 7]
      const playingHandicap = 29

      const holeScores = calculateAllHoleScores(holes, scores, playingHandicap)
      const total = calculateTotalPoints(holeScores)

      // With 29 hcap: SI 1-11 get 2 strokes, SI 12-18 get 1 stroke
      // Verified calculation: 44 points total
      expect(total).toBe(44)
    })
  })

  describe('Scratch Player on Standard Course', () => {
    const holes = dundonaldLinks
    const playingHandicap = 0

    it('all pars scores 36 points', () => {
      const scores = holes.map(h => h.par)
      const holeScores = calculateAllHoleScores(holes, scores, playingHandicap)
      expect(calculateTotalPoints(holeScores)).toBe(36)
    })

    it('all birdies scores 54 points', () => {
      const scores = holes.map(h => h.par - 1)
      const holeScores = calculateAllHoleScores(holes, scores, playingHandicap)
      expect(calculateTotalPoints(holeScores)).toBe(54)
    })

    it('all bogeys scores 18 points', () => {
      const scores = holes.map(h => h.par + 1)
      const holeScores = calculateAllHoleScores(holes, scores, playingHandicap)
      expect(calculateTotalPoints(holeScores)).toBe(18)
    })
  })

  describe('High Handicapper (36)', () => {
    const holes = dundonaldLinks
    const playingHandicap = 36

    it('receives 2 strokes per hole', () => {
      for (let si = 1; si <= 18; si++) {
        expect(calculateStrokesReceived(36, si)).toBe(2)
      }
    })

    it('all gross double bogeys scores 36 points (net par)', () => {
      const scores = holes.map(h => h.par + 2)
      const holeScores = calculateAllHoleScores(holes, scores, playingHandicap)
      expect(calculateTotalPoints(holeScores)).toBe(36)
    })
  })
})

// ============================================
// HOLE SETUP VALIDATION
// ============================================

describe('validateHoleSetup', () => {
  it('validates correct 18-hole setup', () => {
    const result = validateHoleSetup(dundonaldLinks)
    expect(result.valid).toBe(true)
    expect(result.errors).toHaveLength(0)
  })

  it('fails for non-18 holes', () => {
    const holes = dundonaldLinks.slice(0, 9)
    const result = validateHoleSetup(holes)
    expect(result.valid).toBe(false)
    expect(result.errors).toContain('Must have exactly 18 holes')
  })

  it('fails for duplicate stroke indexes', () => {
    const holes = dundonaldLinks.map((h, i) => ({
      ...h,
      strokeIndex: i < 2 ? 1 : h.strokeIndex // Two SI 1s
    }))
    const result = validateHoleSetup(holes)
    expect(result.valid).toBe(false)
  })

  it('fails for invalid par values', () => {
    const holes = dundonaldLinks.map((h, i) => ({
      ...h,
      par: i === 0 ? 6 : h.par // Invalid par 6
    }))
    const result = validateHoleSetup(holes)
    expect(result.valid).toBe(false)
    expect(result.errors.some(e => e.includes('Par must be 3, 4, or 5'))).toBe(true)
  })
})

// ============================================
// LEADERBOARD SORTING (COUNTBACK TIEBREAKER)
// ============================================

interface LeaderboardPlayer {
  name: string
  totalPoints: number
  back9Points: number
  back6Points: number
  back3Points: number
  lastHolePoints: number
}

function sortLeaderboard(players: LeaderboardPlayer[]): LeaderboardPlayer[] {
  return [...players].sort((a, b) => {
    if (b.totalPoints !== a.totalPoints) return b.totalPoints - a.totalPoints
    if (b.back9Points !== a.back9Points) return b.back9Points - a.back9Points
    if (b.back6Points !== a.back6Points) return b.back6Points - a.back6Points
    if (b.back3Points !== a.back3Points) return b.back3Points - a.back3Points
    return b.lastHolePoints - a.lastHolePoints
  })
}

describe('Leaderboard Sorting (Countback)', () => {
  it('sorts by total points descending', () => {
    const players: LeaderboardPlayer[] = [
      { name: 'A', totalPoints: 36, back9Points: 18, back6Points: 12, back3Points: 6, lastHolePoints: 2 },
      { name: 'B', totalPoints: 40, back9Points: 18, back6Points: 12, back3Points: 6, lastHolePoints: 2 },
      { name: 'C', totalPoints: 38, back9Points: 18, back6Points: 12, back3Points: 6, lastHolePoints: 2 },
    ]

    const sorted = sortLeaderboard(players)

    expect(sorted.map(p => p.name)).toEqual(['B', 'C', 'A'])
  })

  it('breaks tie using back 9', () => {
    const players: LeaderboardPlayer[] = [
      { name: 'A', totalPoints: 36, back9Points: 17, back6Points: 12, back3Points: 6, lastHolePoints: 2 },
      { name: 'B', totalPoints: 36, back9Points: 19, back6Points: 12, back3Points: 6, lastHolePoints: 2 },
    ]

    const sorted = sortLeaderboard(players)

    expect(sorted[0].name).toBe('B')
  })

  it('breaks tie using back 6 when back 9 equal', () => {
    const players: LeaderboardPlayer[] = [
      { name: 'A', totalPoints: 36, back9Points: 18, back6Points: 11, back3Points: 6, lastHolePoints: 2 },
      { name: 'B', totalPoints: 36, back9Points: 18, back6Points: 13, back3Points: 6, lastHolePoints: 2 },
    ]

    const sorted = sortLeaderboard(players)

    expect(sorted[0].name).toBe('B')
  })

  it('breaks tie using back 3 when back 6 equal', () => {
    const players: LeaderboardPlayer[] = [
      { name: 'A', totalPoints: 36, back9Points: 18, back6Points: 12, back3Points: 5, lastHolePoints: 2 },
      { name: 'B', totalPoints: 36, back9Points: 18, back6Points: 12, back3Points: 7, lastHolePoints: 2 },
    ]

    const sorted = sortLeaderboard(players)

    expect(sorted[0].name).toBe('B')
  })

  it('breaks tie using last hole when back 3 equal', () => {
    const players: LeaderboardPlayer[] = [
      { name: 'A', totalPoints: 36, back9Points: 18, back6Points: 12, back3Points: 6, lastHolePoints: 1 },
      { name: 'B', totalPoints: 36, back9Points: 18, back6Points: 12, back3Points: 6, lastHolePoints: 3 },
    ]

    const sorted = sortLeaderboard(players)

    expect(sorted[0].name).toBe('B')
  })

  it('maintains order for complete ties', () => {
    const players: LeaderboardPlayer[] = [
      { name: 'A', totalPoints: 36, back9Points: 18, back6Points: 12, back3Points: 6, lastHolePoints: 2 },
      { name: 'B', totalPoints: 36, back9Points: 18, back6Points: 12, back3Points: 6, lastHolePoints: 2 },
    ]

    const sorted = sortLeaderboard(players)

    // Order maintained for complete ties
    expect(sorted.map(p => p.name)).toContain('A')
    expect(sorted.map(p => p.name)).toContain('B')
  })
})

// ============================================
// ROUND COMPLETION CHECK
// ============================================

describe('isRoundComplete', () => {
  it('returns true for 18 valid scores', () => {
    const scores = [4, 3, 5, 5, 6, 5, 3, 5, 7, 5, 4, 6, 7, 6, 4, 5, 6, 7]
    expect(isRoundComplete(scores)).toBe(true)
  })

  it('returns false for incomplete round (has undefined)', () => {
    const scores: (number | null | undefined)[] = [4, 3, 5, 5, 6, 5, 3, 5, 7, 5, 4, 6, 7, 6, 4, 5, undefined, 7]
    expect(isRoundComplete(scores)).toBe(false)
  })

  it('returns false for less than 18 holes', () => {
    const scores = [4, 3, 5, 5, 6, 5, 3, 5, 7]
    expect(isRoundComplete(scores)).toBe(false)
  })

  it('returns true when round includes null (picked up)', () => {
    const scores: (number | null)[] = [4, null, 5, 5, 6, 5, 3, 5, 7, 5, 4, 6, 7, 6, 4, 5, 6, 7]
    expect(isRoundComplete(scores)).toBe(true)
  })

  describe('blob scores (stored as 0)', () => {
    it('returns true for round with single blob', () => {
      const scores = [4, 0, 5, 5, 6, 5, 3, 5, 7, 5, 4, 6, 7, 6, 4, 5, 6, 7]
      expect(isRoundComplete(scores)).toBe(true)
    })

    it('returns true for round with multiple blobs', () => {
      const scores = [0, 0, 5, 5, 0, 5, 3, 5, 7, 5, 4, 6, 0, 6, 4, 5, 6, 0]
      expect(isRoundComplete(scores)).toBe(true)
    })

    it('returns true for round with mixed blobs and null', () => {
      const scores: (number | null)[] = [4, 0, null, 5, 0, 5, 3, 5, 7, 5, 4, 6, 7, null, 4, 5, 0, 7]
      expect(isRoundComplete(scores)).toBe(true)
    })

    it('returns false for incomplete round with blobs', () => {
      const scores: (number | null | undefined)[] = [0, 0, 5, 5, undefined, 5, 3, 5, 7, 5, 4, 6, 0, 6, 4, 5, undefined, 0]
      expect(isRoundComplete(scores)).toBe(false)
    })
  })
})

// ============================================
// BLOB INTEGRATION TESTS
// ============================================

describe('Blob Scoring Integration', () => {
  describe('Total points calculation with blobs', () => {
    it('correctly sums points when round has blobs', () => {
      const holes = dundonaldLinks
      // Par scores with 2 blobs (holes 2 and 9)
      const scores = holes.map((h, i) => i === 1 || i === 8 ? 0 : h.par)
      const playingHandicap = 0

      const holeScores = calculateAllHoleScores(holes, scores, playingHandicap)
      const total = calculateTotalPoints(holeScores)

      // 16 pars (2 pts each) + 2 blobs (0 pts) = 32
      expect(total).toBe(32)
    })

    it('handles worst case - all blobs', () => {
      const holes = dundonaldLinks
      const scores = Array(18).fill(0) // All blobs
      const playingHandicap = 18

      const holeScores = calculateAllHoleScores(holes, scores, playingHandicap)
      const total = calculateTotalPoints(holeScores)

      expect(total).toBe(0)
    })
  })

  describe('Countback calculation with blobs', () => {
    it('calculates countback correctly with blobs on back 9', () => {
      // Front 9: all pars (2 pts each = 18)
      // Back 9: 6 pars + 3 blobs on last 3 holes = 12
      const points = [
        2, 2, 2, 2, 2, 2, 2, 2, 2,  // Front 9: 18 pts
        2, 2, 2, 2, 2, 2, 0, 0, 0   // Back 9: 12 pts (3 blobs at end)
      ]

      const result = calculateCountback(points)

      expect(result.totalPoints).toBe(30)
      expect(result.back9Points).toBe(12)
      expect(result.back6Points).toBe(6)  // holes 13-18: 2+2+2+0+0+0
      expect(result.back3Points).toBe(0)   // holes 16-18: 0+0+0
      expect(result.lastHolePoints).toBe(0) // hole 18: blob
    })

    it('blob on last hole affects countback', () => {
      const points = Array(17).fill(2).concat([0]) // All pars except blob on 18

      const result = calculateCountback(points)

      expect(result.totalPoints).toBe(34)
      expect(result.lastHolePoints).toBe(0)
    })
  })

  describe('Real world blob scenario', () => {
    it('simulates player who picked up on 3 holes', () => {
      const holes = dundonaldLinks
      const playingHandicap = 24 // High handicapper

      // Good round with 3 disaster holes (blobs)
      const scores = [5, 4, 6, 5, 0, 6, 4, 5, 6, 5, 4, 0, 6, 5, 4, 5, 0, 6]

      const holeScores = calculateAllHoleScores(holes, scores, playingHandicap)

      // Verify blob holes
      expect(holeScores[4].grossScore).toBe(0)
      expect(holeScores[4].points).toBe(0)
      expect(holeScores[4].netScore).toBeNull()

      expect(holeScores[11].grossScore).toBe(0)
      expect(holeScores[11].points).toBe(0)

      expect(holeScores[16].grossScore).toBe(0)
      expect(holeScores[16].points).toBe(0)

      // Total should reflect 15 holes scored + 3 blobs
      const total = calculateTotalPoints(holeScores)
      expect(total).toBeGreaterThan(0)
      expect(total).toBeLessThan(45) // Can't score more than 15 holes × 3 avg
    })
  })
})
