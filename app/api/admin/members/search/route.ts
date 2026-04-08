import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)

    if (!session || session.user.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const query = searchParams.get('q')

    if (!query || query.trim().length === 0) {
      return NextResponse.json([])
    }

    // Search members by name, email, or member number (case-insensitive)
    // Include all roles - admins are real members who also play
    const members = await prisma.user.findMany({
      where: {
        OR: [
          {
            name: {
              contains: query,
              mode: 'insensitive'
            }
          },
          {
            email: {
              contains: query,
              mode: 'insensitive'
            }
          },
          {
            memberNumber: {
              contains: query,
              mode: 'insensitive'
            }
          }
        ]
      },
      select: {
        id: true,
        name: true,
        email: true,
        memberNumber: true,
        handicap: true,
        phone: true
      },
      take: 10, // Limit to 10 results for autocomplete
      orderBy: {
        name: 'asc'
      }
    })

    return NextResponse.json(members)
  } catch (error) {
    console.error('Error searching members:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
