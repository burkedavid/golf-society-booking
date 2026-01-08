import { describe, it, expect } from 'vitest'

/**
 * Match Result Tests
 *
 * Tests for match result submission and bracket advancement including:
 * - Result format validation
 * - Winner advancement
 * - Competition completion detection
 */

describe('Match Result Format Validation', () => {
  // Common match result formats: "3&2", "2&1", "1 up", "19th", "20th", etc.
  const matchResultPattern = /^(\d+\s*&\s*\d+|\d+\s*up|\d+th|walkover)$/i

  const validateResultFormat = (result: string): boolean => {
    return matchResultPattern.test(result.trim())
  }

  it('should accept "3&2" format', () => {
    expect(validateResultFormat('3&2')).toBe(true)
    expect(validateResultFormat('1&0')).toBe(true)
    expect(validateResultFormat('5&4')).toBe(true)
  })

  it('should accept "1 up" format', () => {
    expect(validateResultFormat('1 up')).toBe(true)
    expect(validateResultFormat('2 up')).toBe(true)
  })

  it('should accept extra holes format', () => {
    expect(validateResultFormat('19th')).toBe(true)
    expect(validateResultFormat('20th')).toBe(true)
    expect(validateResultFormat('21st')).toBe(false) // Not matching pattern
  })

  it('should accept walkover', () => {
    expect(validateResultFormat('walkover')).toBe(true)
    expect(validateResultFormat('Walkover')).toBe(true)
  })

  it('should reject invalid formats', () => {
    expect(validateResultFormat('won')).toBe(false)
    expect(validateResultFormat('3-2')).toBe(false)
    expect(validateResultFormat('')).toBe(false)
  })
})

describe('Match Result Authorization', () => {
  interface Match {
    player1Id: string | null
    player2Id: string | null
    winnerId: string | null
  }

  const canSubmitResult = (
    match: Match,
    userId: string,
    isAdmin: boolean
  ): { authorized: boolean; reason?: string } => {
    // Admin can submit any result
    if (isAdmin) return { authorized: true }

    // Match must have both players
    if (!match.player1Id || !match.player2Id) {
      return { authorized: false, reason: 'Match players not yet determined' }
    }

    // User must be a participant
    if (match.player1Id !== userId && match.player2Id !== userId) {
      return { authorized: false, reason: 'You are not a participant in this match' }
    }

    // Match must not already have a result
    if (match.winnerId) {
      return { authorized: false, reason: 'Match already has a result' }
    }

    return { authorized: true }
  }

  it('should allow admin to submit any result', () => {
    const match: Match = { player1Id: 'p1', player2Id: 'p2', winnerId: null }
    const result = canSubmitResult(match, 'admin', true)
    expect(result.authorized).toBe(true)
  })

  it('should allow participant to submit result', () => {
    const match: Match = { player1Id: 'p1', player2Id: 'p2', winnerId: null }
    const result = canSubmitResult(match, 'p1', false)
    expect(result.authorized).toBe(true)
  })

  it('should reject non-participant', () => {
    const match: Match = { player1Id: 'p1', player2Id: 'p2', winnerId: null }
    const result = canSubmitResult(match, 'other', false)
    expect(result.authorized).toBe(false)
  })

  it('should reject if match incomplete', () => {
    const match: Match = { player1Id: 'p1', player2Id: null, winnerId: null }
    const result = canSubmitResult(match, 'p1', false)
    expect(result.authorized).toBe(false)
  })

  it('should reject if already decided', () => {
    const match: Match = { player1Id: 'p1', player2Id: 'p2', winnerId: 'p1' }
    const result = canSubmitResult(match, 'p2', false)
    expect(result.authorized).toBe(false)
  })
})

describe('Winner Advancement', () => {
  interface Match {
    id: string
    roundNumber: number
    matchNumber: number
    winnerId: string | null
    nextMatchId: string | null
  }

  const getNextMatchSlot = (matchNumber: number): 'player1' | 'player2' => {
    // Odd match numbers -> player1, even -> player2
    return matchNumber % 2 === 1 ? 'player1' : 'player2'
  }

  it('should place winner of match 1 in player1 slot', () => {
    expect(getNextMatchSlot(1)).toBe('player1')
  })

  it('should place winner of match 2 in player2 slot', () => {
    expect(getNextMatchSlot(2)).toBe('player2')
  })

  it('should alternate correctly', () => {
    expect(getNextMatchSlot(3)).toBe('player1')
    expect(getNextMatchSlot(4)).toBe('player2')
    expect(getNextMatchSlot(5)).toBe('player1')
    expect(getNextMatchSlot(6)).toBe('player2')
  })
})

describe('Competition Completion Detection', () => {
  interface Match {
    roundNumber: number
    winnerId: string | null
  }

  const isCompetitionComplete = (
    matches: Match[],
    totalRounds: number
  ): boolean => {
    // Find the final match
    const finalMatch = matches.find(m => m.roundNumber === totalRounds)
    return finalMatch?.winnerId != null
  }

  it('should detect incomplete competition', () => {
    const matches: Match[] = [
      { roundNumber: 1, winnerId: 'p1' },
      { roundNumber: 1, winnerId: 'p2' },
      { roundNumber: 2, winnerId: null }, // Final not decided
    ]
    expect(isCompetitionComplete(matches, 2)).toBe(false)
  })

  it('should detect complete competition', () => {
    const matches: Match[] = [
      { roundNumber: 1, winnerId: 'p1' },
      { roundNumber: 1, winnerId: 'p2' },
      { roundNumber: 2, winnerId: 'p1' }, // Final decided
    ]
    expect(isCompetitionComplete(matches, 2)).toBe(true)
  })
})

describe('BYE Handling', () => {
  const isBYE = (playerId: string | null): boolean => {
    return playerId === 'BYE' || playerId === null
  }

  const shouldAutoAdvance = (
    player1Id: string | null,
    player2Id: string | null
  ): { autoAdvance: boolean; winnerId?: string } => {
    const p1IsBye = isBYE(player1Id)
    const p2IsBye = isBYE(player2Id)

    if (p1IsBye && !p2IsBye && player2Id) {
      return { autoAdvance: true, winnerId: player2Id }
    }
    if (p2IsBye && !p1IsBye && player1Id) {
      return { autoAdvance: true, winnerId: player1Id }
    }

    return { autoAdvance: false }
  }

  it('should auto-advance when opponent is BYE', () => {
    const result = shouldAutoAdvance('player-1', 'BYE')
    expect(result.autoAdvance).toBe(true)
    expect(result.winnerId).toBe('player-1')
  })

  it('should auto-advance when opponent is null (BYE)', () => {
    const result = shouldAutoAdvance('player-1', null)
    expect(result.autoAdvance).toBe(true)
    expect(result.winnerId).toBe('player-1')
  })

  it('should not auto-advance with two real players', () => {
    const result = shouldAutoAdvance('player-1', 'player-2')
    expect(result.autoAdvance).toBe(false)
  })

  it('should handle both BYEs', () => {
    const result = shouldAutoAdvance('BYE', 'BYE')
    expect(result.autoAdvance).toBe(false)
  })
})

describe('Winner Display', () => {
  interface Player {
    id: string
    name: string
  }

  const getWinnerName = (
    winnerId: string | null,
    player1: Player | null,
    player2: Player | null,
    guestName: string | null
  ): string => {
    if (!winnerId) return 'TBD'

    if (player1?.id === winnerId) return player1.name
    if (player2?.id === winnerId) return player2.name
    if (guestName) return guestName

    return 'Unknown'
  }

  it('should return player1 name', () => {
    const result = getWinnerName(
      'p1',
      { id: 'p1', name: 'John Smith' },
      { id: 'p2', name: 'Mike Jones' },
      null
    )
    expect(result).toBe('John Smith')
  })

  it('should return player2 name', () => {
    const result = getWinnerName(
      'p2',
      { id: 'p1', name: 'John Smith' },
      { id: 'p2', name: 'Mike Jones' },
      null
    )
    expect(result).toBe('Mike Jones')
  })

  it('should return TBD when no winner', () => {
    const result = getWinnerName(null, null, null, null)
    expect(result).toBe('TBD')
  })
})
