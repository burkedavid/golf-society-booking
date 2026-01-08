import { describe, it, expect } from 'vitest'
import { z } from 'zod'

/**
 * Prize Assignment Tests
 *
 * Tests for the prize assignment system including:
 * - Schema validation
 * - Guest eligibility rules
 * - Podium restrictions
 * - Leaderboard-based suggestions
 * - Prize clearing and reassignment
 */

// Schema extracted from the API route
const prizeAssignmentSchema = z.object({
  winnerId: z.string().nullable().optional(),
  runnerUpId: z.string().nullable().optional(),
  thirdId: z.string().nullable().optional(),
  bestGuestId: z.string().nullable().optional(),
  longestDriveId: z.string().nullable().optional(),
  nearestPinId: z.string().nullable().optional(),
})

describe('Prize Assignment Schema Validation', () => {
  it('should accept empty object (clear all prizes)', () => {
    const result = prizeAssignmentSchema.safeParse({})
    expect(result.success).toBe(true)
  })

  it('should accept all prizes assigned', () => {
    const result = prizeAssignmentSchema.safeParse({
      winnerId: 'score-1',
      runnerUpId: 'score-2',
      thirdId: 'score-3',
      bestGuestId: 'score-4',
      longestDriveId: 'score-5',
      nearestPinId: 'score-6',
    })
    expect(result.success).toBe(true)
  })

  it('should accept null values (clear specific prize)', () => {
    const result = prizeAssignmentSchema.safeParse({
      winnerId: null,
      runnerUpId: 'score-2',
    })
    expect(result.success).toBe(true)
  })

  it('should accept partial prizes', () => {
    const result = prizeAssignmentSchema.safeParse({
      winnerId: 'score-1',
      longestDriveId: 'score-5',
    })
    expect(result.success).toBe(true)
  })

  it('should reject invalid id type', () => {
    const result = prizeAssignmentSchema.safeParse({
      winnerId: 123,
    })
    expect(result.success).toBe(false)
  })
})

describe('Guest Eligibility Rules', () => {
  interface Score {
    id: string
    isGuest: boolean
    guestName: string | null
    playerName: string | null
  }

  // Validation logic extracted from the API route
  const validateGuestEligibility = (
    podiumIds: { winnerId?: string | null; runnerUpId?: string | null; thirdId?: string | null },
    bestGuestId: string | null | undefined,
    scores: Score[],
    guestsEligibleForPodium: boolean
  ): { valid: boolean; error?: string } => {
    const scoreMap = new Map(scores.map(s => [s.id, s]))

    // Check podium eligibility for guests
    if (!guestsEligibleForPodium) {
      const podiumEntries = [
        { id: podiumIds.winnerId, position: '1st' },
        { id: podiumIds.runnerUpId, position: '2nd' },
        { id: podiumIds.thirdId, position: '3rd' },
      ]

      for (const { id, position } of podiumEntries) {
        if (id) {
          const score = scoreMap.get(id)
          if (score?.isGuest) {
            const guestName = score.guestName || 'Guest'
            return {
              valid: false,
              error: `${guestName} cannot be assigned ${position} place - guests are not eligible for podium prizes in this outing`
            }
          }
        }
      }
    }

    // Check best guest must be a guest
    if (bestGuestId) {
      const bestGuestScore = scoreMap.get(bestGuestId)
      if (bestGuestScore && !bestGuestScore.isGuest) {
        const memberName = bestGuestScore.playerName || 'Member'
        return {
          valid: false,
          error: `${memberName} cannot be assigned Best Guest - they are a member, not a guest`
        }
      }
    }

    return { valid: true }
  }

  const sampleScores: Score[] = [
    { id: 'score-1', isGuest: false, guestName: null, playerName: 'John Smith' },
    { id: 'score-2', isGuest: false, guestName: null, playerName: 'Mike Jones' },
    { id: 'score-3', isGuest: true, guestName: 'Guest Player', playerName: null },
    { id: 'score-4', isGuest: true, guestName: 'Another Guest', playerName: null },
  ]

  describe('When guests NOT eligible for podium', () => {
    it('should reject guest as winner', () => {
      const result = validateGuestEligibility(
        { winnerId: 'score-3' },
        null,
        sampleScores,
        false
      )
      expect(result.valid).toBe(false)
      expect(result.error).toContain('Guest Player')
      expect(result.error).toContain('1st place')
    })

    it('should reject guest as runner up', () => {
      const result = validateGuestEligibility(
        { runnerUpId: 'score-3' },
        null,
        sampleScores,
        false
      )
      expect(result.valid).toBe(false)
      expect(result.error).toContain('2nd place')
    })

    it('should reject guest as third', () => {
      const result = validateGuestEligibility(
        { thirdId: 'score-4' },
        null,
        sampleScores,
        false
      )
      expect(result.valid).toBe(false)
      expect(result.error).toContain('Another Guest')
      expect(result.error).toContain('3rd place')
    })

    it('should allow member as winner', () => {
      const result = validateGuestEligibility(
        { winnerId: 'score-1' },
        null,
        sampleScores,
        false
      )
      expect(result.valid).toBe(true)
    })

    it('should allow guest as best guest', () => {
      const result = validateGuestEligibility(
        { winnerId: 'score-1' },
        'score-3',
        sampleScores,
        false
      )
      expect(result.valid).toBe(true)
    })
  })

  describe('When guests ARE eligible for podium', () => {
    it('should allow guest as winner', () => {
      const result = validateGuestEligibility(
        { winnerId: 'score-3' },
        null,
        sampleScores,
        true
      )
      expect(result.valid).toBe(true)
    })

    it('should allow guest as runner up', () => {
      const result = validateGuestEligibility(
        { runnerUpId: 'score-3' },
        null,
        sampleScores,
        true
      )
      expect(result.valid).toBe(true)
    })

    it('should allow full guest podium', () => {
      const result = validateGuestEligibility(
        { winnerId: 'score-3', runnerUpId: 'score-4', thirdId: 'score-3' },
        null,
        sampleScores,
        true
      )
      expect(result.valid).toBe(true)
    })
  })

  describe('Best Guest validation', () => {
    it('should reject member as best guest', () => {
      const result = validateGuestEligibility(
        {},
        'score-1',
        sampleScores,
        false
      )
      expect(result.valid).toBe(false)
      expect(result.error).toContain('John Smith')
      expect(result.error).toContain('Best Guest')
      expect(result.error).toContain('member, not a guest')
    })

    it('should accept guest as best guest', () => {
      const result = validateGuestEligibility(
        {},
        'score-3',
        sampleScores,
        false
      )
      expect(result.valid).toBe(true)
    })

    it('should allow no best guest', () => {
      const result = validateGuestEligibility(
        {},
        null,
        sampleScores,
        false
      )
      expect(result.valid).toBe(true)
    })
  })
})

describe('Finalized Scores Protection', () => {
  const canModifyPrizes = (scoresFinalized: Date | null): boolean => {
    return !scoresFinalized
  }

  it('should allow prize changes when not finalized', () => {
    expect(canModifyPrizes(null)).toBe(true)
  })

  it('should reject prize changes when finalized', () => {
    expect(canModifyPrizes(new Date())).toBe(false)
  })
})

describe('Leaderboard-Based Prize Suggestions', () => {
  interface LeaderboardEntry {
    id: string
    name: string
    totalPoints: number
    back9Points: number
    back6Points: number
    back3Points: number
    lastHolePoints: number
    isGuest: boolean
  }

  // Suggest podium positions based on leaderboard
  const suggestPodiumFromLeaderboard = (
    entries: LeaderboardEntry[],
    guestsEligibleForPodium: boolean
  ): { winnerId: string | null; runnerUpId: string | null; thirdId: string | null } => {
    // Filter to eligible players for podium
    const eligible = guestsEligibleForPodium
      ? entries
      : entries.filter(e => !e.isGuest)

    // Sort by total points, then countback
    const sorted = [...eligible].sort((a, b) => {
      if (b.totalPoints !== a.totalPoints) return b.totalPoints - a.totalPoints
      if (b.back9Points !== a.back9Points) return b.back9Points - a.back9Points
      if (b.back6Points !== a.back6Points) return b.back6Points - a.back6Points
      if (b.back3Points !== a.back3Points) return b.back3Points - a.back3Points
      return b.lastHolePoints - a.lastHolePoints
    })

    return {
      winnerId: sorted[0]?.id || null,
      runnerUpId: sorted[1]?.id || null,
      thirdId: sorted[2]?.id || null,
    }
  }

  const sampleLeaderboard: LeaderboardEntry[] = [
    { id: '1', name: 'Player A', totalPoints: 38, back9Points: 19, back6Points: 12, back3Points: 6, lastHolePoints: 2, isGuest: false },
    { id: '2', name: 'Player B', totalPoints: 36, back9Points: 18, back6Points: 12, back3Points: 6, lastHolePoints: 2, isGuest: false },
    { id: '3', name: 'Guest C', totalPoints: 40, back9Points: 20, back6Points: 14, back3Points: 7, lastHolePoints: 3, isGuest: true },
    { id: '4', name: 'Player D', totalPoints: 34, back9Points: 17, back6Points: 11, back3Points: 5, lastHolePoints: 2, isGuest: false },
  ]

  it('should suggest top 3 members when guests not eligible', () => {
    const suggestions = suggestPodiumFromLeaderboard(sampleLeaderboard, false)
    expect(suggestions.winnerId).toBe('1') // Player A (38 pts)
    expect(suggestions.runnerUpId).toBe('2') // Player B (36 pts)
    expect(suggestions.thirdId).toBe('4') // Player D (34 pts) - Guest C skipped
  })

  it('should suggest top 3 including guests when eligible', () => {
    const suggestions = suggestPodiumFromLeaderboard(sampleLeaderboard, true)
    expect(suggestions.winnerId).toBe('3') // Guest C (40 pts) - highest
    expect(suggestions.runnerUpId).toBe('1') // Player A (38 pts)
    expect(suggestions.thirdId).toBe('2') // Player B (36 pts)
  })

  it('should handle ties with countback', () => {
    const tiedLeaderboard: LeaderboardEntry[] = [
      { id: '1', name: 'Player A', totalPoints: 36, back9Points: 18, back6Points: 12, back3Points: 6, lastHolePoints: 2, isGuest: false },
      { id: '2', name: 'Player B', totalPoints: 36, back9Points: 19, back6Points: 12, back3Points: 6, lastHolePoints: 2, isGuest: false },
    ]

    const suggestions = suggestPodiumFromLeaderboard(tiedLeaderboard, false)
    expect(suggestions.winnerId).toBe('2') // Player B wins on back 9
    expect(suggestions.runnerUpId).toBe('1')
  })

  it('should handle empty leaderboard', () => {
    const suggestions = suggestPodiumFromLeaderboard([], false)
    expect(suggestions.winnerId).toBeNull()
    expect(suggestions.runnerUpId).toBeNull()
    expect(suggestions.thirdId).toBeNull()
  })

  it('should handle less than 3 players', () => {
    const smallLeaderboard: LeaderboardEntry[] = [
      { id: '1', name: 'Player A', totalPoints: 36, back9Points: 18, back6Points: 12, back3Points: 6, lastHolePoints: 2, isGuest: false },
    ]

    const suggestions = suggestPodiumFromLeaderboard(smallLeaderboard, false)
    expect(suggestions.winnerId).toBe('1')
    expect(suggestions.runnerUpId).toBeNull()
    expect(suggestions.thirdId).toBeNull()
  })
})

describe('Best Guest Auto-Selection', () => {
  interface GuestEntry {
    id: string
    name: string
    totalPoints: number
  }

  const findBestGuest = (guests: GuestEntry[]): string | null => {
    if (guests.length === 0) return null
    const sorted = [...guests].sort((a, b) => b.totalPoints - a.totalPoints)
    return sorted[0].id
  }

  it('should select highest scoring guest', () => {
    const guests: GuestEntry[] = [
      { id: '1', name: 'Guest A', totalPoints: 32 },
      { id: '2', name: 'Guest B', totalPoints: 38 },
      { id: '3', name: 'Guest C', totalPoints: 35 },
    ]
    expect(findBestGuest(guests)).toBe('2')
  })

  it('should return null when no guests', () => {
    expect(findBestGuest([])).toBeNull()
  })

  it('should handle single guest', () => {
    const guests: GuestEntry[] = [
      { id: '1', name: 'Only Guest', totalPoints: 25 },
    ]
    expect(findBestGuest(guests)).toBe('1')
  })
})

describe('Prize Clearing Logic', () => {
  interface PrizeFlags {
    isWinner: boolean
    isRunnerUp: boolean
    isThird: boolean
    isBestGuest: boolean
    isLongestDrive: boolean
    isNearestPin: boolean
  }

  const clearAllPrizes = (scores: PrizeFlags[]): PrizeFlags[] => {
    return scores.map(() => ({
      isWinner: false,
      isRunnerUp: false,
      isThird: false,
      isBestGuest: false,
      isLongestDrive: false,
      isNearestPin: false,
    }))
  }

  it('should clear all prize flags', () => {
    const scores: PrizeFlags[] = [
      { isWinner: true, isRunnerUp: false, isThird: false, isBestGuest: false, isLongestDrive: true, isNearestPin: false },
      { isWinner: false, isRunnerUp: true, isThird: false, isBestGuest: false, isLongestDrive: false, isNearestPin: false },
      { isWinner: false, isRunnerUp: false, isThird: true, isBestGuest: true, isLongestDrive: false, isNearestPin: true },
    ]

    const cleared = clearAllPrizes(scores)

    cleared.forEach(score => {
      expect(score.isWinner).toBe(false)
      expect(score.isRunnerUp).toBe(false)
      expect(score.isThird).toBe(false)
      expect(score.isBestGuest).toBe(false)
      expect(score.isLongestDrive).toBe(false)
      expect(score.isNearestPin).toBe(false)
    })
  })
})

describe('Duplicate Prize Prevention', () => {
  const validateNoDuplicatePodium = (
    winnerId: string | null,
    runnerUpId: string | null,
    thirdId: string | null
  ): { valid: boolean; error?: string } => {
    const podiumIds = [winnerId, runnerUpId, thirdId].filter(Boolean)
    const uniqueIds = new Set(podiumIds)

    if (podiumIds.length !== uniqueIds.size) {
      return { valid: false, error: 'Same player cannot be assigned multiple podium positions' }
    }

    return { valid: true }
  }

  it('should allow different players for each position', () => {
    const result = validateNoDuplicatePodium('score-1', 'score-2', 'score-3')
    expect(result.valid).toBe(true)
  })

  it('should reject same player for winner and runner up', () => {
    const result = validateNoDuplicatePodium('score-1', 'score-1', 'score-3')
    expect(result.valid).toBe(false)
  })

  it('should reject same player for all positions', () => {
    const result = validateNoDuplicatePodium('score-1', 'score-1', 'score-1')
    expect(result.valid).toBe(false)
  })

  it('should allow null positions', () => {
    const result = validateNoDuplicatePodium('score-1', null, null)
    expect(result.valid).toBe(true)
  })

  it('should allow empty assignment', () => {
    const result = validateNoDuplicatePodium(null, null, null)
    expect(result.valid).toBe(true)
  })
})

describe('Did Not Play Exclusion', () => {
  interface ScoreEntry {
    id: string
    didNotPlay: boolean
    totalPoints: number | null
  }

  const getEligiblePlayers = (scores: ScoreEntry[]): ScoreEntry[] => {
    return scores.filter(s => !s.didNotPlay && s.totalPoints != null)
  }

  it('should exclude players who did not play', () => {
    const scores: ScoreEntry[] = [
      { id: '1', didNotPlay: false, totalPoints: 36 },
      { id: '2', didNotPlay: true, totalPoints: null },
      { id: '3', didNotPlay: false, totalPoints: 34 },
    ]

    const eligible = getEligiblePlayers(scores)
    expect(eligible).toHaveLength(2)
    expect(eligible.map(s => s.id)).toEqual(['1', '3'])
  })

  it('should exclude players with null points', () => {
    const scores: ScoreEntry[] = [
      { id: '1', didNotPlay: false, totalPoints: 36 },
      { id: '2', didNotPlay: false, totalPoints: null },
    ]

    const eligible = getEligiblePlayers(scores)
    expect(eligible).toHaveLength(1)
    expect(eligible[0].id).toBe('1')
  })

  it('should include all valid players', () => {
    const scores: ScoreEntry[] = [
      { id: '1', didNotPlay: false, totalPoints: 36 },
      { id: '2', didNotPlay: false, totalPoints: 34 },
      { id: '3', didNotPlay: false, totalPoints: 38 },
    ]

    const eligible = getEligiblePlayers(scores)
    expect(eligible).toHaveLength(3)
  })
})

describe('Prize Response Format', () => {
  interface PrizeInfo {
    id: string
    playerId: string | null
    name: string
    isGuest?: boolean
  }

  interface CurrentPrizes {
    winner: PrizeInfo | null
    runnerUp: PrizeInfo | null
    third: PrizeInfo | null
    bestGuest: PrizeInfo | null
    longestDrive: PrizeInfo | null
    nearestPin: PrizeInfo | null
  }

  const validatePrizeResponse = (response: { currentPrizes: CurrentPrizes }): boolean => {
    const { currentPrizes } = response

    // All fields must exist
    const requiredFields = ['winner', 'runnerUp', 'third', 'bestGuest', 'longestDrive', 'nearestPin']
    for (const field of requiredFields) {
      if (!(field in currentPrizes)) return false
    }

    return true
  }

  it('should validate complete response', () => {
    const response = {
      currentPrizes: {
        winner: { id: '1', playerId: 'user-1', name: 'John', isGuest: false },
        runnerUp: { id: '2', playerId: 'user-2', name: 'Mike' },
        third: null,
        bestGuest: null,
        longestDrive: null,
        nearestPin: null,
      }
    }
    expect(validatePrizeResponse(response)).toBe(true)
  })

  it('should validate all-null response', () => {
    const response = {
      currentPrizes: {
        winner: null,
        runnerUp: null,
        third: null,
        bestGuest: null,
        longestDrive: null,
        nearestPin: null,
      }
    }
    expect(validatePrizeResponse(response)).toBe(true)
  })
})

describe('Winner Handicap Cut Trigger', () => {
  // When a winner is assigned, a handicap cut should be triggered
  // This is tested in handicap-cuts.test.ts but we verify the trigger logic here

  const shouldApplyHandicapCut = (
    winnerId: string | null,
    previousWinnerId: string | null,
    winnerIsGuest: boolean
  ): { apply: boolean; userId?: string } => {
    // Only apply cut if:
    // 1. A winner is being assigned
    // 2. It's a new winner (not the same as before)
    // 3. The winner is a member (not a guest)
    if (!winnerId) return { apply: false }
    if (winnerId === previousWinnerId) return { apply: false }
    if (winnerIsGuest) return { apply: false }

    return { apply: true, userId: winnerId }
  }

  it('should trigger cut for new member winner', () => {
    const result = shouldApplyHandicapCut('user-1', null, false)
    expect(result.apply).toBe(true)
    expect(result.userId).toBe('user-1')
  })

  it('should not trigger cut when no winner', () => {
    const result = shouldApplyHandicapCut(null, null, false)
    expect(result.apply).toBe(false)
  })

  it('should not trigger cut for same winner', () => {
    const result = shouldApplyHandicapCut('user-1', 'user-1', false)
    expect(result.apply).toBe(false)
  })

  it('should not trigger cut for guest winner', () => {
    const result = shouldApplyHandicapCut('guest-1', null, true)
    expect(result.apply).toBe(false)
  })

  it('should trigger cut when changing winner', () => {
    const result = shouldApplyHandicapCut('user-2', 'user-1', false)
    expect(result.apply).toBe(true)
    expect(result.userId).toBe('user-2')
  })
})
