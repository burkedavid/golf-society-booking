import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { updateFutureBookingHandicaps } from '@/lib/handicap'
import { recalculateScoresForMember } from '@/lib/score-recalc'
import { z } from 'zod'

const updateProfileSchema = z.object({
  email: z.string().email('Invalid email address'),
  phone: z.string().optional(),
  handicap: z.number().min(0).max(54, 'Handicap must be between 0 and 54'),
  homeGolfClub: z.string().optional()
})

// GET - Current user's profile, fresh from the DB.
// The JWT session only refreshes every 5 minutes (Neon protection), so
// anything needing an up-to-the-second handicap (e.g. the casual round
// wizard prefill) must read from here, not from session.user.
export async function GET() {
  try {
    const session = await getServerSession(authOptions)

    if (!session?.user) {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 401 })
    }

    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        handicap: true,
        homeGolfClub: true,
        memberNumber: true,
        profileImageUrl: true,
      },
    })

    if (!user) {
      return NextResponse.json({ message: 'User not found' }, { status: 404 })
    }

    return NextResponse.json({ user })
  } catch (error) {
    console.error('Error fetching profile:', error)
    return NextResponse.json({ message: 'Internal server error' }, { status: 500 })
  }
}

export async function PUT(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)

    if (!session || !['member', 'admin'].includes(session.user.role)) {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const validatedData = updateProfileSchema.parse(body)

    // Check if email is already taken by another user
    const existingUser = await prisma.user.findFirst({
      where: {
        email: validatedData.email,
        id: {
          not: session.user.id
        }
      }
    })

    if (existingUser) {
      return NextResponse.json({ message: 'Email address is already in use' }, { status: 400 })
    }

    // Update the user
    const updatedUser = await prisma.user.update({
      where: {
        id: session.user.id
      },
      data: {
        email: validatedData.email.trim(),
        phone: validatedData.phone ? validatedData.phone.trim() : null,
        handicap: validatedData.handicap,
        homeGolfClub: validatedData.homeGolfClub ? validatedData.homeGolfClub.trim() : null
      }
    })

    // Update handicap on future bookings AND recalculate any in-progress scorecards
    // (a card started today keeps a stored playing handicap; without this it stays stale)
    await updateFutureBookingHandicaps(session.user.id, validatedData.handicap)
    try {
      await recalculateScoresForMember(session.user.id)
    } catch (recalcError) {
      console.error('Profile handicap recalculation failed (non-blocking):', recalcError)
    }

    return NextResponse.json({
      message: 'Profile updated successfully',
      user: {
        id: updatedUser.id,
        email: updatedUser.email,
        phone: updatedUser.phone,
        handicap: updatedUser.handicap,
        homeGolfClub: updatedUser.homeGolfClub
      }
    })

  } catch (error) {
    console.error('Error updating profile:', error)
    
    if (error instanceof z.ZodError) {
      return NextResponse.json({ 
        error: 'Validation failed', 
        details: error.errors 
      }, { status: 400 })
    }
    
    return NextResponse.json({ message: 'Internal server error' }, { status: 500 })
  }
} 