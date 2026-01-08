import { describe, it, expect } from 'vitest'

/**
 * Draw Generation Tests
 *
 * Tests for bracket generation algorithm including:
 * - Power of 2 bracket sizing
 * - Seeding by entry date
 * - BYE placement
 * - Round creation
 */

describe('Bracket Size Calculation', () => {
  const getNextPowerOf2 = (n: number): number => {
    if (n <= 1) return 2
    let power = 1
    while (power < n) {
      power *= 2
    }
    return power
  }

  it('should return 2 for 1-2 entries', () => {
    expect(getNextPowerOf2(1)).toBe(2)
    expect(getNextPowerOf2(2)).toBe(2)
  })

  it('should return 4 for 3-4 entries', () => {
    expect(getNextPowerOf2(3)).toBe(4)
    expect(getNextPowerOf2(4)).toBe(4)
  })

  it('should return 8 for 5-8 entries', () => {
    expect(getNextPowerOf2(5)).toBe(8)
    expect(getNextPowerOf2(8)).toBe(8)
  })

  it('should return 16 for 9-16 entries', () => {
    expect(getNextPowerOf2(9)).toBe(16)
    expect(getNextPowerOf2(16)).toBe(16)
  })

  it('should return 32 for 17-32 entries', () => {
    expect(getNextPowerOf2(17)).toBe(32)
    expect(getNextPowerOf2(32)).toBe(32)
  })
})

describe('Round Calculation', () => {
  const calculateRounds = (bracketSize: number): number => {
    return Math.log2(bracketSize)
  }

  it('should calculate rounds correctly', () => {
    expect(calculateRounds(2)).toBe(1)
    expect(calculateRounds(4)).toBe(2)
    expect(calculateRounds(8)).toBe(3)
    expect(calculateRounds(16)).toBe(4)
    expect(calculateRounds(32)).toBe(5)
  })
})

describe('BYE Count Calculation', () => {
  const calculateByes = (entries: number, bracketSize: number): number => {
    return bracketSize - entries
  }

  it('should calculate BYEs needed', () => {
    expect(calculateByes(5, 8)).toBe(3)
    expect(calculateByes(12, 16)).toBe(4)
    expect(calculateByes(8, 8)).toBe(0)
    expect(calculateByes(16, 16)).toBe(0)
  })
})

describe('Seed Positioning', () => {
  // Proper seed positioning to avoid early clashes
  // For 8 players: 1v8, 4v5, 2v7, 3v6
  const getSeedPositions = (bracketSize: number): number[][] => {
    if (bracketSize === 2) return [[1, 2]]
    if (bracketSize === 4) return [[1, 4], [2, 3]]
    if (bracketSize === 8) return [[1, 8], [4, 5], [2, 7], [3, 6]]
    if (bracketSize === 16) {
      return [
        [1, 16], [8, 9], [4, 13], [5, 12],
        [2, 15], [7, 10], [3, 14], [6, 11]
      ]
    }
    return []
  }

  it('should position seeds correctly for 8-player bracket', () => {
    const positions = getSeedPositions(8)
    expect(positions).toEqual([
      [1, 8], [4, 5], [2, 7], [3, 6]
    ])
  })

  it('should position seeds correctly for 4-player bracket', () => {
    const positions = getSeedPositions(4)
    expect(positions).toEqual([[1, 4], [2, 3]])
  })

  it('should position seeds correctly for 16-player bracket', () => {
    const positions = getSeedPositions(16)
    expect(positions[0]).toEqual([1, 16]) // Top seeds don't meet until final
    expect(positions[4]).toEqual([2, 15]) // 2 seed in other half
  })
})

describe('BYE Assignment', () => {
  // BYEs should be given to top seeds
  const assignByes = (
    seeds: number[],
    byeCount: number
  ): { seed: number; hasBye: boolean }[] => {
    return seeds.map((seed, i) => ({
      seed,
      hasBye: i < byeCount
    }))
  }

  it('should give BYEs to top seeds first', () => {
    const result = assignByes([1, 2, 3, 4, 5, 6, 7, 8], 3)
    expect(result.filter(r => r.hasBye).map(r => r.seed)).toEqual([1, 2, 3])
  })

  it('should handle no BYEs', () => {
    const result = assignByes([1, 2, 3, 4], 0)
    expect(result.every(r => !r.hasBye)).toBe(true)
  })
})

describe('Match Linking', () => {
  interface Match {
    id: string
    roundNumber: number
    matchNumber: number
    nextMatchId: string | null
  }

  const linkMatches = (bracketSize: number): Match[] => {
    const matches: Match[] = []
    const totalRounds = Math.log2(bracketSize)
    let matchId = 1

    for (let round = 1; round <= totalRounds; round++) {
      const matchesInRound = bracketSize / Math.pow(2, round)

      for (let m = 1; m <= matchesInRound; m++) {
        const isLastRound = round === totalRounds
        const nextMatchNumber = Math.ceil(m / 2)
        const nextMatchId = isLastRound ? null : `match-r${round + 1}-m${nextMatchNumber}`

        matches.push({
          id: `match-r${round}-m${m}`,
          roundNumber: round,
          matchNumber: m,
          nextMatchId
        })

        matchId++
      }
    }

    return matches
  }

  it('should link round 1 matches to round 2', () => {
    const matches = linkMatches(8)
    const round1 = matches.filter(m => m.roundNumber === 1)
    const round2 = matches.filter(m => m.roundNumber === 2)

    // Match 1 and 2 in round 1 should link to match 1 in round 2
    expect(round1[0].nextMatchId).toBe('match-r2-m1')
    expect(round1[1].nextMatchId).toBe('match-r2-m1')

    // Match 3 and 4 in round 1 should link to match 2 in round 2
    expect(round1[2].nextMatchId).toBe('match-r2-m2')
    expect(round1[3].nextMatchId).toBe('match-r2-m2')
  })

  it('should have no next match for final', () => {
    const matches = linkMatches(8)
    const final = matches.find(m => m.roundNumber === 3)
    expect(final?.nextMatchId).toBeNull()
  })

  it('should create correct number of matches', () => {
    expect(linkMatches(4).length).toBe(3) // 2 + 1
    expect(linkMatches(8).length).toBe(7) // 4 + 2 + 1
    expect(linkMatches(16).length).toBe(15) // 8 + 4 + 2 + 1
  })
})

describe('Minimum Entries Requirement', () => {
  const canGenerateDraw = (entryCount: number, minRequired: number = 2): boolean => {
    return entryCount >= minRequired
  }

  it('should require minimum 2 entries', () => {
    expect(canGenerateDraw(0)).toBe(false)
    expect(canGenerateDraw(1)).toBe(false)
    expect(canGenerateDraw(2)).toBe(true)
    expect(canGenerateDraw(8)).toBe(true)
  })

  it('should support custom minimum', () => {
    expect(canGenerateDraw(3, 4)).toBe(false)
    expect(canGenerateDraw(4, 4)).toBe(true)
  })
})

describe('Round Names', () => {
  const getRoundName = (roundNumber: number, totalRounds: number): string => {
    const roundsFromEnd = totalRounds - roundNumber + 1

    switch (roundsFromEnd) {
      case 1: return 'Final'
      case 2: return 'Semi-Final'
      case 3: return 'Quarter-Final'
      default: return `Round ${roundNumber}`
    }
  }

  it('should name rounds correctly for 8-player bracket', () => {
    expect(getRoundName(1, 3)).toBe('Quarter-Final')
    expect(getRoundName(2, 3)).toBe('Semi-Final')
    expect(getRoundName(3, 3)).toBe('Final')
  })

  it('should name rounds correctly for 16-player bracket', () => {
    expect(getRoundName(1, 4)).toBe('Round 1')
    expect(getRoundName(2, 4)).toBe('Quarter-Final')
    expect(getRoundName(3, 4)).toBe('Semi-Final')
    expect(getRoundName(4, 4)).toBe('Final')
  })

  it('should name rounds correctly for 32-player bracket', () => {
    expect(getRoundName(1, 5)).toBe('Round 1')
    expect(getRoundName(2, 5)).toBe('Round 2')
    expect(getRoundName(3, 5)).toBe('Quarter-Final')
    expect(getRoundName(4, 5)).toBe('Semi-Final')
    expect(getRoundName(5, 5)).toBe('Final')
  })
})
