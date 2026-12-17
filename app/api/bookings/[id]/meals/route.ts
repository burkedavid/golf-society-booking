import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { memberBooking } from '@/lib/member-booking'
import { z } from 'zod'

const mealChoiceSchema = z.object({
  mainCourse: z.string(),
  dessert: z.string()
})

const updateMealsSchema = z.object({
  memberMeals: mealChoiceSchema.optional(),
  guestMeals: z.array(mealChoiceSchema).optional(),
  specialRequests: z.string().optional()
})

// PUT /api/bookings/[id]/meals - Update meal choices for existing booking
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

    const body = await request.json()
    const validatedData = updateMealsSchema.parse(body)

    // Get the booking with outing and menu information
    const booking = await prisma.booking.findFirst({
      where: {
        id: id,
        userId: session.user.id // Ensure user can only update their own bookings
      },
      include: {
        outing: {
          include: {
            menu: true
          }
        }
      }
    })

    if (!booking) {
      return NextResponse.json({ error: 'Booking not found' }, { status: 404 })
    }

    // Check if the outing allows meal ordering
    if (!booking.outing.mealOrderingEnabled) {
      return NextResponse.json({ error: 'Meal ordering is not available for this event' }, { status: 400 })
    }

    // Check if meal ordering deadline has passed
    if (booking.outing.mealOrderingDeadline) {
      if (new Date() > new Date(booking.outing.mealOrderingDeadline)) {
        return NextResponse.json({ 
          error: 'Meal ordering deadline has passed.' 
        }, { status: 400 })
      }
    }

    // Validate meal requirements
    if (booking.outing.mealOrderingRequired) {
      if (!validatedData.memberMeals || !validatedData.memberMeals.mainCourse) {
        return NextResponse.json({ error: 'Member meal selection is required' }, { status: 400 })
      }

      // Check guest meals if there are guests
      const existingGuests = JSON.parse(booking.guests || '[]')
      if (existingGuests.length > 0) {
        if (!validatedData.guestMeals || validatedData.guestMeals.length !== existingGuests.length) {
          return NextResponse.json({ error: 'Meal selection is required for all guests' }, { status: 400 })
        }
        
        const hasAllGuestMeals = validatedData.guestMeals.every(meal => meal.mainCourse)
        if (!hasAllGuestMeals) {
          return NextResponse.json({ error: 'Meal selection is required for all guests' }, { status: 400 })
        }
      }
    }

    // Prepare updated meal data
    const memberMeals = validatedData.memberMeals ? {
      mainCourse: validatedData.memberMeals.mainCourse,
      dessert: validatedData.memberMeals.dessert,
      specialRequests: validatedData.specialRequests || ''
    } : {}

    // Update the booking
    const updatedBooking = await prisma.booking.update({
      where: { id: id },
      data: {
        memberMeals: JSON.stringify(memberMeals),
        guestMeals: JSON.stringify(validatedData.guestMeals || [])
      },
      include: {
        outing: {
          include: {
            menu: true
          }
        }
      }
    })

    return NextResponse.json({
      message: 'Meal choices updated successfully',
      booking: memberBooking(updatedBooking)
    })

  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ 
        error: 'Invalid data', 
        details: error.errors 
      }, { status: 400 })
    }
    
    console.error('Error updating meal choices:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
