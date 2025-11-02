import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { z } from 'zod'

const guestSchema = z.object({
  name: z.string().min(1, 'Guest name is required'),
  handicap: z.number().min(0).max(54)
})

const createBookingSchema = z.object({
  userId: z.string(),
  outingId: z.string(),
  memberHandicap: z.number().min(0).max(54).nullable().optional(),
  guests: z.array(guestSchema).max(5),
  memberMeals: z.object({
    starter: z.string().optional(),
    mainCourse: z.string().optional(),
    dessert: z.string().optional()
  }).optional(),
  guestMeals: z.array(z.any()).optional(),
  dietaryRequirements: z.string().nullable().optional(),
  totalCost: z.number(),
  paymentStatus: z.enum(['pending', 'paid']),
  adminNotes: z.string().nullable().optional()
})

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)

    if (!session || session.user.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const validatedData = createBookingSchema.parse(body)

    // Check if outing exists and is active
    const outing = await prisma.outing.findUnique({
      where: { id: validatedData.outingId }
    })

    if (!outing) {
      return NextResponse.json({ error: 'Outing not found' }, { status: 404 })
    }

    if (outing.status !== 'active' && outing.status !== 'open') {
      return NextResponse.json({ error: 'This outing is no longer accepting bookings' }, { status: 400 })
    }

    // Check if member exists
    const member = await prisma.user.findUnique({
      where: { id: validatedData.userId }
    })

    if (!member) {
      return NextResponse.json({ error: 'Member not found' }, { status: 404 })
    }

    // Check for existing booking
    const existingBooking = await prisma.booking.findFirst({
      where: {
        userId: validatedData.userId,
        outingId: validatedData.outingId
      }
    })

    if (existingBooking) {
      return NextResponse.json({
        error: `${member.name} already has a booking for this outing`
      }, { status: 400 })
    }

    // Check capacity
    const currentBookings = await prisma.booking.count({
      where: { outingId: validatedData.outingId }
    })

    if (currentBookings >= outing.capacity) {
      return NextResponse.json({ error: 'This outing is fully booked' }, { status: 400 })
    }

    // Create booking with admin tracking in a transaction
    const booking = await prisma.$transaction(async (tx) => {
      const newBooking = await tx.booking.create({
        data: {
          userId: validatedData.userId,
          outingId: validatedData.outingId,
          memberHandicap: validatedData.memberHandicap,
          guests: JSON.stringify(validatedData.guests),
          memberMeals: JSON.stringify(validatedData.memberMeals || {}),
          guestMeals: JSON.stringify(validatedData.guestMeals || []),
          dietaryRequirements: validatedData.dietaryRequirements,
          totalCost: validatedData.totalCost,
          paymentStatus: validatedData.paymentStatus,
          status: 'confirmed',
          bookedByAdminId: session.user.id,
          adminNotes: validatedData.adminNotes
        },
        include: {
          outing: true,
          user: {
            select: {
              id: true,
              name: true,
              email: true,
              memberNumber: true,
              handicap: true
            }
          }
        }
      })

      // Generate payment reference
      const memberLastName = member.name?.split(' ').pop()?.toUpperCase() || 'MEMBER'

      // Get friendly event type code
      const eventTypeMap: { [key: string]: string } = {
        'golf_outing': 'GOLF',
        'christmas_dinner': 'XMAS',
        'agm': 'AGM'
      }
      const eventType = eventTypeMap[outing.eventType] || 'EVENT'

      // Format date as MMMDD (e.g., JAN15, DEC25)
      const eventDate = new Date(outing.date)
      const monthNames = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC']
      const month = monthNames[eventDate.getMonth()]
      const day = eventDate.getDate().toString().padStart(2, '0')
      const dateCode = `${month}${day}`

      const bookingIdShort = newBooking.id.slice(-4).toUpperCase()
      const paymentReference = `${memberLastName}-${eventType}-${dateCode}-${bookingIdShort}`

      // Update booking with payment reference
      return await tx.booking.update({
        where: { id: newBooking.id },
        data: { paymentReference },
        include: {
          outing: true,
          user: {
            select: {
              id: true,
              name: true,
              email: true,
              memberNumber: true,
              handicap: true
            }
          },
          bookedByAdmin: {
            select: {
              id: true,
              name: true,
              email: true
            }
          }
        }
      })
    })

    return NextResponse.json(booking, { status: 201 })
  } catch (error) {
    console.error('Error creating admin booking:', error)

    if (error instanceof z.ZodError) {
      return NextResponse.json({
        error: 'Validation failed',
        details: error.errors
      }, { status: 400 })
    }

    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
