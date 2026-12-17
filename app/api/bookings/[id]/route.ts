import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { z } from 'zod'
import { calculateBookingTotal, calculateCurrentCapacity, isRegistrationOpen, reconcilePaymentStatus } from '@/lib/booking'
import { syncSeatingAfterGuestChange } from '@/lib/seating-sync'
import { memberBooking } from '@/lib/member-booking'

// GET /api/bookings/[id] - Get booking details
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const session = await getServerSession(authOptions)

    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const booking = await prisma.booking.findFirst({
      where: {
        id: id,
        userId: session.user.id // Ensure user can only access their own bookings
      },
      include: {
        outing: {
          include: {
            menu: true,
            courseSetup: {
              include: {
                tee: {
                  select: { name: true, par: true, courseRating: true, slopeRating: true, holes: true, course: { select: { name: true } } }
                }
              }
            }
          }
        }
      }
    })

    if (!booking) {
      return NextResponse.json({ error: 'Booking not found' }, { status: 404 })
    }

    // Get attendee names for "Who's Going"
    const outingBookings = await prisma.booking.findMany({
      where: { outingId: booking.outingId },
      include: { user: { select: { name: true } } }
    })
    const attendees = outingBookings.map(b => b.user.name).sort()
    const attendeeGuestCount = outingBookings.reduce((sum, b) => {
      const g = JSON.parse((b.guests as string) || '[]')
      return sum + g.length
    }, 0)

    // Parse JSON fields
    const responseData = {
      ...memberBooking(booking),
      guests: JSON.parse(booking.guests || '[]'),
      memberMeals: JSON.parse(booking.memberMeals || '{}'),
      guestMeals: JSON.parse(booking.guestMeals || '[]'),
      outing: {
        ...booking.outing,
        attendees,
        guestCount: attendeeGuestCount,
        courseSetup: booking.outing.courseSetup,
        menu: {
          starter: JSON.parse(booking.outing.menu?.starterOptions || '[]'),
          mainCourse: JSON.parse(booking.outing.menu?.mainCourseOptions || '[]'),
          dessert: JSON.parse(booking.outing.menu?.dessertOptions || '[]')
        }
      }
    }

    return NextResponse.json(responseData)
  } catch (error) {
    console.error('Error fetching booking:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// PUT /api/bookings/[id] - Update booking
const updateBookingSchema = z.object({
  guestCount: z.number().min(0).max(20),
  guestNames: z.array(z.string().min(1, "Guest name cannot be empty")).max(20),
  guestHandicaps: z.array(z.number().min(0).max(54)).max(20),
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
  })).max(20),
  expectedGuests: z.number().min(0).max(5).optional(),
  totalCost: z.number().min(0)
}).refine((data) => {
  return data.guestNames.length === data.guestCount
}, {
  message: "Number of guest names must match guest count",
  path: ["guestNames"]
}).refine((data) => {
  return data.guestHandicaps.length === data.guestCount
}, {
  message: "Number of guest handicaps must match guest count", 
  path: ["guestHandicaps"]
}).refine((data) => {
  return data.guestMeals.length === data.guestCount
}, {
  message: "Number of guest meals must match guest count",
  path: ["guestMeals"]
})

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const session = await getServerSession(authOptions)

    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Check if booking exists and belongs to user
    const existingBooking = await prisma.booking.findFirst({
      where: {
        id: id,
        userId: session.user.id
      },
      include: {
        outing: true
      }
    })

    if (!existingBooking) {
      return NextResponse.json({ error: 'Booking not found' }, { status: 404 })
    }

    // Check if booking is for a future event
    if (new Date(existingBooking.outing.date) < new Date()) {
      return NextResponse.json({ error: 'Cannot modify bookings for past events' }, { status: 400 })
    }

    const body = await request.json()
    // Security: Don't log sensitive booking data (names, meal choices, user IDs)
    // Only log generic info for debugging
    if (process.env.NODE_ENV === 'development') {
      console.log('📝 Updating booking:', id)
    }

    const validatedData = updateBookingSchema.parse(body)

    // Check if trying to add guests when guests are disabled
    const existingGuests = JSON.parse(existingBooking.guests || '[]')
    const newGuestCount = validatedData.guestNames.filter(name => name.trim().length > 0).length

    if (newGuestCount > existingGuests.length && !existingBooking.outing.guestsEnabled) {
      return NextResponse.json({
        error: 'Guest bookings are not currently available for this event'
      }, { status: 400 })
    }

    const outing = existingBooking.outing
    const addingGuests = newGuestCount > existingGuests.length

    if (addingGuests) {
      // After the deadline the meal order may already be with the venue
      if (!isRegistrationOpen(outing.registrationDeadline)) {
        return NextResponse.json({
          error: 'The booking deadline has passed, so guests can no longer be added. Please contact the organiser.'
        }, { status: 400 })
      }
      if (newGuestCount > outing.maxGuests) {
        return NextResponse.json({
          error: `You can bring up to ${outing.maxGuests} guest${outing.maxGuests === 1 ? '' : 's'} to this event.`
        }, { status: 400 })
      }
      const otherBookings = await prisma.booking.findMany({
        where: { outingId: outing.id, id: { not: id } },
        select: { guests: true }
      })
      const spacesLeft = outing.capacity - calculateCurrentCapacity(otherBookings) - 1
      if (newGuestCount > spacesLeft) {
        return NextResponse.json({
          error: spacesLeft > 0
            ? `Only ${spacesLeft} more place${spacesLeft === 1 ? ' is' : 's are'} left for guests.`
            : 'This event is full, so no more guests can be added.'
        }, { status: 400 })
      }
    }

    // Create guests array
    const guests = validatedData.guestNames.map((name, index) => ({
      name: name.trim(),
      handicap: validatedData.guestHandicaps[index] || (outing.eventType === 'christmas_dinner' ? 0 : 28)
    })).filter(guest => guest.name.length > 0)

    // The price comes from the outing, never from the client - and only when the number
    // of guests changes, so a meal-only edit never moves a hand-set or older-priced total
    const totalCost = outing.memberPrice === null || guests.length === existingGuests.length
      ? existingBooking.totalCost
      : calculateBookingTotal(outing.memberPrice, outing.guestPrice ?? 0, guests.length)
    const paymentStatus = reconcilePaymentStatus(
      existingBooking.paymentStatus,
      existingBooking.amountPaid,
      existingBooking.costOverride ?? totalCost
    )

    // Update the booking
    const updatedBooking = await prisma.booking.update({
      where: { id: id },
      data: {
        guests: JSON.stringify(guests),
        memberMeals: JSON.stringify(validatedData.memberMeals),
        guestMeals: JSON.stringify(validatedData.guestMeals),
        ...(validatedData.expectedGuests !== undefined && { expectedGuests: validatedData.expectedGuests }),
        totalCost,
        paymentStatus
      },
      include: {
        outing: true
      }
    })

    const oldNames = existingGuests.map((g: { name?: string }) => g.name || '')
    const newNames = guests.map(g => g.name)
    if (oldNames.join('\u0000') !== newNames.join('\u0000')) {
      await syncSeatingAfterGuestChange(outing.id, id, oldNames, newNames)
    }

    return NextResponse.json({
      message: 'Booking updated successfully',
      booking: memberBooking(updatedBooking)
    })
  } catch (error) {
    if (error instanceof z.ZodError) {
      console.error('Validation error:', error.errors)
      const errorMessages = error.errors.map(err => `${err.path.join('.')}: ${err.message}`).join('; ')
      return NextResponse.json({ 
        error: `Invalid data: ${errorMessages}`, 
        details: error.errors 
      }, { status: 400 })
    }
    
    console.error('Error updating booking:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// DELETE /api/bookings/[id] - Cancel booking
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const session = await getServerSession(authOptions)

    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Check if booking exists and belongs to user
    const existingBooking = await prisma.booking.findFirst({
      where: {
        id: id,
        userId: session.user.id
      },
      include: {
        outing: true
      }
    })

    if (!existingBooking) {
      return NextResponse.json({ error: 'Booking not found' }, { status: 404 })
    }

    // Check if booking is for a future event
    if (new Date(existingBooking.outing.date) < new Date()) {
      return NextResponse.json({ error: 'Cannot cancel bookings for past events' }, { status: 400 })
    }

    // Delete the booking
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
      message: 'Booking cancelled successfully'
    })
  } catch (error) {
    console.error('Error cancelling booking:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
