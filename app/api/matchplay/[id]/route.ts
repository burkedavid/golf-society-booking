import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'

// GET - Get single competition with full bracket
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)

    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id } = await params
    const userId = session.user.id

    const competition = await prisma.competition.findUnique({
      where: { id },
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
            player1: {
              select: { id: true, name: true, memberNumber: true, handicap: true, profileImageUrl: true }
            },
            player2: {
              select: { id: true, name: true, memberNumber: true, handicap: true, profileImageUrl: true }
            },
            winner: {
              select: { id: true, name: true }
            }
          },
          orderBy: [
            { roundNumber: 'asc' },
            { matchNumber: 'asc' }
          ]
        }
      }
    })

    if (!competition) {
      return NextResponse.json({ error: 'Competition not found' }, { status: 404 })
    }

    // Check if user is entered
    const userEntry = competition.entries[0] || null

    // Organize matches by round for bracket display
    const matchesByRound: Record<number, any[]> = {}
    competition.matches.forEach(match => {
      if (!matchesByRound[match.roundNumber]) {
        matchesByRound[match.roundNumber] = []
      }
      matchesByRound[match.roundNumber].push({
        id: match.id,
        matchNumber: match.matchNumber,
        player1: match.player1,
        player2: match.player2,
        winner: match.winner,
        status: match.status,
        resultNotes: match.resultNotes,
        roundDeadline: match.roundDeadline,
        isUserMatch: match.player1Id === userId || match.player2Id === userId,
        userIsPlayer1: match.player1Id === userId
      })
    })

    // Find user's current match
    const userCurrentMatch = competition.matches.find(m =>
      (m.player1Id === userId || m.player2Id === userId) &&
      m.status === 'ready' &&
      !m.winnerId
    )

    // Determine round names
    const totalRounds = Object.keys(matchesByRound).length
    const roundNames: Record<number, string> = {}
    for (let i = 1; i <= totalRounds; i++) {
      if (i === totalRounds) roundNames[i] = 'Final'
      else if (i === totalRounds - 1) roundNames[i] = 'Semi Finals'
      else if (i === totalRounds - 2) roundNames[i] = 'Quarter Finals'
      else roundNames[i] = `Round ${i}`
    }

    return NextResponse.json({
      id: competition.id,
      name: competition.name,
      description: competition.description,
      status: competition.status,
      startDate: competition.startDate,
      endDate: competition.endDate,
      entryDeadline: competition.entryDeadline,
      maxEntries: competition.maxEntries,
      entryCount: competition._count.entries,
      drawGenerated: !!competition.drawGeneratedAt,
      userEntry,
      bracket: {
        rounds: matchesByRound,
        roundNames,
        totalRounds
      },
      userCurrentMatch: userCurrentMatch ? {
        id: userCurrentMatch.id,
        roundNumber: userCurrentMatch.roundNumber,
        opponent: userCurrentMatch.player1Id === userId ? userCurrentMatch.player2 : userCurrentMatch.player1,
        isHomeTie: userCurrentMatch.player1Id === userId,
        roundDeadline: userCurrentMatch.roundDeadline
      } : null
    })

  } catch (error) {
    console.error('Error fetching competition:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
