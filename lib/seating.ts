/**
 * Christmas Dinner seating plan engine.
 *
 * Pure functions shared by the admin Seating tab (client), the seating API (server)
 * and the PDF builder, so placement rules cannot drift between them.
 *
 * Model
 * - A plan has tables (round or rectangle, N seats) and an assignment of people to
 *   seats. People are derived LIVE from bookings: the member plus each named guest.
 *   Person keys are stable per booking: `${bookingId}:m` and `${bookingId}:g${index}`.
 * - Seats are numbered 0..N-1 in walking order around the table, so consecutive seat
 *   numbers are neighbours. For a round table that is clockwise; for a rectangle it
 *   is along the top side left to right, then the bottom side right to left. That
 *   makes "sit beside" the same rule for both shapes: consecutive seats (circular).
 * - A party (member + their guests) is always placed in one unbroken run of seats.
 */

export type TableShape = 'round' | 'rect'

export interface SeatingTable {
  id: string
  name: string
  shape: TableShape
  seats: number
}

export interface SeatRef {
  tableId: string
  seat: number
}

/** personKey -> seat */
export type Assignments = Record<string, SeatRef>

export interface Party {
  bookingId: string
  /** Member first, then guests in booking order */
  keys: string[]
}

export interface ArrangeResult {
  assignments: Assignments
  /** People who could not be seated (not enough seats) */
  unseated: string[]
  /** Booking ids whose party had to be split across non-adjacent seats or tables */
  splitParties: string[]
}

export const MIN_SEATS = 2
export const MAX_SEATS = 24
export const MAX_TABLES = 40

export function memberKey(bookingId: string): string {
  return `${bookingId}:m`
}

export function guestKey(bookingId: string, guestIndex: number): string {
  return `${bookingId}:g${guestIndex}`
}

export function bookingIdFromKey(personKey: string): string {
  return personKey.slice(0, personKey.lastIndexOf(':'))
}

/**
 * Drop assignments that no longer make sense: unknown people (booking cancelled or a
 * guest removed), deleted tables, seats beyond a table's size, and double-booked seats
 * (first one wins). Those people simply become unseated.
 */
export function sanitizeAssignments(
  tables: SeatingTable[],
  assignments: Assignments,
  validPersonKeys: Set<string>
): Assignments {
  const sizes = new Map(tables.map(t => [t.id, t.seats]))
  const taken = new Set<string>()
  const clean: Assignments = {}
  for (const [key, ref] of Object.entries(assignments)) {
    if (!validPersonKeys.has(key)) continue
    const size = sizes.get(ref.tableId)
    if (size === undefined || !Number.isInteger(ref.seat) || ref.seat < 0 || ref.seat >= size) continue
    const seatId = `${ref.tableId}#${ref.seat}`
    if (taken.has(seatId)) continue
    taken.add(seatId)
    clean[key] = { tableId: ref.tableId, seat: ref.seat }
  }
  return clean
}

/** Occupancy grid: tableId -> array of personKey | null */
function buildOccupancy(tables: SeatingTable[], assignments: Assignments): Map<string, (string | null)[]> {
  const occ = new Map<string, (string | null)[]>()
  for (const t of tables) occ.set(t.id, Array(t.seats).fill(null))
  for (const [key, ref] of Object.entries(assignments)) {
    const row = occ.get(ref.tableId)
    if (row && ref.seat >= 0 && ref.seat < row.length && row[ref.seat] === null) row[ref.seat] = key
  }
  return occ
}

/** Free runs on a circular table, as { start, length }. */
export function freeRuns(row: (string | null)[]): { start: number; length: number }[] {
  const n = row.length
  if (n === 0) return []
  const firstTaken = row.findIndex(v => v !== null)
  if (firstTaken === -1) return [{ start: 0, length: n }]
  const runs: { start: number; length: number }[] = []
  let i = 1
  while (i <= n) {
    const idx = (firstTaken + i) % n
    if (row[idx] === null) {
      const start = idx
      let length = 0
      while (i <= n && row[(firstTaken + i) % n] === null) {
        length++
        i++
      }
      runs.push({ start, length })
    } else {
      i++
    }
  }
  return runs
}

function circularDistance(a: number, b: number, n: number): number {
  const d = Math.abs(a - b) % n
  return Math.min(d, n - d)
}

/**
 * Seat parties so each one sits together, filling tables evenly.
 *
 * `fixed` assignments (pinned people, or everyone already seated when only placing
 * newcomers) are never moved. Largest parties are placed first, each into the table
 * that ends up least full in proportion to its size, using the tightest free run that
 * fits so tables do not fragment.
 */
export function autoArrange(tables: SeatingTable[], parties: Party[], fixed: Assignments = {}): ArrangeResult {
  const occ = buildOccupancy(tables, fixed)
  const assignments: Assignments = { ...fixed }
  const unseated: string[] = []
  const splitParties = new Set<string>()
  const tableOrder = new Map(tables.map((t, i) => [t.id, i]))

  const filled = (tableId: string) => (occ.get(tableId) || []).filter(v => v !== null).length

  const place = (key: string, tableId: string, seat: number) => {
    occ.get(tableId)![seat] = key
    assignments[key] = { tableId, seat }
  }

  // Stable: larger parties first, then original booking order
  const ordered = parties
    .map((p, i) => ({ p, i }))
    .sort((a, b) => b.p.keys.length - a.p.keys.length || a.i - b.i)
    .map(x => x.p)

  for (const party of ordered) {
    const remaining = party.keys.filter(k => !fixed[k])
    if (remaining.length === 0) continue
    const n = remaining.length

    // 1. Someone in this party is pinned: sit the rest as close to them as possible
    const anchorKey = party.keys.find(k => fixed[k])
    if (anchorKey) {
      const anchor = fixed[anchorKey]
      const row = occ.get(anchor.tableId)
      if (row) {
        const free = row
          .map((v, idx) => (v === null ? idx : -1))
          .filter(idx => idx >= 0)
          .sort((a, b) => circularDistance(a, anchor.seat, row.length) - circularDistance(b, anchor.seat, row.length))
        if (free.length >= n) {
          const chosen = free.slice(0, n)
          const spread = chosen.some(s => circularDistance(s, anchor.seat, row.length) > n)
          if (spread) splitParties.add(party.bookingId)
          remaining.forEach((k, j) => place(k, anchor.tableId, chosen[j]))
          continue
        }
      }
    }

    // 2. A table with an unbroken run long enough: choose the least-full result
    let best: { tableId: string; start: number; runLength: number; fillAfter: number } | null = null
    for (const t of tables) {
      const row = occ.get(t.id)!
      const fits = freeRuns(row).filter(r => r.length >= n)
      if (fits.length === 0) continue
      const run = fits.reduce((a, b) => (b.length < a.length ? b : a))
      const fillAfter = (filled(t.id) + n) / t.seats
      if (
        !best ||
        fillAfter < best.fillAfter - 1e-9 ||
        (Math.abs(fillAfter - best.fillAfter) < 1e-9 && run.length < best.runLength) ||
        (Math.abs(fillAfter - best.fillAfter) < 1e-9 && run.length === best.runLength && tableOrder.get(t.id)! < tableOrder.get(best.tableId)!)
      ) {
        best = { tableId: t.id, start: run.start, runLength: run.length, fillAfter }
      }
    }
    if (best) {
      const size = occ.get(best.tableId)!.length
      remaining.forEach((k, j) => place(k, best!.tableId, (best!.start + j) % size))
      continue
    }

    // 3. No run is long enough: keep them on as few tables as possible, side by side where we can
    splitParties.add(party.bookingId)
    const byFree = [...tables].sort(
      (a, b) => (b.seats - filled(b.id)) - (a.seats - filled(a.id)) || tableOrder.get(a.id)! - tableOrder.get(b.id)!
    )
    const queue = [...remaining]
    for (const t of byFree) {
      if (queue.length === 0) break
      const row = occ.get(t.id)!
      const runs = freeRuns(row).sort((a, b) => b.length - a.length)
      for (const run of runs) {
        for (let j = 0; j < run.length && queue.length > 0; j++) {
          place(queue.shift()!, t.id, (run.start + j) % row.length)
        }
      }
    }
    unseated.push(...queue)
  }

  return { assignments, unseated, splitParties: Array.from(splitParties) }
}

/** Seat everyone currently unseated without moving anyone who already has a seat. */
export function placeUnseated(tables: SeatingTable[], parties: Party[], current: Assignments): ArrangeResult {
  return autoArrange(tables, parties, current)
}

/**
 * Move or swap. Moving onto an empty seat moves; onto an occupied seat swaps;
 * `to = null` unseats the person.
 */
export function moveOrSwap(assignments: Assignments, personKey: string, to: SeatRef | null): Assignments {
  const next: Assignments = { ...assignments }
  const from = next[personKey]
  if (to === null) {
    delete next[personKey]
    return next
  }
  const occupant = Object.keys(next).find(k => next[k].tableId === to.tableId && next[k].seat === to.seat)
  if (occupant === personKey) return next
  if (occupant) {
    if (from) next[occupant] = { ...from }
    else delete next[occupant] // they swap into the unseated tray
  }
  next[personKey] = { tableId: to.tableId, seat: to.seat }
  return next
}

/**
 * Seat positions for drawing, as fractions of a square box (0..1).
 * Round: evenly spaced, seat 0 at the top, clockwise.
 * Rect: top side left to right, then bottom side right to left.
 */
export function seatPositions(shape: TableShape, seats: number): { x: number; y: number }[] {
  if (shape === 'round') {
    return Array.from({ length: seats }, (_, i) => {
      const angle = -Math.PI / 2 + (i * 2 * Math.PI) / seats
      return { x: 0.5 + 0.42 * Math.cos(angle), y: 0.5 + 0.42 * Math.sin(angle) }
    })
  }
  const top = Math.ceil(seats / 2)
  const bottom = seats - top
  const xs = (count: number) => Array.from({ length: count }, (_, i) => 0.14 + (0.72 * (i + 0.5)) / count)
  const topSeats = xs(top).map(x => ({ x, y: 0.2 }))
  const bottomSeats = xs(bottom).reverse().map(x => ({ x, y: 0.8 }))
  return [...topSeats, ...bottomSeats]
}

/** Surname-first sort key for A to Z lists ("Mary O'Neill" -> "o'neill mary"). */
export function surnameSortKey(name: string): string {
  const parts = name.trim().split(/\s+/)
  if (parts.length < 2) return name.toLowerCase()
  const surname = parts[parts.length - 1]
  return `${surname} ${parts.slice(0, -1).join(' ')}`.toLowerCase()
}
