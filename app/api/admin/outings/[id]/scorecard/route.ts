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

// Schema for admin scorecard submission (9- or 18-hole; handler verifies vs the tee)
const adminScorecardSchema = z.object({
  scoreId: z.string().optional(),
  playerId: z.string().optional(),
  guestIndex: z.number().optional(),
  playerName: z.string().min(1),
  playingHandicap: z.number(),
  holes: z.array(holeScoreSchema).refine(
    holes => holes.length === 9 || holes.length === 18,
    { message: 'Scorecard must have exactly 9 or 18 holes' }
  ),
})

// Schema for verification
const verifySchema = z.object({
  scoreId: z.string(),
  isVerified: z.boolean(),
  verificationNote: z.string().optional(),
})

// GET - Get all scorecards for an outing (admin view)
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

    // Get outing with course setup
    const outing = await prisma.outing.findUnique({
      where: { id: outingId },
      include: {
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

    // Get all scores with hole scores
    const scores = await prisma.score.findMany({
      where: { outingId },
      include: {
        holeScores: {
          orderBy: { holeNumber: 'asc' }
        },
        player: {
          select: {
            id: true,
            name: true,
            handicap: true,
          }
        },
        verifiedBy: {
          select: {
            id: true,
            name: true,
          }
        }
      },
      orderBy: { totalPoints: 'desc' }
    })

    // Get pending entries (bookings without scores)
    const bookingsWithoutScores = await prisma.booking.findMany({
      where: {
        outingId,
        NOT: {
          id: {
            in: scores.filter(s => s.playerId).map(s => s.bookingId).filter(Boolean) as string[]
          }
        }
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            handicap: true,
          }
        }
      }
    })

    return NextResponse.json({
      outing: {
        id: outing.id,
        title: outing.name,
        date: outing.date,
        allowMemberScoreEntry: outing.allowMemberScoreEntry,
        memberEntryDeadline: outing.memberEntryDeadline,
      },
      courseSetup: outing.courseSetup ? {
        course: {
          name: outing.courseSetup.tee.course.name,
          location: outing.courseSetup.tee.course.location,
        },
        tee: {
          id: outing.courseSetup.tee.id,
          name: outing.courseSetup.tee.name,
          colour: outing.courseSetup.tee.colour,
          gender: outing.courseSetup.tee.gender,
          courseRating: outing.courseSetup.tee.courseRating,
          slopeRating: outing.courseSetup.tee.slopeRating,
          par: outing.courseSetup.tee.par,
          holes: outing.courseSetup.tee.holes,
        }
      } : null,
      scores,
      pendingEntries: bookingsWithoutScores.map(b => ({
        bookingId: b.id,
        member: b.user,
        guests: (b.guests || []) as unknown as any[],
      }))
    })
  } catch (error) {
    console.error('Error fetching scorecards:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// POST - Create or update scorecard (admin)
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
    const validation = adminScorecardSchema.safeParse(body)

    if (!validation.success) {
      return NextResponse.json({
        error: 'Invalid scorecard data',
        details: validation.error.errors
      }, { status: 400 })
    }

    const { scoreId, playerId, guestIndex, playerName, playingHandicap, holes } = validation.data

    // Get outing with course setup
    const outing = await prisma.outing.findUnique({
      where: { id: outingId },
      include: {
        courseSetup: {
          include: {
            tee: true
          }
        }
      }
    })

    if (!outing) {
      return NextResponse.json({ error: 'Outing not found' }, { status: 404 })
    }

    if (outing.scoresFinalized) {
      return NextResponse.json({ error: 'Scores are finalized and cannot be edited' }, { status: 400 })
    }

    if (!outing.courseSetup) {
      return NextResponse.json({ error: 'Course setup not configured' }, { status: 400 })
    }

    const tee = outing.courseSetup.tee
    const holeSetup = tee.holes as unknown as HoleSetup[]

    // The submitted card must match the course's hole count (9 or 18)
    if (holes.length !== holeSetup.length) {
      return NextResponse.json({
        error: `This course has ${holeSetup.length} holes - received ${holes.length} hole scores`
      }, { status: 400 })
    }

    // Calculate hole scores
    const calculatedHoles = holes.map((hole, index) => {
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

    // Get booking for the member or guest
    let booking = null
    if (playerId) {
      booking = await prisma.booking.findFirst({
        where: { outingId, userId: playerId }
      })
    }

    const result = await prisma.$transaction(async (tx) => {
      let score

      if (scoreId) {
        // Update existing score
        const existing = await tx.score.findUnique({ where: { id: scoreId } })
        if (!existing) throw new Error('Score not found')

        score = await tx.score.update({
          where: { id: scoreId },
          data: {
            guestName: !playerId ? playerName : null,
            playingHandicap,
            totalPoints,
            back9Points: countback.back9Points,
            back6Points: countback.back6Points,
            back3Points: countback.back3Points,
            lastHolePoints: countback.lastHolePoints,
            entryMethod: 'admin',
            adminOverride: existing.enteredByMember,
            version: { increment: 1 },
          }
        })

        await upsertHoleScores(tx, scoreId, calculatedHoles)
      } else {
        // Create new score
        score = await tx.score.create({
          data: {
            outingId,
            playerId: playerId || null,
            bookingId: booking?.id || null,
            guestName: !playerId ? playerName : null,
            isGuest: !playerId,
            playingHandicap,
            totalPoints,
            back9Points: countback.back9Points,
            back6Points: countback.back6Points,
            back3Points: countback.back3Points,
            lastHolePoints: countback.lastHolePoints,
            recordedById: session.user.id,
            entryMethod: 'admin',
          }
        })
      }

      // Upsert hole scores — createMany for new, upsert for existing
      await upsertHoleScores(tx, score.id, calculatedHoles)

      return score
    })

    // Reload with hole scores
    const finalScore = await prisma.score.findUnique({
      where: { id: result.id },
      include: {
        holeScores: {
          orderBy: { holeNumber: 'asc' }
        }
      }
    })

    return NextResponse.json({
      score: finalScore,
      message: 'Scorecard saved successfully'
    })
  } catch (error: any) {
    console.error('Error saving scorecard:', error)
    return NextResponse.json({ error: error.message || 'Internal server error' }, { status: 500 })
  }
}

// PATCH - Verify or unverify a scorecard
export async function PATCH(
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
    const validation = verifySchema.safeParse(body)

    if (!validation.success) {
      return NextResponse.json({
        error: 'Invalid verification data',
        details: validation.error.errors
      }, { status: 400 })
    }

    const { scoreId, isVerified, verificationNote } = validation.data

    // Verify score exists and belongs to this outing
    const score = await prisma.score.findFirst({
      where: { id: scoreId, outingId }
    })

    if (!score) {
      return NextResponse.json({ error: 'Score not found' }, { status: 404 })
    }

    const updatedScore = await prisma.score.update({
      where: { id: scoreId },
      data: {
        isVerified,
        verifiedById: isVerified ? session.user.id : null,
        verifiedAt: isVerified ? new Date() : null,
        verificationNote: verificationNote || null,
        version: { increment: 1 },
      },
      include: {
        holeScores: {
          orderBy: { holeNumber: 'asc' }
        },
        verifiedBy: {
          select: { id: true, name: true }
        }
      }
    })

    return NextResponse.json({
      score: updatedScore,
      message: isVerified ? 'Scorecard verified' : 'Verification removed'
    })
  } catch (error) {
    console.error('Error verifying scorecard:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
