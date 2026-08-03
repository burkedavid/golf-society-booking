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
  paymentStatus: z.enum(['pending', 'paid', 'comp']),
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

    // Verify admin user exists in DB before using as FK
    const adminUser = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { id: true }
    })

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
          bookedByAdminId: adminUser ? session.user.id : null,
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
      // Format: SSSS-ET-MMDD-### (max 16 chars, bank-safe)
      const memberLastName = member.name?.split(' ').pop()?.toUpperCase() || 'MEMB'
      const surnameShort = memberLastName.substring(0, 4).padEnd(4, 'X') // First 4 letters, pad if needed

      // Get 2-letter event type code
      const eventTypeMap: { [key: string]: string } = {
        'golf_outing': 'GO',
        'christmas_dinner': 'XM',
        'agm': 'AG',
        'captains_pick': 'CP'
      }
      const eventType = eventTypeMap[outing.eventType] || 'EV'

      // Format date as MMDD (e.g., 0115, 1225)
      const eventDate = new Date(outing.date)
      const month = (eventDate.getMonth() + 1).toString().padStart(2, '0')
      const day = eventDate.getDate().toString().padStart(2, '0')
      const dateCode = `${month}${day}`

      // Get last 3 digits of member number (e.g., IGS042 -> 042)
      const memberNumberShort = member.memberNumber?.replace(/\D/g, '').slice(-3).padStart(3, '0') || '000'

      const paymentReference = `${surnameShort}-${eventType}-${dateCode}-${memberNumberShort}`

      // Captain's Pick: an admin-created booking is an intentional override of the
      // pick gate - upsert a picked interest row so the Team tab stays consistent
      if (outing.eventType === 'captains_pick') {
        await tx.outingInterest.upsert({
          where: {
            outingId_userId: { outingId: outing.id, userId: member.id }
          },
          create: {
            outingId: outing.id,
            userId: member.id,
            addedByAdmin: true,
            picked: true,
            pickedAt: new Date()
          },
          update: {
            withdrawn: false,
            withdrawnAt: null,
            withdrawnReason: null,
            picked: true,
            pickedAt: new Date(),
            reservePosition: null
          }
        })
      }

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
