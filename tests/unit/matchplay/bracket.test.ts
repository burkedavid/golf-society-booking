/**
 * Matchplay Bracket Generation Tests
 *
 * Tests cover:
 * - Bracket size calculation (power of 2)
 * - BYE calculations
 * - Round calculations
 * - Winner advancement paths
 * - Seeding algorithms
 * - Match slot generation
 * - Validation functions
 */

import { describe, it, expect } from 'vitest'
import {
  calculateBracketSize,
  calculateByesNeeded,
  calculateTotalRounds,
  calculateMatchesPerRound,
  generateBracketConfig,
  getRoundName,
  getWinnerAdvancement,
  seedEntriesByDate,
  generateSeedPositions,
  generateFirstRoundSlots,
  validateDrawGeneration,
  validateMatchResult,
  isFinalMatch,
  calculateTotalMatches,
  determineCompetitionStatus,
  formatMatchResult,
  type Entry
} from '@/lib/matchplay'

// ============================================================================
// BRACKET SIZE CALCULATION
// ============================================================================

describe('calculateBracketSize', () => {
  it('returns next power of 2 for non-power entries', () => {
    expect(calculateBracketSize(3)).toBe(4)
    expect(calculateBracketSize(5)).toBe(8)
    expect(calculateBracketSize(6)).toBe(8)
    expect(calculateBracketSize(7)).toBe(8)
    expect(calculateBracketSize(9)).toBe(16)
    expect(calculateBracketSize(15)).toBe(16)
    expect(calculateBracketSize(17)).toBe(32)
  })

  it('returns same size for exact powers of 2', () => {
    expect(calculateBracketSize(2)).toBe(2)
    expect(calculateBracketSize(4)).toBe(4)
    expect(calculateBracketSize(8)).toBe(8)
    expect(calculateBracketSize(16)).toBe(16)
    expect(calculateBracketSize(32)).toBe(32)
  })

  it('throws error for less than 2 entries', () => {
    expect(() => calculateBracketSize(0)).toThrow('At least 2 entries required')
    expect(() => calculateBracketSize(1)).toThrow('At least 2 entries required')
  })

  it('handles large entry counts', () => {
    expect(calculateBracketSize(100)).toBe(128)
    expect(calculateBracketSize(128)).toBe(128)
    expect(calculateBracketSize(129)).toBe(256)
  })
})

// ============================================================================
// BYE CALCULATIONS
// ============================================================================

describe('calculateByesNeeded', () => {
  it('calculates correct BYEs for various entry counts', () => {
    expect(calculateByesNeeded(2, 2)).toBe(0)
    expect(calculateByesNeeded(3, 4)).toBe(1)
    expect(calculateByesNeeded(4, 4)).toBe(0)
    expect(calculateByesNeeded(5, 8)).toBe(3)
    expect(calculateByesNeeded(6, 8)).toBe(2)
    expect(calculateByesNeeded(7, 8)).toBe(1)
    expect(calculateByesNeeded(8, 8)).toBe(0)
  })

  it('returns 0 when entries equal bracket size', () => {
    expect(calculateByesNeeded(4, 4)).toBe(0)
    expect(calculateByesNeeded(8, 8)).toBe(0)
    expect(calculateByesNeeded(16, 16)).toBe(0)
  })

  it('handles large brackets', () => {
    expect(calculateByesNeeded(9, 16)).toBe(7)
    expect(calculateByesNeeded(17, 32)).toBe(15)
  })
})

// ============================================================================
// ROUND CALCULATIONS
// ============================================================================

describe('calculateTotalRounds', () => {
  it('calculates correct rounds for bracket sizes', () => {
    expect(calculateTotalRounds(2)).toBe(1) // Final only
    expect(calculateTotalRounds(4)).toBe(2) // SF, F
    expect(calculateTotalRounds(8)).toBe(3) // QF, SF, F
    expect(calculateTotalRounds(16)).toBe(4) // R16, QF, SF, F
    expect(calculateTotalRounds(32)).toBe(5) // R32, R16, QF, SF, F
    expect(calculateTotalRounds(64)).toBe(6)
  })
})

describe('calculateMatchesPerRound', () => {
  it('calculates correct matches for 8-player bracket', () => {
    const matches = calculateMatchesPerRound(8, 3)
    expect(matches).toEqual([4, 2, 1])
  })

  it('calculates correct matches for 16-player bracket', () => {
    const matches = calculateMatchesPerRound(16, 4)
    expect(matches).toEqual([8, 4, 2, 1])
  })

  it('calculates correct matches for 4-player bracket', () => {
    const matches = calculateMatchesPerRound(4, 2)
    expect(matches).toEqual([2, 1])
  })

  it('calculates correct matches for 2-player bracket', () => {
    const matches = calculateMatchesPerRound(2, 1)
    expect(matches).toEqual([1])
  })
})

describe('calculateTotalMatches', () => {
  it('calculates total matches correctly', () => {
    expect(calculateTotalMatches(2)).toBe(1)
    expect(calculateTotalMatches(4)).toBe(3)
    expect(calculateTotalMatches(8)).toBe(7)
    expect(calculateTotalMatches(16)).toBe(15)
    expect(calculateTotalMatches(32)).toBe(31)
  })
})

// ============================================================================
// BRACKET CONFIG GENERATION
// ============================================================================

describe('generateBracketConfig', () => {
  it('generates complete config for 5 entries', () => {
    const config = generateBracketConfig(5)
    expect(config).toEqual({
      entryCount: 5,
      bracketSize: 8,
      byesNeeded: 3,
      totalRounds: 3,
      matchesPerRound: [4, 2, 1]
    })
  })

  it('generates complete config for 8 entries', () => {
    const config = generateBracketConfig(8)
    expect(config).toEqual({
      entryCount: 8,
      bracketSize: 8,
      byesNeeded: 0,
      totalRounds: 3,
      matchesPerRound: [4, 2, 1]
    })
  })

  it('generates complete config for 12 entries', () => {
    const config = generateBracketConfig(12)
    expect(config).toEqual({
      entryCount: 12,
      bracketSize: 16,
      byesNeeded: 4,
      totalRounds: 4,
      matchesPerRound: [8, 4, 2, 1]
    })
  })
})

// ============================================================================
// ROUND NAMING
// ============================================================================

describe('getRoundName', () => {
  describe('8-player bracket (3 rounds)', () => {
    it('names rounds correctly', () => {
      expect(getRoundName(1, 3)).toBe('Quarter-Final')
      expect(getRoundName(2, 3)).toBe('Semi-Final')
      expect(getRoundName(3, 3)).toBe('Final')
    })
  })

  describe('16-player bracket (4 rounds)', () => {
    it('names rounds correctly', () => {
      expect(getRoundName(1, 4)).toBe('Round of 16')
      expect(getRoundName(2, 4)).toBe('Quarter-Final')
      expect(getRoundName(3, 4)).toBe('Semi-Final')
      expect(getRoundName(4, 4)).toBe('Final')
    })
  })

  describe('32-player bracket (5 rounds)', () => {
    it('names rounds correctly', () => {
      expect(getRoundName(1, 5)).toBe('Round of 32')
      expect(getRoundName(2, 5)).toBe('Round of 16')
      expect(getRoundName(3, 5)).toBe('Quarter-Final')
      expect(getRoundName(4, 5)).toBe('Semi-Final')
      expect(getRoundName(5, 5)).toBe('Final')
    })
  })

  describe('4-player bracket (2 rounds)', () => {
    it('names rounds correctly', () => {
      expect(getRoundName(1, 2)).toBe('Semi-Final')
      expect(getRoundName(2, 2)).toBe('Final')
    })
  })
})

// ============================================================================
// WINNER ADVANCEMENT
// ============================================================================

describe('getWinnerAdvancement', () => {
  it('odd match winners go to player1 slot', () => {
    const result = getWinnerAdvancement(1, 1)
    expect(result).toEqual({
      roundNumber: 2,
      matchNumber: 1,
      slot: 'player1'
    })
  })

  it('even match winners go to player2 slot', () => {
    const result = getWinnerAdvancement(2, 1)
    expect(result).toEqual({
      roundNumber: 2,
      matchNumber: 1,
      slot: 'player2'
    })
  })

  it('correctly calculates next match number', () => {
    // Match 1 -> R2 M1
    expect(getWinnerAdvancement(1, 1).matchNumber).toBe(1)
    // Match 2 -> R2 M1
    expect(getWinnerAdvancement(2, 1).matchNumber).toBe(1)
    // Match 3 -> R2 M2
    expect(getWinnerAdvancement(3, 1).matchNumber).toBe(2)
    // Match 4 -> R2 M2
    expect(getWinnerAdvancement(4, 1).matchNumber).toBe(2)
    // Match 5 -> R2 M3
    expect(getWinnerAdvancement(5, 1).matchNumber).toBe(3)
  })

  it('handles round 2 to round 3 correctly', () => {
    expect(getWinnerAdvancement(1, 2)).toEqual({
      roundNumber: 3,
      matchNumber: 1,
      slot: 'player1'
    })
    expect(getWinnerAdvancement(2, 2)).toEqual({
      roundNumber: 3,
      matchNumber: 1,
      slot: 'player2'
    })
  })

  it('handles semi-finals to final', () => {
    expect(getWinnerAdvancement(1, 2)).toEqual({
      roundNumber: 3,
      matchNumber: 1,
      slot: 'player1'
    })
  })
})

// ============================================================================
// SEEDING
// ============================================================================

describe('seedEntriesByDate', () => {
  it('sorts entries by entry date (earliest first)', () => {
    const entries: Entry[] = [
      { userId: '3', name: 'Third', enteredAt: new Date('2025-01-03') },
      { userId: '1', name: 'First', enteredAt: new Date('2025-01-01') },
      { userId: '2', name: 'Second', enteredAt: new Date('2025-01-02') }
    ]

    const seeded = seedEntriesByDate(entries)

    expect(seeded[0].name).toBe('First')
    expect(seeded[1].name).toBe('Second')
    expect(seeded[2].name).toBe('Third')
  })

  it('does not mutate original array', () => {
    const entries: Entry[] = [
      { userId: '2', name: 'Second', enteredAt: new Date('2025-01-02') },
      { userId: '1', name: 'First', enteredAt: new Date('2025-01-01') }
    ]

    seedEntriesByDate(entries)

    expect(entries[0].name).toBe('Second') // Original unchanged
  })

  it('handles same entry times', () => {
    const sameTime = new Date('2025-01-01')
    const entries: Entry[] = [
      { userId: '1', name: 'A', enteredAt: sameTime },
      { userId: '2', name: 'B', enteredAt: sameTime }
    ]

    const seeded = seedEntriesByDate(entries)
    expect(seeded).toHaveLength(2)
  })
})

describe('generateSeedPositions', () => {
  it('throws for non-power-of-2 bracket sizes', () => {
    expect(() => generateSeedPositions(3)).toThrow('Bracket size must be a power of 2')
    expect(() => generateSeedPositions(5)).toThrow('Bracket size must be a power of 2')
    expect(() => generateSeedPositions(6)).toThrow('Bracket size must be a power of 2')
  })

  it('generates correct 2-player bracket', () => {
    const positions = generateSeedPositions(2)
    expect(positions).toEqual([[1, 2]])
  })

  it('generates correct 4-player bracket', () => {
    const positions = generateSeedPositions(4)
    // Standard: 1v4, 2v3
    expect(positions).toEqual([[1, 4], [2, 3]])
  })

  it('generates correct 8-player bracket', () => {
    const positions = generateSeedPositions(8)
    // Standard seeding ensures 1 and 2 can only meet in final
    // 1v8, 4v5, 2v7, 3v6
    expect(positions).toEqual([
      [1, 8],
      [4, 5],
      [2, 7],
      [3, 6]
    ])
  })

  it('generates correct 16-player bracket', () => {
    const positions = generateSeedPositions(16)
    // Top seeds spread across bracket
    expect(positions).toHaveLength(8)
    // First match should be 1 vs 16
    expect(positions[0]).toEqual([1, 16])
    // Seed 1 and 2 should be on opposite halves
    const seed1Match = positions.findIndex(p => p.includes(1))
    const seed2Match = positions.findIndex(p => p.includes(2))
    expect(seed1Match < 4).toBe(true) // Top half
    expect(seed2Match >= 2 && seed2Match < 6).toBe(true) // Spread to allow meeting in final
  })

  it('ensures top seeds cannot meet until later rounds', () => {
    const positions = generateSeedPositions(8)

    // Find which matches seeds 1 and 2 are in
    const seed1MatchIndex = positions.findIndex(p => p.includes(1))
    const seed2MatchIndex = positions.findIndex(p => p.includes(2))

    // They should be in different halves of the bracket
    // In an 8-player bracket: matches 1-2 are top half, 3-4 are bottom half
    const seed1Half = seed1MatchIndex < 2 ? 'top' : 'bottom'
    const seed2Half = seed2MatchIndex < 2 ? 'top' : 'bottom'

    expect(seed1Half).not.toBe(seed2Half)
  })
})

// ============================================================================
// FIRST ROUND SLOT GENERATION
// ============================================================================

describe('generateFirstRoundSlots', () => {
  it('generates correct slots for 8 entries (no BYEs)', () => {
    const slots = generateFirstRoundSlots(8)

    expect(slots).toHaveLength(4)
    expect(slots.every(s => !s.isByeMatch)).toBe(true)
    expect(slots.every(s => s.player1Seed !== null && s.player2Seed !== null)).toBe(true)
  })

  it('generates correct slots for 5 entries (3 BYEs)', () => {
    const slots = generateFirstRoundSlots(5)

    expect(slots).toHaveLength(4)

    // Count BYE matches
    const byeMatches = slots.filter(s => s.isByeMatch)
    expect(byeMatches).toHaveLength(3)

    // BYEs should go to top seeds (6, 7, 8 don't exist)
    const normalMatches = slots.filter(s => !s.isByeMatch)
    expect(normalMatches).toHaveLength(1)
  })

  it('gives BYEs to top seeds', () => {
    const slots = generateFirstRoundSlots(6)

    // 6 entries in 8-slot bracket = 2 BYEs
    const byeSlots = slots.filter(s => s.isByeMatch)
    expect(byeSlots).toHaveLength(2)

    // Find which seeds have BYEs (opponent is null)
    const seedsWithByes: number[] = []
    for (const slot of byeSlots) {
      if (slot.player1Seed && !slot.player2Seed) {
        seedsWithByes.push(slot.player1Seed)
      } else if (slot.player2Seed && !slot.player1Seed) {
        seedsWithByes.push(slot.player2Seed)
      }
    }

    // Seeds 1 and 2 should have BYEs (playing seeds 7 and 8 who don't exist)
    expect(seedsWithByes.sort((a, b) => a - b)).toEqual([1, 2])
  })

  it('generates correct match numbers', () => {
    const slots = generateFirstRoundSlots(8)

    expect(slots.map(s => s.matchNumber)).toEqual([1, 2, 3, 4])
  })
})

// ============================================================================
// VALIDATION
// ============================================================================

describe('validateDrawGeneration', () => {
  it('returns valid for 2+ entries and no existing draw', () => {
    const result = validateDrawGeneration(2, false)
    expect(result.valid).toBe(true)
  })

  it('fails for less than 2 entries', () => {
    expect(validateDrawGeneration(0, false)).toEqual({
      valid: false,
      error: 'At least 2 entries required to generate draw'
    })

    expect(validateDrawGeneration(1, false)).toEqual({
      valid: false,
      error: 'At least 2 entries required to generate draw'
    })
  })

  it('fails if draw already generated', () => {
    const result = validateDrawGeneration(8, true)
    expect(result).toEqual({
      valid: false,
      error: 'Draw has already been generated'
    })
  })
})

describe('validateMatchResult', () => {
  const player1 = 'player-1-id'
  const player2 = 'player-2-id'

  it('validates successful result by participant', () => {
    const result = validateMatchResult('ready', player1, player1, player2, player1, false)
    expect(result.valid).toBe(true)
  })

  it('validates successful result by admin', () => {
    const result = validateMatchResult('ready', player1, player1, player2, 'admin-id', true)
    expect(result.valid).toBe(true)
  })

  it('fails for pending match', () => {
    const result = validateMatchResult('pending', player1, player1, player2, player1, false)
    expect(result.valid).toBe(false)
    expect(result.error).toBe('Match is not ready to be played')
  })

  it('fails for completed match', () => {
    const result = validateMatchResult('completed', player1, player1, player2, player1, false)
    expect(result.valid).toBe(false)
    expect(result.error).toBe('Match is not ready to be played')
  })

  it('fails for non-participant (non-admin)', () => {
    const result = validateMatchResult('ready', player1, player1, player2, 'other-user', false)
    expect(result.valid).toBe(false)
    expect(result.error).toBe('You are not a participant in this match')
  })

  it('allows admin to report any match', () => {
    const result = validateMatchResult('ready', player1, player1, player2, 'admin-id', true)
    expect(result.valid).toBe(true)
  })

  it('fails for invalid winner', () => {
    const result = validateMatchResult('ready', 'invalid-winner', player1, player2, player1, false)
    expect(result.valid).toBe(false)
    expect(result.error).toBe('Winner must be one of the match participants')
  })

  it('allows in_progress match to have result reported', () => {
    const result = validateMatchResult('in_progress', player1, player1, player2, player1, false)
    expect(result.valid).toBe(true)
  })
})

describe('isFinalMatch', () => {
  it('returns true for final round', () => {
    expect(isFinalMatch(3, 3)).toBe(true)
    expect(isFinalMatch(4, 4)).toBe(true)
    expect(isFinalMatch(1, 1)).toBe(true)
  })

  it('returns false for non-final rounds', () => {
    expect(isFinalMatch(1, 3)).toBe(false)
    expect(isFinalMatch(2, 3)).toBe(false)
    expect(isFinalMatch(3, 4)).toBe(false)
  })
})

// ============================================================================
// COMPETITION STATUS
// ============================================================================

describe('determineCompetitionStatus', () => {
  it('returns open when draw not generated', () => {
    expect(determineCompetitionStatus(false, 0, 7, false)).toBe('open')
    expect(determineCompetitionStatus(false, 0, 7, true)).toBe('open')
  })

  it('returns draw_made when draw generated but no matches completed', () => {
    expect(determineCompetitionStatus(true, 0, 7, true)).toBe('draw_made')
  })

  it('returns in_progress when some matches completed', () => {
    expect(determineCompetitionStatus(true, 1, 7, true)).toBe('in_progress')
    expect(determineCompetitionStatus(true, 5, 7, true)).toBe('in_progress')
    expect(determineCompetitionStatus(true, 6, 7, true)).toBe('in_progress')
  })

  it('returns completed when all matches completed', () => {
    expect(determineCompetitionStatus(true, 7, 7, true)).toBe('completed')
    expect(determineCompetitionStatus(true, 15, 15, true)).toBe('completed')
  })
})

// ============================================================================
// RESULT FORMATTING
// ============================================================================

describe('formatMatchResult', () => {
  it('formats BYE result', () => {
    const result = formatMatchResult('p1', 'p1', null, 'John Smith', 'N/A')
    expect(result).toBe('John Smith (Bye)')
  })

  it('formats normal result without notes', () => {
    const result = formatMatchResult('p1', 'p1', 'p2', 'John Smith', 'Jane Doe')
    expect(result).toBe('John Smith beat Jane Doe')
  })

  it('formats normal result with notes', () => {
    const result = formatMatchResult('p2', 'p1', 'p2', 'John Smith', 'Jane Doe', '3 & 2')
    expect(result).toBe('Jane Doe beat John Smith (3 & 2)')
  })

  it('handles various result notes', () => {
    expect(formatMatchResult('p1', 'p1', 'p2', 'A', 'B', '1 up')).toBe('A beat B (1 up)')
    expect(formatMatchResult('p1', 'p1', 'p2', 'A', 'B', '19th hole')).toBe('A beat B (19th hole)')
    expect(formatMatchResult('p1', 'p1', 'p2', 'A', 'B', 'Walkover')).toBe('A beat B (Walkover)')
  })
})

// ============================================================================
// REAL WORLD SCENARIOS
// ============================================================================

describe('Real World Scenarios', () => {
  describe('6-player competition', () => {
    it('generates correct bracket structure', () => {
      const config = generateBracketConfig(6)

      expect(config.bracketSize).toBe(8)
      expect(config.byesNeeded).toBe(2)
      expect(config.totalRounds).toBe(3)
      expect(config.matchesPerRound).toEqual([4, 2, 1])
    })

    it('gives BYEs to seeds 1 and 2', () => {
      const slots = generateFirstRoundSlots(6)
      const byeSlots = slots.filter(s => s.isByeMatch)

      // Find seeds with BYEs
      const seedsWithByes: number[] = []
      for (const slot of byeSlots) {
        if (slot.player1Seed !== null && slot.player2Seed === null) {
          seedsWithByes.push(slot.player1Seed)
        } else if (slot.player2Seed !== null && slot.player1Seed === null) {
          seedsWithByes.push(slot.player2Seed)
        }
      }

      expect(seedsWithByes.sort((a, b) => a - b)).toEqual([1, 2])
    })
  })

  describe('12-player competition', () => {
    it('generates correct bracket structure', () => {
      const config = generateBracketConfig(12)

      expect(config.bracketSize).toBe(16)
      expect(config.byesNeeded).toBe(4)
      expect(config.totalRounds).toBe(4)
    })

    it('gives BYEs to top 4 seeds', () => {
      const slots = generateFirstRoundSlots(12)
      const byeSlots = slots.filter(s => s.isByeMatch)

      expect(byeSlots).toHaveLength(4)
    })
  })

  describe('Perfect bracket (16 players)', () => {
    it('has no BYEs', () => {
      const config = generateBracketConfig(16)
      expect(config.byesNeeded).toBe(0)

      const slots = generateFirstRoundSlots(16)
      expect(slots.every(s => !s.isByeMatch)).toBe(true)
    })

    it('has 8 first round matches', () => {
      const slots = generateFirstRoundSlots(16)
      expect(slots).toHaveLength(8)
    })
  })

  describe('Winner advancement path', () => {
    it('traces path from round 1 to final (8-player)', () => {
      // Match 1 winner path
      let position = getWinnerAdvancement(1, 1)
      expect(position).toEqual({ roundNumber: 2, matchNumber: 1, slot: 'player1' })

      position = getWinnerAdvancement(1, 2)
      expect(position).toEqual({ roundNumber: 3, matchNumber: 1, slot: 'player1' })

      // Match 4 winner path
      position = getWinnerAdvancement(4, 1)
      expect(position).toEqual({ roundNumber: 2, matchNumber: 2, slot: 'player2' })

      position = getWinnerAdvancement(2, 2)
      expect(position).toEqual({ roundNumber: 3, matchNumber: 1, slot: 'player2' })
    })

    it('ensures seeds 1 and 2 can only meet in final if both win', () => {
      const positions = generateSeedPositions(8)

      // Find seed 1 and seed 2 starting positions
      const seed1Match = positions.findIndex(p => p.includes(1)) + 1 // Match number
      const seed2Match = positions.findIndex(p => p.includes(2)) + 1

      // Trace both paths
      let pos1 = getWinnerAdvancement(seed1Match, 1)
      let pos2 = getWinnerAdvancement(seed2Match, 1)

      // In round 2, they should be in different matches
      expect(pos1.matchNumber).not.toBe(pos2.matchNumber)

      // Advance to round 3 (final)
      pos1 = getWinnerAdvancement(pos1.matchNumber, 2)
      pos2 = getWinnerAdvancement(pos2.matchNumber, 2)

      // They should meet in the final
      expect(pos1.matchNumber).toBe(1) // Final
      expect(pos2.matchNumber).toBe(1) // Final
      expect(pos1.slot).not.toBe(pos2.slot) // Different slots
    })
  })
})

// ============================================================================
// EDGE CASES
// ============================================================================

describe('Edge Cases', () => {
  it('handles 2-player bracket (just a final)', () => {
    const config = generateBracketConfig(2)

    expect(config.bracketSize).toBe(2)
    expect(config.totalRounds).toBe(1)
    expect(config.byesNeeded).toBe(0)
    expect(config.matchesPerRound).toEqual([1])
  })

  it('handles 3-player bracket (1 BYE)', () => {
    const config = generateBracketConfig(3)

    expect(config.bracketSize).toBe(4)
    expect(config.totalRounds).toBe(2)
    expect(config.byesNeeded).toBe(1)
  })

  it('handles large bracket (64 players)', () => {
    const config = generateBracketConfig(64)

    expect(config.bracketSize).toBe(64)
    expect(config.totalRounds).toBe(6)
    expect(config.byesNeeded).toBe(0)
    expect(config.matchesPerRound).toEqual([32, 16, 8, 4, 2, 1])
  })

  it('handles near-power-of-2 entries (31 players)', () => {
    const config = generateBracketConfig(31)

    expect(config.bracketSize).toBe(32)
    expect(config.byesNeeded).toBe(1)
    expect(config.totalRounds).toBe(5)
  })
})
