import { describe, it, expect } from 'vitest'
import { summariseCasualRounds, type CasualUsageRow } from '@/lib/casual-usage'

function row(overrides: Partial<CasualUsageRow> = {}): CasualUsageRow {
  return {
    format: 'stableford',
    allowance: 100,
    status: 'completed',
    courseName: 'Bearsden Golf Club',
    playedAt: '2026-08-01T10:00:00.000Z',
    playerCount: 2,
    createdById: 'u1',
    createdByName: 'David Burke',
    createdByMemberNumber: 'IGS032',
    ...overrides,
  }
}

describe('summariseCasualRounds', () => {
  it('an empty library reports zeroes, not NaN', () => {
    const s = summariseCasualRounds([], 63)
    expect(s.totals).toMatchObject({
      rounds: 0,
      completed: 0,
      inProgress: 0,
      members: 0,
      totalMembers: 63,
      adoptionPercent: 0,
      completionPercent: 0,
    })
    expect(s.monthly).toEqual([])
    expect(s.perMember).toEqual([])
    expect(s.topCourses).toEqual([])
  })

  it('counts totals, adoption and completion', () => {
    const s = summariseCasualRounds(
      [
        row({ createdById: 'u1', status: 'completed' }),
        row({ createdById: 'u1', status: 'in_progress' }),
        row({ createdById: 'u2', createdByName: 'Ann Bell', status: 'completed' }),
      ],
      10
    )
    expect(s.totals.rounds).toBe(3)
    expect(s.totals.completed).toBe(2)
    expect(s.totals.inProgress).toBe(1)
    expect(s.totals.members).toBe(2) // distinct creators
    expect(s.totals.adoptionPercent).toBe(20) // 2 of 10 members
    expect(s.totals.completionPercent).toBe(66.7) // 2 of 3, 1dp
  })

  it('breaks down by format, most used first', () => {
    const s = summariseCasualRounds(
      [
        row({ format: 'strokeplay' }),
        row({ format: 'strokeplay' }),
        row({ format: 'stableford' }),
        row({ format: 'fourball_matchplay' }),
      ],
      5
    )
    expect(s.byFormat[0]).toMatchObject({ format: 'strokeplay', count: 2 })
    expect(s.byFormat.map(f => f.format)).toEqual([
      'strokeplay',
      'fourball_matchplay',
      'stableford',
    ])
    // Labels are the generic format name - allowance varies per round
    expect(s.byFormat.find(f => f.format === 'strokeplay')!.label).toBe('Strokeplay')
    expect(s.byFormat.find(f => f.format === 'stableford')!.label).toBe('Stableford')
  })

  it('breaks down by allowance so 85% uptake is visible', () => {
    const s = summariseCasualRounds(
      [
        row({ allowance: 85 }),
        row({ allowance: 85 }),
        row({ allowance: 100 }),
        row({ allowance: 95 }),
      ],
      5
    )
    expect(s.byAllowance).toEqual([
      { allowance: 100, count: 1 },
      { allowance: 95, count: 1 },
      { allowance: 85, count: 2 },
    ])
  })

  it('splits solo from group rounds', () => {
    const s = summariseCasualRounds(
      [row({ playerCount: 1 }), row({ playerCount: 1 }), row({ playerCount: 4 })],
      5
    )
    expect(s.soloVsGroup).toEqual({ solo: 2, group: 1 })
  })

  it('fills gaps in the monthly trend so a quiet month reads as zero', () => {
    const s = summariseCasualRounds(
      [
        row({ playedAt: '2026-05-04T10:00:00.000Z' }),
        row({ playedAt: '2026-07-02T10:00:00.000Z' }),
        row({ playedAt: '2026-07-20T10:00:00.000Z' }),
      ],
      5
    )
    expect(s.monthly.map(m => [m.month, m.rounds])).toEqual([
      ['2026-05', 1],
      ['2026-06', 0], // nobody played - still charted
      ['2026-07', 2],
    ])
    expect(s.monthly[0].label).toBe('May 26')
  })

  it('charts a single month even when the first round is later in the day than the last', () => {
    // Regression: normalising with setDate(1) kept the clock time, so
    // cursor (23:00) > end (10:00) and the whole chart came back empty
    const s = summariseCasualRounds(
      [
        row({ playedAt: '2026-08-04T23:00:00.000Z' }),
        row({ playedAt: '2026-08-10T10:00:00.000Z' }),
      ],
      5
    )
    expect(s.monthly).toEqual([{ month: '2026-08', label: 'Aug 26', rounds: 2 }])
  })

  it('accepts Date objects as Prisma returns them, not just ISO strings', () => {
    const s = summariseCasualRounds(
      [
        row({ playedAt: new Date('2026-08-04T23:00:00.000Z') }),
        row({ playedAt: new Date('2026-08-10T10:00:00.000Z') }),
      ],
      5
    )
    expect(s.monthly).toEqual([{ month: '2026-08', label: 'Aug 26', rounds: 2 }])
    expect(s.perMember[0].lastPlayed).toBe('2026-08-10T10:00:00.000Z')
  })

  it('ranks the top courses and caps the list at 5', () => {
    const s = summariseCasualRounds(
      [
        ...Array.from({ length: 3 }, () => row({ courseName: 'Bearsden' })),
        ...Array.from({ length: 2 }, () => row({ courseName: 'Cowglen' })),
        row({ courseName: 'Troon' }),
        row({ courseName: 'Prestwick' }),
        row({ courseName: 'Turnberry' }),
        row({ courseName: 'Gleneagles' }),
      ],
      5
    )
    expect(s.topCourses).toHaveLength(5)
    expect(s.topCourses[0]).toEqual({ courseName: 'Bearsden', count: 3 })
    expect(s.topCourses[1]).toEqual({ courseName: 'Cowglen', count: 2 })
    // Equal counts fall back to A-Z so the order is stable between loads
    expect(s.topCourses.slice(2).map(c => c.courseName)).toEqual([
      'Gleneagles',
      'Prestwick',
      'Troon',
    ])
  })

  it('per-member activity counts rounds and the latest date, busiest first', () => {
    const s = summariseCasualRounds(
      [
        row({ createdById: 'u1', createdByName: 'David Burke', playedAt: '2026-08-01T10:00:00.000Z', status: 'completed' }),
        row({ createdById: 'u1', createdByName: 'David Burke', playedAt: '2026-08-09T10:00:00.000Z', status: 'in_progress' }),
        row({ createdById: 'u2', createdByName: 'Ann Bell', memberNumber: 'IGS100', playedAt: '2026-07-01T10:00:00.000Z' } as Partial<CasualUsageRow>),
      ],
      5
    )
    expect(s.perMember[0]).toMatchObject({
      userId: 'u1',
      name: 'David Burke',
      rounds: 2,
      completed: 1,
    })
    expect(s.perMember[0].lastPlayed).toBe('2026-08-09T10:00:00.000Z') // latest, not first seen
    expect(s.perMember[1]).toMatchObject({ userId: 'u2', rounds: 1 })
  })

  it('carries no scores, results or opponents anywhere in the summary', () => {
    // Privacy guard: the summary shape must stay metadata-only
    const s = summariseCasualRounds([row(), row({ createdById: 'u2' })], 5)
    const serialised = JSON.stringify(s)
    for (const leak of ['players', 'grossScores', 'resultSummary', 'handicap', 'points', 'net']) {
      expect(serialised.toLowerCase(), `summary must not expose ${leak}`).not.toContain(leak.toLowerCase())
    }
  })
})
