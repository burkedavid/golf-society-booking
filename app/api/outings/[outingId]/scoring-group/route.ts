import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'

// GET - Get member + guest score status for the scoring hub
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

    // Get outing
    const outing = await prisma.outing.findUnique({
      where: { id: outingId },
      select: {
        id: true,
        name: true,
        allowMemberScoreEntry: true,
        memberEntryDeadline: true,
      }
    })

    if (!outing) {
      return NextResponse.json({ error: 'Outing not found' }, { status: 404 })
    }

    if (!outing.allowMemberScoreEntry) {
      return NextResponse.json({ error: 'Member score entry is not enabled for this outing' }, { status: 400 })
    }

    // Get member's booking with guests
    const booking = await prisma.booking.findFirst({
      where: {
        outingId,
        userId: session.user.id
      },
      select: {
        id: true,
        guests: true,
      }
    })

    if (!booking) {
      return NextResponse.json({ error: 'You do not have a booking for this outing' }, { status: 403 })
    }

    // Get member's name
    const member = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { name: true }
    })

    // Parse guests from booking
    const guests = JSON.parse(booking.guests as string || '[]') as Array<{ name: string; handicap?: number }>

    // Get all scores for this booking (member + guests)
    const scores = await prisma.score.findMany({
      where: {
        outingId,
        OR: [
          { playerId: session.user.id, isGuest: false },
          { bookingId: booking.id, isGuest: true }
        ]
      },
      select: {
        id: true,
        isGuest: true,
        guestName: true,
        isSubmitted: true,
        totalPoints: true,
      }
    })

    // Find member's score
    const memberScore = scores.find(s => !s.isGuest)

    // Build guest entries
    const guestEntries = guests.map((guest, index) => {
      const guestScore = scores.find(s => s.isGuest && s.guestName === guest.name)
      return {
        scoreId: guestScore?.id || null,
        guestIndex: index,
        guestName: guest.name,
        isSubmitted: guestScore?.isSubmitted || false,
        totalPoints: guestScore?.totalPoints ?? null,
      }
    })

    return NextResponse.json({
      outingName: outing.name,
      memberEntryDeadline: outing.memberEntryDeadline,
      member: {
        scoreId: memberScore?.id || null,
        name: member?.name || 'You',
        isSubmitted: memberScore?.isSubmitted || false,
        totalPoints: memberScore?.totalPoints ?? null,
      },
      guests: guestEntries,
    })
  } catch (error) {
    console.error('Error fetching scoring group:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
