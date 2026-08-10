/**
 * Server-side helpers for the Casual Rounds feature.
 *
 * Casual rounds are friendly games (Stableford, Strokeplay, singles matchplay
 * or fourball) that a user scores on their own or against up to 3 players from
 * outside the society. Routes live at /api/casual-rounds and are
 * ownership-checked by createdById, so member rollout only needs the access
 * gate below to change.
 */

import { z } from 'zod'
import type { Session } from 'next-auth'
import {
  HoleSetup,
  getHoleCount,
} from '@/lib/stableford'
import {
  CasualPlayer,
  AllowancePercent,
  FOURBALL_MATCHPLAY_ALLOWANCE,
  FOURBALL_STABLEFORD_ALLOWANCE,
  calculateAllowedPlayingHandicap,
  calculateMatchState,
  calculateStablefordStandings,
  calculateStrokeplayStandings,
  calculateFourballMatchState,
  calculateFourballStandings,
  formatMatchStatus,
  formatFourballStatus,
  teamLabel,
  isFourball,
  isPointsFormat,
  isStrokeplay,
  allowsSolo,
  MatchplayState,
  StablefordStanding,
  StrokeplayStanding,
  FourballMatchState,
  FourballTeamStanding,
} from '@/lib/casual-scoring'

/**
 * Access gate for casual rounds.
 * Phase 2 (2026-08-05): open to all signed-in members. Rounds remain
 * ownership-checked by createdById in every route.
 */
export function canUseCasualRounds(session: Session | null): boolean {
  return !!session?.user
}

// Handicap index range: -10 covers plus handicaps (User.handicap can be
// negative), 54 is the WHS maximum (mirrors guest validation in lib/booking.ts)
const handicapIndexSchema = z.number().min(-10).max(54)

export const createCasualRoundSchema = z.object({
  teeId: z.string().min(1),
  format: z.enum(['stableford', 'strokeplay', 'matchplay', 'fourball_matchplay', 'fourball_stableford']),
  allowance: z.union([z.literal(100), z.literal(95), z.literal(85)]).default(100),
  players: z.array(z.object({
    name: z.string().trim().min(1).max(50),
    handicapIndex: handicapIndexSchema,
    team: z.union([z.literal(1), z.literal(2)]).optional(),
  })).min(1).max(4),
}).refine(
  // Solo needs a format you can score on your own - a match needs an opponent
  data => data.players.length > 1 || allowsSolo(data.format),
  { message: 'Solo rounds are Stableford or Strokeplay only' }
).refine(
  data => data.format !== 'matchplay' || data.players.length === 2,
  { message: 'Matchplay requires exactly 2 players' }
).refine(
  data => !isFourball(data.format) || data.players.length === 4,
  { message: 'Fourball requires exactly 4 players' }
).refine(
  data => !isFourball(data.format) ||
    (data.players.filter(p => p.team === 1).length === 2 &&
     data.players.filter(p => p.team === 2).length === 2),
  { message: 'Fourball needs two teams of 2' }
)

export const updateCasualScoresSchema = z.object({
  scores: z.array(z.object({
    position: z.number().int().min(1).max(4),
    holes: z.array(z.object({
      hole: z.number().int().min(1).max(18),
      gross: z.number().int().min(0).max(20).nullable(),
    })).min(1),
  })).min(1),
})

export const casualRoundActionSchema = z.object({
  action: z.enum(['complete', 'reopen']),
})

export type CreateCasualRoundInput = z.infer<typeof createCasualRoundSchema>

/**
 * The allowance a round actually stores and applies (WHS Appendix C):
 * Stableford and Strokeplay = the user's 100/95/85 toggle; singles matchplay =
 * 100 (strokes come from the PH difference); fourball matchplay = 90; fourball
 * stableford = 85.
 *
 * This switch is exhaustive on the zod enum on purpose: adding a format breaks
 * the build here until it's wired, which is the only compile-time signal in the
 * whole feature (every other format branch fails silently into Stableford).
 */
export function allowanceForFormat(input: Pick<CreateCasualRoundInput, 'format' | 'allowance'>): AllowancePercent {
  switch (input.format) {
    case 'stableford': return input.allowance
    case 'strokeplay': return input.allowance
    case 'matchplay': return 100
    case 'fourball_matchplay': return FOURBALL_MATCHPLAY_ALLOWANCE
    case 'fourball_stableford': return FOURBALL_STABLEFORD_ALLOWANCE
  }
}

/**
 * Build the players JSON blob at round creation: snapshots each player's
 * handicap index, 100% course handicap (for the workings panel) and
 * allowance-applied playing handicap for the chosen tee and format.
 * Player 1 is always the session user.
 */
export function buildPlayersFromInput(
  input: CreateCasualRoundInput,
  sessionUser: { id: string; name: string },
  tee: { courseRating: number | null; slopeRating: number | null; par: number; holes: unknown }
): CasualPlayer[] {
  const holeCount = getHoleCount(tee)
  const allowance = allowanceForFormat(input)
  // Quick Setup fallback matches the outing scorecard route (and effectiveRatings)
  const courseRating = tee.courseRating || tee.par
  const slopeRating = tee.slopeRating || 113

  return input.players.map((player, index) => ({
    position: index + 1,
    name: index === 0 ? sessionUser.name : player.name,
    userId: index === 0 ? sessionUser.id : null,
    handicapIndex: player.handicapIndex,
    courseHandicap: calculateAllowedPlayingHandicap(
      player.handicapIndex, courseRating, slopeRating, tee.par, holeCount, 100
    ),
    playingHandicap: calculateAllowedPlayingHandicap(
      player.handicapIndex, courseRating, slopeRating, tee.par, holeCount, allowance
    ),
    ...(isFourball(input.format) ? { team: player.team } : {}),
    grossScores: Array<number | null>(holeCount).fill(null),
  }))
}

/** Parse the players JSON column back into typed players. */
export function parseCasualPlayers(players: unknown): CasualPlayer[] {
  return players as CasualPlayer[]
}

/** Parse the holes JSON column back into typed hole setups. */
export function parseCasualHoles(holes: unknown): HoleSetup[] {
  return holes as HoleSetup[]
}

export interface CasualDerivedState {
  matchState: MatchplayState | null
  matchStatus: string | null // singles OR fourball matchplay status line
  standings: StablefordStanding[] | null // individual points (also filled for fourball stableford)
  strokeplayStandings: StrokeplayStanding[] | null // gross/net medal standings
  fourballState: FourballMatchState | null
  teamStandings: FourballTeamStanding[] | null
}

/**
 * Server-computed live state included in round GET/PUT responses so the
 * client renders from one payload (same lib runs client-side for instant
 * feedback while typing).
 */
export function buildDerivedState(round: {
  format: string
  holes: unknown
  players: unknown
}): CasualDerivedState {
  const holes = parseCasualHoles(round.holes)
  const players = parseCasualPlayers(round.players)
  const none: CasualDerivedState = {
    matchState: null,
    matchStatus: null,
    standings: null,
    strokeplayStandings: null,
    fourballState: null,
    teamStandings: null,
  }

  if (round.format === 'matchplay') {
    const matchState = calculateMatchState(holes, players[0], players[1])
    return {
      ...none,
      matchState,
      matchStatus: formatMatchStatus(matchState, players[0].name, players[1].name),
    }
  }
  if (round.format === 'fourball_matchplay') {
    const fourballState = calculateFourballMatchState(holes, players)
    return {
      ...none,
      fourballState,
      matchStatus: formatFourballStatus(fourballState, teamLabel(players, 1), teamLabel(players, 2)),
    }
  }
  if (round.format === 'fourball_stableford') {
    return {
      ...none,
      teamStandings: calculateFourballStandings(holes, players),
      // Individual points feed the "which ball counted" story
      standings: calculateStablefordStandings(holes, players),
    }
  }
  // Stableford and Strokeplay. Gate the SECOND table on player count, not
  // format: a solo round shows points AND gross/net whichever it was started
  // as, because the same hole scores drive both.
  const solo = players.length === 1
  return {
    ...none,
    standings:
      isPointsFormat(round.format) || solo ? calculateStablefordStandings(holes, players) : null,
    strokeplayStandings:
      isStrokeplay(round.format) || solo ? calculateStrokeplayStandings(holes, players) : null,
  }
}
