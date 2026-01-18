import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { z } from 'zod'
import bcrypt from 'bcryptjs'

const createMemberSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  email: z.string().email('Invalid email address'),
  phone: z.string().optional(),
  handicap: z.number().min(0).max(54, 'Handicap must be between 0 and 54'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  placeOfBirth: z.string().optional(),
  homeGolfClub: z.string().optional(),
  proposingMember: z.string().optional()
})

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)

    if (!session || session.user.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Fetch all members with their booking statistics
    // Only select the booking fields we actually use (totalCost, createdAt)
    const members = await prisma.user.findMany({
      where: { role: 'member' },
      include: {
        bookings: {
          select: {
            totalCost: true,
            createdAt: true
          }
        }
      },
      orderBy: { memberNumber: 'asc' }
    })

    // Calculate booking statistics for each member
    const membersWithStats = members.map((member: any) => {
      const totalBookings = member.bookings.length
      const totalSpent = member.bookings.reduce((sum: number, booking: any) => sum + booking.totalCost, 0)
      const lastBooking = member.bookings.length > 0 
        ? member.bookings.sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0]
        : null

      return {
        id: member.id,
        name: member.name,
        email: member.email,
        phone: member.phone,
        memberNumber: member.memberNumber,
        handicap: member.handicap,
        placeOfBirth: member.placeOfBirth,
        homeGolfClub: member.homeGolfClub,
        proposingMember: member.proposingMember,
        subscriptionPaid: member.subscriptionPaid,
        subscriptionYear: member.subscriptionYear,
        subscriptionPaidDate: member.subscriptionPaidDate,
        createdAt: member.createdAt,
        totalBookings,
        totalSpent,
        lastBookingDate: lastBooking?.createdAt || null
      }
    })

    return NextResponse.json(membersWithStats)
  } catch (error) {
    console.error('Error fetching members:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)

    if (!session || session.user.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const validatedData = createMemberSchema.parse(body)

    // Check if email already exists
    const existingUser = await prisma.user.findUnique({
      where: { email: validatedData.email },
      select: { name: true, memberNumber: true }
    })

    if (existingUser) {
      return NextResponse.json({
        error: `A member with this email already exists: ${existingUser.name} (${existingUser.memberNumber}). If they need a password reset, use the reset button on the Members page.`
      }, { status: 409 })
    }

    // Hash password
    const passwordHash = await bcrypt.hash(validatedData.password, 12)

    // Use transaction for atomic member number generation
    const newMember = await prisma.$transaction(async (tx) => {
      // Generate member number within transaction
      const lastMember = await tx.user.findFirst({
        where: { 
          role: 'member',
          memberNumber: {
            startsWith: 'IGS'
          }
        },
        orderBy: { memberNumber: 'desc' },
        select: { memberNumber: true }
      })

      let nextNumber = 1
      if (lastMember?.memberNumber) {
        try {
          const lastNumber = parseInt(lastMember.memberNumber.replace('IGS', ''))
          nextNumber = lastNumber + 1
        } catch {
          nextNumber = 1
        }
      }

      const memberNumber = `IGS${nextNumber.toString().padStart(3, '0')}`

      // Create new member atomically
      return await tx.user.create({
        data: {
          name: validatedData.name,
          email: validatedData.email,
          phone: validatedData.phone || null,
          handicap: validatedData.handicap,
          placeOfBirth: validatedData.placeOfBirth || null,
          homeGolfClub: validatedData.homeGolfClub || null,
          proposingMember: validatedData.proposingMember || null,
          memberNumber,
          passwordHash,
          role: 'member'
        }
      })
    })

    // Return member without password hash
    const { passwordHash: _, ...memberWithoutPassword } = newMember

    return NextResponse.json(memberWithoutPassword, { status: 201 })
  } catch (error) {
    console.error('Error creating member:', error)
    
    if (error instanceof z.ZodError) {
      return NextResponse.json({ 
        error: 'Validation failed', 
        details: error.errors 
      }, { status: 400 })
    }

    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
} 