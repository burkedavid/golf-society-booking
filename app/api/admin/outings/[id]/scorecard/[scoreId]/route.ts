import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma, upsertHoleScores } from '@/lib/db'
import { z } from 'zod'
import {
  calculateStrokesReceived,
  calculateStablefordPoints,
  calculatePlayingHandicap,
  calculateTotalPoints,
  calculateCountback,
  HoleSetup
} from '@/lib/stableford'

// Schema for hole score entry
// grossScore: 0 = blob (picked up), 1-20 = actual score, null = not entered
const holeScoreSchema = z.object({
  holeNumber: z.number().min(1).max(18),
  grossScore: z.number().min(0).max(20).nullable(),
})

// Schema for admin scorecard edit (9- or 18-hole; handler verifies vs the tee)
const editScorecardSchema = z.object({
  holes: z.array(holeScoreSchema).refine(
    holes => holes.length === 9 || holes.length === 18,
    { message: 'Scorecard must have exactly 9 or 18 holes' }
  ),
})

// PUT - Admin edit scorecard (recalculates all points)
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; scoreId: string }> }
) {
  try {
    const { id: outingId, scoreId } = await params
    const session = await getServerSession(authOptions)

    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Check if user is admin
    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { role: true }
    })

    if (user?.role !== 'admin') {
      return NextResponse.json({ error: 'Admin access required' }, { status: 403 })
    }

    // Get the score with outing and course setup
    const score = await prisma.score.findUnique({
      where: { id: scoreId },
      include: {
        outing: {
          include: {
            courseSetup: {
              include: {
                tee: true
              }
            }
          }
        }
      }
    })

    if (!score) {
      return NextResponse.json({ error: 'Score not found' }, { status: 404 })
    }

    if (score.outingId !== outingId) {
      return NextResponse.json({ error: 'Score does not belong to this outing' }, { status: 400 })
    }

    if (score.outing.scoresFinalized) {
      return NextResponse.json({ error: 'Scores are finalized and cannot be edited' }, { status: 400 })
    }

    if (!score.outing.courseSetup) {
      return NextResponse.json({ error: 'Course setup not configured for this outing' }, { status: 400 })
    }

    const body = await request.json()
    const validation = editScorecardSchema.safeParse(body)

    if (!validation.success) {
      return NextResponse.json({
        error: 'Invalid scorecard data',
        details: validation.error.errors
      }, { status: 400 })
    }

    const { holes: submittedHoles } = validation.data

    const tee = score.outing.courseSetup.tee
    const holeSetup = tee.holes as unknown as HoleSetup[]

    // The submitted card must match the course's hole count (9 or 18)
    if (submittedHoles.length !== holeSetup.length) {
      return NextResponse.json({
        error: `This course has ${holeSetup.length} holes - received ${submittedHoles.length} hole scores`
      }, { status: 400 })
    }

    // Always recalculate playing handicap fresh from current tee + member handicap minus cuts
    // (defensive — the stored value may be stale if admin changed tee data after the round started)
    let playingHandicap = score.playingHandicap ?? 0
    if (score.playerId) {
      const now = new Date()
      const player = await prisma.user.findUnique({
        where: { id: score.playerId },
        select: {
          handicap: true,
          handicapCuts: {
            where: { expiresAt: { gt: now } },
            select: { amount: true, outingId: true }
          }
        }
      })
      if (player) {
        const cutsApply = (await prisma.outing.findUnique({ where: { id: outingId }, select: { applyHandicapCuts: true } }))?.applyHandicapCuts ?? true
        const totalCut = cutsApply
          ? player.handicapCuts
              .filter(c => c.outingId !== outingId) // Don't apply cuts from this outing
              .reduce((sum, c) => sum + c.amount, 0)
          : 0 // inter-society outing: cuts ignored
        const cutAdj = player.handicap - totalCut
        playingHandicap = calculatePlayingHandicap(
          cutAdj,
          (tee as any).courseRating,
          (tee as any).slopeRating,
          tee.par,
          holeSetup.length
        )
      }
    } else if (score.isGuest && score.bookingId) {
      // Guest — get handicap from booking JSON
      const booking = await prisma.booking.findUnique({
        where: { id: score.bookingId },
        select: { guests: true }
      })
      if (booking) {
        const guests = JSON.parse((booking.guests as string) || '[]') as Array<{ name: string; handicap?: number }>
        const guest = guests.find(g => g.name === score.guestName)
        const guestHandicap = guest?.handicap ?? 28
        playingHandicap = calculatePlayingHandicap(
          guestHandicap,
          (tee as any).courseRating,
          (tee as any).slopeRating,
          tee.par,
          holeSetup.length
        )
      }
    }

    // Calculate hole scores with Stableford points
    const calculatedHoles = submittedHoles.map((hole, index) => {
      const setup = holeSetup[index]
      const strokesReceived = calculateStrokesReceived(playingHandicap, setup.strokeIndex, holeSetup.length)
      // Use !== null to handle blob (0) correctly - 0 is falsy but valid
      const points = hole.grossScore !== null
        ? calculateStablefordPoints(hole.grossScore, setup.par, strokesReceived)
        : null
      // Blob (0) should have no net score
      const isBlob = hole.grossScore === 0
      const netScore = hole.grossScore !== null && !isBlob ? hole.grossScore - strokesReceived : null

      return {
        holeNumber: hole.holeNumber,
        par: setup.par,
        strokeIndex: setup.strokeIndex,
        grossScore: hole.grossScore,
        strokesReceived,
        netScore,
        points,
      }
    })

    // Calculate totals
    const totalPoints = calculateTotalPoints(calculatedHoles.map(h => h.points ?? 0))
    const countback = calculateCountback(calculatedHoles.map(h => h.points ?? 0))

    // Use transaction to update score and hole scores
    const updatedScore = await prisma.$transaction(async (tx) => {
      // Update score record
      const updated = await tx.score.update({
        where: { id: scoreId },
        data: {
          totalPoints,
          back9Points: countback.back9Points,
          back6Points: countback.back6Points,
          back3Points: countback.back3Points,
          lastHolePoints: countback.lastHolePoints,
          playingHandicap: playingHandicap,
          entryMethod: 'admin',
          version: { increment: 1 },
        }
      })

      // Upsert hole scores — no delete window, less lock contention
      await upsertHoleScores(tx, scoreId, calculatedHoles)

      return updated
    })

    // Reload with hole scores
    const finalScore = await prisma.score.findUnique({
      where: { id: updatedScore.id },
      include: {
        holeScores: {
          orderBy: { holeNumber: 'asc' }
        }
      }
    })

    return NextResponse.json({
      score: finalScore,
      message: 'Scorecard updated successfully'
    })
  } catch (error) {
    console.error('Error updating scorecard:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// PATCH - Admin return scorecard to member for re-entry
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; scoreId: string }> }
) {
  try {
    const { id: outingId, scoreId } = await params
    const session = await getServerSession(authOptions)

    if (!session?.user || session.user.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const score = await prisma.score.findFirst({
      where: { id: scoreId, outingId },
      include: { player: { select: { name: true } } }
    })

    if (!score) {
      return NextResponse.json({ error: 'Score not found' }, { status: 404 })
    }

    if (!score.isSubmitted) {
      return NextResponse.json({ error: 'Scorecard is not submitted' }, { status: 400 })
    }

    const updated = await prisma.score.update({
      where: { id: scoreId },
      data: {
        isSubmitted: false,
        isVerified: false,
        verifiedById: null,
        verifiedAt: null,
        version: { increment: 1 },
      }
    })

    const playerName = score.player?.name || score.guestName || 'Unknown'
    console.log(`Scorecard returned to member: ${playerName} (${scoreId}) by ${session.user.name}`)

    return NextResponse.json({
      score: updated,
      message: `Scorecard returned to ${playerName} for re-entry`
    })
  } catch (error) {
    console.error('Error returning scorecard:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
