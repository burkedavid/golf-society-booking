import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { updateFutureBookingHandicaps } from '@/lib/handicap'
import { z } from 'zod'

const updateProfileSchema = z.object({
  email: z.string().email('Invalid email address'),
  phone: z.string().optional(),
  handicap: z.number().min(0).max(54, 'Handicap must be between 0 and 54'),
  homeGolfClub: z.string().optional()
})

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

    // Update handicap on future bookings
    await updateFutureBookingHandicaps(session.user.id, validatedData.handicap)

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