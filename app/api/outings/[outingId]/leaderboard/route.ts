import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import {
  buildLeaderboard,
  ScoreData,
  calculateCompletionPercentage,
} from '@/lib/leaderboard'

// In-memory cache to protect Neon free tier
// 40 phones polling every 30s = 80 req/min → with 15s cache = ~4 DB queries/min
const CACHE_TTL_MS = 15_000
const cache = new Map<string, { data: any; timestamp: number }>()

function getCachedResponse(outingId: string) {
  const entry = cache.get(outingId)
  if (entry && Date.now() - entry.timestamp < CACHE_TTL_MS) {
    return entry.data
  }
  return null
}

function setCachedResponse(outingId: string, data: any) {
  cache.set(outingId, { data, timestamp: Date.now() })
  // Prevent memory leak — clear stale entries older than 5 minutes
  cache.forEach((val, key) => {
    if (Date.now() - val.timestamp > 300_000) cache.delete(key)
  })
}

// Allow scorecard writes to bust the cache (same Vercel instance only)
export function invalidateLeaderboardCache(outingId: string) {
  cache.delete(outingId)
}

// GET - Member-facing leaderboard
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ outingId: string }> }
) {
  try {
    const { outingId } = await params
    const session = await getServerSession(authOptions)

    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Return cached response if fresh (same data for all members)
    const cached = getCachedResponse(outingId)
    if (cached) {
      return NextResponse.json(cached)
    }

    const outing = await prisma.outing.findUnique({
      where: { id: outingId },
      include: {
        scores: {
          include: {
            player: {
              select: {
                id: true,
                name: true,
                profileImageUrl: true,
              }
            },
            holeScores: {
              orderBy: { holeNumber: 'asc' }
            }
          }
        },
        bookings: {
          select: { guests: true }
        },
        courseSetup: {
          select: { tee: { select: { holes: true } } }
        }
      }
    })

    if (!outing) {
      return NextResponse.json({ error: 'Outing not found' }, { status: 404 })
    }

    // Round length (9 or 18) - used by clients for "x/N" progress badges
    const holeCount = Array.isArray(outing.courseSetup?.tee?.holes)
      ? (outing.courseSetup.tee.holes as unknown[]).length
      : 18

    // Allow access if live leaderboard is on OR if scores exist (past events)
    const hasScores = outing.scoresStatus && outing.scoresStatus !== 'no_scores'
    if (!outing.showLiveLeaderboard && !hasScores) {
      return NextResponse.json({ error: 'Leaderboard is not available' }, { status: 403 })
    }

    // Calculate total expected players
    let totalPlayers = outing.bookings.length
    outing.bookings.forEach(b => {
      const guests = JSON.parse(b.guests || '[]')
      totalPlayers += guests.length
    })

    // Build leaderboard using shared utilities
    const scoreData: ScoreData[] = outing.scores.map(score => ({
      id: score.id,
      playerId: score.playerId,
      playerName: score.isGuest ? (score.guestName || 'Guest') : (score.player?.name || 'Unknown'),
      isGuest: score.isGuest,
      totalPoints: score.totalPoints,
      back9Points: score.back9Points,
      back6Points: score.back6Points,
      back3Points: score.back3Points,
      lastHolePoints: score.lastHolePoints,
      didNotPlay: score.didNotPlay,
      isWinner: score.isWinner,
      isRunnerUp: score.isRunnerUp,
      isThird: score.isThird,
      isBestGuest: score.isBestGuest,
    }))

    // Deduplicate guest scores — keep the one with the most data (handles duplicate records bug)
    const deduped: ScoreData[] = []
    const seenGuests = new Map<string, ScoreData>() // key: "bookingId-guestName"
    for (const s of scoreData) {
      if (s.isGuest) {
        const raw = outing.scores.find(sc => sc.id === s.id)
        const key = `${raw?.bookingId}-${raw?.guestName}`
        const existing = seenGuests.get(key)
        if (!existing) {
          seenGuests.set(key, s)
          deduped.push(s)
        } else if (
          (s.totalPoints != null && existing.totalPoints == null) ||
          (s.isBestGuest && !existing.isBestGuest) ||
          (s.isWinner && !existing.isWinner) ||
          (s.isRunnerUp && !existing.isRunnerUp) ||
          (s.isThird && !existing.isThird)
        ) {
          // Replace with better record
          const idx = deduped.indexOf(existing)
          deduped[idx] = s
          seenGuests.set(key, s)
        }
      } else {
        deduped.push(s)
      }
    }

    const leaderboard = buildLeaderboard(deduped)

    // Enrich with profile images, prize info, and holes completed
    const scoreMap = new Map(outing.scores.map(s => [s.id, s]))

    // Collect notable scores (birdies, eagles, aces) across all players
    const notableScores: { playerName: string; holeNumber: number; grossScore: number; par: number; type: string }[] = []

    const enrichedLeaderboard = leaderboard.map(entry => {
      const score = scoreMap.get(entry.id)
      const prizes: string[] = []
      if (score?.isWinner) prizes.push('1st')
      if (score?.isRunnerUp) prizes.push('2nd')
      if (score?.isThird) prizes.push('3rd')
      if (score?.isBestGuest) prizes.push('Best Guest')
      if (score?.isLongestDrive) prizes.push('Longest Drive')
      if (score?.isNearestPin) prizes.push('Nearest Pin')

      // Count holes completed - grossScore is 0 for blob (picked up), null for not entered
      // Also check points !== null as fallback since blob has points=0, not-entered has points=null
      const holesCompleted = score?.holeScores?.filter(h => h.grossScore !== null || h.points !== null).length || 0

      // Find notable scores for this player
      if (score?.holeScores) {
        for (const hole of score.holeScores) {
          if (hole.grossScore === null || hole.grossScore === 0) continue // null = not entered, 0 = blob/picked up
          const diff = hole.grossScore - hole.par
          const playerName = entry.playerName
          if (hole.grossScore === 1) {
            notableScores.push({ playerName, holeNumber: hole.holeNumber, grossScore: hole.grossScore, par: hole.par, type: 'hole_in_one' })
          } else if (diff <= -2) {
            notableScores.push({ playerName, holeNumber: hole.holeNumber, grossScore: hole.grossScore, par: hole.par, type: 'eagle' })
          } else if (diff === -1) {
            notableScores.push({ playerName, holeNumber: hole.holeNumber, grossScore: hole.grossScore, par: hole.par, type: 'birdie' })
          }
        }
      }

      // Build compact hole scores array for detail view
      const holeScores = score?.holeScores?.map(h => ({
        hole: h.holeNumber,
        par: h.par,
        gross: h.grossScore,
        points: h.points,
        si: h.strokeIndex,
      })) || []

      return {
        ...entry,
        profileImageUrl: score?.player?.profileImageUrl || null,
        prizes,
        holesCompleted,
        holeScores,
      }
    })

    // Sort notable scores: aces first, then eagles, then birdies; latest hole number first
    const typeOrder = { hole_in_one: 0, eagle: 1, birdie: 2 }
    notableScores.sort((a, b) => typeOrder[a.type as keyof typeof typeOrder] - typeOrder[b.type as keyof typeof typeOrder] || b.holeNumber - a.holeNumber)

    const scoredPlayers = outing.scores.filter(s => !s.didNotPlay)
    const dnsCount = outing.scores.filter(s => s.didNotPlay).length

    const responseData = {
      outing: {
        id: outing.id,
        name: outing.name,
        date: outing.date,
        venue: outing.venue,
        scoresStatus: outing.scoresStatus,
        scoresFinalized: outing.scoresFinalized,
        allowMemberScoreEntry: outing.allowMemberScoreEntry,
        memberEntryDeadline: outing.memberEntryDeadline,
        holeCount,
      },
      leaderboard: enrichedLeaderboard,
      stats: {
        totalPlayers,
        scoresEntered: scoredPlayers.length,
        didNotPlay: dnsCount,
        completionPercentage: calculateCompletionPercentage(scoredPlayers.length, totalPlayers),
      },
      notableScores: notableScores.slice(0, 10),
      lastUpdated: new Date().toISOString(),
    }

    setCachedResponse(outingId, responseData)

    return NextResponse.json(responseData)
  } catch (error) {
    console.error('Error fetching member leaderboard:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
