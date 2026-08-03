import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { safeJsonParse } from '@/lib/utils'
import { getCaptainsPickPhase } from '@/lib/captains-pick'

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ outingId: string }> }
) {
  try {
    const { outingId } = await params
    const session = await getServerSession(authOptions)

    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const outing = await prisma.outing.findUnique({
      where: {
        id: outingId
      },
      include: {
        menu: true,
        bookings: {
          include: {
            user: {
              select: { name: true }
            }
          }
        },
        _count: {
          select: {
            bookings: true
          }
        }
      }
    })

    if (!outing) {
      return NextResponse.json({ error: 'Outing not found' }, { status: 404 })
    }

    // Build attendee list (names only, sorted) + guest count
    const attendees = outing.bookings.map(b => b.user.name).sort()
    const guestCount = outing.bookings.reduce((sum, b) => {
      const guests = JSON.parse((b.guests as string) || '[]')
      return sum + guests.length
    }, 0)

    // Captain's Pick: session-aware phase + my interest/picked status.
    // Interested NAMES are visible to all members before the announcement
    // (like Who's Going); after it, only the picked team is shown - never
    // reserves or positions.
    let captainsPick = null
    if (outing.eventType === 'captains_pick') {
      const [activeInterests, myInterest] = await Promise.all([
        prisma.outingInterest.findMany({
          where: { outingId, withdrawn: false },
          select: { picked: true, user: { select: { name: true } } }
        }),
        prisma.outingInterest.findUnique({
          where: {
            outingId_userId: { outingId, userId: session.user.id }
          }
        })
      ])

      const team = outing.teamAnnouncedAt
        ? activeInterests.filter(i => i.picked).map(i => i.user.name).sort()
        : []
      const interested = outing.teamAnnouncedAt
        ? []
        : activeInterests.map(i => i.user.name).sort()

      captainsPick = {
        phase: getCaptainsPickPhase(outing),
        interestCount: activeInterests.length,
        teamAnnouncedAt: outing.teamAnnouncedAt,
        team,
        interested,
        my: {
          interested: !!myInterest && !myInterest.withdrawn,
          picked: !!myInterest && !myInterest.withdrawn && myInterest.picked
        }
      }

      // Once announced, "who's going" = the picked team (not just those who
      // have completed their booking)
      if (team.length > 0) {
        attendees.length = 0
        attendees.push(...team)
      }
    }

    // Format the response to match the expected structure
    const formattedOuting = {
      ...outing,
      attendees,
      guestCount,
      captainsPick,
      menu: outing.menu ? {
        starter: safeJsonParse<any[]>(outing.menu.starterOptions, []),
        mainCourse: safeJsonParse<any[]>(outing.menu.mainCourseOptions, []),
        dessert: safeJsonParse<any[]>(outing.menu.dessertOptions, [])
      } : {
        starter: [],
        mainCourse: [],
        dessert: []
      }
    }

    return NextResponse.json(formattedOuting)
  } catch (error) {
    console.error('Error fetching outing:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
} 