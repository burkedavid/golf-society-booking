/**
 * Score recalculation utilities.
 *
 * When admin changes a tee's slope/CR/par/holes, or changes which tee an outing uses,
 * or modifies a member's handicap cuts — stored playingHandicap on scores becomes stale
 * AND all hole_scores.points were calculated using the stale PH.
 *
 * These utilities recalculate stored scores so they reflect current tee + handicap state.
 *
 * Submitted/verified scores are NOT recalculated by default — they represent a "signed card"
 * and should only change if admin explicitly does so via the score edit UI.
 */

import { prisma } from '@/lib/db'
import {
  calculatePlayingHandicap,
  calculateStrokesReceived,
  calculateStablefordPoints,
  calculateTotalPoints,
  calculateCountback,
  HoleSetup,
} from '@/lib/stableford'
import { getEffectiveCut } from '@/lib/handicap-cuts'

interface RecalcResult {
  scoreId: string
  oldPlayingHandicap: number | null
  newPlayingHandicap: number
  oldTotal: number | null
  newTotal: number
}

/**
 * Recalculate a single score's playingHandicap and all its hole points.
 * Returns the old/new values for logging or skips silently if no recalculation needed.
 *
 * @param scoreId - The score to recalculate
 * @param options.skipSubmitted - If true (default), don't touch submitted scores
 * @returns RecalcResult or null if skipped
 */
export async function recalculateScore(
  scoreId: string,
  options: { skipSubmitted?: boolean } = {}
): Promise<RecalcResult | null> {
  const skipSubmitted = options.skipSubmitted ?? true

  const score = await prisma.score.findUnique({
    where: { id: scoreId },
    include: {
      outing: {
        include: {
          courseSetup: {
            include: { tee: true }
          }
        }
      },
      booking: true,
      holeScores: { orderBy: { holeNumber: 'asc' } }
    }
  })

  if (!score) return null
  if (skipSubmitted && score.isSubmitted) return null
  if (!score.outing.courseSetup) return null
  if (score.didNotPlay) return null

  const tee = score.outing.courseSetup.tee
  const holeSetup = tee.holes as unknown as HoleSetup[]

  // Calculate fresh playing handicap
  let handicapIndex: number
  if (score.isGuest) {
    // Guest handicap stored in booking JSON
    const guests = JSON.parse((score.booking?.guests as string) || '[]') as Array<{ name: string; handicap?: number }>
    const guest = guests.find(g => g.name === score.guestName)
    handicapIndex = guest?.handicap ?? 28
  } else if (score.playerId) {
    const player = await prisma.user.findUnique({
      where: { id: score.playerId },
      select: { handicap: true }
    })
    if (!player) return null
    // Apply cuts (excluding cuts tied to this outing — they don't affect their own outing's scores).
    // Note: SQL `outingId != X` excludes NULLs, so explicitly include null-outing cuts.
    const cuts = await prisma.handicapCut.findMany({
      where: {
        userId: score.playerId,
        expiresAt: { gt: new Date() },
        OR: [
          { outingId: null },
          { outingId: { not: score.outingId } }
        ]
      },
      select: { amount: true }
    })
    const totalCut = score.outing.applyHandicapCuts ? cuts.reduce((sum, c) => sum + c.amount, 0) : 0
    handicapIndex = player.handicap - totalCut
  } else {
    return null
  }

  const newPlayingHandicap = calculatePlayingHandicap(
    handicapIndex,
    tee.courseRating,
    tee.slopeRating,
    tee.par,
    holeSetup.length
  )

  const oldPlayingHandicap = score.playingHandicap
  const oldTotal = score.totalPoints

  // Recalculate hole points for every hole that has data
  const recalculatedHoles = score.holeScores.map(h => {
    const setup = holeSetup[h.holeNumber - 1]
    if (!setup) return null
    const strokesReceived = calculateStrokesReceived(newPlayingHandicap, setup.strokeIndex, holeSetup.length)
    const points = h.grossScore !== null
      ? calculateStablefordPoints(h.grossScore, setup.par, strokesReceived)
      : null
    const isBlob = h.grossScore === 0
    const netScore = h.grossScore !== null && !isBlob ? h.grossScore - strokesReceived : null

    return {
      id: h.id,
      par: setup.par,
      strokeIndex: setup.strokeIndex,
      strokesReceived,
      points,
      netScore,
    }
  }).filter((h): h is NonNullable<typeof h> => h !== null)

  // Calculate new totals. Countback only valid for a complete round (9 or 18 holes).
  // For partial rounds, leave countback fields null (they'll be set on submission).
  const allPoints = recalculatedHoles.map(h => h.points ?? 0)
  const newTotal = calculateTotalPoints(allPoints)
  const hasAllHoles = recalculatedHoles.length === holeSetup.length
  const countback = hasAllHoles ? calculateCountback(allPoints) : null

  // Update score record + all hole scores in a transaction
  await prisma.$transaction([
    prisma.score.update({
      where: { id: scoreId },
      data: {
        playingHandicap: newPlayingHandicap,
        totalPoints: newTotal,
        ...(countback ? {
          back9Points: countback.back9Points,
          back6Points: countback.back6Points,
          back3Points: countback.back3Points,
          lastHolePoints: countback.lastHolePoints,
        } : {}),
      }
    }),
    ...recalculatedHoles.map(h =>
      prisma.holeScore.update({
        where: { id: h.id },
        data: {
          par: h.par,
          strokeIndex: h.strokeIndex,
          strokesReceived: h.strokesReceived,
          points: h.points,
          netScore: h.netScore,
        }
      })
    )
  ])

  return {
    scoreId,
    oldPlayingHandicap,
    newPlayingHandicap,
    oldTotal,
    newTotal,
  }
}

/**
 * Recalculate all scores for a given outing (e.g. when course setup changes tee).
 */
export async function recalculateOutingScores(
  outingId: string,
  options: { skipSubmitted?: boolean } = {}
): Promise<RecalcResult[]> {
  const scores = await prisma.score.findMany({
    where: {
      outingId,
      ...(options.skipSubmitted !== false ? { isSubmitted: false } : {}),
      didNotPlay: false,
    },
    select: { id: true }
  })

  const results: RecalcResult[] = []
  for (const s of scores) {
    const result = await recalculateScore(s.id, options)
    if (result) results.push(result)
  }
  return results
}

/**
 * Recalculate all scores using a given tee (e.g. when slope/CR/par/holes change).
 */
export async function recalculateScoresForTee(
  teeId: string,
  options: { skipSubmitted?: boolean } = {}
): Promise<RecalcResult[]> {
  const outings = await prisma.outing.findMany({
    where: { courseSetup: { teeId } },
    select: { id: true }
  })

  const results: RecalcResult[] = []
  for (const outing of outings) {
    const outingResults = await recalculateOutingScores(outing.id, options)
    results.push(...outingResults)
  }
  return results
}

/**
 * Recalculate all in-progress scores for a member (e.g. when their cuts/handicap change).
 */
export async function recalculateScoresForMember(
  userId: string,
  options: { skipSubmitted?: boolean } = {}
): Promise<RecalcResult[]> {
  const scores = await prisma.score.findMany({
    where: {
      playerId: userId,
      ...(options.skipSubmitted !== false ? { isSubmitted: false } : {}),
      didNotPlay: false,
    },
    select: { id: true }
  })

  const results: RecalcResult[] = []
  for (const s of scores) {
    const result = await recalculateScore(s.id, options)
    if (result) results.push(result)
  }
  return results
}
