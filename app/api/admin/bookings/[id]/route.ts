import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { z } from 'zod'
import { syncSeatingAfterGuestChange } from '@/lib/seating-sync'

const updateBookingSchema = z.object({
  memberHandicap: z.number().min(0).max(54).nullable(),
  guests: z.array(z.object({
    name: z.string(),
    handicap: z.number().min(0).max(54).nullable()
  })),
  memberMeals: z.object({
    starter: z.string().optional(),
    mainCourse: z.string().optional(),
    dessert: z.string().optional(),
    specialRequests: z.string().optional()
  }),
  guestMeals: z.array(z.object({
    starter: z.string().optional(),
    mainCourse: z.string().optional(),
    dessert: z.string().optional(),
    specialRequests: z.string().optional()
  })).optional(),
  expectedGuests: z.number().min(0).max(5),
  paymentStatus: z.enum(['pending', 'paid', 'refunded', 'comp']),
  costOverride: z.number().min(0).nullable()
}).partial()

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const session = await getServerSession(authOptions)

    if (!session || session.user.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const validatedData = updateBookingSchema.parse(body)

    // Check if booking exists
    const existingBooking = await prisma.booking.findUnique({
      where: { id: id },
      include: {
        user: true,
        outing: true
      }
    })

    if (!existingBooking) {
      return NextResponse.json({ error: 'Booking not found' }, { status: 404 })
    }

    // Build update data object with only provided fields
    const updateData: any = {}

    if (validatedData.memberHandicap !== undefined) {
      updateData.memberHandicap = validatedData.memberHandicap

      // Also update the member's profile handicap — admin editing a booking handicap
      // is an authoritative update (e.g. member reported new official handicap)
      if (validatedData.memberHandicap !== null && validatedData.memberHandicap !== existingBooking.memberHandicap) {
        await prisma.user.update({
          where: { id: existingBooking.userId },
          data: { handicap: validatedData.memberHandicap }
        })
      }
    }
    if (validatedData.guests !== undefined) {
      updateData.guests = JSON.stringify(validatedData.guests)
    }
    if (validatedData.memberMeals !== undefined) {
      updateData.memberMeals = JSON.stringify(validatedData.memberMeals)
    }
    if (validatedData.guestMeals !== undefined) {
      updateData.guestMeals = JSON.stringify(validatedData.guestMeals)
    }
    if (validatedData.paymentStatus !== undefined) {
      updateData.paymentStatus = validatedData.paymentStatus

      // Track when payment was received
      if (validatedData.paymentStatus === 'paid' && existingBooking.paymentStatus !== 'paid') {
        // Setting to paid - record the timestamp
        updateData.paymentReceivedAt = new Date()
      } else if (validatedData.paymentStatus !== 'paid') {
        // Changing away from paid - clear the timestamp
        updateData.paymentReceivedAt = null
      }
      // Marked paid = paid in full at the current total; marked unpaid = nothing recorded
      if (validatedData.paymentStatus === 'paid') {
        const override = validatedData.costOverride !== undefined ? validatedData.costOverride : existingBooking.costOverride
        updateData.amountPaid = override ?? existingBooking.totalCost
      } else if (validatedData.paymentStatus === 'pending') {
        updateData.amountPaid = null
      }
    }
    if (validatedData.costOverride !== undefined) {
      updateData.costOverride = validatedData.costOverride
    }
    if (validatedData.expectedGuests !== undefined) {
      updateData.expectedGuests = validatedData.expectedGuests
    }

    // Update the booking
    const updatedBooking = await prisma.booking.update({
      where: { id: id },
      data: updateData,
      include: {
        user: true,
        outing: true
      }
    })

    if (validatedData.guests !== undefined) {
      const oldNames = (JSON.parse(existingBooking.guests || '[]') as { name?: string }[]).map(g => g.name || '')
      const newNames = validatedData.guests.map(g => g.name)
      if (oldNames.join('\u0000') !== newNames.join('\u0000')) {
        await syncSeatingAfterGuestChange(existingBooking.outingId, id, oldNames, newNames)
      }
    }

    return NextResponse.json(updatedBooking)
  } catch (error) {
    console.error('Error updating booking:', error)
    
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Invalid data', details: error.errors },
        { status: 400 }
      )
    }

    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const session = await getServerSession(authOptions)

    if (!session || session.user.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Check if booking exists
    const existingBooking = await prisma.booking.findUnique({
      where: { id: id },
      include: {
        user: true,
        outing: true
      }
    })

    if (!existingBooking) {
      return NextResponse.json({ error: 'Booking not found' }, { status: 404 })
    }

    // Delete the booking (this will remove all associated data including guests and meals)
    await prisma.booking.delete({
      where: { id: id }
    })

    // Remove this booking's players from four-ball groups if groups exist
    const outingWithGroups = await prisma.outing.findUnique({
      where: { id: existingBooking.outing.id },
      select: { fourBallGroups: true },
    })
    if (outingWithGroups?.fourBallGroups) {
      const groups = outingWithGroups.fourBallGroups as Array<{ id: string; teeTime: string | null; players: Array<{ bookingId: string }> }>
      const updated = groups
        .map(g => ({ ...g, players: g.players.filter(p => p.bookingId !== id) }))
        .filter(g => g.players.length > 0)
      await prisma.outing.update({
        where: { id: existingBooking.outing.id },
        data: { fourBallGroups: JSON.parse(JSON.stringify(updated)) },
      })
    }

    return NextResponse.json({
      message: 'Booking deleted successfully',
      deletedBooking: {
        id: existingBooking.id,
        memberName: existingBooking.user.name,
        outingName: existingBooking.outing.name
      }
    })
  } catch (error) {
    console.error('Error deleting booking:', error)
    
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
} 