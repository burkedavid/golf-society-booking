import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { z } from 'zod'
import { calculatePlayingHandicap, getHoleCount } from '@/lib/stableford'

// Schema for score validation
// Stableford: 0-5 points per hole, typically max ~54 for 18 holes (3 pts/hole avg)
const scoreSchema = z.object({
  id: z.string().optional(),
  playerId: z.string().nullable().optional(),
  guestName: z.string().nullable().optional(),
  isGuest: z.boolean(),
  bookingId: z.string().nullable().optional(),
  totalPoints: z.number().min(0).nullable().optional(),
  back9Points: z.number().min(0).nullable().optional(),
  back6Points: z.number().min(0).nullable().optional(),
  back3Points: z.number().min(0).nullable().optional(),
  lastHolePoints: z.number().min(0).nullable().optional(),
  didNotPlay: z.boolean().optional(),
  playingHandicap: z.number().nullable().optional(),
  notes: z.string().nullable().optional(),
})

const bulkScoreSchema = z.object({
  scores: z.array(scoreSchema),
})

// Helper to calculate positions with countback
function calculatePositions(scores: Array<{
  id: string
  totalPoints: number | null
  back9Points: number | null
  back6Points: number | null
  back3Points: number | null
  lastHolePoints: number | null
  didNotPlay: boolean
  isGuest: boolean
}>, guestsEligibleForPodium: boolean) {
  // Filter out DNS players and those without scores
  const scoredPlayers = scores.filter(s => !s.didNotPlay && s.totalPoints != null)

  // Sort by total points (desc), then countback fields
  const sorted = [...scoredPlayers].sort((a, b) => {
    if ((b.totalPoints ?? 0) !== (a.totalPoints ?? 0)) return (b.totalPoints ?? 0) - (a.totalPoints ?? 0)
    if ((b.back9Points ?? 0) !== (a.back9Points ?? 0)) return (b.back9Points ?? 0) - (a.back9Points ?? 0)
    if ((b.back6Points ?? 0) !== (a.back6Points ?? 0)) return (b.back6Points ?? 0) - (a.back6Points ?? 0)
    if ((b.back3Points ?? 0) !== (a.back3Points ?? 0)) return (b.back3Points ?? 0) - (a.back3Points ?? 0)
    return (b.lastHolePoints ?? 0) - (a.lastHolePoints ?? 0)
  })

  // Check if two scores are equal (for tie detection)
  const isSameScore = (a: typeof sorted[0], b: typeof sorted[0]) => {
    return a.totalPoints === b.totalPoints &&
           (a.back9Points ?? 0) === (b.back9Points ?? 0) &&
           (a.back6Points ?? 0) === (b.back6Points ?? 0) &&
           (a.back3Points ?? 0) === (b.back3Points ?? 0) &&
           (a.lastHolePoints ?? 0) === (b.lastHolePoints ?? 0)
  }

  // Assign positions
  let position = 1
  const results: Record<string, { position: number; isTied: boolean }> = {}

  sorted.forEach((score, index) => {
    const prev = sorted[index - 1]
    const isTied = prev ? isSameScore(score, prev) : false

    if (!isTied && index > 0) {
      position = index + 1
    }

    results[score.id] = { position, isTied }
  })

  // Determine podium positions (considering guest eligibility)
  const podiumEligible = sorted.filter(s => guestsEligibleForPodium || !s.isGuest)
  const winner = podiumEligible[0]?.id
  const runnerUp = podiumEligible[1]?.id
  const third = podiumEligible[2]?.id

  // Find best guest (highest scoring guest)
  const guests = sorted.filter(s => s.isGuest)
  const bestGuest = guests[0]?.id

  return { results, winner, runnerUp, third, bestGuest }
}

// GET - Retrieve all scores for an outing
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: outingId } = await params
    const session = await getServerSession(authOptions)

    if (!session?.user || session.user.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const now = new Date()

    // Fetch outing with bookings, scores, and member handicap cuts
    const outing = await prisma.outing.findUnique({
      where: { id: outingId },
      include: {
        bookings: {
          include: {
            user: {
              select: {
                id: true,
                name: true,
                handicap: true,
                profileImageUrl: true,
                handicapCuts: {
                  where: { expiresAt: { gt: now } },
                  select: { amount: true, outingId: true }
                }
              }
            }
          }
        },
        scores: {
          include: {
            player: {
              select: {
                id: true,
                name: true,
                handicap: true,
                profileImageUrl: true,
              }
            }
          }
        },
        courseSetup: {
          include: {
            tee: {
              include: {
                course: true
              }
            }
          }
        }
      }
    })

    if (!outing) {
      return NextResponse.json({ error: 'Outing not found' }, { status: 404 })
    }

    // Build list of all players (members + guests from bookings)
    const players: Array<{
      id: string
      name: string
      isGuest: boolean
      handicap: number | null
      handicapCut: number | null
      cutFromThisOuting: boolean
      profileImageUrl: string | null
      bookingId: string
      score: typeof outing.scores[0] | null
    }> = []

    // Track which scores have been assigned to avoid duplicates
    const assignedScoreIds = new Set<string>()

    for (const booking of outing.bookings) {
      // Add member with their active handicap cut
      const memberScore = outing.scores.find(s => s.playerId === booking.user.id)
      if (memberScore) assignedScoreIds.add(memberScore.id)

      // Calculate total active cut and check if any cut came from THIS outing
      // Inter-society outings ignore cuts entirely
      const activeCuts = outing.applyHandicapCuts ? (booking.user.handicapCuts || []) : []
      const totalCut = activeCuts.reduce((sum, cut) => sum + cut.amount, 0)
      const cutFromThisOuting = activeCuts.some(cut => cut.outingId === outingId)

      players.push({
        id: booking.user.id,
        name: booking.user.name,
        isGuest: false,
        handicap: booking.user.handicap,
        handicapCut: totalCut > 0 ? totalCut : null,
        cutFromThisOuting,
        profileImageUrl: booking.user.profileImageUrl,
        bookingId: booking.id,
        score: memberScore || null,
      })

      // Add guests from booking - match scores in order to handle duplicate names
      const guests = JSON.parse(booking.guests || '[]') as Array<{ name: string; handicap?: number }>
      const bookingGuestScores = outing.scores.filter(s =>
        s.isGuest && s.bookingId === booking.id && !assignedScoreIds.has(s.id)
      )

      guests.forEach((guest, index) => {
        // Find best unassigned score matching this guest's name
        // Prefer scores with totalPoints set (handles duplicate records from prize assignment bug)
        const matchingScores = bookingGuestScores
          .filter(s => s.guestName === guest.name && !assignedScoreIds.has(s.id))
          .sort((a, b) => {
            // Prefer: has points > has prize > no data
            if (a.totalPoints != null && b.totalPoints == null) return -1
            if (a.totalPoints == null && b.totalPoints != null) return 1
            if ((a.isBestGuest || a.isWinner || a.isRunnerUp || a.isThird) && !(b.isBestGuest || b.isWinner || b.isRunnerUp || b.isThird)) return -1
            return 0
          })
        const guestScore = matchingScores[0] || null
        if (guestScore) assignedScoreIds.add(guestScore.id)

        players.push({
          id: `guest-${booking.id}-${index}`,
          name: guest.name,
          isGuest: true,
          handicap: guest.handicap ?? null,
          handicapCut: null, // Guests don't have cuts
          cutFromThisOuting: false,
          profileImageUrl: null,
          bookingId: booking.id,
          score: guestScore || null,
        })
      })
    }

    return NextResponse.json({
      outing: {
        id: outing.id,
        name: outing.name,
        date: outing.date,
        venue: outing.venue,
        scoresStatus: outing.scoresStatus,
        scoresFinalized: outing.scoresFinalized,
        guestsEligibleForPodium: outing.guestsEligibleForPodium,
        allowMemberScoreEntry: outing.allowMemberScoreEntry,
        memberEntryDeadline: outing.memberEntryDeadline,
        showLiveLeaderboard: outing.showLiveLeaderboard,
        applyHandicapCuts: outing.applyHandicapCuts,
      },
      players,
      scores: outing.scores,
      courseSetup: outing.courseSetup,
    })
  } catch (error) {
    console.error('Error fetching scores:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// POST - Save/update scores (bulk)
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: outingId } = await params
    const session = await getServerSession(authOptions)

    if (!session?.user || session.user.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const validation = bulkScoreSchema.safeParse(body)

    if (!validation.success) {
      return NextResponse.json({
        error: 'Invalid score data',
        details: validation.error.errors
      }, { status: 400 })
    }

    // Check outing exists and is not finalized
    const outing = await prisma.outing.findUnique({
      where: { id: outingId },
    })

    if (!outing) {
      return NextResponse.json({ error: 'Outing not found' }, { status: 404 })
    }

    if (outing.scoresFinalized) {
      return NextResponse.json({ error: 'Scores are finalized and cannot be edited' }, { status: 400 })
    }

    const { scores } = validation.data
    const recordedById = session.user.id

    // Fetch course setup for PH calculation
    const courseSetup = await prisma.courseSetup.findUnique({
      where: { outingId },
      include: { tee: true }
    })

    // Pre-fetch player handicap data for PH calculation
    const now = new Date()
    const playerIds = scores.filter(s => s.playerId && !s.isGuest).map(s => s.playerId!).filter(Boolean)
    const playerData = playerIds.length > 0 ? await prisma.user.findMany({
      where: { id: { in: playerIds } },
      select: {
        id: true,
        handicap: true,
        handicapCuts: {
          where: { expiresAt: { gt: now } },
          select: { amount: true, outingId: true }
        }
      }
    }) : []
    const playerMap = new Map(playerData.map(p => [p.id, p]))

    let saved = 0
    let updated = 0
    const errors: Array<{ index: number; message: string }> = []

    // Process each score
    for (let i = 0; i < scores.length; i++) {
      const score = scores[i]

      // Calculate playing handicap if not provided
      let ph = score.playingHandicap
      if (ph == null && courseSetup && score.playerId) {
        const player = playerMap.get(score.playerId)
        if (player) {
          const totalCut = outing.applyHandicapCuts
            ? player.handicapCuts
                .filter(c => c.outingId !== outingId)
                .reduce((sum, c) => sum + c.amount, 0)
            : 0
          const cutAdj = player.handicap - totalCut
          ph = calculatePlayingHandicap(cutAdj, (courseSetup.tee as any).courseRating, (courseSetup.tee as any).slopeRating, courseSetup.tee.par, getHoleCount(courseSetup.tee))
        }
      }

      try {
        if (score.id) {
          // Update existing score
          await prisma.score.update({
            where: { id: score.id },
            data: {
              totalPoints: score.totalPoints,
              back9Points: score.back9Points,
              back6Points: score.back6Points,
              back3Points: score.back3Points,
              lastHolePoints: score.lastHolePoints,
              didNotPlay: score.didNotPlay ?? false,
              playingHandicap: ph,
              notes: score.notes,
            }
          })
          updated++
        } else {
          // Create new score
          await prisma.score.create({
            data: {
              outingId,
              playerId: score.isGuest ? null : score.playerId,
              guestName: score.isGuest ? score.guestName : null,
              isGuest: score.isGuest,
              bookingId: score.bookingId,
              totalPoints: score.totalPoints,
              back9Points: score.back9Points,
              back6Points: score.back6Points,
              back3Points: score.back3Points,
              lastHolePoints: score.lastHolePoints,
              didNotPlay: score.didNotPlay ?? false,
              playingHandicap: ph,
              notes: score.notes,
              recordedById,
            }
          })
          saved++
        }
      } catch (err) {
        errors.push({ index: i, message: err instanceof Error ? err.message : 'Unknown error' })
      }
    }

    // Update outing scores status
    const allScores = await prisma.score.findMany({
      where: { outingId }
    })

    const bookings = await prisma.booking.findMany({
      where: { outingId },
      select: { guests: true }
    })

    // Count total expected players
    let totalPlayers = bookings.length // members
    bookings.forEach(b => {
      const guests = JSON.parse(b.guests || '[]')
      totalPlayers += guests.length
    })

    const scoresEntered = allScores.filter(s => s.totalPoints != null || s.didNotPlay).length

    let scoresStatus = 'no_scores'
    if (scoresEntered > 0 && scoresEntered < totalPlayers) {
      scoresStatus = 'partial'
    } else if (scoresEntered >= totalPlayers) {
      scoresStatus = 'complete'
    }

    await prisma.outing.update({
      where: { id: outingId },
      data: { scoresStatus }
    })

    return NextResponse.json({
      success: true,
      saved,
      updated,
      errors,
      scoresStatus,
    })
  } catch (error) {
    console.error('Error saving scores:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// DELETE - Clear all scores for an outing
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: outingId } = await params
    const session = await getServerSession(authOptions)

    if (!session?.user || session.user.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Check outing exists and is not finalized
    const outing = await prisma.outing.findUnique({
      where: { id: outingId },
    })

    if (!outing) {
      return NextResponse.json({ error: 'Outing not found' }, { status: 404 })
    }

    if (outing.scoresFinalized) {
      return NextResponse.json({ error: 'Scores are finalized and cannot be deleted' }, { status: 400 })
    }

    // Delete all scores for this outing
    const deleted = await prisma.score.deleteMany({
      where: { outingId }
    })

    // Update outing status
    await prisma.outing.update({
      where: { id: outingId },
      data: { scoresStatus: 'no_scores' }
    })

    return NextResponse.json({
      success: true,
      deleted: deleted.count,
    })
  } catch (error) {
    console.error('Error deleting scores:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
