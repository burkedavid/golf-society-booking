/**
 * Casual Rounds scoring engine - friendly games vs non-members.
 *
 * Two formats:
 * - Stableford (2-4 players): standard points per lib/stableford.ts, with a
 *   selectable handicap allowance (100% casual / 95% WHS competition).
 * - Singles Matchplay (exactly 2 players): WHS Appendix C - 100% of the
 *   difference between playing handicaps; the lower player plays off scratch
 *   and the higher receives the difference at the hardest holes by stroke index.
 *
 * All functions are pure and shared by the API routes (persisted result) and
 * the client (live feedback) so the numbers can never drift.
 */

import {
  HoleSetup,
  calculateRawPlayingHandicap,
  calculateStrokesReceived,
  calculateStablefordPoints,
  calculateCountback,
} from '@/lib/stableford'

// ============================================
// TYPES
// ============================================

export type CasualFormat = 'stableford' | 'matchplay'
export type CasualAllowance = 100 | 95

/** Element shape of CasualRound.players (JSON). Position 1 is the creator. */
export interface CasualPlayer {
  position: number // 1-4
  name: string
  userId: string | null // session user id for position 1, null for outsiders
  handicapIndex: number
  playingHandicap: number // computed at round creation
  grossScores: (number | null)[] // length = hole count; null = not entered, 0 = pickup
}

// ============================================
// HANDICAPS
// ============================================

/**
 * Playing handicap with a WHS Appendix C allowance applied.
 * The allowance percentage is applied to the raw (unrounded) course handicap
 * BEFORE rounding, per WHS guidance.
 */
export function calculateAllowedPlayingHandicap(
  handicapIndex: number,
  courseRating: number | null,
  slopeRating: number | null,
  par: number,
  holeCount: number,
  allowancePercent: CasualAllowance
): number {
  const raw = calculateRawPlayingHandicap(handicapIndex, courseRating, slopeRating, par, holeCount)
  return Math.round(raw * (allowancePercent / 100))
}

/**
 * Singles matchplay strokes: 100% of the playing-handicap difference.
 * The lower player plays off scratch; the higher receives the difference,
 * allocated per hole by stroke index (wraps past holeCount).
 * Returns each player's stroke allocation base (one is always 0).
 */
export function calculateMatchplayStrokes(
  p1PlayingHandicap: number,
  p2PlayingHandicap: number
): { p1Strokes: number; p2Strokes: number } {
  const diff = p1PlayingHandicap - p2PlayingHandicap
  return {
    p1Strokes: diff > 0 ? diff : 0,
    p2Strokes: diff < 0 ? -diff : 0,
  }
}

// ============================================
// MATCHPLAY STATE
// ============================================

export interface MatchplayHoleResult {
  hole: number
  par: number
  strokeIndex: number
  p1Gross: number | null
  p2Gross: number | null
  p1StrokesReceived: number
  p2StrokesReceived: number
  p1Net: number | null // null when not entered or picked up
  p2Net: number | null
  winner: 'p1' | 'p2' | 'half' | null // null = hole not yet decided
  countsTowardResult: boolean // false once the match is already closed out
}

export interface MatchplayState {
  holeResults: MatchplayHoleResult[]
  /** Consecutive decided holes from hole 1 (a gap in entries stops the count). */
  thru: number
  leader: 'p1' | 'p2' | null // null = all square
  lead: number
  dormie: boolean
  closedOut: boolean
  closedOutAtHole: number | null
  winner: 'p1' | 'p2' | 'halved' | null // null while the match is live
  /** "3&2", "2 up", "1 up" or "A/S"; null while the match is live. */
  result: string | null
}

/**
 * Compute the full matchplay state from both players' gross scores.
 *
 * Rules:
 * - A hole is decided only when BOTH players have a non-null gross.
 *   Gross 0 = picked up / conceded: the opponent wins the hole (0 vs 0 = half).
 * - Only the consecutive run of decided holes from hole 1 counts toward the
 *   result ("thru"); holes entered after a gap are computed but excluded.
 * - The match closes out when the lead exceeds the holes remaining; the result
 *   is frozen at that point even if remaining holes are entered afterwards.
 */
export function calculateMatchState(
  holes: HoleSetup[],
  p1: Pick<CasualPlayer, 'playingHandicap' | 'grossScores'>,
  p2: Pick<CasualPlayer, 'playingHandicap' | 'grossScores'>
): MatchplayState {
  const holeCount = holes.length
  const { p1Strokes, p2Strokes } = calculateMatchplayStrokes(
    p1.playingHandicap,
    p2.playingHandicap
  )

  // First pass: per-hole outcomes
  const holeResults: MatchplayHoleResult[] = holes.map((hole, i) => {
    const p1Gross = p1.grossScores[i] ?? null
    const p2Gross = p2.grossScores[i] ?? null
    const p1StrokesReceived = calculateStrokesReceived(p1Strokes, hole.strokeIndex, holeCount)
    const p2StrokesReceived = calculateStrokesReceived(p2Strokes, hole.strokeIndex, holeCount)
    const p1Net = p1Gross !== null && p1Gross !== 0 ? p1Gross - p1StrokesReceived : null
    const p2Net = p2Gross !== null && p2Gross !== 0 ? p2Gross - p2StrokesReceived : null

    let winner: MatchplayHoleResult['winner'] = null
    if (p1Gross !== null && p2Gross !== null) {
      if (p1Gross === 0 && p2Gross === 0) winner = 'half'
      else if (p1Gross === 0) winner = 'p2'
      else if (p2Gross === 0) winner = 'p1'
      else if (p1Net! < p2Net!) winner = 'p1'
      else if (p2Net! < p1Net!) winner = 'p2'
      else winner = 'half'
    }

    return {
      hole: hole.hole,
      par: hole.par,
      strokeIndex: hole.strokeIndex,
      p1Gross,
      p2Gross,
      p1StrokesReceived,
      p2StrokesReceived,
      p1Net,
      p2Net,
      winner,
      countsTowardResult: true, // adjusted in the second pass
    }
  })

  // Second pass: walk the consecutive decided prefix, tracking the match
  let score = 0 // positive = p1 up
  let thru = 0
  let closedOut = false
  let closedOutAtHole: number | null = null
  let finalScore = 0

  for (const hr of holeResults) {
    if (closedOut) {
      hr.countsTowardResult = false
      continue
    }
    if (hr.winner === null) {
      // Gap: nothing after an undecided hole counts (yet)
      for (const later of holeResults.slice(holeResults.indexOf(hr))) {
        later.countsTowardResult = false
      }
      break
    }
    thru += 1
    if (hr.winner === 'p1') score += 1
    else if (hr.winner === 'p2') score -= 1

    const remaining = holeCount - thru
    if (Math.abs(score) > remaining) {
      closedOut = true
      closedOutAtHole = hr.hole
      finalScore = score
    }
  }

  const lead = Math.abs(score)
  const leader: MatchplayState['leader'] = score > 0 ? 'p1' : score < 0 ? 'p2' : null
  const remaining = holeCount - thru
  const dormie = !closedOut && lead > 0 && lead === remaining && remaining > 0

  let winner: MatchplayState['winner'] = null
  let result: string | null = null
  if (closedOut) {
    const holesRemaining = holeCount - thru
    winner = finalScore > 0 ? 'p1' : 'p2'
    result =
      holesRemaining > 0 ? `${Math.abs(finalScore)}&${holesRemaining}` : `${Math.abs(finalScore)} up`
  } else if (thru === holeCount) {
    if (score === 0) {
      winner = 'halved'
      result = 'A/S'
    } else {
      winner = score > 0 ? 'p1' : 'p2'
      result = `${lead} up`
    }
  }

  return {
    holeResults,
    thru,
    leader,
    lead,
    dormie,
    closedOut,
    closedOutAtHole,
    winner,
    result,
  }
}

/** Live status line, e.g. "Davy 2 UP thru 7 · dormie" or "All square thru 4". */
export function formatMatchStatus(
  state: MatchplayState,
  p1Name: string,
  p2Name: string
): string {
  if (state.result) {
    if (state.winner === 'halved') return 'Match halved'
    const winnerName = state.winner === 'p1' ? p1Name : p2Name
    return `${winnerName} wins ${state.result}`
  }
  if (state.thru === 0) return 'Match not started'
  const base =
    state.leader === null
      ? 'All square'
      : `${state.leader === 'p1' ? p1Name : p2Name} ${state.lead} UP`
  return `${base} thru ${state.thru}${state.dormie ? ' · dormie' : ''}`
}

// ============================================
// STABLEFORD STANDINGS
// ============================================

export interface StablefordStanding {
  position: number // player position (1-4), not rank
  name: string
  rank: number // 1 = leading; ties share a rank
  isTied: boolean
  totalPoints: number
  frontPoints: number // front 9 (or all 9 on a 9-hole course)
  backPoints: number | null // back 9; null on a 9-hole course
  holesEntered: number
  holePoints: number[] // per-hole Stableford points
  complete: boolean
}

/**
 * Rank 2-4 players by total points with countback tiebreak
 * (back 9 → back 6 → back 3 → last hole; back 9 skipped on 9-hole courses).
 */
export function calculateStablefordStandings(
  holes: HoleSetup[],
  players: CasualPlayer[]
): StablefordStanding[] {
  const holeCount = holes.length

  const rows = players.map(player => {
    const holePoints = holes.map((hole, i) => {
      const gross = player.grossScores[i] ?? null
      const strokesReceived = calculateStrokesReceived(
        player.playingHandicap,
        hole.strokeIndex,
        holeCount
      )
      return calculateStablefordPoints(gross, hole.par, strokesReceived)
    })
    const countback = calculateCountback(holePoints)
    const holesEntered = player.grossScores.filter(s => s !== null && s !== undefined).length
    const frontPoints = holePoints
      .slice(0, Math.min(9, holeCount))
      .reduce((sum, p) => sum + p, 0)

    return {
      position: player.position,
      name: player.name,
      totalPoints: countback.totalPoints,
      frontPoints,
      backPoints: holeCount === 18 ? holePoints.slice(9).reduce((sum, p) => sum + p, 0) : null,
      holesEntered,
      holePoints,
      complete: holesEntered === holeCount,
      countback,
    }
  })

  // Sort: total desc, then countback (nulls fall through via ?? 0)
  const sorted = [...rows].sort((a, b) => {
    if (b.totalPoints !== a.totalPoints) return b.totalPoints - a.totalPoints
    if ((b.countback.back9Points ?? 0) !== (a.countback.back9Points ?? 0))
      return (b.countback.back9Points ?? 0) - (a.countback.back9Points ?? 0)
    if (b.countback.back6Points !== a.countback.back6Points)
      return b.countback.back6Points - a.countback.back6Points
    if (b.countback.back3Points !== a.countback.back3Points)
      return b.countback.back3Points - a.countback.back3Points
    return b.countback.lastHolePoints - a.countback.lastHolePoints
  })

  const isSame = (a: (typeof rows)[0], b: (typeof rows)[0]) =>
    a.totalPoints === b.totalPoints &&
    (a.countback.back9Points ?? 0) === (b.countback.back9Points ?? 0) &&
    a.countback.back6Points === b.countback.back6Points &&
    a.countback.back3Points === b.countback.back3Points &&
    a.countback.lastHolePoints === b.countback.lastHolePoints

  let rank = 1
  return sorted.map((row, index) => {
    const prev = sorted[index - 1]
    const tiedWithPrev = prev ? isSame(row, prev) : false
    if (!tiedWithPrev && index > 0) rank = index + 1
    const tiedWithNext = sorted[index + 1] ? isSame(row, sorted[index + 1]) : false
    const { countback: _countback, ...rest } = row
    return { ...rest, rank, isTied: tiedWithPrev || tiedWithNext }
  })
}

// ============================================
// RESULT SUMMARY
// ============================================

/** One-line summary stored on completion, e.g. "Davy wins 3&2" / "Davy wins · 38 pts". */
export function buildResultSummary(round: {
  format: string
  holes: HoleSetup[]
  players: CasualPlayer[]
}): string {
  if (round.format === 'matchplay') {
    const [p1, p2] = round.players
    const state = calculateMatchState(round.holes, p1, p2)
    return formatMatchStatus(state, firstName(p1.name), firstName(p2.name))
  }

  const standings = calculateStablefordStandings(round.holes, round.players)
  const leaders = standings.filter(s => s.rank === 1)
  if (leaders.length > 1) {
    return `Tied · ${leaders.map(l => firstName(l.name)).join(' & ')} on ${leaders[0].totalPoints} pts`
  }
  return `${firstName(leaders[0].name)} wins · ${leaders[0].totalPoints} pts`
}

function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] || name
}
