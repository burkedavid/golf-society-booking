import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma, upsertHoleScores } from '@/lib/db'
import { parseJsonBody, isErrorResponse } from '@/lib/api-utils'
import { z } from 'zod'
import {
  calculateStrokesReceived,
  calculateStablefordPoints,
  calculatePlayingHandicap,
  calculateTotalPoints,
  calculateCountback,
  getHoleCount,
  HoleSetup
} from '@/lib/stableford'
import { getEffectiveCut } from '@/lib/handicap-cuts'
import { invalidateLeaderboardCache } from '@/lib/leaderboard-cache'

// Update outing scoresStatus based on how many scores have data
async function updateScoresStatus(outingId: string) {
  const [totalPlayers, scoresEntered] = await Promise.all([
    prisma.score.count({ where: { outingId } }),
    prisma.score.count({ where: { outingId, OR: [{ totalPoints: { not: null } }, { didNotPlay: true }] } }),
  ])

  let scoresStatus = 'no_scores'
  if (scoresEntered > 0 && scoresEntered < totalPlayers) {
    scoresStatus = 'partial'
  } else if (scoresEntered > 0 && scoresEntered >= totalPlayers) {
    scoresStatus = 'complete'
  }

  await prisma.outing.update({
    where: { id: outingId },
    data: { scoresStatus }
  })
}

// Schema for hole score entry
// grossScore: 0 = blob (picked up), 1-20 = actual score, null = not entered
const holeScoreSchema = z.object({
  holeNumber: z.number().min(1).max(18),
  grossScore: z.number().min(0).max(20).nullable(),
})

// Schema for scorecard submission (9- or 18-hole rounds; the handler also
// verifies the array length matches the outing's tee)
const scorecardSchema = z.object({
  holes: z.array(holeScoreSchema).refine(
    holes => holes.length === 9 || holes.length === 18,
    { message: 'Scorecard must have exactly 9 or 18 holes' }
  ),
  isComplete: z.boolean().default(false),
  // Guest entry fields
  isGuest: z.boolean().optional(),
  guestName: z.string().optional(),
  guestIndex: z.number().optional(),
})

// GET - Get scorecard data for member's own score or guest's score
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

    const { searchParams } = new URL(request.url)
    const scoreId = searchParams.get('scoreId')
    const queryGuestName = searchParams.get('guestName')

    // Get outing with course setup - only fetch needed fields for performance
    const outing = await prisma.outing.findUnique({
      where: { id: outingId },
      select: {
        id: true,
        name: true,
        date: true,
        allowMemberScoreEntry: true,
        applyHandicapCuts: true,
        memberEntryDeadline: true,
        showLiveLeaderboard: true,
        courseSetup: {
          select: {
            tee: {
              select: {
                id: true,
                name: true,
                colour: true,
                gender: true,
                par: true,
                courseRating: true,
                slopeRating: true,
                holes: true,
                course: {
                  select: {
                    name: true,
                    location: true
                  }
                }
              }
            }
          }
        }
      }
    })

    if (!outing) {
      return NextResponse.json({ error: 'Outing not found' }, { status: 404 })
    }

    if (!outing.allowMemberScoreEntry) {
      return NextResponse.json({ error: 'Member score entry is not enabled for this outing' }, { status: 400 })
    }

    if (!outing.courseSetup) {
      return NextResponse.json({ error: 'Course setup not configured for this outing' }, { status: 400 })
    }

    // Check deadline
    if (outing.memberEntryDeadline && new Date() > new Date(outing.memberEntryDeadline)) {
      return NextResponse.json({ error: 'Score entry deadline has passed' }, { status: 400 })
    }

    // Get member's booking to verify access - only fetch id
    const booking = await prisma.booking.findFirst({
      where: {
        outingId,
        userId: session.user.id
      },
      select: { id: true }
    })

    if (!booking) {
      return NextResponse.json({ error: 'You do not have a booking for this outing' }, { status: 403 })
    }

    // Get score record
    let score
    if (scoreId) {
      // Specific score requested - verify it belongs to member or their guest
      score = await prisma.score.findUnique({
        where: { id: scoreId },
        include: {
          holeScores: {
            orderBy: { holeNumber: 'asc' }
          },
          player: {
            select: { id: true, name: true }
          }
        }
      })

      if (!score) {
        return NextResponse.json({ error: 'Score not found' }, { status: 404 })
      }

      // Verify access: must be member's own score or guest score from their booking
      const isMemberScore = score.playerId === session.user.id
      const isGuestScore = !score.playerId && score.bookingId === booking.id

      if (!isMemberScore && !isGuestScore) {
        return NextResponse.json({ error: 'You do not have access to this scorecard' }, { status: 403 })
      }
    } else if (queryGuestName) {
      // Get guest's score by name (for scoring hub when no scoreId exists yet)
      score = await prisma.score.findFirst({
        where: {
          outingId,
          bookingId: booking.id,
          guestName: queryGuestName,
          isGuest: true,
        },
        include: {
          holeScores: {
            orderBy: { holeNumber: 'asc' }
          },
          player: {
            select: { id: true, name: true }
          }
        }
      })
    } else {
      // Get member's own score
      score = await prisma.score.findFirst({
        where: {
          outingId,
          playerId: session.user.id
        },
        include: {
          holeScores: {
            orderBy: { holeNumber: 'asc' }
          },
          player: {
            select: { id: true, name: true }
          }
        }
      })
    }

    // If no score exists yet, return empty scorecard with course info
    const tee = outing.courseSetup.tee
    const holes = tee.holes as unknown as HoleSetup[]

    // Get member's handicap to calculate playing handicap
    const member = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { id: true, name: true, handicap: true }
    })

    // Get effective handicap cut from HandicapCut table
    const effectiveCut = member && outing.applyHandicapCuts ? await getEffectiveCut(member.id) : 0

    // Calculate playing handicap from member's handicap index (adjusted for any cut)
    // Use consistent fallback logic with PUT/POST endpoints for null courseRating/slopeRating
    const memberHandicapIndex = (member?.handicap || 0) - effectiveCut
    const calculatedPlayingHandicap = calculatePlayingHandicap(
      memberHandicapIndex,
      tee.courseRating || tee.par,
      tee.slopeRating || 113,
      tee.par,
      holes.length
    )

    // For guest entries, get the guest's handicap from the booking JSON
    let guestInfo: { handicapIndex: number; playingHandicap: number } | null = null
    if (queryGuestName) {
      const fullBooking = await prisma.booking.findFirst({
        where: { outingId, userId: session.user.id },
        select: { guests: true }
      })
      const guests = JSON.parse(fullBooking?.guests as string || '[]') as Array<{ name: string; handicap?: number }>
      const guest = guests.find(g => g.name === queryGuestName)
      const guestHandicapIndex = guest?.handicap ?? 28
      const guestPlayingHandicap = calculatePlayingHandicap(
        guestHandicapIndex,
        tee.courseRating || tee.par,
        tee.slopeRating || 113,
        tee.par,
        holes.length
      )
      guestInfo = { handicapIndex: guestHandicapIndex, playingHandicap: guestPlayingHandicap }
    }

    return NextResponse.json({
      outing: {
        id: outing.id,
        title: outing.name,
        date: outing.date,
        memberEntryDeadline: outing.memberEntryDeadline,
        showLiveLeaderboard: outing.showLiveLeaderboard,
      },
      course: {
        name: tee.course.name,
        location: tee.course.location,
      },
      tee: {
        id: tee.id,
        name: tee.name,
        colour: tee.colour,
        gender: tee.gender,
        courseRating: tee.courseRating,
        slopeRating: tee.slopeRating,
        par: tee.par,
      },
      holes,
      // Member info for displaying playing handicap before score entry
      member: {
        id: member?.id,
        name: member?.name || 'Unknown',
        officialHandicap: member?.handicap || 0,
        handicapCut: effectiveCut,
        handicapIndex: memberHandicapIndex,  // Cut-adjusted (official - cut)
        playingHandicap: calculatedPlayingHandicap,
      },
      // Guest handicap info (only present for guest scorecard requests)
      guest: guestInfo,
      score: score ? {
        id: score.id,
        playerName: score.guestName || score.player?.name || 'Unknown',
        playingHandicap: score.playingHandicap,
        handicapConfirmedAt: score.handicapConfirmedAt,
        totalPoints: score.totalPoints,
        isSubmitted: score.isSubmitted,
        submittedAt: score.submittedAt,
        isVerified: score.isVerified,
        entryMethod: score.entryMethod,
        version: score.version,
        holeScores: score.holeScores,
      } : null,
    })
  } catch (error) {
    console.error('Error fetching scorecard:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// PUT - Submit or update scorecard
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ outingId: string }> }
) {
  try {
    const { outingId } = await params
    const session = await getServerSession(authOptions)

    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const scoreId = searchParams.get('scoreId')

    // Get outing with course setup - only fetch needed fields for performance
    const outing = await prisma.outing.findUnique({
      where: { id: outingId },
      select: {
        id: true,
        name: true,
        allowMemberScoreEntry: true,
        applyHandicapCuts: true,
        memberEntryDeadline: true,
        courseSetup: {
          select: {
            tee: {
              select: {
                id: true,
                par: true,
                courseRating: true,
                slopeRating: true,
                holes: true
              }
            }
          }
        }
      }
    })

    if (!outing) {
      return NextResponse.json({ error: 'Outing not found' }, { status: 404 })
    }

    if (!outing.allowMemberScoreEntry) {
      return NextResponse.json({ error: 'Member score entry is not enabled for this outing' }, { status: 400 })
    }

    if (!outing.courseSetup) {
      return NextResponse.json({ error: 'Course setup not configured for this outing' }, { status: 400 })
    }

    // Check deadline
    if (outing.memberEntryDeadline && new Date() > new Date(outing.memberEntryDeadline)) {
      return NextResponse.json({ error: 'Score entry deadline has passed' }, { status: 400 })
    }

    // Get member's booking - only fetch needed fields
    const booking = await prisma.booking.findFirst({
      where: {
        outingId,
        userId: session.user.id
      },
      select: {
        id: true,
        guests: true
      }
    })

    if (!booking) {
      return NextResponse.json({ error: 'You do not have a booking for this outing' }, { status: 403 })
    }

    const body = await request.json()
    const validation = scorecardSchema.safeParse(body)

    if (!validation.success) {
      return NextResponse.json({
        error: 'Invalid scorecard data',
        details: validation.error.errors
      }, { status: 400 })
    }

    const { holes: submittedHoles, isComplete, isGuest: isGuestEntry, guestName: targetGuestName } = validation.data

    // Validate guest entry - guest must be in the member's booking
    if (isGuestEntry) {
      if (!targetGuestName) {
        return NextResponse.json({ error: 'Guest name is required for guest score entry' }, { status: 400 })
      }
      const guests = JSON.parse(booking.guests as string || '[]') as Array<{ name: string }>
      if (!guests.some(g => g.name === targetGuestName)) {
        return NextResponse.json({ error: 'This guest is not in your booking' }, { status: 403 })
      }
    }

    // Get or create score
    let score
    if (scoreId) {
      score = await prisma.score.findUnique({
        where: { id: scoreId }
      })

      if (!score) {
        return NextResponse.json({ error: 'Score not found' }, { status: 404 })
      }

      // Verify access
      const isMemberScore = score.playerId === session.user.id
      const isGuestScore = !score.playerId && score.bookingId === booking.id

      if (!isMemberScore && !isGuestScore) {
        return NextResponse.json({ error: 'You do not have access to this scorecard' }, { status: 403 })
      }

      // Check if already verified by admin
      if (score.isVerified) {
        return NextResponse.json({ error: 'This scorecard has already been verified and cannot be modified' }, { status: 400 })
      }

      // Check if already submitted by member
      if (score.isSubmitted) {
        return NextResponse.json({ error: 'Card has been submitted. Withdraw first to make changes.' }, { status: 400 })
      }
    } else if (isGuestEntry && targetGuestName) {
      // Find existing guest score
      score = await prisma.score.findFirst({
        where: {
          outingId,
          bookingId: booking.id,
          guestName: targetGuestName,
          isGuest: true
        }
      })
    } else {
      // Find member's existing score - by playerId OR by bookingId (for admin-created scores)
      // IMPORTANT: Explicitly exclude guest scores to prevent accidental overwrites
      score = await prisma.score.findFirst({
        where: {
          outingId,
          isGuest: false,  // Explicitly exclude guest scores
          OR: [
            { playerId: session.user.id },
            {
              bookingId: booking.id,
              guestName: null
            }
          ]
        }
      })
    }

    // Guard: reject edits if submitted (for non-scoreId paths too)
    if (score && score.isSubmitted) {
      return NextResponse.json({ error: 'Card has been submitted. Withdraw first to make changes.' }, { status: 400 })
    }

    const tee = outing.courseSetup.tee
    const holeSetup = tee.holes as unknown as HoleSetup[]

    // The submitted card must match the course's hole count (9 or 18)
    if (submittedHoles.length !== holeSetup.length) {
      return NextResponse.json({
        error: `This course has ${holeSetup.length} holes - received ${submittedHoles.length} hole scores`
      }, { status: 400 })
    }

    // Defensive PH recalculation — always compute fresh from current tee + member handicap.
    // The stored score.playingHandicap may be stale if admin changed slope/CR/par after the round started.
    let playingHandicap = score?.playingHandicap || 0
    if (isGuestEntry && targetGuestName) {
      // Guest — use handicap from booking JSON
      const guests = JSON.parse(booking.guests as string || '[]') as Array<{ name: string; handicap?: number }>
      const guestInfo = guests.find(g => g.name === targetGuestName)
      const guestHandicap = guestInfo?.handicap ?? 28
      playingHandicap = calculatePlayingHandicap(
        guestHandicap,
        tee.courseRating,
        tee.slopeRating,
        tee.par,
        holeSetup.length
      )
    } else {
      // Member — use their current profile handicap minus active cuts (excluding this outing's own cut)
      const member = await prisma.user.findUnique({
        where: { id: session.user.id },
        select: { handicap: true }
      })
      if (member) {
        const cuts = await prisma.handicapCut.findMany({
          where: {
            userId: session.user.id,
            expiresAt: { gt: new Date() },
            OR: [
              { outingId: null },
              { outingId: { not: outingId } }
            ]
          },
          select: { amount: true }
        })
        const totalCut = outing.applyHandicapCuts ? cuts.reduce((sum, c) => sum + c.amount, 0) : 0
        playingHandicap = calculatePlayingHandicap(
          member.handicap - totalCut,
          tee.courseRating,
          tee.slopeRating,
          tee.par,
          holeSetup.length
        )
      }
    }

    // Calculate hole scores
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

    // Get effective handicap cut from database BEFORE transaction (not from session - session may be stale)
    const effectiveCut = outing.applyHandicapCuts ? await getEffectiveCut(session.user.id) : 0

    // Use transaction to update score and hole scores
    const updatedScore = await prisma.$transaction(async (tx) => {
      // Update or create score record
      if (score) {
        // Check optimistic lock version — skip if score has no hole data (was reset)
        const currentVersion = body.version
        const hasExistingHoles = await tx.holeScore.count({ where: { scoreId: score.id } })
        if (currentVersion !== undefined && currentVersion !== score.version && hasExistingHoles > 0) {
          throw new Error('CONFLICT')
        }

        const updated = await tx.score.update({
          where: { id: score.id },
          data: {
            // Only set playerId for member scores, not guest scores
            ...(score.isGuest ? {} : { playerId: session.user.id }),
            playingHandicap, // Refresh — protects against stale PH if admin changed tee mid-round
            totalPoints,
            back9Points: countback.back9Points,
            back6Points: countback.back6Points,
            back3Points: countback.back3Points,
            lastHolePoints: countback.lastHolePoints,
            entryMethod: 'member',
            enteredByMember: true,
            memberEntryAt: new Date(),
            version: { increment: 1 },
          }
        })

        // Upsert hole scores — no delete window, less lock contention
        await upsertHoleScores(tx, score.id, calculatedHoles)

        return updated
      } else {
        // Create new score record
        if (isGuestEntry && targetGuestName) {
          // Create guest score
          // Get guest handicap from booking if available
          const guests = JSON.parse(booking.guests as string || '[]') as Array<{ name: string; handicap?: number }>
          const guestInfo = guests.find(g => g.name === targetGuestName)
          const guestHandicap = guestInfo?.handicap || 0

          // Calculate playing handicap for guest
          const calculatedPlayingHandicap = calculatePlayingHandicap(
            guestHandicap,
            tee.courseRating || tee.par,
            tee.slopeRating || 113,
            tee.par,
            holeSetup.length
          )

          const newScore = await tx.score.create({
            data: {
              outingId,
              playerId: null, // No playerId for guests
              guestName: targetGuestName,
              isGuest: true,
              bookingId: booking.id,
              playingHandicap: calculatedPlayingHandicap,
              totalPoints,
              back9Points: countback.back9Points,
              back6Points: countback.back6Points,
              back3Points: countback.back3Points,
              lastHolePoints: countback.lastHolePoints,
              recordedById: session.user.id,
              entryMethod: 'member',
              enteredByMember: true,
              memberEntryAt: new Date(),
            },
            include: {
              holeScores: true
            }
          })

          await tx.holeScore.createMany({
            data: calculatedHoles.map(hole => ({
              scoreId: newScore.id,
              ...hole,
            }))
          })

          return newScore
        } else {
          // Create member score
          const member = await tx.user.findUnique({
            where: { id: session.user.id },
            select: { name: true, handicap: true }
          })

          // Calculate playing handicap (adjusted for cuts from database)
          const memberHandicapIndex = (member?.handicap || 0) - effectiveCut
          const calculatedPlayingHandicap = calculatePlayingHandicap(
            memberHandicapIndex,
            tee.courseRating || tee.par,
            tee.slopeRating || 113,
            tee.par,
            holeSetup.length
          )

          const newScore = await tx.score.create({
            data: {
              outingId,
              playerId: session.user.id,
              bookingId: booking.id,
              playingHandicap: calculatedPlayingHandicap,
              totalPoints,
              back9Points: countback.back9Points,
              back6Points: countback.back6Points,
              back3Points: countback.back3Points,
              lastHolePoints: countback.lastHolePoints,
              recordedById: session.user.id,
              entryMethod: 'member',
              enteredByMember: true,
              memberEntryAt: new Date(),
            },
            include: {
              holeScores: true
            }
          })

          await tx.holeScore.createMany({
            data: calculatedHoles.map(hole => ({
              scoreId: newScore.id,
              ...hole,
            }))
          })

          return newScore
        }
      }
    })

    // Update outing scoresStatus based on current score counts
    await updateScoresStatus(outingId)

    // Bust leaderboard cache so next poll picks up changes immediately
    invalidateLeaderboardCache(outingId)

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
      message: 'Scorecard saved successfully'
    })
  } catch (error: any) {
    if (error.message === 'CONFLICT') {
      return NextResponse.json({
        error: 'This scorecard has been modified by someone else. Please refresh and try again.'
      }, { status: 409 })
    }
    console.error('Error saving scorecard:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// Schema for submit/withdraw action
const submitActionSchema = z.object({
  action: z.enum(['submit', 'withdraw']),
})

// PATCH - Submit or withdraw scorecard
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ outingId: string }> }
) {
  try {
    const { outingId } = await params
    const session = await getServerSession(authOptions)

    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const scoreId = searchParams.get('scoreId')

    const body = await request.json()
    const validation = submitActionSchema.safeParse(body)

    if (!validation.success) {
      return NextResponse.json({ error: 'Invalid action' }, { status: 400 })
    }

    const { action } = validation.data

    // Get outing (incl. tee holes so we know the round's hole count)
    const outing = await prisma.outing.findUnique({
      where: { id: outingId },
      select: {
        id: true,
        allowMemberScoreEntry: true,
        applyHandicapCuts: true,
        courseSetup: { select: { tee: { select: { holes: true } } } }
      }
    })

    if (!outing) {
      return NextResponse.json({ error: 'Outing not found' }, { status: 404 })
    }

    const submitHoleCount = Array.isArray(outing.courseSetup?.tee?.holes)
      ? (outing.courseSetup.tee.holes as unknown[]).length
      : 18

    if (!outing.allowMemberScoreEntry) {
      return NextResponse.json({ error: 'Member score entry is not enabled for this outing' }, { status: 400 })
    }

    // Get member's booking
    const booking = await prisma.booking.findFirst({
      where: { outingId, userId: session.user.id },
      select: { id: true }
    })

    if (!booking) {
      return NextResponse.json({ error: 'You do not have a booking for this outing' }, { status: 403 })
    }

    // Find the score
    let score
    if (scoreId) {
      score = await prisma.score.findUnique({
        where: { id: scoreId },
        include: { holeScores: { orderBy: { holeNumber: 'asc' } } }
      })

      if (!score) {
        return NextResponse.json({ error: 'Score not found' }, { status: 404 })
      }

      // Verify access
      const isMemberScore = score.playerId === session.user.id
      const isGuestScore = !score.playerId && score.bookingId === booking.id
      if (!isMemberScore && !isGuestScore) {
        return NextResponse.json({ error: 'You do not have access to this scorecard' }, { status: 403 })
      }
    } else {
      score = await prisma.score.findFirst({
        where: { outingId, playerId: session.user.id, isGuest: false },
        include: { holeScores: { orderBy: { holeNumber: 'asc' } } }
      })
    }

    if (!score) {
      return NextResponse.json({ error: 'Score not found' }, { status: 404 })
    }

    if (action === 'submit') {
      // Cannot submit if already verified
      if (score.isVerified) {
        return NextResponse.json({ error: 'Card already verified by admin' }, { status: 400 })
      }

      // Cannot submit if already submitted
      if (score.isSubmitted) {
        return NextResponse.json({ error: 'Card already submitted' }, { status: 400 })
      }

      // Validate all holes have scores (9 or 18 depending on the course)
      const missingHoles: number[] = []
      for (let h = 1; h <= submitHoleCount; h++) {
        const holeScore = score.holeScores.find(hs => hs.holeNumber === h)
        if (!holeScore || holeScore.grossScore === null) {
          missingHoles.push(h)
        }
      }

      if (missingHoles.length > 0) {
        return NextResponse.json({
          error: 'Missing scores for some holes',
          missingHoles,
        }, { status: 400 })
      }

      // Submit
      const updated = await prisma.score.update({
        where: { id: score.id },
        data: {
          isSubmitted: true,
          submittedAt: new Date(),
        }
      })

      await updateScoresStatus(outingId)
      invalidateLeaderboardCache(outingId)

      return NextResponse.json({
        message: 'Scorecard submitted successfully',
        score: {
          id: updated.id,
          isSubmitted: updated.isSubmitted,
          submittedAt: updated.submittedAt,
        },
        totalPoints: score.totalPoints,
      })
    } else {
      // Withdraw
      if (score.isVerified) {
        return NextResponse.json({ error: 'Card verified by admin, contact admin to make changes' }, { status: 400 })
      }

      const updated = await prisma.score.update({
        where: { id: score.id },
        data: {
          isSubmitted: false,
          submittedAt: null,
        }
      })

      await updateScoresStatus(outingId)
      invalidateLeaderboardCache(outingId)

      return NextResponse.json({
        message: 'Scorecard withdrawn successfully',
        score: {
          id: updated.id,
          isSubmitted: updated.isSubmitted,
          submittedAt: updated.submittedAt,
        }
      })
    }
  } catch (error) {
    console.error('Error submitting/withdrawing scorecard:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// Schema for handicap confirmation
const handicapConfirmSchema = z.object({
  confirmed: z.boolean(),
  newHandicap: z.number().min(-10).max(54).optional(), // Optional: only if updating
  // Guest fields — when confirming on behalf of a guest
  guestName: z.string().optional(),
  guestIndex: z.number().optional(),
})

// POST - Confirm handicap (and optionally update it)
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ outingId: string }> }
) {
  try {
    const { outingId } = await params
    const session = await getServerSession(authOptions)

    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await parseJsonBody(request)
    if (isErrorResponse(body)) return body

    const validation = handicapConfirmSchema.safeParse(body)

    if (!validation.success) {
      return NextResponse.json({
        error: 'Invalid data',
        details: validation.error.errors
      }, { status: 400 })
    }

    const { confirmed, newHandicap, guestName: targetGuestName, guestIndex: targetGuestIndex } = validation.data
    const isGuestConfirm = targetGuestName !== undefined

    // Get outing with course setup - only fetch needed fields for performance
    const outing = await prisma.outing.findUnique({
      where: { id: outingId },
      select: {
        id: true,
        allowMemberScoreEntry: true,
        applyHandicapCuts: true,
        courseSetup: {
          select: {
            tee: {
              select: {
                par: true,
                courseRating: true,
                slopeRating: true,
                holes: true
              }
            }
          }
        }
      }
    })

    if (!outing) {
      return NextResponse.json({ error: 'Outing not found' }, { status: 404 })
    }

    if (!outing.allowMemberScoreEntry) {
      return NextResponse.json({ error: 'Member score entry is not enabled for this outing' }, { status: 400 })
    }

    if (!outing.courseSetup) {
      return NextResponse.json({ error: 'Course setup not configured for this outing' }, { status: 400 })
    }

    // Get member's booking
    const booking = await prisma.booking.findFirst({
      where: {
        outingId,
        userId: session.user.id
      },
      select: { id: true, guests: true }
    })

    if (!booking) {
      return NextResponse.json({ error: 'You do not have a booking for this outing' }, { status: 403 })
    }

    const tee = outing.courseSetup.tee

    // ── GUEST HANDICAP CONFIRMATION ──
    if (isGuestConfirm) {
      // Validate guest is in this booking
      const guests = JSON.parse(booking.guests as string || '[]') as Array<{ name: string; handicap?: number }>
      const guestInfo = guests.find(g => g.name === targetGuestName)
      if (!guestInfo) {
        return NextResponse.json({ error: 'Guest not found in your booking' }, { status: 404 })
      }

      // Use newHandicap if provided, otherwise use booking handicap
      const guestHandicapIndex = newHandicap !== undefined ? newHandicap : (guestInfo.handicap ?? 28)

      const calculatedPlayingHandicap = calculatePlayingHandicap(
        guestHandicapIndex,
        tee.courseRating || tee.par,
        tee.slopeRating || 113,
        tee.par,
        getHoleCount(tee)
      )

      const result = await prisma.$transaction(async (tx) => {
        // If handicap changed, update it in the booking guests JSON
        if (newHandicap !== undefined && newHandicap !== guestInfo.handicap) {
          const updatedGuests = guests.map(g =>
            g.name === targetGuestName ? { ...g, handicap: newHandicap } : g
          )
          await tx.booking.update({
            where: { id: booking.id },
            data: { guests: JSON.stringify(updatedGuests) }
          })
        }

        // Find or create guest score record
        let score = await tx.score.findFirst({
          where: {
            outingId,
            bookingId: booking.id,
            guestName: targetGuestName,
            isGuest: true,
          }
        })

        if (score) {
          // Update existing — clear stale hole data
          await tx.holeScore.deleteMany({ where: { scoreId: score.id } })
          score = await tx.score.update({
            where: { id: score.id },
            data: {
              playingHandicap: calculatedPlayingHandicap,
              handicapConfirmedAt: new Date(),
              totalPoints: 0,
              back9Points: null,
              back6Points: null,
              back3Points: null,
              lastHolePoints: null,
            }
          })
        } else {
          score = await tx.score.create({
            data: {
              outingId,
              playerId: null,
              bookingId: booking.id,
              guestName: targetGuestName,
              isGuest: true,
              playingHandicap: calculatedPlayingHandicap,
              handicapConfirmedAt: new Date(),
              recordedById: session.user.id,
              entryMethod: 'member',
              totalPoints: 0,
            }
          })
        }

        return { score, handicapIndex: guestHandicapIndex, playingHandicap: calculatedPlayingHandicap }
      })

      invalidateLeaderboardCache(outingId)

      return NextResponse.json({
        message: confirmed ? 'Guest handicap confirmed' : 'Guest handicap updated',
        score: {
          id: result.score.id,
          playingHandicap: result.playingHandicap,
          handicapConfirmedAt: result.score.handicapConfirmedAt,
        },
        member: {
          handicapIndex: result.handicapIndex,
          playingHandicap: result.playingHandicap,
        }
      })
    }

    // ── MEMBER HANDICAP CONFIRMATION ──
    const member = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { id: true, name: true, handicap: true }
    })

    if (!member) {
      return NextResponse.json({ error: 'Member not found' }, { status: 404 })
    }

    // Get effective handicap cut from database (not session - session may be stale)
    const effectiveCut = outing.applyHandicapCuts ? await getEffectiveCut(member.id) : 0

    // Determine the handicap to use (new value or existing, adjusted for cut)
    const handicapToUse = newHandicap !== undefined
      ? newHandicap - effectiveCut
      : (member.handicap || 0) - effectiveCut

    const calculatedPlayingHandicap = calculatePlayingHandicap(
      handicapToUse,
      tee.courseRating || tee.par,
      tee.slopeRating || 113,
      tee.par,
      getHoleCount(tee)
    )

    const result = await prisma.$transaction(async (tx) => {
      // Update member's handicap if a new value was provided
      if (newHandicap !== undefined && newHandicap !== member.handicap) {
        await tx.user.update({
          where: { id: session.user.id },
          data: { handicap: newHandicap }
        })
      }

      // Find or create score record for this member
      let score = await tx.score.findFirst({
        where: {
          outingId,
          playerId: session.user.id,
          isGuest: false
        }
      })

      if (score) {
        await tx.holeScore.deleteMany({ where: { scoreId: score.id } })
        score = await tx.score.update({
          where: { id: score.id },
          data: {
            playingHandicap: calculatedPlayingHandicap,
            handicapConfirmedAt: new Date(),
            totalPoints: 0,
            back9Points: null,
            back6Points: null,
            back3Points: null,
            lastHolePoints: null,
          }
        })
      } else {
        score = await tx.score.create({
          data: {
            outingId,
            playerId: session.user.id,
            bookingId: booking.id,
            isGuest: false,
            playingHandicap: calculatedPlayingHandicap,
            handicapConfirmedAt: new Date(),
            recordedById: session.user.id,
            entryMethod: 'member',
            totalPoints: 0,
          }
        })
      }

      return {
        score,
        handicapIndex: handicapToUse,
        playingHandicap: calculatedPlayingHandicap
      }
    })

    invalidateLeaderboardCache(outingId)

    return NextResponse.json({
      message: confirmed ? 'Handicap confirmed' : 'Handicap updated',
      score: {
        id: result.score.id,
        playingHandicap: result.playingHandicap,
        handicapConfirmedAt: result.score.handicapConfirmedAt,
      },
      member: {
        handicapIndex: result.handicapIndex,
        playingHandicap: result.playingHandicap,
      }
    })
  } catch (error) {
    console.error('Error confirming handicap:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// DELETE - Reset scorecard (clear all hole scores, keep the score record for handicap confirmation)
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ outingId: string }> }
) {
  try {
    const { outingId } = await params
    const session = await getServerSession(authOptions)

    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const scoreId = searchParams.get('scoreId')

    const outing = await prisma.outing.findUnique({
      where: { id: outingId },
      select: {
        id: true,
        allowMemberScoreEntry: true,
        applyHandicapCuts: true,
        memberEntryDeadline: true,
        scoresFinalized: true,
      }
    })

    if (!outing) {
      return NextResponse.json({ error: 'Outing not found' }, { status: 404 })
    }

    if (!outing.allowMemberScoreEntry) {
      return NextResponse.json({ error: 'Member score entry is not enabled' }, { status: 400 })
    }

    if (outing.scoresFinalized) {
      return NextResponse.json({ error: 'Scores have been finalized' }, { status: 400 })
    }

    if (outing.memberEntryDeadline && new Date() > new Date(outing.memberEntryDeadline)) {
      return NextResponse.json({ error: 'Score entry deadline has passed' }, { status: 400 })
    }

    // Get member's booking
    const booking = await prisma.booking.findFirst({
      where: { outingId, userId: session.user.id },
      select: { id: true }
    })

    if (!booking) {
      return NextResponse.json({ error: 'You do not have a booking for this outing' }, { status: 403 })
    }

    // Find the score to reset
    let score
    if (scoreId) {
      score = await prisma.score.findUnique({ where: { id: scoreId } })
      if (!score) {
        return NextResponse.json({ error: 'Score not found' }, { status: 404 })
      }
      // Verify access
      const isMemberScore = score.playerId === session.user.id
      const isGuestScore = !score.playerId && score.bookingId === booking.id
      if (!isMemberScore && !isGuestScore) {
        return NextResponse.json({ error: 'You do not have access to this scorecard' }, { status: 403 })
      }
    } else {
      score = await prisma.score.findFirst({
        where: { outingId, playerId: session.user.id }
      })
    }

    if (!score) {
      return NextResponse.json({ message: 'No scorecard to reset' })
    }

    if (score.isVerified) {
      return NextResponse.json({ error: 'This scorecard has been verified and cannot be reset' }, { status: 400 })
    }

    // Delete all hole scores and reset the score totals
    const [, updatedScore] = await prisma.$transaction([
      prisma.holeScore.deleteMany({ where: { scoreId: score.id } }),
      prisma.score.update({
        where: { id: score.id },
        data: {
          totalPoints: null,
          back9Points: null,
          back6Points: null,
          back3Points: null,
          lastHolePoints: null,
          version: { increment: 1 },
        }
      })
    ])

    return NextResponse.json({ message: 'Scorecard reset successfully', version: updatedScore.version })
  } catch (error) {
    console.error('Error resetting scorecard:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
