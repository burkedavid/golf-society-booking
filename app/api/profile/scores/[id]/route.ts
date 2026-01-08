import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'

// GET - Get hole scores for a specific score
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const session = await getServerSession(authOptions)

    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Get the score with hole scores
    const score = await prisma.score.findUnique({
      where: { id },
      include: {
        holeScores: {
          orderBy: { holeNumber: 'asc' }
        },
        outing: {
          select: {
            id: true,
            name: true,
            date: true,
          }
        }
      }
    })

    if (!score) {
      return NextResponse.json({ error: 'Score not found' }, { status: 404 })
    }

    // Verify the user has access to this score
    // Either it's their own score or a guest score from their booking
    const isOwnScore = score.playerId === session.user.id

    let isGuestFromOwnBooking = false
    if (!isOwnScore && score.bookingId) {
      const booking = await prisma.booking.findFirst({
        where: {
          id: score.bookingId,
          userId: session.user.id
        }
      })
      isGuestFromOwnBooking = !!booking
    }

    if (!isOwnScore && !isGuestFromOwnBooking) {
      return NextResponse.json({ error: 'Access denied' }, { status: 403 })
    }

    return NextResponse.json({
      score: {
        id: score.id,
        outingId: score.outingId,
        outingName: score.outing.name,
        outingDate: score.outing.date.toISOString(),
        totalPoints: score.totalPoints,
        playingHandicap: score.playingHandicap,
        isVerified: score.isVerified,
        guestName: score.guestName,
        isGuest: score.isGuest,
      },
      holeScores: score.holeScores.map(h => ({
        holeNumber: h.holeNumber,
        par: h.par,
        strokeIndex: h.strokeIndex,
        grossScore: h.grossScore,
        netScore: h.netScore,
        points: h.points,
        strokesReceived: h.strokesReceived,
      }))
    })
  } catch (error) {
    console.error('Error fetching score details:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
