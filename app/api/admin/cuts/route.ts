import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'

// GET - Fetch all handicap cuts with member and outing details
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)

    if (!session || session.user.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const status = searchParams.get('status') // 'active', 'expired', 'expiring', or null for all
    const memberId = searchParams.get('memberId')

    const now = new Date()
    const thirtyDaysFromNow = new Date(now)
    thirtyDaysFromNow.setDate(thirtyDaysFromNow.getDate() + 30)

    // Build where clause based on filters
    const whereClause: any = {}

    if (status === 'active') {
      whereClause.expiresAt = { gt: now }
    } else if (status === 'expired') {
      whereClause.expiresAt = { lte: now }
    } else if (status === 'expiring') {
      whereClause.expiresAt = {
        gt: now,
        lte: thirtyDaysFromNow
      }
    }

    if (memberId) {
      whereClause.userId = memberId
    }

    const cuts = await prisma.handicapCut.findMany({
      where: whereClause,
      include: {
        user: {
          select: {
            id: true,
            name: true,
            memberNumber: true,
            handicap: true
          }
        },
        outing: {
          select: {
            id: true,
            name: true,
            date: true
          }
        }
      },
      orderBy: [
        { expiresAt: 'asc' }, // Expiring soon first
        { appliedAt: 'desc' }
      ]
    })

    // Calculate summary stats
    const allCuts = await prisma.handicapCut.findMany({
      select: { expiresAt: true }
    })

    const stats = {
      total: allCuts.length,
      active: allCuts.filter(c => c.expiresAt > now).length,
      expired: allCuts.filter(c => c.expiresAt <= now).length,
      expiringSoon: allCuts.filter(c => c.expiresAt > now && c.expiresAt <= thirtyDaysFromNow).length
    }

    return NextResponse.json({ cuts, stats })
  } catch (error) {
    console.error('Error fetching cuts:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
