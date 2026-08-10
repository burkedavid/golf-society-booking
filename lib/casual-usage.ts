/**
 * Admin usage reporting for Casual Rounds.
 *
 * PRIVACY: this module deliberately handles activity METADATA only - who
 * created a round, when, in what format, on which course. It never touches
 * scores, results, opponents' names or handicaps, and the per-round ownership
 * checks in /api/casual-rounds are untouched, so an admin still cannot open
 * anyone else's card. Same line /admin/logins already draws.
 */

import { formatLabel } from '@/lib/casual-scoring'

/** The minimal row the stats route selects - no players blob, no result. */
export interface CasualUsageRow {
  format: string
  allowance: number
  status: string
  courseName: string
  playedAt: Date | string
  playerCount: number
  createdById: string
  createdByName: string
  createdByMemberNumber: string | null
}

export interface CasualUsageSummary {
  totals: {
    rounds: number
    completed: number
    inProgress: number
    /** Distinct members who have created at least one round */
    members: number
    totalMembers: number
    /** Share of the membership that has tried it, 0-100 (1dp) */
    adoptionPercent: number
    /** Completed as a share of all rounds, 0-100 (1dp) */
    completionPercent: number
  }
  byFormat: { format: string; label: string; count: number }[]
  byAllowance: { allowance: number; count: number }[]
  soloVsGroup: { solo: number; group: number }
  /** Oldest month first, gaps filled with zeroes so the chart has no holes */
  monthly: { month: string; label: string; rounds: number }[]
  topCourses: { courseName: string; count: number }[]
  perMember: {
    userId: string
    name: string
    memberNumber: string | null
    rounds: number
    completed: number
    lastPlayed: string
  }[]
}

const pct = (part: number, whole: number): number =>
  whole === 0 ? 0 : Math.round((part / whole) * 1000) / 10

const monthKey = (date: Date): string =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`

const monthLabel = (key: string): string => {
  const [year, month] = key.split('-').map(Number)
  return new Date(year, month - 1, 1).toLocaleDateString('en-GB', {
    month: 'short',
    year: '2-digit',
  })
}

/** Descending by count, then A-Z so equal counts don't shuffle between loads. */
function rank<T extends { count: number }>(rows: T[], tieKey: (row: T) => string): T[] {
  return [...rows].sort((a, b) => b.count - a.count || tieKey(a).localeCompare(tieKey(b)))
}

/**
 * Turn raw usage rows into the admin dashboard shape. Pure - the route only
 * has to fetch rows and the member count.
 */
export function summariseCasualRounds(
  rows: CasualUsageRow[],
  totalMembers: number
): CasualUsageSummary {
  const completed = rows.filter(r => r.status === 'completed').length
  const solo = rows.filter(r => r.playerCount <= 1).length

  const tally = <K extends string | number>(key: (row: CasualUsageRow) => K) => {
    const counts = new Map<K, number>()
    for (const row of rows) counts.set(key(row), (counts.get(key(row)) ?? 0) + 1)
    return counts
  }

  const formatCounts = tally(r => r.format)
  const allowanceCounts = tally(r => r.allowance)
  const courseCounts = tally(r => r.courseName)

  // Per-member activity: counts and last-played only, never round contents
  const members = new Map<string, CasualUsageSummary['perMember'][number]>()
  for (const row of rows) {
    const played = new Date(row.playedAt)
    const existing = members.get(row.createdById)
    if (existing) {
      existing.rounds += 1
      if (row.status === 'completed') existing.completed += 1
      if (played > new Date(existing.lastPlayed)) existing.lastPlayed = played.toISOString()
    } else {
      members.set(row.createdById, {
        userId: row.createdById,
        name: row.createdByName,
        memberNumber: row.createdByMemberNumber,
        rounds: 1,
        completed: row.status === 'completed' ? 1 : 0,
        lastPlayed: played.toISOString(),
      })
    }
  }

  // Monthly trend, gap-filled from the earliest round to the latest so a quiet
  // month reads as a zero rather than vanishing from the chart
  const monthCounts = tally(r => monthKey(new Date(r.playedAt)))
  const monthly: CasualUsageSummary['monthly'] = []
  if (rows.length > 0) {
    const times = rows.map(r => new Date(r.playedAt).getTime())
    const first = new Date(Math.min(...times))
    const last = new Date(Math.max(...times))
    // Build both from year/month so the time of day is dropped. Using
    // setDate(1) alone keeps the clock time, and a first round played at 23:00
    // with the last at 10:00 in the SAME month leaves cursor > end, so the
    // loop never runs and the chart comes back empty.
    const cursor = new Date(first.getFullYear(), first.getMonth(), 1)
    const end = new Date(last.getFullYear(), last.getMonth(), 1)
    while (cursor <= end) {
      const key = monthKey(cursor)
      monthly.push({ month: key, label: monthLabel(key), rounds: monthCounts.get(key) ?? 0 })
      cursor.setMonth(cursor.getMonth() + 1)
    }
  }

  return {
    totals: {
      rounds: rows.length,
      completed,
      inProgress: rows.length - completed,
      members: members.size,
      totalMembers,
      adoptionPercent: pct(members.size, totalMembers),
      completionPercent: pct(completed, rows.length),
    },
    byFormat: rank(
      Array.from(formatCounts, ([format, count]) => ({
        format,
        // Allowance is per-round, so label the format generically here
        label: formatLabel(format, 0).replace(/ \d+%$/, ''),
        count,
      })),
      r => r.format
    ),
    byAllowance: Array.from(allowanceCounts, ([allowance, count]) => ({ allowance, count })).sort(
      (a, b) => b.allowance - a.allowance
    ),
    soloVsGroup: { solo, group: rows.length - solo },
    monthly,
    topCourses: rank(
      Array.from(courseCounts, ([courseName, count]) => ({ courseName, count })),
      r => r.courseName
    ).slice(0, 5),
    perMember: Array.from(members.values()).sort(
      (a, b) => b.rounds - a.rounds || a.name.localeCompare(b.name)
    ),
  }
}
