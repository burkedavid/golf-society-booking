/**
 * Server-side helpers for the Casual Rounds feature.
 *
 * Casual rounds are friendly games (Stableford or singles matchplay) that a
 * user scores against up to 3 players from outside the society. Routes live
 * at /api/casual-rounds and are ownership-checked by createdById, so member
 * rollout only needs the access gate below to change.
 */

import { z } from 'zod'
import type { Session } from 'next-auth'
import {
  HoleSetup,
  getHoleCount,
} from '@/lib/stableford'
import {
  CasualPlayer,
  CasualAllowance,
  calculateAllowedPlayingHandicap,
  calculateMatchState,
  calculateStablefordStandings,
  formatMatchStatus,
  MatchplayState,
  StablefordStanding,
} from '@/lib/casual-scoring'

/**
 * Access gate for casual rounds.
 * Phase 1: admin-only while the feature is trialled.
 * Member rollout: change this to `return !!session?.user`.
 */
export function canUseCasualRounds(session: Session | null): boolean {
  return session?.user?.role === 'admin'
}

// Handicap index range: -10 covers plus handicaps (User.handicap can be
// negative), 54 is the WHS maximum (mirrors guest validation in lib/booking.ts)
const handicapIndexSchema = z.number().min(-10).max(54)

export const createCasualRoundSchema = z.object({
  teeId: z.string().min(1),
  format: z.enum(['stableford', 'matchplay']),
  allowance: z.union([z.literal(100), z.literal(95)]).default(100),
  players: z.array(z.object({
    name: z.string().trim().min(1).max(50),
    handicapIndex: handicapIndexSchema,
  })).min(2).max(4),
}).refine(
  data => data.format !== 'matchplay' || data.players.length === 2,
  { message: 'Matchplay requires exactly 2 players' }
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
 * Build the players JSON blob at round creation: snapshots each player's
 * handicap index and computes their playing handicap for the chosen tee,
 * format and allowance. Player 1 is always the session user.
 */
export function buildPlayersFromInput(
  input: CreateCasualRoundInput,
  sessionUser: { id: string; name: string },
  tee: { courseRating: number | null; slopeRating: number | null; par: number; holes: unknown }
): CasualPlayer[] {
  const holeCount = getHoleCount(tee)
  // Matchplay strokes come from the PH difference at 100% (WHS Appendix C);
  // the selectable allowance only applies to Stableford
  const allowance: CasualAllowance = input.format === 'stableford' ? input.allowance : 100

  return input.players.map((player, index) => ({
    position: index + 1,
    name: index === 0 ? sessionUser.name : player.name,
    userId: index === 0 ? sessionUser.id : null,
    handicapIndex: player.handicapIndex,
    playingHandicap: calculateAllowedPlayingHandicap(
      player.handicapIndex,
      // Quick Setup fallback matches the outing scorecard route
      tee.courseRating || tee.par,
      tee.slopeRating || 113,
      tee.par,
      holeCount,
      allowance
    ),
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
  matchStatus: string | null
  standings: StablefordStanding[] | null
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

  if (round.format === 'matchplay') {
    const matchState = calculateMatchState(holes, players[0], players[1])
    return {
      matchState,
      matchStatus: formatMatchStatus(matchState, players[0].name, players[1].name),
      standings: null,
    }
  }
  return {
    matchState: null,
    matchStatus: null,
    standings: calculateStablefordStandings(holes, players),
  }
}
