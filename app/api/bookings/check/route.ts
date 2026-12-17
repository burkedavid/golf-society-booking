import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'

// Force dynamic rendering for this route (required for getServerSession)
export const dynamic = 'force-dynamic'

// Safe JSON parsing helper
function safeJsonParse<T>(jsonString: string | null, fallback: T): T {
  if (!jsonString) return fallback
  try {
    return JSON.parse(jsonString) as T
  } catch (error) {
    console.error('JSON parse error:', error)
    return fallback
  }
}

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)

    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const outingId = searchParams.get('outingId')

    if (!outingId) {
      return NextResponse.json({ error: 'Missing outingId' }, { status: 400 })
    }

    // Use authenticated user's ID instead of query parameter
    const userId = session.user.id

    // Check if user already has a booking for this outing
    const existingBooking = await prisma.booking.findFirst({
      where: {
        userId: userId,
        outingId: outingId
      },
      include: {
        outing: {
          select: {
            name: true,
            date: true,
            venue: true
          }
        }
      }
    })

    if (existingBooking) {
      return NextResponse.json({
        hasBooking: true,
        booking: {
          id: existingBooking.id,
          totalCost: existingBooking.costOverride ?? existingBooking.totalCost,
          status: existingBooking.status,
          paymentReference: existingBooking.paymentReference,
          createdAt: existingBooking.createdAt,
          guests: safeJsonParse(existingBooking.guests, []),
          memberMeals: safeJsonParse(existingBooking.memberMeals, {}),
          guestMeals: safeJsonParse(existingBooking.guestMeals, []),
          outing: existingBooking.outing
        }
      })
    }

    return NextResponse.json({ hasBooking: false })
  } catch (error) {
    console.error('Error checking existing booking:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
