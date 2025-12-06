import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'

// GET - List all competitions for members
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)

    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const userId = session.user.id
    const { searchParams } = new URL(request.url)
    const status = searchParams.get('status')

    // Build where clause
    const whereClause: any = {
      status: { notIn: ['archived', 'cancelled'] }
    }

    if (status) {
      whereClause.status = status
    }

    const competitions = await prisma.competition.findMany({
      where: whereClause,
      include: {
        _count: {
          select: {
            entries: { where: { withdrawn: false } }
          }
        },
        entries: {
          where: {
            userId,
            withdrawn: false
          },
          select: {
            id: true,
            enteredAt: true
          }
        },
        matches: {
          include: {
            player1: { select: { id: true, name: true, handicap: true, email: true, phone: true, profileImageUrl: true } },
            player2: { select: { id: true, name: true, handicap: true, email: true, phone: true, profileImageUrl: true } },
            winner: { select: { id: true, name: true } }
          },
          orderBy: [
            { roundNumber: 'asc' },
            { matchNumber: 'asc' }
          ]
        }
      },
      orderBy: [
        { status: 'asc' },
        { startDate: 'asc' }
      ]
    })

    // Transform data for frontend
    const transformed = competitions.map(comp => {
      const userEntry = comp.entries[0] || null
      const allMatches = comp.matches
      const userMatches = allMatches.filter(m => m.player1Id === userId || m.player2Id === userId)

      // Find next pending/ready match for user
      const nextMatch = userMatches.find(m =>
        m.status === 'ready' && !m.winnerId
      )

      // Determine if user was eliminated
      const userEliminated = userMatches.some(m =>
        m.status === 'completed' && m.winnerId && m.winnerId !== userId
      )

      // Find the winner (from final match - highest round number)
      const finalMatch = allMatches.length > 0
        ? allMatches.reduce((max, m) => m.roundNumber > max.roundNumber ? m : max, allMatches[0])
        : null
      const winner = finalMatch?.winner || null

      return {
        id: comp.id,
        name: comp.name,
        description: comp.description,
        status: comp.status,
        startDate: comp.startDate,
        endDate: comp.endDate,
        entryDeadline: comp.entryDeadline,
        maxEntries: comp.maxEntries,
        entryCount: comp._count.entries,
        drawGenerated: !!comp.drawGeneratedAt,
        winner: winner ? { id: winner.id, name: winner.name } : null,
        userEntry: userEntry ? {
          id: userEntry.id,
          enteredAt: userEntry.enteredAt
        } : null,
        userMatches: userMatches.map(m => ({
          id: m.id,
          roundNumber: m.roundNumber,
          matchNumber: m.matchNumber,
          status: m.status,
          roundDeadline: m.roundDeadline,
          opponent: m.player1Id === userId ? m.player2 : m.player1,
          isHomeTie: m.player1Id === userId,
          result: m.resultNotes,
          won: m.winnerId === userId,
          winnerId: m.winnerId
        })),
        nextMatch: nextMatch ? {
          id: nextMatch.id,
          roundNumber: nextMatch.roundNumber,
          opponent: nextMatch.player1Id === userId ? nextMatch.player2 : nextMatch.player1,
          isHomeTie: nextMatch.player1Id === userId,
          roundDeadline: nextMatch.roundDeadline
        } : null,
        userEliminated
      }
    })

    return NextResponse.json(transformed)

  } catch (error) {
    console.error('Error fetching competitions:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
