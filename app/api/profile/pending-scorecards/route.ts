import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'

// GET - Get pending scorecards for the logged-in member
export async function GET() {
  try {
    const session = await getServerSession(authOptions)

    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const userId = session.user.id

    // Get all golf outings where:
    // 1. Member has a booking
    // 2. Outing has allowMemberScoreEntry enabled
    // 3. Outing date has passed (or is today)
    // 4. Course setup exists
    const bookings = await prisma.booking.findMany({
      where: {
        userId,
        outing: {
          eventType: 'golf_outing',
          allowMemberScoreEntry: true,
          scoresFinalized: null, // Finalized outings are closed — no more pending cards
          date: {
            lte: new Date() // Only past or current outings
          },
          courseSetup: {
            isNot: null
          }
        }
      },
      include: {
        outing: {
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
        }
      },
      orderBy: {
        outing: {
          date: 'desc'
        }
      },
      take: 10 // Limit to recent 10 outings
    })

    // Get scores for these outings
    const outingIds = bookings.map(b => b.outingId)
    const scores = await prisma.score.findMany({
      where: {
        outingId: { in: outingIds },
        OR: [
          { playerId: userId },
          { bookingId: { in: bookings.map(b => b.id) } }
        ]
      }
    })

    const scoresByOutingId = new Map<string, typeof scores>()
    scores.forEach(score => {
      const existing = scoresByOutingId.get(score.outingId) || []
      existing.push(score)
      scoresByOutingId.set(score.outingId, existing)
    })

    const pendingScorecards = bookings.map(booking => {
      const outing = booking.outing
      const outingScores = scoresByOutingId.get(outing.id) || []

      // Member's own score - find by playerId OR by bookingId where it's not a guest score
      // IMPORTANT: Always check !s.isGuest to prevent picking up corrupted guest scores
      const memberScore = outingScores.find(s =>
        !s.isGuest && (
          s.playerId === userId ||
          (s.bookingId === booking.id && !s.guestName)
        )
      )

      // Guest scores from this booking
      const guests = JSON.parse(booking.guests as string || '[]') as Array<{ name: string; handicap?: number }>
      const guestScores = guests.map((guest, index) => {
        const guestScore = outingScores.find(s =>
          !s.playerId &&
          s.bookingId === booking.id &&
          s.guestName === guest.name
        )
        return {
          id: guestScore?.id || `guest-${index}`,
          guestName: guest.name,
          totalPoints: guestScore?.totalPoints,
          isSubmitted: guestScore?.isSubmitted || false,
          isVerified: guestScore?.isVerified || false,
          enteredByMember: guestScore?.enteredByMember || false,
        }
      })

      const now = new Date()
      const deadline = outing.memberEntryDeadline ? new Date(outing.memberEntryDeadline) : null
      const isDeadlinePassed = deadline ? now > deadline : false

      return {
        outingId: outing.id,
        outingTitle: outing.name,
        outingDate: outing.date.toISOString(),
        venue: outing.venue,
        courseName: outing.courseSetup?.tee.course.name || null,
        teeName: outing.courseSetup?.tee.name || null,
        teeColour: outing.courseSetup?.tee.colour || null,
        par: outing.courseSetup?.tee.par || null,
        courseRating: outing.courseSetup?.tee.courseRating || null,
        slopeRating: outing.courseSetup?.tee.slopeRating || null,
        memberEntryDeadline: outing.memberEntryDeadline?.toISOString() || null,
        isDeadlinePassed,
        memberScore: memberScore ? {
          id: memberScore.id,
          totalPoints: memberScore.totalPoints,
          isSubmitted: memberScore.isSubmitted,
          isVerified: memberScore.isVerified,
          enteredByMember: memberScore.enteredByMember,
        } : null,
        guestScores,
      }
    })

    // Filter to only show scorecards that need attention:
    // - Has scores not yet entered, OR
    // - Has scores entered but not yet verified by admin
    // Once ALL scores are verified, remove from pending list
    const relevantScorecards = pendingScorecards.filter(sc => {
      // Check if member score needs attention (not entered OR not verified)
      const memberNeedsAttention = !sc.memberScore?.totalPoints || !sc.memberScore?.isVerified

      // Check if any guest scores need attention (not entered OR not verified)
      const guestsNeedAttention = sc.guestScores.some(g => !g.totalPoints || !g.isVerified)

      // Only show if deadline hasn't passed and something needs attention
      return !sc.isDeadlinePassed && (memberNeedsAttention || guestsNeedAttention)
    })

    return NextResponse.json({ pendingScorecards: relevantScorecards })
  } catch (error) {
    console.error('Error fetching pending scorecards:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
