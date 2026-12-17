import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { z } from 'zod'
import { isGolfEvent } from '@/lib/booking'
import { memberBooking } from '@/lib/member-booking'

const mealChoiceSchema = z.object({
  starter: z.string().optional(),
  mainCourse: z.string().min(1, "Main course selection is required"),
  dessert: z.string().min(1, "Dessert selection is required"), 
  specialRequests: z.string().optional()
}).transform(data => ({
  ...data,
  starter: data.starter || undefined,
  mainCourse: data.mainCourse || undefined,
  dessert: data.dessert || undefined,
  specialRequests: data.specialRequests || undefined
}))

const bookingSchema = z.object({
  outingId: z.string(),
  guestCount: z.number().min(0).max(5),
  guestNames: z.array(z.string()).optional(),
  guestHandicaps: z.array(z.number()).optional(),
  memberMeals: mealChoiceSchema.optional(),
  guestMeals: z.array(mealChoiceSchema).optional(),
  specialRequests: z.string().optional(),
  expectedGuests: z.number().min(0).max(5).optional().default(0),
  totalCost: z.number().min(0)
})

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)

    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Verify the session user exists in the database (catches DB mismatch after switching databases)
    const sessionUser = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { id: true }
    })

    if (!sessionUser) {
      return NextResponse.json({
        error: 'Your session is invalid. Please log out and log back in.'
      }, { status: 401 })
    }

    const body = await request.json()
    // Security: Don't log sensitive booking data (names, meal choices, dietary requirements)
    // Only log generic info for debugging
    if (process.env.NODE_ENV === 'development') {
      console.log('📝 Creating booking for outing:', body.outingId)
    }
    const validatedData = bookingSchema.parse(body)

    // Use transaction to ensure atomic capacity checking and booking creation
    const booking = await prisma.$transaction(async (tx) => {
      // Check if outing exists and has capacity
      const outing = await tx.outing.findUnique({
        where: { id: validatedData.outingId },
        include: {
          bookings: true,
          menu: true
        }
      })

      if (!outing) {
        throw new Error('Outing not found')
      }

      if (outing.eventType === 'captains_pick') {
        // Captain's Pick: only picked members can book, and only after the team
        // is announced. The registrationDeadline is the interest deadline here,
        // so it does NOT gate booking.
        if (!outing.teamAnnouncedAt) {
          throw new Error('The team has not been announced yet')
        }
        const interest = await tx.outingInterest.findUnique({
          where: {
            outingId_userId: {
              outingId: outing.id,
              userId: session.user.id
            }
          }
        })
        if (!interest || interest.withdrawn || !interest.picked) {
          throw new Error('Only selected team members can book this event')
        }
      } else {
        // Check if registration is still open (if deadline is set)
        if (outing.registrationDeadline && new Date() > new Date(outing.registrationDeadline)) {
          throw new Error('Registration deadline has passed')
        }
      }

      // Validate meal ordering requirements - if enabled, meals are required
      if (outing.mealOrderingEnabled) {
        // Meal selection is required when meal ordering is enabled
        if (!validatedData.memberMeals || !validatedData.memberMeals.mainCourse) {
          throw new Error('Meal selection is required for this event')
        }
        
        // Check guest meals if guests exist
        if (validatedData.guestCount > 0) {
          const hasAllGuestMeals = validatedData.guestMeals?.length === validatedData.guestCount &&
            validatedData.guestMeals.every(meal => meal.mainCourse)
          if (!hasAllGuestMeals) {
            throw new Error('Meal selection is required for all guests')
          }
        }

        // Check meal ordering deadline if applicable
        if (outing.mealOrderingDeadline && new Date() > new Date(outing.mealOrderingDeadline)) {
          throw new Error('Meal selection deadline has passed')
        }
      }

      // Check if user already has a booking for this outing
      const existingBooking = await tx.booking.findFirst({
        where: {
          userId: session.user.id,
          outingId: validatedData.outingId
        }
      })

      if (existingBooking) {
        throw new Error('You already have a booking for this outing')
      }

      // Calculate current total people (members + guests)
      const currentTotalPeople = outing.bookings.reduce((total: number, booking: any) => {
        try {
          const guests = JSON.parse(booking.guests || '[]')
          return total + 1 + guests.length // 1 member + number of guests
        } catch {
          return total + 1 // If JSON parsing fails, assume no guests
        }
      }, 0)

      // Check if guest bookings are enabled
      if (validatedData.guestCount > 0 && !outing.guestsEnabled) {
        throw new Error('Guest bookings are not currently available for this event')
      }

      // Check guest count against outing limits
      if (validatedData.guestCount > outing.maxGuests) {
        throw new Error(`Maximum ${outing.maxGuests} guests allowed for this event`)
      }

      // Check capacity
      const totalSpacesNeeded = 1 + validatedData.guestCount // Member + guests
      const availableSpaces = outing.capacity - currentTotalPeople
      
      if (totalSpacesNeeded > availableSpaces) {
        throw new Error('Not enough spaces available')
      }

      // Prepare guest data with handicaps (only for golf outings)
      const guests = validatedData.guestNames?.map((name, index) => ({
        name,
        handicap: isGolfEvent(outing.eventType) ? (validatedData.guestHandicaps?.[index] || 28) : null
      })) || []

      // Prepare member meals with special requests (only for events with menus)
      const memberMeals = validatedData.memberMeals ? {
        starter: validatedData.memberMeals.starter,
        mainCourse: validatedData.memberMeals.mainCourse,
        dessert: validatedData.memberMeals.dessert,
        specialRequests: validatedData.specialRequests || ''
      } : {}

      // Create the booking atomically
      const newBooking = await tx.booking.create({
        data: {
          userId: session.user.id,
          outingId: validatedData.outingId,
          memberHandicap: isGolfEvent(outing.eventType) ? parseFloat((session.user.handicap - (session.user.handicapCut || 0)).toFixed(1)) : null,
          guests: JSON.stringify(guests),
          memberMeals: JSON.stringify(memberMeals),
          guestMeals: JSON.stringify(validatedData.guestMeals || []),
          expectedGuests: validatedData.expectedGuests || 0,
          totalCost: validatedData.totalCost,
          status: 'pending',
          paymentStatus: 'pending'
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

      // Generate payment reference after booking is created
      // Format: SSSS-ET-MMDD-### (max 16 chars, bank-safe)
      const memberLastName = session.user.name?.split(' ').pop()?.toUpperCase() || 'MEMB'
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
      const memberNumberShort = session.user.memberNumber?.replace(/\D/g, '').slice(-3).padStart(3, '0') || '000'

      const paymentReference = `${surnameShort}-${eventType}-${dateCode}-${memberNumberShort}`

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
          }
        }
      })
    })

    return NextResponse.json(memberBooking(booking), { status: 201 })
  } catch (error) {
    if (error instanceof z.ZodError) {
      console.error('Zod validation error:', error.errors)
      // Extract readable error messages
      const errorMessages = error.errors.map(err => {
        if (err.path.length > 0) {
          return `${err.path.join('.')}: ${err.message}`
        }
        return err.message
      }).join(', ')
      return NextResponse.json({ 
        error: `Validation failed: ${errorMessages}`, 
        details: error.errors 
      }, { status: 400 })
    }

    // Handle business logic errors from transaction
    if (error instanceof Error) {
      const businessLogicErrors = [
        'Outing not found',
        'Registration deadline has passed', 
        'You already have a booking for this outing',
        'Not enough spaces available',
        'Meal selection is required for this event',
        'Meal selection is required for all guests',
        'Meal selection deadline has passed',
        'The team has not been announced yet',
        'Only selected team members can book this event'
      ]
      
      // Check for guest limit errors (dynamic messages)
      if (error.message.includes('Maximum') && error.message.includes('guests allowed')) {
        return NextResponse.json({ error: error.message }, { status: 400 })
      }
      
      if (businessLogicErrors.includes(error.message)) {
        return NextResponse.json({ error: error.message }, { status: 400 })
      }
    }

    console.error('Error creating booking:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
