import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { parseDeadlineDate } from '@/lib/utils'
import { z } from 'zod'

const menuOptionSchema = z.object({
  name: z.string().min(1),
  description: z.string().optional(),
  allergens: z.array(z.string()).optional()
})

const createOutingSchema = z.object({
  name: z.string().min(1),
  description: z.string().optional(),
  eventType: z.enum(['golf_outing', 'agm', 'christmas_dinner', 'captains_pick']).default('golf_outing'),
  status: z.enum(['draft', 'open', 'closed', 'cancelled']).default('draft'),
  date: z.string(),
  time: z.string(),
  venue: z.string().min(1),
  capacity: z.number().positive(),
  memberPrice: z.number().min(0).nullable().optional(), // Optional for draft events
  guestPrice: z.number().min(0).nullable().optional(),
  maxGuests: z.number().min(0).max(5),
  guestsEnabled: z.boolean().optional().default(true),
  guestLabel: z.string(),
  registrationDeadline: z.string().optional(), // Optional for draft events
  mealOrderingEnabled: z.boolean().optional().default(false),
  mealOrderingDeadline: z.string().optional(),
  allowMemberScoreEntry: z.boolean().optional().default(false),
  applyHandicapCuts: z.boolean().optional().default(true),
  dressCode: z.string().max(60).nullable().optional(),
  memberEntryDeadline: z.string().optional(),
  starterOptions: z.array(menuOptionSchema).optional(),
  mainCourseOptions: z.array(menuOptionSchema).optional(),
  dessertOptions: z.array(menuOptionSchema).optional()
})

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session?.user || session.user.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const validatedData = createOutingSchema.parse(body)

    // Create the outing and menu in a transaction
    const result = await prisma.$transaction(async (tx: any) => {
      // Create the outing
      const outing = await tx.outing.create({
        data: {
          name: validatedData.name,
          description: validatedData.description || '',
          eventType: validatedData.eventType,
          status: validatedData.status,
          date: new Date(validatedData.date),
          time: validatedData.time,
          venue: validatedData.venue,
          capacity: validatedData.capacity,
          memberPrice: validatedData.memberPrice ?? null,
          guestPrice: validatedData.guestPrice ?? null,
          maxGuests: validatedData.maxGuests,
          guestsEnabled: validatedData.guestsEnabled ?? true,
          guestLabel: validatedData.guestLabel,
          registrationDeadline: parseDeadlineDate(validatedData.registrationDeadline),
          mealOrderingEnabled: validatedData.mealOrderingEnabled || false,
          mealOrderingDeadline: parseDeadlineDate(validatedData.mealOrderingDeadline),
          allowMemberScoreEntry: validatedData.allowMemberScoreEntry || false,
          applyHandicapCuts: validatedData.applyHandicapCuts ?? true,
          dressCode: validatedData.dressCode?.trim() || null,
          memberEntryDeadline: parseDeadlineDate(validatedData.memberEntryDeadline)
        }
      })

      // Create menu only if menu options are provided
      let menu = null
      const hasMenuOptions = (validatedData.starterOptions && validatedData.starterOptions.length > 0) ||
          (validatedData.mainCourseOptions && validatedData.mainCourseOptions.length > 0) || 
          (validatedData.dessertOptions && validatedData.dessertOptions.length > 0)

      if (hasMenuOptions) {
        // If menu options are provided but meal ordering wasn't explicitly enabled, enable it
        if (!validatedData.mealOrderingEnabled) {
          await tx.outing.update({
            where: { id: outing.id },
            data: { mealOrderingEnabled: true }
          })
        }

        menu = await tx.menu.create({
          data: {
            outingId: outing.id,
            starterOptions: JSON.stringify((validatedData.starterOptions || []).map((item: any, index: number) => ({
              id: item.name.toLowerCase().replace(/[^a-z0-9]/g, '-'),
              name: item.name,
              description: item.description || '',
              dietary: item.name.includes('(V)') ? ['vegetarian'] : [],
              allergens: item.allergens || []
            }))),
            mainCourseOptions: JSON.stringify((validatedData.mainCourseOptions || []).map((item: any, index: number) => ({
              id: item.name.toLowerCase().replace(/[^a-z0-9]/g, '-'),
              name: item.name,
              description: item.description || '',
              dietary: item.name.includes('(V)') ? ['vegetarian'] : [],
              allergens: item.allergens || []
            }))),
            dessertOptions: JSON.stringify((validatedData.dessertOptions || []).map((item: any, index: number) => ({
              id: item.name.toLowerCase().replace(/[^a-z0-9]/g, '-'),
              name: item.name,
              description: item.description || '',
              dietary: item.name.includes('(V)') ? ['vegetarian'] : [],
              allergens: item.allergens || []
            })))
          }
        })
      }

      return { outing, menu }
    })

    return NextResponse.json({ 
      success: true, 
      outing: result.outing,
      menu: result.menu
    }, { status: 201 })

  } catch (error) {
    console.error('Error creating outing:', error)
    
    if (error instanceof z.ZodError) {
      return NextResponse.json({ 
        error: 'Validation failed', 
        details: error.errors 
      }, { status: 400 })
    }
    
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function GET(request: NextRequest) {
  try {
    // Check authentication
    const session = await getServerSession(authOptions)
    
    if (!session || session.user.role !== 'admin') {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

    // Get all outings with booking counts
    const outings = await prisma.outing.findMany({
      include: {
        _count: {
          select: {
            bookings: true
          }
        }
      },
      orderBy: {
        date: 'asc'
      }
    })

    return NextResponse.json(outings)

  } catch (error) {
    console.error('Error fetching outings:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
} 