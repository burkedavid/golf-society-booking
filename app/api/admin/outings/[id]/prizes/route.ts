import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { z } from 'zod'

const prizeAssignmentSchema = z.object({
  // Auto-assigned based on leaderboard position (can be overridden)
  winnerId: z.string().nullable().optional(),
  runnerUpId: z.string().nullable().optional(),
  thirdId: z.string().nullable().optional(),
  // Manually assigned prizes
  bestGuestId: z.string().nullable().optional(),
  longestDriveId: z.string().nullable().optional(),
  nearestPinId: z.string().nullable().optional(),
})

// POST - Assign prizes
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
    const validation = prizeAssignmentSchema.safeParse(body)

    if (!validation.success) {
      return NextResponse.json({
        error: 'Invalid prize data',
        details: validation.error.errors
      }, { status: 400 })
    }

    // Check outing exists
    const outing = await prisma.outing.findUnique({
      where: { id: outingId },
    })

    if (!outing) {
      return NextResponse.json({ error: 'Outing not found' }, { status: 404 })
    }

    if (outing.scoresFinalized) {
      return NextResponse.json({ error: 'Scores are finalized and prizes cannot be changed' }, { status: 400 })
    }

    const { winnerId, runnerUpId, thirdId, bestGuestId, longestDriveId, nearestPinId } = validation.data

    // Fetch scores being assigned to validate eligibility
    // Deduplicate IDs — a player can hold multiple prizes (e.g., guest wins podium + best guest)
    // Exclude "unscored-" IDs (guests without score records) — they'll be created during assignment
    const scoreIdsToValidate = Array.from(new Set(
      [winnerId, runnerUpId, thirdId, bestGuestId, longestDriveId, nearestPinId]
        .filter(Boolean)
        .filter(id => !id!.startsWith('unscored-')) as string[]
    ))

    if (scoreIdsToValidate.length > 0) {
      const scoresToValidate = await prisma.score.findMany({
        where: { id: { in: scoreIdsToValidate }, outingId },
        select: { id: true, isGuest: true, guestName: true, player: { select: { name: true } } }
      })

      // Verify all requested score IDs were found (prevents cross-outing assignment)
      if (scoresToValidate.length !== scoreIdsToValidate.length) {
        return NextResponse.json({ error: 'One or more score IDs do not belong to this outing' }, { status: 400 })
      }

      const scoreMap = new Map(scoresToValidate.map(s => [s.id, s]))

      // Validate: Guests can't win podium if guestsEligibleForPodium is false
      if (!outing.guestsEligibleForPodium) {
        const podiumIds = [winnerId, runnerUpId, thirdId].filter(Boolean) as string[]
        for (const podiumId of podiumIds) {
          const score = scoreMap.get(podiumId)
          if (score?.isGuest) {
            const guestName = score.guestName || 'Guest'
            const position = podiumId === winnerId ? '1st' : podiumId === runnerUpId ? '2nd' : '3rd'
            return NextResponse.json({
              error: `${guestName} cannot be assigned ${position} place - guests are not eligible for podium prizes in this outing`
            }, { status: 400 })
          }
        }
      }

      // Validate: Best Guest must actually be a guest (skip for unscored guests — they're always guests)
      if (bestGuestId && !bestGuestId.startsWith('unscored-')) {
        const bestGuestScore = scoreMap.get(bestGuestId)
        if (bestGuestScore && !bestGuestScore.isGuest) {
          const memberName = bestGuestScore.player?.name || 'Member'
          return NextResponse.json({
            error: `${memberName} cannot be assigned Best Guest - they are a member, not a guest`
          }, { status: 400 })
        }
      }
    }

    // Clear all existing prize assignments for this outing
    await prisma.score.updateMany({
      where: { outingId },
      data: {
        isWinner: false,
        isRunnerUp: false,
        isThird: false,
        isBestGuest: false,
        isLongestDrive: false,
        isNearestPin: false,
      }
    })

    // Assign prizes
    const updates: Promise<unknown>[] = []

    if (winnerId) {
      updates.push(prisma.score.update({
        where: { id: winnerId },
        data: { isWinner: true }
      }))
    }

    if (runnerUpId) {
      updates.push(prisma.score.update({
        where: { id: runnerUpId },
        data: { isRunnerUp: true }
      }))
    }

    if (thirdId) {
      updates.push(prisma.score.update({
        where: { id: thirdId },
        data: { isThird: true }
      }))
    }

    if (bestGuestId) {
      if (bestGuestId.startsWith('unscored-')) {
        // Guest has no score record — find or create one with the prize flag
        const bookingsForGuest = await prisma.booking.findMany({
          where: { outingId },
          select: { id: true, guests: true }
        })
        let foundBookingId: string | null = null
        let foundGuestName: string | null = null
        for (const b of bookingsForGuest) {
          const gList = JSON.parse((b.guests as string) || '[]') as Array<{ name: string }>
          for (const g of gList) {
            if (`unscored-${b.id}-${g.name}` === bestGuestId) {
              foundBookingId = b.id
              foundGuestName = g.name
              break
            }
          }
          if (foundBookingId) break
        }
        if (foundBookingId && foundGuestName) {
          // Check if a score record already exists for this guest (from a previous save)
          const existing = await prisma.score.findFirst({
            where: { outingId, bookingId: foundBookingId, guestName: foundGuestName, isGuest: true }
          })
          if (existing) {
            updates.push(prisma.score.update({
              where: { id: existing.id },
              data: { isBestGuest: true }
            }))
          } else {
            updates.push(prisma.score.create({
              data: {
                outingId,
                bookingId: foundBookingId,
                guestName: foundGuestName,
                isGuest: true,
                isBestGuest: true,
                didNotPlay: false,
                recordedById: session.user.id,
              }
            }))
          }
        }
      } else {
        updates.push(prisma.score.update({
          where: { id: bestGuestId },
          data: { isBestGuest: true }
        }))
      }
    }

    if (longestDriveId) {
      updates.push(prisma.score.update({
        where: { id: longestDriveId },
        data: { isLongestDrive: true }
      }))
    }

    if (nearestPinId) {
      updates.push(prisma.score.update({
        where: { id: nearestPinId },
        data: { isNearestPin: true }
      }))
    }

    await Promise.all(updates)

    return NextResponse.json({
      success: true,
      message: 'Prizes assigned successfully'
    })
  } catch (error) {
    console.error('Error assigning prizes:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// GET - Get current prize assignments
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

    const scores = await prisma.score.findMany({
      where: { outingId },
      include: {
        player: {
          select: {
            id: true,
            name: true,
            profileImageUrl: true,
          }
        }
      }
    })

    const winner = scores.find(s => s.isWinner)
    const runnerUp = scores.find(s => s.isRunnerUp)
    const third = scores.find(s => s.isThird)
    const bestGuest = scores.find(s => s.isBestGuest)
    const longestDrive = scores.find(s => s.isLongestDrive)
    const nearestPin = scores.find(s => s.isNearestPin)

    // Get eligible players for each prize dropdown
    const allPlayers = scores
      .filter(s => !s.didNotPlay && s.totalPoints != null)
      .map(s => ({
        id: s.id,
        playerId: s.playerId,  // User ID for member scores (null for guests)
        name: s.isGuest ? s.guestName : s.player?.name,
        isGuest: s.isGuest,
        totalPoints: s.totalPoints,
        profileImageUrl: s.player?.profileImageUrl || null,
      }))
      .sort((a, b) => (b.totalPoints ?? 0) - (a.totalPoints ?? 0))

    // For best guest dropdown: include guests from bookings who may not have scores
    const bookings = await prisma.booking.findMany({
      where: { outingId },
      select: { id: true, guests: true, user: { select: { name: true } } }
    })
    // Include ALL guest scores (even without totalPoints) to avoid showing them as "unscored"
    const allGuestScores = scores.filter(s => s.isGuest)
    const guestScoreNames = new Set(allGuestScores.map(s => s.guestName))
    const unscoredGuests: typeof allPlayers = []
    for (const b of bookings) {
      const guestList = JSON.parse((b.guests as string) || '[]') as Array<{ name: string; handicap?: number }>
      for (const g of guestList) {
        if (!guestScoreNames.has(g.name)) {
          unscoredGuests.push({
            id: `unscored-${b.id}-${g.name}`,
            playerId: null,
            name: g.name,
            isGuest: true,
            totalPoints: null,
            profileImageUrl: null,
          })
        }
      }
    }
    // Guests with scores (including those with no totalPoints but have a Score record)
    const scoredGuests = allGuestScores
      .filter(s => !guestScoreNames.has(s.guestName) ? false : true) // all guest scores
      .map(s => ({
        id: s.id,
        playerId: s.playerId,
        name: s.guestName,
        isGuest: true as const,
        totalPoints: s.totalPoints,
        profileImageUrl: s.player?.profileImageUrl || null,
      }))
    // Deduplicate by name (in case of duplicates from the bug)
    const seenGuestNames = new Set<string>()
    const dedupedGuests = [...allPlayers.filter(p => p.isGuest), ...scoredGuests.filter(s => !allPlayers.some(p => p.id === s.id))]
      .filter(g => {
        const n = g.name ?? ''
        if (seenGuestNames.has(n)) return false
        seenGuestNames.add(n)
        return true
      })
    const guests = [...dedupedGuests, ...unscoredGuests]

    return NextResponse.json({
      currentPrizes: {
        winner: winner ? { id: winner.id, playerId: winner.playerId, name: winner.isGuest ? winner.guestName : winner.player?.name, isGuest: winner.isGuest } : null,
        runnerUp: runnerUp ? { id: runnerUp.id, playerId: runnerUp.playerId, name: runnerUp.isGuest ? runnerUp.guestName : runnerUp.player?.name } : null,
        third: third ? { id: third.id, playerId: third.playerId, name: third.isGuest ? third.guestName : third.player?.name } : null,
        bestGuest: bestGuest ? { id: bestGuest.id, name: bestGuest.isGuest ? bestGuest.guestName : bestGuest.player?.name } : null,
        longestDrive: longestDrive ? { id: longestDrive.id, name: longestDrive.isGuest ? longestDrive.guestName : longestDrive.player?.name } : null,
        nearestPin: nearestPin ? { id: nearestPin.id, name: nearestPin.isGuest ? nearestPin.guestName : nearestPin.player?.name } : null,
      },
      eligiblePlayers: {
        all: allPlayers,
        guests: guests,
      }
    })
  } catch (error) {
    console.error('Error fetching prizes:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
