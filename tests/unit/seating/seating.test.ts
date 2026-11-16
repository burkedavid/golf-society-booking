import { describe, it, expect } from 'vitest'
import {
  remapGuestKeys,
  insertSeatsAfter,
  moveWholeParty,
  MAX_SEATS,
  autoArrange,
  placeUnseated,
  moveOrSwap,
  sanitizeAssignments,
  freeRuns,
  seatPositions,
  surnameSortKey,
  memberKey,
  guestKey,
  bookingIdFromKey,
  type SeatingTable,
  type Party,
  type Assignments,
} from '@/lib/seating'

const table = (id: string, seats: number, shape: 'round' | 'rect' = 'round'): SeatingTable => ({ id, name: id, shape, seats })
const party = (bookingId: string, guests: number): Party => ({
  bookingId,
  keys: [memberKey(bookingId), ...Array.from({ length: guests }, (_, i) => guestKey(bookingId, i))],
})
const seatsOf = (a: Assignments, p: Party) => p.keys.map(k => a[k])

/** True when every person in the party sits at one table in consecutive (circular) seats. */
function sitsTogether(a: Assignments, p: Party, tables: SeatingTable[]): boolean {
  const refs = seatsOf(a, p)
  if (refs.some(r => !r)) return false
  const tableId = refs[0].tableId
  if (refs.some(r => r.tableId !== tableId)) return false
  const size = tables.find(t => t.id === tableId)!.seats
  const seats = refs.map(r => r.seat)
  // circular: some rotation of the sorted seats is a consecutive run
  const set = new Set(seats)
  return seats.some(start => Array.from({ length: seats.length }, (_, j) => (start + j) % size).every(s => set.has(s)))
}

describe('person keys', () => {
  it('round-trips the booking id, including ids containing colons', () => {
    expect(bookingIdFromKey(memberKey('abc'))).toBe('abc')
    expect(bookingIdFromKey(guestKey('a:b', 3))).toBe('a:b')
  })
})

describe('freeRuns', () => {
  it('treats an empty table as one full run', () => {
    expect(freeRuns([null, null, null])).toEqual([{ start: 0, length: 3 }])
  })
  it('joins a run that wraps past the last seat', () => {
    // seats 4,0 free around a taken block 1..3
    expect(freeRuns([null, 'a', 'b', 'c', null])).toEqual([{ start: 4, length: 2 }])
  })
  it('returns nothing for a full table', () => {
    expect(freeRuns(['a', 'b'])).toEqual([])
  })
})

describe('autoArrange', () => {
  it('seats every party together with members beside their guests', () => {
    const tables = [table('t1', 10), table('t2', 10, 'rect')]
    const parties = [party('b1', 3), party('b2', 1), party('b3', 0), party('b4', 4), party('b5', 2)]
    const { assignments, unseated, splitParties } = autoArrange(tables, parties)
    expect(unseated).toEqual([])
    expect(splitParties).toEqual([])
    for (const p of parties) expect(sitsTogether(assignments, p, tables)).toBe(true)
  })

  it('never double-books a seat', () => {
    const tables = [table('t1', 8), table('t2', 8)]
    const parties = Array.from({ length: 7 }, (_, i) => party(`b${i}`, i % 3))
    const { assignments } = autoArrange(tables, parties)
    const seatIds = Object.values(assignments).map(r => `${r.tableId}#${r.seat}`)
    expect(new Set(seatIds).size).toBe(seatIds.length)
  })

  it('fills tables evenly rather than packing the first table', () => {
    const tables = [table('t1', 10), table('t2', 10)]
    const parties = [party('a', 1), party('b', 1), party('c', 1), party('d', 1)] // 8 people
    const { assignments } = autoArrange(tables, parties)
    const perTable = (id: string) => Object.values(assignments).filter(r => r.tableId === id).length
    expect(perTable('t1')).toBe(4)
    expect(perTable('t2')).toBe(4)
  })

  it('keeps pinned people exactly where they are and seats their party beside them', () => {
    const tables = [table('top', 8), table('t2', 8)]
    const captain = party('cap', 2)
    const fixed: Assignments = { [memberKey('cap')]: { tableId: 'top', seat: 4 } }
    const { assignments } = autoArrange(tables, [party('x', 3), captain], fixed)
    expect(assignments[memberKey('cap')]).toEqual({ tableId: 'top', seat: 4 })
    const guestSeats = [guestKey('cap', 0), guestKey('cap', 1)].map(k => assignments[k])
    for (const g of guestSeats) {
      expect(g.tableId).toBe('top')
      expect([3, 5]).toContain(g.seat)
    }
  })

  it('reports people it could not seat when there are not enough seats', () => {
    const tables = [table('t1', 4)]
    const { assignments, unseated } = autoArrange(tables, [party('a', 2), party('b', 2)]) // 6 people, 4 seats
    expect(Object.keys(assignments)).toHaveLength(4)
    expect(unseated).toHaveLength(2)
  })

  it('splits a party only when no table has room for it, and says so', () => {
    const tables = [table('t1', 4), table('t2', 4)]
    const big = party('big', 5) // 6 people, no table has 6 seats
    const { assignments, unseated, splitParties } = autoArrange(tables, [big])
    expect(unseated).toEqual([])
    expect(splitParties).toEqual(['big'])
    expect(Object.keys(assignments)).toHaveLength(6)
  })
})

describe('placeUnseated', () => {
  it('seats a late booking without moving anyone already seated', () => {
    const tables = [table('t1', 6), table('t2', 6)]
    const first = autoArrange(tables, [party('a', 2), party('b', 2)])
    const before = { ...first.assignments }
    const late = party('late', 1)
    const { assignments, unseated } = placeUnseated(tables, [party('a', 2), party('b', 2), late], first.assignments)
    for (const [k, ref] of Object.entries(before)) expect(assignments[k]).toEqual(ref)
    expect(unseated).toEqual([])
    expect(sitsTogether(assignments, late, tables)).toBe(true)
  })
})

describe('moveOrSwap', () => {
  const base: Assignments = { a: { tableId: 't', seat: 0 }, b: { tableId: 't', seat: 1 } }
  it('moves onto an empty seat', () => {
    expect(moveOrSwap(base, 'a', { tableId: 't', seat: 5 }).a).toEqual({ tableId: 't', seat: 5 })
  })
  it('swaps two seated people', () => {
    const next = moveOrSwap(base, 'a', { tableId: 't', seat: 1 })
    expect(next.a).toEqual({ tableId: 't', seat: 1 })
    expect(next.b).toEqual({ tableId: 't', seat: 0 })
  })
  it('an unseated person taking an occupied seat sends the occupant to the tray', () => {
    const next = moveOrSwap(base, 'c', { tableId: 't', seat: 0 })
    expect(next.c).toEqual({ tableId: 't', seat: 0 })
    expect(next.a).toBeUndefined()
  })
  it('unseats with a null target', () => {
    expect(moveOrSwap(base, 'a', null).a).toBeUndefined()
  })
})

describe('sanitizeAssignments', () => {
  it('drops cancelled people, removed tables, out-of-range seats and duplicates', () => {
    const tables = [table('t', 4)]
    const dirty: Assignments = {
      keep: { tableId: 't', seat: 0 },
      cancelled: { tableId: 't', seat: 1 },
      goneTable: { tableId: 'x', seat: 0 },
      tooFar: { tableId: 't', seat: 9 },
      dup: { tableId: 't', seat: 0 },
    }
    const clean = sanitizeAssignments(tables, dirty, new Set(['keep', 'goneTable', 'tooFar', 'dup']))
    expect(clean).toEqual({ keep: { tableId: 't', seat: 0 } })
  })
})

describe('seatPositions', () => {
  it('places rectangle seats along the top then back along the bottom', () => {
    const pos = seatPositions('rect', 6)
    expect(pos).toHaveLength(6)
    expect(pos.slice(0, 3).every(p => p.y < 0.5)).toBe(true)
    expect(pos.slice(3).every(p => p.y > 0.5)).toBe(true)
    // bottom side runs right to left so seat 2 (top right) and seat 3 (bottom right) are neighbours
    expect(pos[3].x).toBeGreaterThan(pos[5].x)
  })
  it('places round seats inside the box', () => {
    for (const p of seatPositions('round', 12)) {
      expect(p.x).toBeGreaterThanOrEqual(0)
      expect(p.x).toBeLessThanOrEqual(1)
    }
  })
})

describe('surnameSortKey', () => {
  it('sorts by surname first', () => {
    const names = ['Mary Walsh', 'John Burke', 'Seamus O\'Neill']
    expect([...names].sort((a, b) => surnameSortKey(a).localeCompare(surnameSortKey(b)))).toEqual(['John Burke', 'Seamus O\'Neill', 'Mary Walsh'])
  })
})


describe('guest list changes after the plan is made', () => {
  const t = (id: string, seats: number) => ({ id, name: id, shape: 'round' as const, seats })

  it('a new guest whose host table is full waits for the admin instead of sitting elsewhere', () => {
    const tables = [t('A', 2), t('B', 4)]
    const parties = [
      { bookingId: 'h', keys: [memberKey('h'), guestKey('h', 0)] },
      { bookingId: 'x', keys: [memberKey('x')] },
    ]
    // Host and another member fill table A; then the host adds a guest
    const current = { [memberKey('h')]: { tableId: 'A', seat: 0 }, [memberKey('x')]: { tableId: 'A', seat: 1 } }
    const result = placeUnseated(tables, parties, current)
    expect(result.assignments[guestKey('h', 0)]).toBeUndefined()
    expect(result.waitingForHost).toEqual([{ bookingId: 'h', tableId: 'A', keys: [guestKey('h', 0)] }])
    expect(result.assignments[memberKey('x')]).toEqual({ tableId: 'A', seat: 1 })
  })

  it('"add a seat" puts the guest right beside the host and keeps everyone\'s neighbours', () => {
    const tables = [t('A', 3)]
    const a = {
      [memberKey('h')]: { tableId: 'A', seat: 0 },
      [memberKey('x')]: { tableId: 'A', seat: 1 },
      [memberKey('y')]: { tableId: 'A', seat: 2 },
    }
    const next = insertSeatsAfter(tables, a, 'A', 0, 1)!
    expect(next.tables[0].seats).toBe(4)
    expect(next.newSeats).toEqual([1])
    expect(next.assignments[memberKey('h')]).toEqual({ tableId: 'A', seat: 0 })
    expect(next.assignments[memberKey('x')]).toEqual({ tableId: 'A', seat: 2 })
    expect(next.assignments[memberKey('y')]).toEqual({ tableId: 'A', seat: 3 })
  })

  it('"add a seat" refuses to go past the maximum table size', () => {
    expect(insertSeatsAfter([t('A', MAX_SEATS)], {}, 'A', 0, 1)).toBeNull()
  })

  it('"move the group" seats host and guests together at a table with room, nobody else moves', () => {
    const tables = [t('A', 2), t('B', 4)]
    const party = { bookingId: 'h', keys: [memberKey('h'), guestKey('h', 0)] }
    const a = { [memberKey('h')]: { tableId: 'A', seat: 0 }, [memberKey('x')]: { tableId: 'A', seat: 1 }, [memberKey('z')]: { tableId: 'B', seat: 0 } }
    const next = moveWholeParty(tables, party, a)!
    expect(next[memberKey('h')].tableId).toBe('B')
    expect(next[guestKey('h', 0)].tableId).toBe('B')
    expect(next[memberKey('x')]).toEqual({ tableId: 'A', seat: 1 })
    expect(next[memberKey('z')]).toEqual({ tableId: 'B', seat: 0 })
  })

  it('"move the group" returns null when no table can take them all together', () => {
    const tables = [t('A', 2)]
    const party = { bookingId: 'h', keys: [memberKey('h'), guestKey('h', 0), guestKey('h', 1)] }
    expect(moveWholeParty(tables, party, { [memberKey('h')]: { tableId: 'A', seat: 0 } })).toBeNull()
  })

  it('a new guest with room beside the host sits beside them, not split', () => {
    const tables = [t('A', 4)]
    const parties = [{ bookingId: 'h', keys: [memberKey('h'), guestKey('h', 0)] }]
    const result = placeUnseated(tables, parties, { [memberKey('h')]: { tableId: 'A', seat: 0 } })
    expect(result.splitParties).toEqual([])
    expect([1, 3]).toContain(result.assignments[guestKey('h', 0)].seat)
  })

  it('removing a guest frees their seat and keeps the others (and pins) with the right people', () => {
    const a = {
      [memberKey('h')]: { tableId: 'A', seat: 0 },
      [guestKey('h', 0)]: { tableId: 'A', seat: 1 }, // Ann
      [guestKey('h', 1)]: { tableId: 'A', seat: 2 }, // Bob
      [memberKey('o')]: { tableId: 'A', seat: 3 },
    }
    const pinned = [guestKey('h', 1)] // Bob is pinned
    const r = remapGuestKeys(a, pinned, 'h', ['Ann', 'Bob'], ['Bob'])
    expect(r.changed).toBe(true)
    expect(r.assignments[guestKey('h', 0)]).toEqual({ tableId: 'A', seat: 2 }) // Bob keeps his seat
    expect(r.assignments[guestKey('h', 1)]).toBeUndefined()
    expect(r.pinned).toEqual([guestKey('h', 0)])
    expect(r.assignments[memberKey('o')]).toEqual({ tableId: 'A', seat: 3 })
    expect(r.assignments[memberKey('h')]).toEqual({ tableId: 'A', seat: 0 })
  })

  it('adding a guest or renaming nothing leaves the plan untouched', () => {
    const a = { [memberKey('h')]: { tableId: 'A', seat: 0 }, [guestKey('h', 0)]: { tableId: 'A', seat: 1 } }
    const r = remapGuestKeys(a, [], 'h', ['Ann'], ['Ann', 'Cara'])
    expect(r.changed).toBe(false)
    expect(r.assignments).toEqual(a)
  })

  it('a renamed guest loses their seat (treated as a different person)', () => {
    const a = { [guestKey('h', 0)]: { tableId: 'A', seat: 1 } }
    const r = remapGuestKeys(a, [], 'h', ['Ann'], ['Anne'])
    expect(r.assignments).toEqual({})
  })
})
