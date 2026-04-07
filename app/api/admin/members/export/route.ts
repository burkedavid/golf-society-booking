import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'

/**
 * GET - Fetch all members for Excel export
 */
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user || session.user.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const now = new Date()

    const members = await prisma.user.findMany({
      where: {
        email: { not: process.env.REPLY_TO_EMAIL || 'igss1994@yahoo.co.uk' }
      },
      include: {
        handicapCuts: {
          where: { expiresAt: { gt: now } },
          select: { amount: true }
        },
        _count: {
          select: { bookings: true }
        }
      },
      orderBy: { name: 'asc' }
    })

    const data = members.map(m => ({
      name: m.name,
      email: m.email,
      memberNumber: m.memberNumber,
      handicap: m.handicap,
      handicapCut: m.handicapCuts.reduce((sum: number, c: { amount: number }) => sum + c.amount, 0),
      phone: m.phone || '',
      role: m.role,
      membershipType: m.membershipType || 'full',
      joinedDate: m.createdAt,
      subscriptionPaid: m.subscriptionPaid,
      subscriptionYear: m.subscriptionYear,
      totalBookings: m._count.bookings,
    }))

    return NextResponse.json({ members: data })
  } catch (error) {
    console.error('Error fetching members for export:', error)
    return NextResponse.json({ error: 'Failed to fetch members' }, { status: 500 })
  }
}
