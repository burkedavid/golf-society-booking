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
      updates.push(prisma.score.update({
        where: { id: bestGuestId },
        data: { isBestGuest: true }
      }))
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

    const guests = allPlayers.filter(p => p.isGuest)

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
