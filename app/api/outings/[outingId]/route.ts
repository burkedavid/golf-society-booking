import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { safeJsonParse } from '@/lib/utils'

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ outingId: string }> }
) {
  try {
    const { outingId } = await params
    const session = await getServerSession(authOptions)

    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const outing = await prisma.outing.findUnique({
      where: {
        id: outingId
      },
      include: {
        menu: true,
        bookings: {
          include: {
            user: {
              select: { name: true }
            }
          }
        },
        _count: {
          select: {
            bookings: true
          }
        }
      }
    })

    if (!outing) {
      return NextResponse.json({ error: 'Outing not found' }, { status: 404 })
    }

    // Build attendee list (names only, sorted) + guest count
    const attendees = outing.bookings.map(b => b.user.name).sort()
    const guestCount = outing.bookings.reduce((sum, b) => {
      const guests = JSON.parse((b.guests as string) || '[]')
      return sum + guests.length
    }, 0)

    // Format the response to match the expected structure
    const formattedOuting = {
      ...outing,
      attendees,
      guestCount,
      menu: outing.menu ? {
        starter: safeJsonParse<any[]>(outing.menu.starterOptions, []),
        mainCourse: safeJsonParse<any[]>(outing.menu.mainCourseOptions, []),
        dessert: safeJsonParse<any[]>(outing.menu.dessertOptions, [])
      } : {
        starter: [],
        mainCourse: [],
        dessert: []
      }
    }

    return NextResponse.json(formattedOuting)
  } catch (error) {
    console.error('Error fetching outing:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
} 