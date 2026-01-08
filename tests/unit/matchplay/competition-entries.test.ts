import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'

/**
 * Competition Entry Tests
 *
 * Tests for matchplay competition entry logic including:
 * - Entry validation and deadlines
 * - Max entries enforcement
 * - Withdrawal rules
 * - Duplicate prevention
 */

describe('Competition Entry Validation', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-01-15T12:00:00.000Z'))
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  interface Competition {
    id: string
    status: 'open' | 'draw_made' | 'in_progress' | 'completed' | 'cancelled'
    entryDeadline: Date | null
    maxEntries: number | null
    currentEntries: number
  }

  interface EntryValidation {
    canEnter: boolean
    reason?: string
  }

  const validateEntry = (
    competition: Competition,
    userId: string,
    existingEntries: string[]
  ): EntryValidation => {
    // Check competition status
    if (competition.status !== 'open') {
      return { canEnter: false, reason: 'Competition is not accepting entries' }
    }

    // Check deadline
    if (competition.entryDeadline && new Date() > competition.entryDeadline) {
      return { canEnter: false, reason: 'Entry deadline has passed' }
    }

    // Check max entries
    if (competition.maxEntries && competition.currentEntries >= competition.maxEntries) {
      return { canEnter: false, reason: 'Competition is full' }
    }

    // Check duplicate entry
    if (existingEntries.includes(userId)) {
      return { canEnter: false, reason: 'You have already entered this competition' }
    }

    return { canEnter: true }
  }

  describe('Competition status checks', () => {
    it('should allow entry when competition is open', () => {
      const competition: Competition = {
        id: 'comp-1',
        status: 'open',
        entryDeadline: new Date('2026-01-20'),
        maxEntries: 32,
        currentEntries: 10
      }
      const result = validateEntry(competition, 'user-1', [])
      expect(result.canEnter).toBe(true)
    })

    it('should reject entry when draw is made', () => {
      const competition: Competition = {
        id: 'comp-1',
        status: 'draw_made',
        entryDeadline: null,
        maxEntries: null,
        currentEntries: 16
      }
      const result = validateEntry(competition, 'user-1', [])
      expect(result.canEnter).toBe(false)
      expect(result.reason).toBe('Competition is not accepting entries')
    })

    it('should reject entry when in progress', () => {
      const competition: Competition = {
        id: 'comp-1',
        status: 'in_progress',
        entryDeadline: null,
        maxEntries: null,
        currentEntries: 16
      }
      const result = validateEntry(competition, 'user-1', [])
      expect(result.canEnter).toBe(false)
    })

    it('should reject entry when completed', () => {
      const competition: Competition = {
        id: 'comp-1',
        status: 'completed',
        entryDeadline: null,
        maxEntries: null,
        currentEntries: 16
      }
      const result = validateEntry(competition, 'user-1', [])
      expect(result.canEnter).toBe(false)
    })

    it('should reject entry when cancelled', () => {
      const competition: Competition = {
        id: 'comp-1',
        status: 'cancelled',
        entryDeadline: null,
        maxEntries: null,
        currentEntries: 0
      }
      const result = validateEntry(competition, 'user-1', [])
      expect(result.canEnter).toBe(false)
    })
  })

  describe('Deadline enforcement', () => {
    it('should allow entry before deadline', () => {
      const competition: Competition = {
        id: 'comp-1',
        status: 'open',
        entryDeadline: new Date('2026-01-20T12:00:00.000Z'),
        maxEntries: null,
        currentEntries: 0
      }
      const result = validateEntry(competition, 'user-1', [])
      expect(result.canEnter).toBe(true)
    })

    it('should reject entry after deadline', () => {
      const competition: Competition = {
        id: 'comp-1',
        status: 'open',
        entryDeadline: new Date('2026-01-10T12:00:00.000Z'),
        maxEntries: null,
        currentEntries: 0
      }
      const result = validateEntry(competition, 'user-1', [])
      expect(result.canEnter).toBe(false)
      expect(result.reason).toBe('Entry deadline has passed')
    })

    it('should allow entry when no deadline set', () => {
      const competition: Competition = {
        id: 'comp-1',
        status: 'open',
        entryDeadline: null,
        maxEntries: null,
        currentEntries: 0
      }
      const result = validateEntry(competition, 'user-1', [])
      expect(result.canEnter).toBe(true)
    })
  })

  describe('Max entries enforcement', () => {
    it('should allow entry when under limit', () => {
      const competition: Competition = {
        id: 'comp-1',
        status: 'open',
        entryDeadline: null,
        maxEntries: 32,
        currentEntries: 31
      }
      const result = validateEntry(competition, 'user-1', [])
      expect(result.canEnter).toBe(true)
    })

    it('should reject entry when at limit', () => {
      const competition: Competition = {
        id: 'comp-1',
        status: 'open',
        entryDeadline: null,
        maxEntries: 32,
        currentEntries: 32
      }
      const result = validateEntry(competition, 'user-1', [])
      expect(result.canEnter).toBe(false)
      expect(result.reason).toBe('Competition is full')
    })

    it('should allow entry when no limit set', () => {
      const competition: Competition = {
        id: 'comp-1',
        status: 'open',
        entryDeadline: null,
        maxEntries: null,
        currentEntries: 100
      }
      const result = validateEntry(competition, 'user-1', [])
      expect(result.canEnter).toBe(true)
    })
  })

  describe('Duplicate prevention', () => {
    it('should allow first entry', () => {
      const competition: Competition = {
        id: 'comp-1',
        status: 'open',
        entryDeadline: null,
        maxEntries: null,
        currentEntries: 5
      }
      const result = validateEntry(competition, 'user-1', ['user-2', 'user-3'])
      expect(result.canEnter).toBe(true)
    })

    it('should reject duplicate entry', () => {
      const competition: Competition = {
        id: 'comp-1',
        status: 'open',
        entryDeadline: null,
        maxEntries: null,
        currentEntries: 5
      }
      const result = validateEntry(competition, 'user-1', ['user-1', 'user-2'])
      expect(result.canEnter).toBe(false)
      expect(result.reason).toBe('You have already entered this competition')
    })
  })
})

describe('Competition Withdrawal', () => {
  interface WithdrawalValidation {
    canWithdraw: boolean
    reason?: string
  }

  const validateWithdrawal = (
    competitionStatus: string,
    hasEntry: boolean
  ): WithdrawalValidation => {
    if (!hasEntry) {
      return { canWithdraw: false, reason: 'You have not entered this competition' }
    }

    if (competitionStatus !== 'open') {
      return { canWithdraw: false, reason: 'Cannot withdraw after draw has been made' }
    }

    return { canWithdraw: true }
  }

  it('should allow withdrawal when open', () => {
    const result = validateWithdrawal('open', true)
    expect(result.canWithdraw).toBe(true)
  })

  it('should reject withdrawal after draw', () => {
    const result = validateWithdrawal('draw_made', true)
    expect(result.canWithdraw).toBe(false)
    expect(result.reason).toBe('Cannot withdraw after draw has been made')
  })

  it('should reject withdrawal when not entered', () => {
    const result = validateWithdrawal('open', false)
    expect(result.canWithdraw).toBe(false)
    expect(result.reason).toBe('You have not entered this competition')
  })

  it('should reject withdrawal when in progress', () => {
    const result = validateWithdrawal('in_progress', true)
    expect(result.canWithdraw).toBe(false)
  })
})

describe('Admin Entry Management', () => {
  const canAdminModifyEntries = (competitionStatus: string): boolean => {
    // Admin can add/remove entries only before draw is made
    return competitionStatus === 'open'
  }

  it('should allow admin to modify when open', () => {
    expect(canAdminModifyEntries('open')).toBe(true)
  })

  it('should prevent admin from modifying after draw', () => {
    expect(canAdminModifyEntries('draw_made')).toBe(false)
    expect(canAdminModifyEntries('in_progress')).toBe(false)
    expect(canAdminModifyEntries('completed')).toBe(false)
  })
})

describe('Entry Seeding', () => {
  interface Entry {
    id: string
    userId: string
    enteredAt: Date
  }

  const calculateSeeding = (entries: Entry[]): Entry[] => {
    // Sort by entry date (first entry = seed 1)
    return [...entries].sort((a, b) =>
      a.enteredAt.getTime() - b.enteredAt.getTime()
    )
  }

  it('should seed by entry date', () => {
    const entries: Entry[] = [
      { id: '1', userId: 'user-a', enteredAt: new Date('2026-01-10') },
      { id: '2', userId: 'user-b', enteredAt: new Date('2026-01-05') },
      { id: '3', userId: 'user-c', enteredAt: new Date('2026-01-08') },
    ]

    const seeded = calculateSeeding(entries)
    expect(seeded[0].userId).toBe('user-b') // First to enter = seed 1
    expect(seeded[1].userId).toBe('user-c')
    expect(seeded[2].userId).toBe('user-a')
  })
})

describe('Entry Count Display', () => {
  const formatEntryCount = (current: number, max: number | null): string => {
    if (max === null) return `${current} entries`
    return `${current}/${max} entries`
  }

  it('should format with max', () => {
    expect(formatEntryCount(16, 32)).toBe('16/32 entries')
  })

  it('should format without max', () => {
    expect(formatEntryCount(25, null)).toBe('25 entries')
  })

  it('should handle zero entries', () => {
    expect(formatEntryCount(0, 32)).toBe('0/32 entries')
  })
})
