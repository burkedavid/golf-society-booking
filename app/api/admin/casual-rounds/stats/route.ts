import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { summariseCasualRounds, type CasualUsageRow } from '@/lib/casual-usage'

/**
 * GET - Casual Rounds usage reporting for admins. Query: ?days=365
 *
 * PRIVACY: selects activity metadata only (format, allowance, status, course,
 * date, player count, creator). It never selects the players blob or
 * resultSummary, so no scores, opponents or handicaps can leak. The per-round
 * ownership checks in /api/casual-rounds are untouched - this endpoint does
 * NOT let an admin open someone else's card.
 */
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)

    if (!session?.user || session.user.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const daysParam = parseInt(searchParams.get('days') || '365', 10)
    const days = Math.min(Math.max(isNaN(daysParam) ? 365 : daysParam, 1), 3650)
    const since = new Date()
    since.setDate(since.getDate() - days)

    // Service account is excluded from the membership count the same way the
    // admin dashboard does it, so adoption % lines up with the Members tile
    const serviceAccountEmail = process.env.REPLY_TO_EMAIL || 'igss1994@yahoo.co.uk'

    const [rounds, totalMembers] = await Promise.all([
      prisma.casualRound.findMany({
        where: { playedAt: { gte: since } },
        select: {
          format: true,
          allowance: true,
          status: true,
          courseName: true,
          playedAt: true,
          createdById: true,
          // players is selected ONLY to count the field size - never returned
          players: true,
          createdBy: { select: { name: true, memberNumber: true } },
        },
        orderBy: { playedAt: 'desc' },
      }),
      prisma.user.count({ where: { email: { not: serviceAccountEmail } } }),
    ])

    const rows: CasualUsageRow[] = rounds.map(round => ({
      format: round.format,
      allowance: round.allowance,
      status: round.status,
      courseName: round.courseName,
      playedAt: round.playedAt,
      playerCount: Array.isArray(round.players) ? round.players.length : 0,
      createdById: round.createdById,
      createdByName: round.createdBy?.name ?? 'Unknown member',
      createdByMemberNumber: round.createdBy?.memberNumber ?? null,
    }))

    return NextResponse.json({ days, ...summariseCasualRounds(rows, totalMembers) })
  } catch (error) {
    console.error('Error building casual rounds usage stats:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
