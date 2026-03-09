/**
 * Leaderboard and Prize Tests
 *
 * Tests cover:
 * - Ordinal suffix formatting (1st, 2nd, 3rd, etc.)
 * - Position formatting with ties
 * - Countback comparison
 * - Leaderboard sorting and position calculation
 * - Tie detection for prize warnings
 * - Prize eligibility rules
 * - Prize assignment validation
 */

import { describe, it, expect } from 'vitest'
import {
  getOrdinalSuffix,
  formatPosition,
  compareScoresWithCountback,
  areScoresEqual,
  formatCountbackString,
  hasCompleteCountback,
  sortScoresForLeaderboard,
  calculatePositions,
  buildLeaderboard,
  findTiesAtPositions,
  getPodiumEligiblePlayers,
  getBestGuestEligiblePlayers,
  suggestPrizeAssignments,
  validatePrizeAssignments,
  determineScoresStatus,
  calculateCompletionPercentage,
  type ScoreData
} from '@/lib/leaderboard'

// ============================================================================
// TEST DATA
// ============================================================================

const createScore = (
  id: string,
  playerName: string,
  totalPoints: number | null,
  options: Partial<ScoreData> = {}
): ScoreData => ({
  id,
  playerId: options.playerId ?? `player-${id}`,
  playerName,
  isGuest: options.isGuest ?? false,
  totalPoints,
  back9Points: options.back9Points ?? null,
  back6Points: options.back6Points ?? null,
  back3Points: options.back3Points ?? null,
  lastHolePoints: options.lastHolePoints ?? null,
  didNotPlay: options.didNotPlay ?? false
})

// ============================================================================
// ORDINAL FORMATTING
// ============================================================================

describe('getOrdinalSuffix', () => {
  it('returns st for 1, 21, 31, etc.', () => {
    expect(getOrdinalSuffix(1)).toBe('st')
    expect(getOrdinalSuffix(21)).toBe('st')
    expect(getOrdinalSuffix(31)).toBe('st')
    expect(getOrdinalSuffix(41)).toBe('st')
    expect(getOrdinalSuffix(101)).toBe('st')
  })

  it('returns nd for 2, 22, 32, etc.', () => {
    expect(getOrdinalSuffix(2)).toBe('nd')
    expect(getOrdinalSuffix(22)).toBe('nd')
    expect(getOrdinalSuffix(32)).toBe('nd')
    expect(getOrdinalSuffix(102)).toBe('nd')
  })

  it('returns rd for 3, 23, 33, etc.', () => {
    expect(getOrdinalSuffix(3)).toBe('rd')
    expect(getOrdinalSuffix(23)).toBe('rd')
    expect(getOrdinalSuffix(33)).toBe('rd')
    expect(getOrdinalSuffix(103)).toBe('rd')
  })

  it('returns th for 4-20 and similar', () => {
    expect(getOrdinalSuffix(4)).toBe('th')
    expect(getOrdinalSuffix(5)).toBe('th')
    expect(getOrdinalSuffix(10)).toBe('th')
    expect(getOrdinalSuffix(15)).toBe('th')
    expect(getOrdinalSuffix(20)).toBe('th')
  })

  it('returns th for 11, 12, 13 (special cases)', () => {
    expect(getOrdinalSuffix(11)).toBe('th')
    expect(getOrdinalSuffix(12)).toBe('th')
    expect(getOrdinalSuffix(13)).toBe('th')
  })

  it('returns th for 111, 112, 113 (special cases)', () => {
    expect(getOrdinalSuffix(111)).toBe('th')
    expect(getOrdinalSuffix(112)).toBe('th')
    expect(getOrdinalSuffix(113)).toBe('th')
  })

  it('handles zero', () => {
    expect(getOrdinalSuffix(0)).toBe('th')
  })
})

describe('formatPosition', () => {
  it('formats position without tie', () => {
    expect(formatPosition(1, false)).toBe('1st')
    expect(formatPosition(2, false)).toBe('2nd')
    expect(formatPosition(3, false)).toBe('3rd')
    expect(formatPosition(4, false)).toBe('4th')
    expect(formatPosition(10, false)).toBe('10th')
  })

  it('formats position with tie', () => {
    expect(formatPosition(1, true)).toBe('T1st')
    expect(formatPosition(2, true)).toBe('T2nd')
    expect(formatPosition(3, true)).toBe('T3rd')
    expect(formatPosition(4, true)).toBe('T4th')
  })

  it('returns dash for position 0 or less', () => {
    expect(formatPosition(0, false)).toBe('-')
    expect(formatPosition(-1, false)).toBe('-')
  })
})

// ============================================================================
// COUNTBACK COMPARISON
// ============================================================================

describe('compareScoresWithCountback', () => {
  it('sorts by total points first', () => {
    const high = createScore('1', 'High', 40)
    const low = createScore('2', 'Low', 35)

    expect(compareScoresWithCountback(high, low)).toBeLessThan(0)
    expect(compareScoresWithCountback(low, high)).toBeGreaterThan(0)
  })

  it('uses back 9 when totals are equal', () => {
    const better = createScore('1', 'Better Back 9', 40, { back9Points: 22 })
    const worse = createScore('2', 'Worse Back 9', 40, { back9Points: 20 })

    expect(compareScoresWithCountback(better, worse)).toBeLessThan(0)
  })

  it('uses back 6 when back 9 are equal', () => {
    const better = createScore('1', 'Better', 40, { back9Points: 20, back6Points: 15 })
    const worse = createScore('2', 'Worse', 40, { back9Points: 20, back6Points: 12 })

    expect(compareScoresWithCountback(better, worse)).toBeLessThan(0)
  })

  it('uses back 3 when back 6 are equal', () => {
    const better = createScore('1', 'Better', 40, {
      back9Points: 20,
      back6Points: 12,
      back3Points: 8
    })
    const worse = createScore('2', 'Worse', 40, {
      back9Points: 20,
      back6Points: 12,
      back3Points: 6
    })

    expect(compareScoresWithCountback(better, worse)).toBeLessThan(0)
  })

  it('uses last hole when back 3 are equal', () => {
    const better = createScore('1', 'Better', 40, {
      back9Points: 20,
      back6Points: 12,
      back3Points: 6,
      lastHolePoints: 3
    })
    const worse = createScore('2', 'Worse', 40, {
      back9Points: 20,
      back6Points: 12,
      back3Points: 6,
      lastHolePoints: 2
    })

    expect(compareScoresWithCountback(better, worse)).toBeLessThan(0)
  })

  it('returns 0 for completely equal scores', () => {
    const a = createScore('1', 'A', 40, {
      back9Points: 20,
      back6Points: 12,
      back3Points: 6,
      lastHolePoints: 2
    })
    const b = createScore('2', 'B', 40, {
      back9Points: 20,
      back6Points: 12,
      back3Points: 6,
      lastHolePoints: 2
    })

    expect(compareScoresWithCountback(a, b)).toBe(0)
  })

  it('handles null values as 0', () => {
    const withNull = createScore('1', 'Null', 40, { back9Points: null })
    const withZero = createScore('2', 'Zero', 40, { back9Points: 0 })

    expect(compareScoresWithCountback(withNull, withZero)).toBe(0)
  })
})

describe('areScoresEqual', () => {
  it('returns true for identical scores', () => {
    const a = createScore('1', 'A', 40, {
      back9Points: 20,
      back6Points: 12,
      back3Points: 6,
      lastHolePoints: 2
    })
    const b = createScore('2', 'B', 40, {
      back9Points: 20,
      back6Points: 12,
      back3Points: 6,
      lastHolePoints: 2
    })

    expect(areScoresEqual(a, b)).toBe(true)
  })

  it('returns false for different total points', () => {
    const a = createScore('1', 'A', 40)
    const b = createScore('2', 'B', 38)

    expect(areScoresEqual(a, b)).toBe(false)
  })

  it('returns false for different countback values', () => {
    const a = createScore('1', 'A', 40, { lastHolePoints: 3 })
    const b = createScore('2', 'B', 40, { lastHolePoints: 2 })

    expect(areScoresEqual(a, b)).toBe(false)
  })
})

describe('formatCountbackString', () => {
  it('formats all values correctly', () => {
    expect(formatCountbackString(20, 14, 7, 3)).toBe('20 / 14 / 7 / 3')
  })

  it('shows dash for null values', () => {
    expect(formatCountbackString(20, null, 7, null)).toBe('20 / - / 7 / -')
  })

  it('returns null when all values are null', () => {
    expect(formatCountbackString(null, null, null, null)).toBe(null)
  })

  it('returns string if any value is present', () => {
    expect(formatCountbackString(20, null, null, null)).toBe('20 / - / - / -')
  })

  it('handles zero values correctly', () => {
    expect(formatCountbackString(0, 0, 0, 0)).toBe('0 / 0 / 0 / 0')
  })
})

describe('hasCompleteCountback', () => {
  it('returns true when all countback fields are filled', () => {
    const score = createScore('1', 'Complete', 40, {
      back9Points: 20,
      back6Points: 12,
      back3Points: 6,
      lastHolePoints: 2
    })
    expect(hasCompleteCountback(score)).toBe(true)
  })

  it('returns false when any field is null', () => {
    const score = createScore('1', 'Incomplete', 40, {
      back9Points: 20,
      back6Points: null,
      back3Points: 6,
      lastHolePoints: 2
    })
    expect(hasCompleteCountback(score)).toBe(false)
  })

  it('returns false when all fields are null', () => {
    const score = createScore('1', 'No Countback', 40)
    expect(hasCompleteCountback(score)).toBe(false)
  })

  it('accepts zero values as valid', () => {
    const score = createScore('1', 'Zeros', 40, {
      back9Points: 0,
      back6Points: 0,
      back3Points: 0,
      lastHolePoints: 0
    })
    expect(hasCompleteCountback(score)).toBe(true)
  })
})

// ============================================================================
// LEADERBOARD CALCULATION
// ============================================================================

describe('sortScoresForLeaderboard', () => {
  it('sorts by total points descending', () => {
    const scores = [
      createScore('3', 'Third', 35),
      createScore('1', 'First', 42),
      createScore('2', 'Second', 38)
    ]

    const sorted = sortScoresForLeaderboard(scores)

    expect(sorted[0].totalPoints).toBe(42)
    expect(sorted[1].totalPoints).toBe(38)
    expect(sorted[2].totalPoints).toBe(35)
  })

  it('excludes DNS players', () => {
    const scores = [
      createScore('1', 'Playing', 40),
      createScore('2', 'DNS', null, { didNotPlay: true })
    ]

    const sorted = sortScoresForLeaderboard(scores)

    expect(sorted).toHaveLength(1)
    expect(sorted[0].playerName).toBe('Playing')
  })

  it('includes players without scores but sorts them last', () => {
    const scores = [
      createScore('1', 'Scored', 40),
      createScore('2', 'No Score', null)
    ]

    const sorted = sortScoresForLeaderboard(scores)

    expect(sorted).toHaveLength(2)
    expect(sorted[0].playerName).toBe('Scored')
    expect(sorted[1].playerName).toBe('No Score')
  })

  it('does not mutate original array', () => {
    const scores = [
      createScore('2', 'Second', 38),
      createScore('1', 'First', 42)
    ]

    sortScoresForLeaderboard(scores)

    expect(scores[0].playerName).toBe('Second')
  })

  it('uses countback for equal scores', () => {
    const scores = [
      createScore('2', 'Worse Back 9', 40, { back9Points: 18 }),
      createScore('1', 'Better Back 9', 40, { back9Points: 22 })
    ]

    const sorted = sortScoresForLeaderboard(scores)

    expect(sorted[0].playerName).toBe('Better Back 9')
  })
})

describe('calculatePositions', () => {
  it('assigns sequential positions for distinct scores', () => {
    const scores = [
      createScore('1', 'First', 42),
      createScore('2', 'Second', 38),
      createScore('3', 'Third', 35)
    ]

    const result = calculatePositions(scores)

    expect(result[0].position).toBe(1)
    expect(result[0].displayPosition).toBe('1st')
    expect(result[0].isTied).toBe(false)

    expect(result[1].position).toBe(2)
    expect(result[2].position).toBe(3)
  })

  it('handles ties correctly', () => {
    const scores = [
      createScore('1', 'Leader', 42),
      createScore('2', 'Tied A', 38),
      createScore('3', 'Tied B', 38),
      createScore('4', 'Fourth', 35)
    ]

    const result = calculatePositions(scores)

    expect(result[0].position).toBe(1)
    expect(result[0].isTied).toBe(false)

    expect(result[1].position).toBe(2)
    expect(result[1].displayPosition).toBe('T2nd')
    expect(result[1].isTied).toBe(true)

    expect(result[2].position).toBe(2)
    expect(result[2].displayPosition).toBe('T2nd')
    expect(result[2].isTied).toBe(true)

    // Fourth place is 4th (skips 3rd due to tie)
    expect(result[3].position).toBe(4)
    expect(result[3].displayPosition).toBe('4th')
    expect(result[3].isTied).toBe(false)
  })

  it('handles three-way tie', () => {
    const scores = [
      createScore('1', 'A', 40),
      createScore('2', 'B', 40),
      createScore('3', 'C', 40)
    ]

    const result = calculatePositions(scores)

    // All three are tied - they all have someone equal to them
    expect(result[0].position).toBe(1)
    expect(result[0].isTied).toBe(true)
    expect(result[0].displayPosition).toBe('T1st')
    expect(result[1].position).toBe(1)
    expect(result[1].isTied).toBe(true)
    expect(result[2].position).toBe(1)
    expect(result[2].isTied).toBe(true)
  })

  it('adds countback string to entries', () => {
    const scores = [
      createScore('1', 'Player', 40, {
        back9Points: 20,
        back6Points: 14,
        back3Points: 7,
        lastHolePoints: 3
      })
    ]

    const result = calculatePositions(scores)

    expect(result[0].countbackString).toBe('20 / 14 / 7 / 3')
  })
})

describe('buildLeaderboard', () => {
  it('builds complete leaderboard with DNS at end', () => {
    const scores = [
      createScore('3', 'Third', 35),
      createScore('dns', 'DNS Player', null, { didNotPlay: true }),
      createScore('1', 'First', 42),
      createScore('2', 'Second', 38)
    ]

    const leaderboard = buildLeaderboard(scores)

    expect(leaderboard).toHaveLength(4)
    expect(leaderboard[0].playerName).toBe('First')
    expect(leaderboard[1].playerName).toBe('Second')
    expect(leaderboard[2].playerName).toBe('Third')
    expect(leaderboard[3].playerName).toBe('DNS Player')
    expect(leaderboard[3].displayPosition).toBe('-')
    expect(leaderboard[3].didNotPlay).toBe(true)
  })
})

// ============================================================================
// TIE DETECTION
// ============================================================================

describe('findTiesAtPositions', () => {
  it('finds no ties when positions are unique', () => {
    const scores = [
      createScore('1', 'First', 42),
      createScore('2', 'Second', 38)
    ]
    const leaderboard = buildLeaderboard(scores)

    const ties = findTiesAtPositions(leaderboard, [1, 2, 3])

    expect(ties).toHaveLength(0)
  })

  it('detects tie at position', () => {
    const scores = [
      createScore('1', 'Tied A', 40),
      createScore('2', 'Tied B', 40)
    ]
    const leaderboard = buildLeaderboard(scores)

    const ties = findTiesAtPositions(leaderboard, [1, 2, 3])

    expect(ties).toHaveLength(1)
    expect(ties[0].position).toBe(1)
    expect(ties[0].players).toEqual(['Tied A', 'Tied B'])
  })

  it('indicates when countback data is needed', () => {
    // Both have same total and same partial countback - truly tied
    const scores = [
      createScore('1', 'A', 40, { back9Points: 20 }), // Partial countback
      createScore('2', 'B', 40, { back9Points: 20 }) // Same partial countback
    ]
    const leaderboard = buildLeaderboard(scores)

    const ties = findTiesAtPositions(leaderboard, [1])

    expect(ties).toHaveLength(1)
    expect(ties[0].needsCountback).toBe(true)
  })

  it('indicates countback not needed when complete', () => {
    const scores = [
      createScore('1', 'A', 40, {
        back9Points: 20,
        back6Points: 12,
        back3Points: 6,
        lastHolePoints: 2
      }),
      createScore('2', 'B', 40, {
        back9Points: 20,
        back6Points: 12,
        back3Points: 6,
        lastHolePoints: 2
      })
    ]
    const leaderboard = buildLeaderboard(scores)

    const ties = findTiesAtPositions(leaderboard, [1])

    expect(ties[0].needsCountback).toBe(false)
  })

  it('only checks specified positions', () => {
    const scores = [
      createScore('1', 'First', 42),
      createScore('2', 'Tied A', 38),
      createScore('3', 'Tied B', 38)
    ]
    const leaderboard = buildLeaderboard(scores)

    // Only check position 1
    const ties = findTiesAtPositions(leaderboard, [1])

    expect(ties).toHaveLength(0) // No tie at position 1
  })
})

// ============================================================================
// PRIZE ELIGIBILITY
// ============================================================================

describe('getPodiumEligiblePlayers', () => {
  it('returns all players when guests eligible', () => {
    const scores = [
      createScore('1', 'Member', 40),
      createScore('2', 'Guest', 38, { isGuest: true })
    ]
    const leaderboard = buildLeaderboard(scores)

    const eligible = getPodiumEligiblePlayers(leaderboard, true)

    expect(eligible).toHaveLength(2)
  })

  it('excludes guests when not eligible', () => {
    const scores = [
      createScore('1', 'Member', 40),
      createScore('2', 'Guest', 38, { isGuest: true })
    ]
    const leaderboard = buildLeaderboard(scores)

    const eligible = getPodiumEligiblePlayers(leaderboard, false)

    expect(eligible).toHaveLength(1)
    expect(eligible[0].playerName).toBe('Member')
  })

  it('excludes DNS players', () => {
    const scores = [
      createScore('1', 'Playing', 40),
      createScore('2', 'DNS', null, { didNotPlay: true })
    ]
    const leaderboard = buildLeaderboard(scores)

    const eligible = getPodiumEligiblePlayers(leaderboard, true)

    expect(eligible).toHaveLength(1)
  })

  it('maintains leaderboard order', () => {
    const scores = [
      createScore('1', 'First', 42),
      createScore('2', 'Second', 38),
      createScore('3', 'Third', 35)
    ]
    const leaderboard = buildLeaderboard(scores)

    const eligible = getPodiumEligiblePlayers(leaderboard, true)

    expect(eligible[0].playerName).toBe('First')
    expect(eligible[1].playerName).toBe('Second')
    expect(eligible[2].playerName).toBe('Third')
  })
})

describe('getBestGuestEligiblePlayers', () => {
  it('returns only guests', () => {
    const scores = [
      createScore('1', 'Member', 40),
      createScore('2', 'Guest A', 38, { isGuest: true }),
      createScore('3', 'Guest B', 35, { isGuest: true })
    ]
    const leaderboard = buildLeaderboard(scores)

    const eligible = getBestGuestEligiblePlayers(leaderboard)

    expect(eligible).toHaveLength(2)
    expect(eligible.every(e => e.isGuest)).toBe(true)
  })

  it('excludes DNS guests', () => {
    const scores = [
      createScore('1', 'Playing Guest', 40, { isGuest: true }),
      createScore('2', 'DNS Guest', null, { isGuest: true, didNotPlay: true })
    ]
    const leaderboard = buildLeaderboard(scores)

    const eligible = getBestGuestEligiblePlayers(leaderboard)

    expect(eligible).toHaveLength(1)
  })

  it('returns empty array when no guests', () => {
    const scores = [
      createScore('1', 'Member', 40)
    ]
    const leaderboard = buildLeaderboard(scores)

    const eligible = getBestGuestEligiblePlayers(leaderboard)

    expect(eligible).toHaveLength(0)
  })
})

describe('suggestPrizeAssignments', () => {
  it('suggests top 3 for podium', () => {
    const scores = [
      createScore('1', 'First', 42),
      createScore('2', 'Second', 38),
      createScore('3', 'Third', 35),
      createScore('4', 'Fourth', 30)
    ]
    const leaderboard = buildLeaderboard(scores)

    const suggestions = suggestPrizeAssignments(leaderboard, true)

    expect(suggestions.winnerId).toBe('1')
    expect(suggestions.runnerUpId).toBe('2')
    expect(suggestions.thirdId).toBe('3')
  })

  it('suggests best guest', () => {
    const scores = [
      createScore('1', 'Member', 42),
      createScore('2', 'Guest', 38, { isGuest: true })
    ]
    const leaderboard = buildLeaderboard(scores)

    const suggestions = suggestPrizeAssignments(leaderboard, true)

    expect(suggestions.bestGuestId).toBe('2')
  })

  it('does not suggest manual prizes', () => {
    const scores = [createScore('1', 'Player', 42)]
    const leaderboard = buildLeaderboard(scores)

    const suggestions = suggestPrizeAssignments(leaderboard, true)

    expect(suggestions.longestDriveId).toBeNull()
    expect(suggestions.nearestPinId).toBeNull()
  })

  it('excludes guests from podium when not eligible', () => {
    const scores = [
      createScore('1', 'Guest', 42, { isGuest: true }),
      createScore('2', 'Member', 38)
    ]
    const leaderboard = buildLeaderboard(scores)

    const suggestions = suggestPrizeAssignments(leaderboard, false)

    expect(suggestions.winnerId).toBe('2') // Member wins
    expect(suggestions.runnerUpId).toBeNull() // No other eligible
  })

  it('handles insufficient players', () => {
    const scores = [createScore('1', 'Only', 42)]
    const leaderboard = buildLeaderboard(scores)

    const suggestions = suggestPrizeAssignments(leaderboard, true)

    expect(suggestions.winnerId).toBe('1')
    expect(suggestions.runnerUpId).toBeNull()
    expect(suggestions.thirdId).toBeNull()
  })
})

// ============================================================================
// PRIZE VALIDATION
// ============================================================================

describe('validatePrizeAssignments', () => {
  it('validates correct assignments', () => {
    const scores = [
      createScore('1', 'First', 42),
      createScore('2', 'Second', 38)
    ]
    const leaderboard = buildLeaderboard(scores)

    const result = validatePrizeAssignments(
      { winnerId: '1', runnerUpId: '2' },
      leaderboard,
      false
    )

    expect(result.valid).toBe(true)
    expect(result.errors).toHaveLength(0)
  })

  it('fails when scores are finalized', () => {
    const leaderboard = buildLeaderboard([createScore('1', 'Player', 42)])

    const result = validatePrizeAssignments(
      { winnerId: '1' },
      leaderboard,
      true
    )

    expect(result.valid).toBe(false)
    expect(result.errors[0]).toContain('finalized')
  })

  it('fails for invalid score IDs', () => {
    const leaderboard = buildLeaderboard([createScore('1', 'Player', 42)])

    const result = validatePrizeAssignments(
      { winnerId: 'invalid-id' },
      leaderboard,
      false
    )

    expect(result.valid).toBe(false)
    expect(result.errors[0]).toContain('Invalid score ID')
  })

  it('fails when best guest is not a guest', () => {
    const scores = [
      createScore('1', 'Member', 42) // Not a guest
    ]
    const leaderboard = buildLeaderboard(scores)

    const result = validatePrizeAssignments(
      { bestGuestId: '1' },
      leaderboard,
      false
    )

    expect(result.valid).toBe(false)
    expect(result.errors[0]).toContain('must be assigned to a guest')
  })

  it('fails when same player gets multiple podium prizes', () => {
    const scores = [createScore('1', 'Player', 42)]
    const leaderboard = buildLeaderboard(scores)

    const result = validatePrizeAssignments(
      { winnerId: '1', runnerUpId: '1' },
      leaderboard,
      false
    )

    expect(result.valid).toBe(false)
    expect(result.errors[0]).toContain('multiple podium positions')
  })

  it('allows null prize IDs', () => {
    const leaderboard = buildLeaderboard([createScore('1', 'Player', 42)])

    const result = validatePrizeAssignments(
      { winnerId: '1', runnerUpId: null },
      leaderboard,
      false
    )

    expect(result.valid).toBe(true)
  })

  it('allows same player for different prize types', () => {
    const scores = [createScore('1', 'Guest', 42, { isGuest: true })]
    const leaderboard = buildLeaderboard(scores)

    const result = validatePrizeAssignments(
      { winnerId: '1', bestGuestId: '1', longestDriveId: '1' },
      leaderboard,
      false
    )

    expect(result.valid).toBe(true)
  })

  describe('guest podium eligibility', () => {
    it('allows guest on podium when guestsEligibleForPodium is true', () => {
      const scores = [
        createScore('1', 'Guest Winner', 42, { isGuest: true }),
        createScore('2', 'Member', 38)
      ]
      const leaderboard = buildLeaderboard(scores)

      const result = validatePrizeAssignments(
        { winnerId: '1' },
        leaderboard,
        false,
        true // guests eligible
      )

      expect(result.valid).toBe(true)
    })

    it('fails when guest assigned 1st place and guests not eligible', () => {
      const scores = [
        createScore('1', 'Guest Winner', 42, { isGuest: true }),
        createScore('2', 'Member', 38)
      ]
      const leaderboard = buildLeaderboard(scores)

      const result = validatePrizeAssignments(
        { winnerId: '1' },
        leaderboard,
        false,
        false // guests NOT eligible
      )

      expect(result.valid).toBe(false)
      expect(result.errors[0]).toContain('Guest cannot be assigned 1st place')
    })

    it('fails when guest assigned 2nd place and guests not eligible', () => {
      const scores = [
        createScore('1', 'Member', 42),
        createScore('2', 'Guest Runner Up', 38, { isGuest: true })
      ]
      const leaderboard = buildLeaderboard(scores)

      const result = validatePrizeAssignments(
        { winnerId: '1', runnerUpId: '2' },
        leaderboard,
        false,
        false
      )

      expect(result.valid).toBe(false)
      expect(result.errors[0]).toContain('Guest cannot be assigned 2nd place')
    })

    it('fails when guest assigned 3rd place and guests not eligible', () => {
      const scores = [
        createScore('1', 'Member 1', 42),
        createScore('2', 'Member 2', 40),
        createScore('3', 'Guest Third', 38, { isGuest: true })
      ]
      const leaderboard = buildLeaderboard(scores)

      const result = validatePrizeAssignments(
        { winnerId: '1', runnerUpId: '2', thirdId: '3' },
        leaderboard,
        false,
        false
      )

      expect(result.valid).toBe(false)
      expect(result.errors[0]).toContain('Guest cannot be assigned 3rd place')
    })

    it('defaults to guests eligible when parameter not provided', () => {
      const scores = [createScore('1', 'Guest', 42, { isGuest: true })]
      const leaderboard = buildLeaderboard(scores)

      // Not passing guestsEligibleForPodium - should default to true
      const result = validatePrizeAssignments(
        { winnerId: '1' },
        leaderboard,
        false
      )

      expect(result.valid).toBe(true)
    })

    it('allows member on podium regardless of guest eligibility setting', () => {
      const scores = [
        createScore('1', 'Member', 42),
        createScore('2', 'Guest', 38, { isGuest: true })
      ]
      const leaderboard = buildLeaderboard(scores)

      const result = validatePrizeAssignments(
        { winnerId: '1' },
        leaderboard,
        false,
        false // guests not eligible, but member should be fine
      )

      expect(result.valid).toBe(true)
    })

    it('reports multiple errors for multiple guest podium assignments', () => {
      const scores = [
        createScore('1', 'Guest 1', 42, { isGuest: true }),
        createScore('2', 'Guest 2', 40, { isGuest: true }),
        createScore('3', 'Guest 3', 38, { isGuest: true })
      ]
      const leaderboard = buildLeaderboard(scores)

      const result = validatePrizeAssignments(
        { winnerId: '1', runnerUpId: '2', thirdId: '3' },
        leaderboard,
        false,
        false
      )

      expect(result.valid).toBe(false)
      expect(result.errors).toHaveLength(3)
    })
  })
})

// ============================================================================
// SCORES STATUS
// ============================================================================

describe('determineScoresStatus', () => {
  it('returns no_scores when none entered', () => {
    expect(determineScoresStatus(0, 20)).toBe('no_scores')
  })

  it('returns partial when some entered', () => {
    expect(determineScoresStatus(10, 20)).toBe('partial')
    expect(determineScoresStatus(1, 20)).toBe('partial')
    expect(determineScoresStatus(19, 20)).toBe('partial')
  })

  it('returns complete when all entered', () => {
    expect(determineScoresStatus(20, 20)).toBe('complete')
  })

  it('returns complete when more than expected', () => {
    expect(determineScoresStatus(25, 20)).toBe('complete')
  })
})

describe('calculateCompletionPercentage', () => {
  it('calculates correct percentage', () => {
    expect(calculateCompletionPercentage(10, 20)).toBe(50)
    expect(calculateCompletionPercentage(15, 20)).toBe(75)
    expect(calculateCompletionPercentage(20, 20)).toBe(100)
  })

  it('rounds to nearest integer', () => {
    expect(calculateCompletionPercentage(1, 3)).toBe(33)
    expect(calculateCompletionPercentage(2, 3)).toBe(67)
  })

  it('handles zero total players', () => {
    expect(calculateCompletionPercentage(0, 0)).toBe(0)
  })

  it('handles over 100%', () => {
    expect(calculateCompletionPercentage(25, 20)).toBe(125)
  })
})

// ============================================================================
// REAL WORLD SCENARIOS
// ============================================================================

describe('Real World Scenarios', () => {
  describe('Typical outing with ties', () => {
    const scores = [
      createScore('1', 'John Smith', 42, {
        back9Points: 22,
        back6Points: 14,
        back3Points: 8,
        lastHolePoints: 3
      }),
      createScore('2', 'David Burke', 40, {
        back9Points: 20,
        back6Points: 12,
        back3Points: 6,
        lastHolePoints: 2
      }),
      createScore('3', 'Guest Player', 40, {
        back9Points: 20,
        back6Points: 12,
        back3Points: 6,
        lastHolePoints: 2,
        isGuest: true
      }),
      createScore('4', 'Patrick OBrien', 38),
      createScore('5', 'DNS Player', null, { didNotPlay: true })
    ]

    it('builds correct leaderboard', () => {
      const leaderboard = buildLeaderboard(scores)

      expect(leaderboard).toHaveLength(5)
      expect(leaderboard[0].position).toBe(1)
      expect(leaderboard[0].displayPosition).toBe('1st')

      // Tied for 2nd
      expect(leaderboard[1].position).toBe(2)
      expect(leaderboard[1].displayPosition).toBe('T2nd')
      expect(leaderboard[2].position).toBe(2)
      expect(leaderboard[2].displayPosition).toBe('T2nd')

      // 4th (skips 3rd)
      expect(leaderboard[3].position).toBe(4)
      expect(leaderboard[3].displayPosition).toBe('4th')
    })

    it('detects tie at 2nd place', () => {
      const leaderboard = buildLeaderboard(scores)
      const ties = findTiesAtPositions(leaderboard, [1, 2, 3])

      expect(ties).toHaveLength(1)
      expect(ties[0].position).toBe(2)
      expect(ties[0].players).toContain('David Burke')
      expect(ties[0].players).toContain('Guest Player')
    })

    it('suggests prizes correctly with guests eligible', () => {
      const leaderboard = buildLeaderboard(scores)
      const suggestions = suggestPrizeAssignments(leaderboard, true)

      expect(suggestions.winnerId).toBe('1') // John Smith
      expect(suggestions.bestGuestId).toBe('3') // Guest Player
    })

    it('suggests prizes correctly with guests ineligible', () => {
      const leaderboard = buildLeaderboard(scores)
      const suggestions = suggestPrizeAssignments(leaderboard, false)

      expect(suggestions.winnerId).toBe('1')
      // Guest excluded from podium, but member at position 2 gets 2nd
      expect(suggestions.runnerUpId).toBe('2') // David Burke
    })
  })

  describe('Three-way tie for first', () => {
    const scores = [
      createScore('1', 'Player A', 40),
      createScore('2', 'Player B', 40),
      createScore('3', 'Player C', 40)
    ]

    it('marks all as T1st', () => {
      const leaderboard = buildLeaderboard(scores)

      // All tied players are marked as tied
      expect(leaderboard[0].displayPosition).toBe('T1st')
      expect(leaderboard[1].displayPosition).toBe('T1st')
      expect(leaderboard[2].displayPosition).toBe('T1st')
    })

    it('detects tie needing countback', () => {
      const leaderboard = buildLeaderboard(scores)
      const ties = findTiesAtPositions(leaderboard, [1])

      expect(ties).toHaveLength(1)
      expect(ties[0].needsCountback).toBe(true)
    })
  })
})
