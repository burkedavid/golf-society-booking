import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { generateFourBallGroups, FourBallPlayer, FourBallGroup } from '@/lib/four-ball-generator'
import { Prisma } from '@prisma/client'
import { z } from 'zod'

const saveGroupsSchema = z.object({
  action: z.literal('save'),
  groups: z.array(z.object({
    id: z.string(),
    teeTime: z.string().nullable(),
    players: z.array(z.object({
      id: z.string(),
      name: z.string(),
      handicap: z.number(),
      isGuest: z.boolean(),
      bookingId: z.string(),
      memberNumber: z.string().nullable(),
      profileImageUrl: z.string().nullable().optional(),
    })),
  })),
})

const generateSchema = z.object({
  action: z.literal('generate'),
  jitter: z.number().min(0).max(20).optional(),
})

const postSchema = z.union([saveGroupsSchema, generateSchema])

// Extract all players from outing bookings (members + guests)
async function extractPlayers(outingId: string): Promise<FourBallPlayer[]> {
  const now = new Date()

  // Inter-society outings ignore handicap cuts
  const cutsApply = (await prisma.outing.findUnique({ where: { id: outingId }, select: { applyHandicapCuts: true } }))?.applyHandicapCuts ?? true

  const bookings = await prisma.booking.findMany({
    where: { outingId },
    include: {
      user: {
        select: {
          id: true,
          name: true,
          handicap: true,
          memberNumber: true,
          profileImageUrl: true,
          handicapCuts: {
            where: { expiresAt: { gt: now } },
            select: { amount: true },
          },
        },
      },
    },
  })

  const players: FourBallPlayer[] = []

  for (const booking of bookings) {
    // Calculate effective handicap (with cuts applied)
    const totalCut = cutsApply ? booking.user.handicapCuts.reduce((sum, cut) => sum + cut.amount, 0) : 0
    const effectiveHandicap = booking.user.handicap - totalCut

    players.push({
      id: booking.user.id,
      name: booking.user.name,
      handicap: effectiveHandicap,
      isGuest: false,
      bookingId: booking.id,
      memberNumber: booking.user.memberNumber,
      profileImageUrl: booking.user.profileImageUrl || null,
    })

    // Add guests
    const guests = JSON.parse(booking.guests || '[]') as Array<{ name: string; handicap?: number }>
    guests.forEach((guest, index) => {
      players.push({
        id: `guest-${booking.id}-${index}`,
        name: guest.name,
        handicap: guest.handicap ?? 28, // Default 28 for guests without handicap
        isGuest: true,
        bookingId: booking.id,
        memberNumber: null,
        profileImageUrl: null,
      })
    })
  }

  return players
}

// GET - Return all players + saved groups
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

    const outing = await prisma.outing.findUnique({
      where: { id: outingId },
      select: {
        id: true,
        name: true,
        date: true,
        venue: true,
        eventType: true,
        fourBallGroups: true,
        courseSetup: {
          select: {
            tee: {
              select: {
                name: true,
                par: true,
                courseRating: true,
                slopeRating: true,
                holes: true,
                course: { select: { name: true } },
              },
            },
          },
        },
      },
    })

    if (!outing) {
      return NextResponse.json({ error: 'Outing not found' }, { status: 404 })
    }

    const players = await extractPlayers(outingId)
    const savedGroups = outing.fourBallGroups as FourBallGroup[] | null

    // Check for new players not in saved groups
    let ungroupedPlayers: FourBallPlayer[] = []
    if (savedGroups) {
      const groupedPlayerIds = new Set(
        savedGroups.flatMap(g => g.players.map(p => p.id))
      )
      ungroupedPlayers = players.filter(p => !groupedPlayerIds.has(p.id))
    }

    const courseSetup = outing.courseSetup ? {
      courseName: outing.courseSetup.tee.course.name,
      teeName: outing.courseSetup.tee.name,
      par: outing.courseSetup.tee.par,
      courseRating: outing.courseSetup.tee.courseRating,
      slopeRating: outing.courseSetup.tee.slopeRating,
      holeCount: Array.isArray(outing.courseSetup.tee.holes) ? (outing.courseSetup.tee.holes as unknown[]).length : 18,
    } : null

    // Fetch meal data per booking for the meal orders PDF
    const bookingsWithMeals = await prisma.booking.findMany({
      where: { outingId },
      select: {
        id: true,
        memberMeals: true,
        guestMeals: true,
        guests: true,
      }
    })
    const mealsByBookingId: Record<string, { memberMeals: string; guestMeals: string; guests: string }> = {}
    for (const b of bookingsWithMeals) {
      mealsByBookingId[b.id] = {
        memberMeals: b.memberMeals || '{}',
        guestMeals: b.guestMeals || '[]',
        guests: b.guests || '[]',
      }
    }

    return NextResponse.json({
      outing: {
        id: outing.id,
        name: outing.name,
        date: outing.date,
        venue: outing.venue,
      },
      courseSetup,
      players,
      groups: savedGroups,
      ungroupedPlayers,
      mealsByBookingId,
    })
  } catch (error) {
    console.error('Error fetching four-ball groups:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// POST - Generate or save groups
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

    const outing = await prisma.outing.findUnique({
      where: { id: outingId },
      select: { id: true },
    })

    if (!outing) {
      return NextResponse.json({ error: 'Outing not found' }, { status: 404 })
    }

    const body = await request.json()
    const validation = postSchema.safeParse(body)

    if (!validation.success) {
      return NextResponse.json({
        error: 'Invalid request',
        details: validation.error.errors,
      }, { status: 400 })
    }

    if (validation.data.action === 'generate') {
      const players = await extractPlayers(outingId)
      const jitter = validation.data.jitter ?? 4
      const groups = generateFourBallGroups(players, jitter)

      await prisma.outing.update({
        where: { id: outingId },
        data: { fourBallGroups: JSON.parse(JSON.stringify(groups)) as Prisma.InputJsonValue },
      })

      return NextResponse.json({ success: true, groups })
    }

    if (validation.data.action === 'save') {
      await prisma.outing.update({
        where: { id: outingId },
        data: { fourBallGroups: JSON.parse(JSON.stringify(validation.data.groups)) as Prisma.InputJsonValue },
      })

      return NextResponse.json({ success: true, groups: validation.data.groups })
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 })
  } catch (error) {
    console.error('Error with four-ball groups:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// DELETE - Clear saved groups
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

    const outing = await prisma.outing.findUnique({
      where: { id: outingId },
      select: { id: true },
    })

    if (!outing) {
      return NextResponse.json({ error: 'Outing not found' }, { status: 404 })
    }

    await prisma.outing.update({
      where: { id: outingId },
      data: { fourBallGroups: Prisma.DbNull },
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error clearing four-ball groups:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
