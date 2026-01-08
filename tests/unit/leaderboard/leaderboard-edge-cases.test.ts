import { describe, it, expect } from 'vitest'

/**
 * Leaderboard Edge Cases Tests
 *
 * Additional leaderboard scenarios including:
 * - Complex tie scenarios
 * - Partial data handling
 * - Large field handling
 * - Special cases
 */

describe('Complex Tie Scenarios', () => {
  interface Score {
    id: string
    name: string
    totalPoints: number
    back9: number
    back6: number
    back3: number
    lastHole: number
  }

  const compareScores = (a: Score, b: Score): number => {
    if (b.totalPoints !== a.totalPoints) return b.totalPoints - a.totalPoints
    if (b.back9 !== a.back9) return b.back9 - a.back9
    if (b.back6 !== a.back6) return b.back6 - a.back6
    if (b.back3 !== a.back3) return b.back3 - a.back3
    return b.lastHole - a.lastHole
  }

  const rankScores = (scores: Score[]): Array<Score & { position: number; tied: boolean }> => {
    const sorted = [...scores].sort(compareScores)
    const result: Array<Score & { position: number; tied: boolean }> = []

    sorted.forEach((score, index) => {
      let position = 1

      // Find true position by counting how many players are ahead
      for (let i = 0; i < index; i++) {
        if (compareScores(sorted[i], score) !== 0) {
          position = i + 1
        }
      }

      // If tied with previous, use same position
      if (index > 0 && compareScores(sorted[index - 1], score) === 0) {
        position = result[index - 1].position
      } else if (index > 0) {
        position = index + 1
      }

      // Check if tied with adjacent player
      const tiedWithPrev = index > 0 && compareScores(sorted[index - 1], score) === 0
      const tiedWithNext = index < sorted.length - 1 && compareScores(score, sorted[index + 1]) === 0
      const tied = tiedWithPrev || tiedWithNext

      result.push({ ...score, position, tied })
    })

    return result
  }

  it('should handle all players tied on everything', () => {
    const scores: Score[] = [
      { id: '1', name: 'A', totalPoints: 36, back9: 18, back6: 12, back3: 6, lastHole: 2 },
      { id: '2', name: 'B', totalPoints: 36, back9: 18, back6: 12, back3: 6, lastHole: 2 },
      { id: '3', name: 'C', totalPoints: 36, back9: 18, back6: 12, back3: 6, lastHole: 2 },
    ]

    const ranked = rankScores(scores)
    expect(ranked.every(s => s.position === 1)).toBe(true)
    expect(ranked.every(s => s.tied)).toBe(true)
  })

  it('should break tie on back 9', () => {
    const scores: Score[] = [
      { id: '1', name: 'A', totalPoints: 36, back9: 18, back6: 12, back3: 6, lastHole: 2 },
      { id: '2', name: 'B', totalPoints: 36, back9: 19, back6: 12, back3: 6, lastHole: 2 },
    ]

    const ranked = rankScores(scores)
    expect(ranked[0].name).toBe('B') // Higher back 9
    expect(ranked[1].name).toBe('A')
    expect(ranked[0].tied).toBe(false)
  })

  it('should break tie on back 6 when back 9 same', () => {
    const scores: Score[] = [
      { id: '1', name: 'A', totalPoints: 36, back9: 18, back6: 12, back3: 6, lastHole: 2 },
      { id: '2', name: 'B', totalPoints: 36, back9: 18, back6: 13, back3: 6, lastHole: 2 },
    ]

    const ranked = rankScores(scores)
    expect(ranked[0].name).toBe('B')
  })

  it('should break tie on back 3', () => {
    const scores: Score[] = [
      { id: '1', name: 'A', totalPoints: 36, back9: 18, back6: 12, back3: 6, lastHole: 2 },
      { id: '2', name: 'B', totalPoints: 36, back9: 18, back6: 12, back3: 7, lastHole: 2 },
    ]

    const ranked = rankScores(scores)
    expect(ranked[0].name).toBe('B')
  })

  it('should break tie on last hole', () => {
    const scores: Score[] = [
      { id: '1', name: 'A', totalPoints: 36, back9: 18, back6: 12, back3: 6, lastHole: 2 },
      { id: '2', name: 'B', totalPoints: 36, back9: 18, back6: 12, back3: 6, lastHole: 3 },
    ]

    const ranked = rankScores(scores)
    expect(ranked[0].name).toBe('B')
  })
})

describe('Partial Countback Data', () => {
  interface Score {
    totalPoints: number
    back9: number | null
    back6: number | null
    back3: number | null
    lastHole: number | null
  }

  const getCountbackValue = (value: number | null): number => {
    return value ?? 0
  }

  it('should treat null as 0 for comparison', () => {
    expect(getCountbackValue(null)).toBe(0)
    expect(getCountbackValue(18)).toBe(18)
  })

  it('should handle missing countback data', () => {
    const score1: Score = { totalPoints: 36, back9: null, back6: null, back3: null, lastHole: null }
    const score2: Score = { totalPoints: 36, back9: 18, back6: 12, back3: 6, lastHole: 2 }

    // Score with data should win on countback
    const compare = getCountbackValue(score2.back9) - getCountbackValue(score1.back9)
    expect(compare).toBeGreaterThan(0)
  })
})

describe('DNS (Did Not Start) Handling', () => {
  interface Score {
    id: string
    didNotPlay: boolean
    totalPoints: number | null
  }

  const filterPlayedScores = (scores: Score[]): Score[] => {
    return scores.filter(s => !s.didNotPlay && s.totalPoints !== null)
  }

  it('should exclude DNS players', () => {
    const scores: Score[] = [
      { id: '1', didNotPlay: false, totalPoints: 36 },
      { id: '2', didNotPlay: true, totalPoints: null },
      { id: '3', didNotPlay: false, totalPoints: 34 },
    ]

    const played = filterPlayedScores(scores)
    expect(played).toHaveLength(2)
    expect(played.map(s => s.id)).toEqual(['1', '3'])
  })

  it('should exclude null points even if not DNS', () => {
    const scores: Score[] = [
      { id: '1', didNotPlay: false, totalPoints: 36 },
      { id: '2', didNotPlay: false, totalPoints: null },
    ]

    const played = filterPlayedScores(scores)
    expect(played).toHaveLength(1)
  })
})

describe('Zero Points Handling', () => {
  it('should include players with 0 points', () => {
    const scores = [
      { id: '1', totalPoints: 36 },
      { id: '2', totalPoints: 0 },
      { id: '3', totalPoints: 28 },
    ]

    const sorted = [...scores].sort((a, b) => b.totalPoints - a.totalPoints)
    expect(sorted[2].totalPoints).toBe(0)
    expect(sorted[2].id).toBe('2')
  })

  it('should rank 0 points last', () => {
    const scores = [
      { id: '1', totalPoints: 0 },
      { id: '2', totalPoints: 36 },
    ]

    const sorted = [...scores].sort((a, b) => b.totalPoints - a.totalPoints)
    expect(sorted[0].id).toBe('2')
    expect(sorted[1].id).toBe('1')
  })
})

describe('Maximum Points Handling', () => {
  // Maximum possible is about 5 points per hole x 18 = 90 (theoretical)
  // Realistic maximum is around 45-50 points

  it('should handle very high scores', () => {
    const scores = [
      { id: '1', totalPoints: 48 },
      { id: '2', totalPoints: 50 }, // Exceptional round
      { id: '3', totalPoints: 36 },
    ]

    const sorted = [...scores].sort((a, b) => b.totalPoints - a.totalPoints)
    expect(sorted[0].totalPoints).toBe(50)
  })

  it('should validate maximum points', () => {
    const MAX_POINTS = 90 // Theoretical maximum
    const isValidPoints = (points: number): boolean => {
      return points >= 0 && points <= MAX_POINTS
    }

    expect(isValidPoints(36)).toBe(true)
    expect(isValidPoints(0)).toBe(true)
    expect(isValidPoints(90)).toBe(true)
    expect(isValidPoints(91)).toBe(false)
    expect(isValidPoints(-1)).toBe(false)
  })
})

describe('Large Field Handling', () => {
  const generateLargeField = (count: number) => {
    return Array.from({ length: count }, (_, i) => ({
      id: `player-${i}`,
      name: `Player ${i + 1}`,
      totalPoints: Math.floor(Math.random() * 20) + 25, // 25-44 points
    }))
  }

  it('should handle 50+ players', () => {
    const scores = generateLargeField(50)
    const sorted = [...scores].sort((a, b) => b.totalPoints - a.totalPoints)

    expect(sorted).toHaveLength(50)
    expect(sorted[0].totalPoints).toBeGreaterThanOrEqual(sorted[49].totalPoints)
  })

  it('should handle 100+ players', () => {
    const scores = generateLargeField(100)
    const sorted = [...scores].sort((a, b) => b.totalPoints - a.totalPoints)

    expect(sorted).toHaveLength(100)
  })
})

describe('Position Formatting', () => {
  const formatPosition = (position: number, tied: boolean): string => {
    const suffix = tied ? '=' : ''
    if (position === 1) return `1st${suffix}`
    if (position === 2) return `2nd${suffix}`
    if (position === 3) return `3rd${suffix}`
    return `${position}th${suffix}`
  }

  it('should format positions correctly', () => {
    expect(formatPosition(1, false)).toBe('1st')
    expect(formatPosition(2, false)).toBe('2nd')
    expect(formatPosition(3, false)).toBe('3rd')
    expect(formatPosition(4, false)).toBe('4th')
    expect(formatPosition(11, false)).toBe('11th')
    expect(formatPosition(21, false)).toBe('21th') // Simplified
  })

  it('should add tie indicator', () => {
    expect(formatPosition(1, true)).toBe('1st=')
    expect(formatPosition(2, true)).toBe('2nd=')
  })
})

describe('Points Display', () => {
  const formatPoints = (points: number | null): string => {
    if (points === null) return '-'
    return `${points} pts`
  }

  it('should format points', () => {
    expect(formatPoints(36)).toBe('36 pts')
    expect(formatPoints(0)).toBe('0 pts')
  })

  it('should handle null', () => {
    expect(formatPoints(null)).toBe('-')
  })
})
