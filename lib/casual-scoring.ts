/**
 * Casual Rounds scoring engine - friendly games, solo or vs non-members.
 *
 * Formats:
 * - Stableford (1-4 players): standard points per lib/stableford.ts, with a
 *   selectable handicap allowance (100% casual / 95% WHS singles / 85% society).
 * - Strokeplay / medal (1-4 players): gross and net totals off the same
 *   selectable allowance. A picked-up hole scores net double bogey (the WHS
 *   maximum score) rather than voiding the card.
 * - Singles Matchplay (exactly 2 players): WHS Appendix C - 100% of the
 *   difference between playing handicaps; the lower player plays off scratch
 *   and the higher receives the difference at the hardest holes by stroke index.
 * - Fourball 2v2 (exactly 4): match play at 90% reduced to the lowest, or
 *   better-ball Stableford at 85%.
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
  getMaxScore,
} from '@/lib/stableford'

// ============================================
// TYPES
// ============================================

export type CasualFormat =
  | 'stableford'
  | 'strokeplay'
  | 'matchplay'
  | 'fourball_matchplay'
  | 'fourball_stableford'
/**
 * The user-selectable allowance for the individual formats. WHS recommends 95%
 * for individual stroke play AND individual Stableford; 85% is officially the
 * four-ball allowance, but since 2024 committees may set their own, so the
 * society can choose it for a tighter individual card.
 */
export type CasualAllowance = 100 | 95 | 85
/** Every allowance the system applies (fourball allowances are fixed by format). */
export type AllowancePercent = 100 | 95 | 90 | 85

/** WHS Appendix C allowances for Four-Ball Better Ball (fixed, not selectable). */
export const FOURBALL_MATCHPLAY_ALLOWANCE = 90
export const FOURBALL_STABLEFORD_ALLOWANCE = 85

export function isFourball(format: string): boolean {
  return format === 'fourball_matchplay' || format === 'fourball_stableford'
}

/** Formats scored as a match (holes up/down) rather than points. */
export function isMatchFormat(format: string): boolean {
  return format === 'matchplay' || format === 'fourball_matchplay'
}

/** Medal play - gross and net totals rather than points. */
export function isStrokeplay(format: string): boolean {
  return format === 'strokeplay'
}

/** Formats that produce individual Stableford POINTS standings. */
export function isPointsFormat(format: string): boolean {
  return format === 'stableford' || format === 'fourball_stableford'
}

/** Formats where the player picks the allowance (100/95/85). */
export function isAllowanceSelectable(format: string): boolean {
  return format === 'stableford' || format === 'strokeplay'
}

/** Formats playable on your own - you need an opponent for a match. */
export function allowsSolo(format: string): boolean {
  return format === 'stableford' || format === 'strokeplay'
}

export function minPlayersForFormat(format: string): number {
  if (isFourball(format)) return 4
  return allowsSolo(format) ? 1 : 2
}

export function maxPlayersForFormat(format: string): number {
  return format === 'matchplay' ? 2 : 4
}

/**
 * The one place a format is turned into human text. Four components used to
 * carry their own copy of this ternary, each quietly defaulting to Stableford.
 * 'short' suits list badges, 'full' the page sub-headers.
 */
export function formatLabel(
  format: string,
  allowance: number,
  style: 'full' | 'short' = 'full'
): string {
  switch (format) {
    case 'matchplay':
      return 'Matchplay'
    case 'fourball_matchplay':
      return style === 'short' ? 'Fourball MP 90%' : 'Fourball Match Play 90%'
    case 'fourball_stableford':
      return style === 'short' ? 'Fourball 85%' : 'Fourball Stableford 85%'
    case 'strokeplay':
      return `Strokeplay ${allowance}%`
    default:
      return style === 'short' && allowance === 100
        ? 'Stableford'
        : `Stableford ${allowance}%`
  }
}

/** Element shape of CasualRound.players (JSON). Position 1 is the creator. */
export interface CasualPlayer {
  position: number // 1-4 (a solo round has position 1 only)
  name: string
  userId: string | null // session user id for position 1, null for outsiders
  handicapIndex: number
  playingHandicap: number // allowance-applied PH computed at round creation
  grossScores: (number | null)[] // length = hole count; null = not entered, 0 = pickup
  team?: 1 | 2 // fourball formats only
  courseHandicap?: number // rounded 100% course handicap snapshot (for the workings panel)
}

/**
 * Quick-Setup tees have null ratings; creation substitutes CR = par and
 * slope = 113 (so the handicap index is used directly). The handicap-workings
 * panel MUST apply the identical substitution or its numbers would not match
 * the strokes actually allocated - always derive ratings through here.
 */
export function effectiveRatings(round: {
  courseRating: number | null
  slopeRating: number | null
  par: number
}): { courseRating: number; slopeRating: number } {
  return {
    courseRating: round.courseRating || round.par,
    slopeRating: round.slopeRating || 113,
  }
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
  allowancePercent: AllowancePercent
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
// MATCH WALK (shared by singles matchplay and fourball matchplay)
// ============================================

export type MatchSide = 'a' | 'b'

export interface MatchWalk {
  /** Consecutive decided holes from hole 1 (a gap in entries stops the count). */
  thru: number
  leader: MatchSide | null
  lead: number
  dormie: boolean
  closedOut: boolean
  closedOutAtHole: number | null
  winner: MatchSide | 'halved' | null
  /** "3&2", "2 up", "1 up" or "A/S"; null while the match is live. */
  result: string | null
  /** Per hole index: does this hole count toward the result? */
  countsTowardResult: boolean[]
}

/**
 * Walk a list of per-hole winners and derive the match state:
 * - only the consecutive decided prefix from hole 1 counts ("thru")
 * - the match closes out when the lead exceeds the holes remaining; the
 *   result is frozen at that point even if later holes are entered
 * - decided at the final hole → "N up"; level after all holes → "A/S"
 */
export function walkMatch(perHoleWinners: (MatchSide | 'half' | null)[]): MatchWalk {
  const holeCount = perHoleWinners.length
  const countsTowardResult = perHoleWinners.map(() => true)

  let score = 0 // positive = side a up
  let thru = 0
  let closedOut = false
  let closedOutAtHole: number | null = null
  let finalScore = 0

  for (let i = 0; i < holeCount; i++) {
    if (closedOut) {
      countsTowardResult[i] = false
      continue
    }
    const holeWinner = perHoleWinners[i]
    if (holeWinner === null) {
      // Gap: nothing after an undecided hole counts (yet)
      for (let j = i; j < holeCount; j++) countsTowardResult[j] = false
      break
    }
    thru += 1
    if (holeWinner === 'a') score += 1
    else if (holeWinner === 'b') score -= 1

    if (Math.abs(score) > holeCount - thru) {
      closedOut = true
      closedOutAtHole = i + 1
      finalScore = score
    }
  }

  const lead = Math.abs(score)
  const leader: MatchWalk['leader'] = score > 0 ? 'a' : score < 0 ? 'b' : null
  const remaining = holeCount - thru
  const dormie = !closedOut && lead > 0 && lead === remaining && remaining > 0

  let winner: MatchWalk['winner'] = null
  let result: string | null = null
  if (closedOut) {
    winner = finalScore > 0 ? 'a' : 'b'
    result = remaining > 0 ? `${Math.abs(finalScore)}&${remaining}` : `${Math.abs(finalScore)} up`
  } else if (thru === holeCount && holeCount > 0) {
    if (score === 0) {
      winner = 'halved'
      result = 'A/S'
    } else {
      winner = score > 0 ? 'a' : 'b'
      result = `${lead} up`
    }
  }

  return { thru, leader, lead, dormie, closedOut, closedOutAtHole, winner, result, countsTowardResult }
}

/** Shared status line: "Davy 2 UP thru 7 · dormie" / "Davy & Joe win 3&2". */
function formatSidesStatus(
  walk: Pick<MatchWalk, 'thru' | 'leader' | 'lead' | 'dormie' | 'winner' | 'result'>,
  nameA: string,
  nameB: string,
  verb: 'wins' | 'win'
): string {
  if (walk.result) {
    if (walk.winner === 'halved') return 'Match halved'
    const winnerName = walk.winner === 'a' ? nameA : nameB
    return `${winnerName} ${verb} ${walk.result}`
  }
  if (walk.thru === 0) return 'Match not started'
  const base =
    walk.leader === null
      ? 'All square'
      : `${walk.leader === 'a' ? nameA : nameB} ${walk.lead} UP`
  return `${base} thru ${walk.thru}${walk.dormie ? ' · dormie' : ''}`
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

  // Second pass: the shared match walker (p1 = side a, p2 = side b)
  const walk = walkMatch(
    holeResults.map(hr => (hr.winner === 'p1' ? 'a' : hr.winner === 'p2' ? 'b' : hr.winner))
  )
  holeResults.forEach((hr, i) => {
    hr.countsTowardResult = walk.countsTowardResult[i]
  })

  const sideToPlayer = (side: MatchSide | 'halved' | null): 'p1' | 'p2' | 'halved' | null =>
    side === 'a' ? 'p1' : side === 'b' ? 'p2' : side

  return {
    holeResults,
    thru: walk.thru,
    leader: sideToPlayer(walk.leader) as MatchplayState['leader'],
    lead: walk.lead,
    dormie: walk.dormie,
    closedOut: walk.closedOut,
    closedOutAtHole: walk.closedOutAtHole,
    winner: sideToPlayer(walk.winner),
    result: walk.result,
  }
}

/** Live status line, e.g. "Davy 2 UP thru 7 · dormie" or "All square thru 4". */
export function formatMatchStatus(
  state: MatchplayState,
  p1Name: string,
  p2Name: string
): string {
  return formatSidesStatus(
    {
      thru: state.thru,
      leader: state.leader === 'p1' ? 'a' : state.leader === 'p2' ? 'b' : null,
      lead: state.lead,
      dormie: state.dormie,
      winner: state.winner === 'p1' ? 'a' : state.winner === 'p2' ? 'b' : state.winner,
      result: state.result,
    },
    p1Name,
    p2Name,
    'wins'
  )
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
 * Rank 1-4 players by total points with countback tiebreak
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
  const sorted = [...rows].sort((a, b) => compareByCountback(a.countback, b.countback))

  let rank = 1
  return sorted.map((row, index) => {
    const prev = sorted[index - 1]
    const tiedWithPrev = prev ? sameCountback(row.countback, prev.countback) : false
    if (!tiedWithPrev && index > 0) rank = index + 1
    const tiedWithNext = sorted[index + 1]
      ? sameCountback(row.countback, sorted[index + 1].countback)
      : false
    const { countback: _countback, ...rest } = row
    return { ...rest, rank, isTied: tiedWithPrev || tiedWithNext }
  })
}

type CountbackData = ReturnType<typeof calculateCountback>

/** Higher total wins; ties broken back 9 → back 6 → back 3 → last (back 9 null on 9-hole). */
function compareByCountback(a: CountbackData, b: CountbackData): number {
  if (b.totalPoints !== a.totalPoints) return b.totalPoints - a.totalPoints
  if ((b.back9Points ?? 0) !== (a.back9Points ?? 0))
    return (b.back9Points ?? 0) - (a.back9Points ?? 0)
  if (b.back6Points !== a.back6Points) return b.back6Points - a.back6Points
  if (b.back3Points !== a.back3Points) return b.back3Points - a.back3Points
  return b.lastHolePoints - a.lastHolePoints
}

function sameCountback(a: CountbackData, b: CountbackData): boolean {
  return compareByCountback(a, b) === 0
}

// ============================================
// STROKEPLAY (MEDAL)
// ============================================

/** One hole of a medal card, with the pickup already resolved to its cap. */
export interface StrokeplayHoleScore {
  /** Exactly as entered: null = not played, 0 = picked up. */
  gross: number | null
  /** The score that counts: the gross, or the net-double-bogey cap on a pickup. */
  score: number | null
  /** score - strokesReceived. */
  net: number | null
  strokesReceived: number
  capped: boolean
}

/**
 * Resolve one hole of a medal card.
 *
 * A picked-up hole (gross 0) scores the WHS maximum score - net double bogey,
 * i.e. par + 2 + shots received - so one pickup doesn't void the card. The cap
 * is DERIVED here and never written back to the players blob: gross 0 stays the
 * pickup sentinel, or reopening and re-completing a round would apply the cap
 * twice and lose the fact it was ever a pickup.
 *
 * Note a genuine high score is never capped - only pickups are.
 */
export function strokeplayHoleScore(
  gross: number | null | undefined,
  par: number,
  strokesReceived: number
): StrokeplayHoleScore {
  if (gross === null || gross === undefined) {
    return { gross: null, score: null, net: null, strokesReceived, capped: false }
  }
  if (gross === 0) {
    const score = getMaxScore(par, strokesReceived)
    return { gross: 0, score, net: score - strokesReceived, strokesReceived, capped: true }
  }
  return { gross, score: gross, net: gross - strokesReceived, strokesReceived, capped: false }
}

export interface StrokeplayStanding {
  position: number // player position (1-4), not rank
  name: string
  rank: number // 1 = leading; ties share a rank
  isTied: boolean
  playingHandicap: number
  grossTotal: number // sum of counting scores over ENTERED holes
  netTotal: number
  parTotal: number // par of the entered holes, so vsPar reads correctly mid-round
  vsPar: number // netTotal - parTotal
  frontGross: number
  backGross: number | null // null on a 9-hole course
  frontNet: number
  backNet: number | null
  holeGross: (number | null)[] // the COUNTING score (capped on a pickup)
  holeNet: (number | null)[]
  holeCapped: boolean[]
  cappedCount: number
  holesEntered: number
  complete: boolean
}

/**
 * Medal countback (CONGU/WHS convention): deduct the matching PROPORTION of the
 * playing handicap from the gross for the holes considered - back 9 = PH x 9/18,
 * back 6 = PH x 6/18, and so on. Generalised as PH x n / holeCount so 9-hole
 * cards work too (back 6 = PH x 6/9).
 *
 * This is deliberately NOT the sum of the per-hole nets: those only deduct the
 * strokes whose stroke index happens to fall inside the segment, which for e.g.
 * PH 9 over the back 9 gives an arbitrary 0-9 instead of 4.5.
 */
interface StrokeplayCountback {
  complete: boolean
  netTotal: number
  back9Net: number | null
  back6Net: number
  back3Net: number
  lastNet: number
}

function strokeplayCountback(
  scores: (number | null)[],
  playingHandicap: number,
  holeCount: number
): StrokeplayCountback {
  const segmentNet = (n: number): number => {
    const segment = scores.slice(Math.max(0, holeCount - n))
    const gross = segment.reduce<number>((sum, s) => sum + (s ?? 0), 0)
    return gross - (playingHandicap * n) / holeCount
  }
  return {
    complete: scores.every(s => s !== null),
    netTotal: segmentNet(holeCount),
    back9Net: holeCount === 18 ? segmentNet(9) : null,
    back6Net: segmentNet(6),
    back3Net: segmentNet(3),
    lastNet: segmentNet(1),
  }
}

// PH x 6/18 is not exact in binary, so two genuinely tied players can differ by
// ~1e-16. A bare !== would report a false non-tie and a wrong isTied flag.
const NET_EPSILON = 1e-9
const netDiffers = (a: number, b: number): boolean => Math.abs(a - b) > NET_EPSILON

/** Lower net wins; ties broken back 9 -> back 6 -> back 3 -> last hole. */
function compareStrokeplay(a: StrokeplayCountback, b: StrokeplayCountback): number {
  // A part-finished card can't be ranked against a finished one
  if (a.complete !== b.complete) return a.complete ? -1 : 1
  if (netDiffers(a.netTotal, b.netTotal)) return a.netTotal - b.netTotal
  if (!a.complete) return 0 // no countback mid-round
  if (a.back9Net !== null && b.back9Net !== null && netDiffers(a.back9Net, b.back9Net)) {
    return a.back9Net - b.back9Net
  }
  if (netDiffers(a.back6Net, b.back6Net)) return a.back6Net - b.back6Net
  if (netDiffers(a.back3Net, b.back3Net)) return a.back3Net - b.back3Net
  if (netDiffers(a.lastNet, b.lastNet)) return a.lastNet - b.lastNet
  return 0
}

/** Rank 1-4 players by net score (lower wins) with medal countback tiebreak. */
export function calculateStrokeplayStandings(
  holes: HoleSetup[],
  players: CasualPlayer[]
): StrokeplayStanding[] {
  const holeCount = holes.length

  const rows = players.map(player => {
    const scored = holes.map((hole, i) =>
      strokeplayHoleScore(
        player.grossScores[i],
        hole.par,
        calculateStrokesReceived(player.playingHandicap, hole.strokeIndex, holeCount)
      )
    )
    const holeGross = scored.map(s => s.score)
    const holeNet = scored.map(s => s.net)
    const holeCapped = scored.map(s => s.capped)
    const entered = scored.filter(s => s.score !== null)
    const sum = (values: (number | null)[]): number =>
      values.reduce<number>((total, v) => total + (v ?? 0), 0)

    const frontSlice = Math.min(9, holeCount)
    const parTotal = holes.reduce(
      (total, hole, i) => total + (holeGross[i] !== null ? hole.par : 0),
      0
    )
    const netTotal = sum(holeNet)

    return {
      position: player.position,
      name: player.name,
      playingHandicap: player.playingHandicap,
      grossTotal: sum(holeGross),
      netTotal,
      parTotal,
      vsPar: netTotal - parTotal,
      frontGross: sum(holeGross.slice(0, frontSlice)),
      backGross: holeCount === 18 ? sum(holeGross.slice(9)) : null,
      frontNet: sum(holeNet.slice(0, frontSlice)),
      backNet: holeCount === 18 ? sum(holeNet.slice(9)) : null,
      holeGross,
      holeNet,
      holeCapped,
      cappedCount: holeCapped.filter(Boolean).length,
      holesEntered: entered.length,
      complete: entered.length === holeCount,
      countback: strokeplayCountback(holeGross, player.playingHandicap, holeCount),
    }
  })

  const sorted = [...rows].sort((a, b) => compareStrokeplay(a.countback, b.countback))

  let rank = 1
  return sorted.map((row, index) => {
    const prev = sorted[index - 1]
    const tiedWithPrev = prev ? compareStrokeplay(row.countback, prev.countback) === 0 : false
    if (!tiedWithPrev && index > 0) rank = index + 1
    const next = sorted[index + 1]
    const tiedWithNext = next ? compareStrokeplay(row.countback, next.countback) === 0 : false
    const { countback: _countback, ...rest } = row
    return { ...rest, rank, isTied: tiedWithPrev || tiedWithNext }
  })
}

// ============================================
// FOURBALL (2v2 BETTER BALL)
// ============================================

/**
 * "Davy & Joe" (default) or "DB & JB" (initials) - a team's players in
 * position order. Disambiguated across ALL four players so e.g. "Player 2"
 * vs "Player 3" never both render as "Player". Use 'initials' for
 * space-constrained UI (bars, chips, card headers); the default reads
 * better in stored result strings and round lists.
 */
export function teamLabel(
  players: CasualPlayer[],
  team: 1 | 2,
  style: 'names' | 'initials' = 'names'
): string {
  const ordered = [...players].sort((a, b) => a.position - b.position)
  const labels =
    style === 'initials'
      ? initialsLabels(ordered.map(p => p.name))
      : displayNames(ordered.map(p => p.name))
  return ordered
    .map((p, i) => ({ team: p.team, label: labels[i] }))
    .filter(x => x.team === team)
    .map(x => x.label)
    .join(' & ')
}

/**
 * Fourball MATCH PLAY stroke bases (WHS Appendix C): each player's stored
 * (post-90%) playing handicap minus the lowest of the four. The lowest plays
 * off scratch; everyone else receives the difference at the SI holes.
 */
export function calculateFourballStrokes(
  players: Pick<CasualPlayer, 'position' | 'playingHandicap'>[]
): Map<number, number> {
  const lowest = Math.min(...players.map(p => p.playingHandicap))
  return new Map(players.map(p => [p.position, p.playingHandicap - lowest]))
}

export interface FourballHoleBall {
  position: number
  team: 1 | 2
  gross: number | null
  strokesReceived: number
  net: number | null // null = not entered or picked up
  /** This ball is (one of) the team's counting ball(s) on the hole. */
  counts: boolean
}

export interface FourballHoleResult {
  hole: number
  par: number
  strokeIndex: number
  balls: FourballHoleBall[] // 4 entries, original position order
  team1Net: number | null // better ball so far (null = no ball yet)
  team2Net: number | null
  winner: 'team1' | 'team2' | 'half' | null // null until ALL FOUR grosses entered
  countsTowardResult: boolean
}

export interface FourballMatchState {
  holeResults: FourballHoleResult[]
  /** Post-reduction stroke bases per position (for chips and the shots map). */
  strokes: { position: number; strokes: number }[]
  thru: number
  leader: 'team1' | 'team2' | null
  lead: number
  dormie: boolean
  closedOut: boolean
  closedOutAtHole: number | null
  winner: 'team1' | 'team2' | 'halved' | null
  result: string | null
}

/**
 * Fourball match play: on each hole the team's better NET ball plays the
 * other team's better net ball.
 * - A hole is decided only when ALL FOUR grosses are entered.
 * - Gross 0 (pickup) contributes nothing - the partner's ball carries.
 * - A team with no ball loses to a team with one; neither team has a ball → half.
 * - Both partners producing the same team net → both balls flagged as counting.
 */
export function calculateFourballMatchState(
  holes: HoleSetup[],
  players: CasualPlayer[]
): FourballMatchState {
  const holeCount = holes.length
  const strokeBases = calculateFourballStrokes(players)

  const holeResults: FourballHoleResult[] = holes.map((hole, i) => {
    const balls: FourballHoleBall[] = players.map(player => {
      const gross = player.grossScores[i] ?? null
      const strokesReceived = calculateStrokesReceived(
        strokeBases.get(player.position) ?? 0,
        hole.strokeIndex,
        holeCount
      )
      return {
        position: player.position,
        team: (player.team ?? 1) as 1 | 2,
        gross,
        strokesReceived,
        net: gross !== null && gross !== 0 ? gross - strokesReceived : null,
        counts: false,
      }
    })

    const teamNet = (team: 1 | 2): number | null => {
      const nets = balls.filter(b => b.team === team && b.net !== null).map(b => b.net!)
      return nets.length > 0 ? Math.min(...nets) : null
    }
    const team1Net = teamNet(1)
    const team2Net = teamNet(2)

    // Flag counting ball(s) - ties within a team flag both
    for (const team of [1, 2] as const) {
      const net = team === 1 ? team1Net : team2Net
      if (net === null) continue
      balls.forEach(b => {
        if (b.team === team && b.net === net) b.counts = true
      })
    }

    const allEntered = players.every(p => p.grossScores[i] !== null && p.grossScores[i] !== undefined)
    let winner: FourballHoleResult['winner'] = null
    if (allEntered) {
      if (team1Net === null && team2Net === null) winner = 'half'
      else if (team1Net === null) winner = 'team2'
      else if (team2Net === null) winner = 'team1'
      else if (team1Net < team2Net) winner = 'team1'
      else if (team2Net < team1Net) winner = 'team2'
      else winner = 'half'
    }

    return {
      hole: hole.hole,
      par: hole.par,
      strokeIndex: hole.strokeIndex,
      balls,
      team1Net,
      team2Net,
      winner,
      countsTowardResult: true, // stamped by the walker below
    }
  })

  const walk = walkMatch(
    holeResults.map(hr => (hr.winner === 'team1' ? 'a' : hr.winner === 'team2' ? 'b' : hr.winner))
  )
  holeResults.forEach((hr, i) => {
    hr.countsTowardResult = walk.countsTowardResult[i]
  })

  const sideToTeam = (side: MatchSide | 'halved' | null): 'team1' | 'team2' | 'halved' | null =>
    side === 'a' ? 'team1' : side === 'b' ? 'team2' : side

  return {
    holeResults,
    strokes: players.map(p => ({ position: p.position, strokes: strokeBases.get(p.position) ?? 0 })),
    thru: walk.thru,
    leader: sideToTeam(walk.leader) as FourballMatchState['leader'],
    lead: walk.lead,
    dormie: walk.dormie,
    closedOut: walk.closedOut,
    closedOutAtHole: walk.closedOutAtHole,
    winner: sideToTeam(walk.winner),
    result: walk.result,
  }
}

/** "Davy & Joe 2 UP thru 7 · dormie" / "Davy & Joe win 3&2" / "Match halved". */
export function formatFourballStatus(
  state: FourballMatchState,
  team1Label: string,
  team2Label: string
): string {
  return formatSidesStatus(
    {
      thru: state.thru,
      leader: state.leader === 'team1' ? 'a' : state.leader === 'team2' ? 'b' : null,
      lead: state.lead,
      dormie: state.dormie,
      winner: state.winner === 'team1' ? 'a' : state.winner === 'team2' ? 'b' : state.winner,
      result: state.result,
    },
    team1Label,
    team2Label,
    'win'
  )
}

export interface FourballTeamStanding {
  team: 1 | 2
  name: string // "Davy & Joe"
  playerPositions: number[]
  rank: number // 1 = leading; ties share a rank
  isTied: boolean
  totalPoints: number
  frontPoints: number
  backPoints: number | null // null on a 9-hole course
  holePoints: number[] // team better-ball points per hole
  /** Per hole: positions whose ball(s) produced the team points ([] = none entered). */
  countingPositions: number[][]
  holesEntered: number // holes where BOTH partners have entered
  complete: boolean
}

/**
 * Fourball BETTER-BALL STABLEFORD: each player scores their own points off
 * their full stored (85%) playing handicap; the team takes the better points
 * of the pair on each hole. No reduction to the lowest (matchplay-only rule).
 */
export function calculateFourballStandings(
  holes: HoleSetup[],
  players: CasualPlayer[]
): FourballTeamStanding[] {
  const holeCount = holes.length

  // Each player's own points per hole (same maths as singles Stableford)
  const playerPoints = new Map<number, number[]>(
    players.map(player => [
      player.position,
      holes.map((hole, i) => {
        const gross = player.grossScores[i] ?? null
        const strokesReceived = calculateStrokesReceived(
          player.playingHandicap,
          hole.strokeIndex,
          holeCount
        )
        return calculateStablefordPoints(gross, hole.par, strokesReceived)
      }),
    ])
  )

  const rows = ([1, 2] as const).map(team => {
    const pair = players.filter(p => p.team === team).sort((a, b) => a.position - b.position)
    const holePoints: number[] = []
    const countingPositions: number[][] = []
    let holesEntered = 0

    holes.forEach((_, i) => {
      const entered = pair.filter(
        p => p.grossScores[i] !== null && p.grossScores[i] !== undefined
      )
      if (entered.length === pair.length) holesEntered += 1

      const best = entered.length > 0
        ? Math.max(...entered.map(p => playerPoints.get(p.position)![i]))
        : 0
      holePoints.push(entered.length > 0 ? best : 0)
      countingPositions.push(
        entered.filter(p => playerPoints.get(p.position)![i] === best).map(p => p.position)
      )
    })

    const countback = calculateCountback(holePoints)
    return {
      team,
      name: teamLabel(players, team),
      playerPositions: pair.map(p => p.position),
      totalPoints: countback.totalPoints,
      frontPoints: holePoints.slice(0, Math.min(9, holeCount)).reduce((sum, p) => sum + p, 0),
      backPoints: holeCount === 18 ? holePoints.slice(9).reduce((sum, p) => sum + p, 0) : null,
      holePoints,
      countingPositions,
      holesEntered,
      complete: holesEntered === holeCount,
      countback,
    }
  })

  const sorted = [...rows].sort((a, b) => compareByCountback(a.countback, b.countback))
  return sorted.map((row, index) => {
    const prev = sorted[index - 1]
    const tiedWithPrev = prev ? sameCountback(row.countback, prev.countback) : false
    const tiedWithNext = sorted[index + 1]
      ? sameCountback(row.countback, sorted[index + 1].countback)
      : false
    const { countback: _countback, ...rest } = row
    return { ...rest, rank: tiedWithPrev ? 1 : index + 1, isTied: tiedWithPrev || tiedWithNext }
  })
}

// ============================================
// HANDICAP WORKINGS (the "no arguments" panel)
// ============================================

export interface HandicapWorkingRow {
  position: number
  name: string
  team: 1 | 2 | null
  handicapIndex: number
  rawCourseHandicap: number // unrounded 100% course handicap (display 1dp)
  courseHandicap: number // rounded 100% CH (persisted snapshot when present)
  allowancePercent: number // 100 | 95 | 90 | 85
  allowedRaw: number // raw CH × allowance (display 1dp)
  allowedHandicap: number // rounded = the stored playingHandicap
  /** PH of the player everyone is reduced against (match formats), else null. */
  reduction: number | null
  strokes: number // final stroke-allocation base used at the SI holes
}

/**
 * The full handicap chain for every player, for display: HI → course handicap
 * → × allowance → playing handicap → (match formats) minus the lowest → strokes.
 * Works for all four formats. Uses the SAME Quick-Setup rating fallback as
 * round creation (effectiveRatings) so the panel always matches the strokes
 * actually allocated.
 */
export function buildHandicapWorkings(round: {
  format: string
  allowance: number
  courseRating: number | null
  slopeRating: number | null
  par: number
  holes: HoleSetup[]
  players: CasualPlayer[]
}): HandicapWorkingRow[] {
  const { courseRating, slopeRating } = effectiveRatings(round)
  const holeCount = round.holes.length === 9 ? 9 : 18
  const allowancePercent =
    round.format === 'matchplay' ? 100 : round.allowance

  const isMatch = isMatchFormat(round.format)
  const lowestPH = isMatch
    ? Math.min(...round.players.map(p => p.playingHandicap))
    : null

  return round.players.map(player => {
    const rawCourseHandicap = calculateRawPlayingHandicap(
      player.handicapIndex,
      courseRating,
      slopeRating,
      round.par,
      holeCount
    )
    return {
      position: player.position,
      name: player.name,
      team: player.team ?? null,
      handicapIndex: player.handicapIndex,
      rawCourseHandicap,
      courseHandicap: player.courseHandicap ?? Math.round(rawCourseHandicap),
      allowancePercent,
      allowedRaw: rawCourseHandicap * (allowancePercent / 100),
      allowedHandicap: player.playingHandicap,
      reduction: lowestPH,
      strokes: isMatch ? player.playingHandicap - lowestPH! : player.playingHandicap,
    }
  })
}

// ============================================
// RESULT SUMMARY
// ============================================

/** One-line summary stored on completion, e.g. "Davy wins 3&2" / "Davy & Joe win · 45 pts". */
export function buildResultSummary(round: {
  format: string
  holes: HoleSetup[]
  players: CasualPlayer[]
}): string {
  if (round.format === 'matchplay') {
    const [p1, p2] = round.players
    const state = calculateMatchState(round.holes, p1, p2)
    const [n1, n2] = displayNames([p1.name, p2.name])
    return formatMatchStatus(state, n1, n2)
  }

  if (round.format === 'fourball_matchplay') {
    const state = calculateFourballMatchState(round.holes, round.players)
    return formatFourballStatus(
      state,
      teamLabel(round.players, 1),
      teamLabel(round.players, 2)
    )
  }

  if (round.format === 'fourball_stableford') {
    const teams = calculateFourballStandings(round.holes, round.players)
    const leaders = teams.filter(t => t.rank === 1)
    if (leaders.length > 1) {
      return `Tied · ${leaders[0].totalPoints} pts each`
    }
    return `${leaders[0].name} win · ${leaders[0].totalPoints} pts`
  }

  // Solo: nobody "wins" a field of one, so report both numbers with the chosen
  // format leading (the same hole scores drive points and gross/net alike)
  if (round.players.length === 1) {
    const [player] = round.players
    const [medal] = calculateStrokeplayStandings(round.holes, round.players)
    const [points] = calculateStablefordStandings(round.holes, round.players)
    const medalText = `net ${medal.netTotal} (gross ${medal.grossTotal})`
    const pointsText = `${points.totalPoints} pts`
    const [label] = displayNames([player.name])
    return isStrokeplay(round.format)
      ? `${label} · ${medalText} · ${pointsText}`
      : `${label} · ${pointsText} · ${medalText}`
  }

  if (isStrokeplay(round.format)) {
    const medal = calculateStrokeplayStandings(round.holes, round.players)
    const medalLabels = displayNames(medal.map(s => s.name))
    const medalLeaders = medal
      .map((s, i) => ({ ...s, label: medalLabels[i] }))
      .filter(s => s.rank === 1)
    if (medalLeaders.length > 1) {
      return `Tied · ${medalLeaders.map(l => l.label).join(' & ')} on net ${medalLeaders[0].netTotal}`
    }
    return `${medalLeaders[0].label} wins · net ${medalLeaders[0].netTotal} (gross ${medalLeaders[0].grossTotal})`
  }

  const standings = calculateStablefordStandings(round.holes, round.players)
  const labels = displayNames(standings.map(s => s.name))
  const leaders = standings
    .map((s, i) => ({ ...s, label: labels[i] }))
    .filter(s => s.rank === 1)
  if (leaders.length > 1) {
    return `Tied · ${leaders.map(l => l.label).join(' & ')} on ${leaders[0].totalPoints} pts`
  }
  return `${leaders[0].label} wins · ${leaders[0].totalPoints} pts`
}

/**
 * Compact display names for bars/chips: the first name alone when it is
 * unique within the group, otherwise disambiguated with the next
 * distinguishing token ("Player 2" stays "Player 2", "John Smith" vs
 * "John Murphy" become "John S." / "John M.") so two players never render
 * identically.
 */
export function displayNames(names: string[]): string[] {
  const firsts = names.map(n => n.trim().split(/\s+/)[0] || n)
  return names.map((name, i) => {
    const clash = firsts.some((f, j) => j !== i && f.toLowerCase() === firsts[i].toLowerCase())
    const parts = name.trim().split(/\s+/)
    if (!clash || parts.length === 1) return firsts[i]
    const last = parts[parts.length - 1]
    return /^[a-z]/i.test(last) ? `${firsts[i]} ${last[0].toUpperCase()}.` : `${firsts[i]} ${last}`
  })
}

/**
 * Maximum-compression labels for tight UI (status bars, totals chips, the
 * workings table, scorecard row labels): multi-word names become initials
 * ("David Burke" → "DB", "Player 2" → "P2", "Player 12" → "P12");
 * single-word names stay as they are. If two players' initials collide the
 * label falls back to the disambiguated first-name form, then to the full
 * name, so no two players ever render identically.
 */
export function initialsLabels(names: string[]): string[] {
  const toInitials = (name: string) => {
    const parts = name.trim().split(/\s+/)
    if (parts.length <= 1) return parts[0] || name
    // Keep numeric tokens whole so "Player 12" → "P12", not "P1"
    return parts.map(p => (/^\d/.test(p) ? p : p[0].toUpperCase())).join('')
  }
  const initials = names.map(toInitials)
  const fallbacks = displayNames(names)
  return initials.map((label, i) => {
    if (!initials.some((l, j) => j !== i && l === label)) return label
    const fb = fallbacks[i]
    return fallbacks.some((f, j) => j !== i && f === fb) ? names[i] : fb
  })
}
