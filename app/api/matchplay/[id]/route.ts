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
          where: { withdrawn: false },
          select: {
            id: true,
            userId: true,
            placeholderName: true,
            placeholderHandicap: true,
            enteredAt: true,
            user: {
              select: {
                id: true,
                name: true,
                memberNumber: true,
                handicap: true,
                profileImageUrl: true,
                phone: true,
                email: true
              }
            }
          }
        },
        matches: {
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

    // Self-heal: if final match is completed but competition status isn't, fix it
    if (competition.status !== 'completed' && competition.matches.length > 0) {
      const maxRound = Math.max(...competition.matches.map(m => m.roundNumber))
      const finalMatch = competition.matches.find(m => m.roundNumber === maxRound)
      if (finalMatch?.winnerId) {
        await prisma.competition.update({
          where: { id },
          data: { status: 'completed' }
        })
        competition.status = 'completed'
      }
    }

    // Check if user is entered
    const userEntry = competition.entries.find(e => e.userId === userId) || null

    // Build maps for looking up player info by ID
    // User data is already included in entries via the relation
    const playerMap = new Map<string, {
      id: string
      name: string
      memberNumber: string | null
      handicap: number | null
      profileImageUrl: string | null
      isPlaceholder: boolean
      phone?: string | null
      email?: string | null
    }>()

    for (const entry of competition.entries) {
      if (entry.userId && entry.user) {
        // Registered user - map by userId, use data from entry.user relation
        playerMap.set(entry.userId, {
          id: entry.userId,
          name: entry.user.name,
          memberNumber: entry.user.memberNumber,
          handicap: entry.user.handicap,
          profileImageUrl: entry.user.profileImageUrl,
          isPlaceholder: false,
          phone: entry.user.phone,
          email: entry.user.email
        })
      } else if (entry.placeholderName) {
        // Placeholder - map by entry.id
        playerMap.set(entry.id, {
          id: entry.id,
          name: entry.placeholderName,
          memberNumber: null,
          handicap: entry.placeholderHandicap,
          profileImageUrl: null,
          isPlaceholder: true
        })
      }
    }

    // Helper to get player info (excludes contact details for privacy)
    const getPlayer = (playerId: string | null) => {
      if (!playerId) return null
      const player = playerMap.get(playerId)
      if (!player) return null
      // Return without contact details for general bracket display
      const { phone, email, ...publicPlayer } = player
      return publicPlayer
    }

    // Helper to get player info with contact details (only for opponent in current match)
    const getPlayerWithContact = (playerId: string | null) => {
      if (!playerId) return null
      return playerMap.get(playerId) || null
    }

    // Organize matches by round for bracket display
    const matchesByRound: Record<number, any[]> = {}
    competition.matches.forEach(match => {
      if (!matchesByRound[match.roundNumber]) {
        matchesByRound[match.roundNumber] = []
      }
      matchesByRound[match.roundNumber].push({
        id: match.id,
        matchNumber: match.matchNumber,
        player1: getPlayer(match.player1Id),
        player2: getPlayer(match.player2Id),
        winner: getPlayer(match.winnerId),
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
        opponent: userCurrentMatch.player1Id === userId
          ? getPlayerWithContact(userCurrentMatch.player2Id)
          : getPlayerWithContact(userCurrentMatch.player1Id),
        isHomeTie: userCurrentMatch.player1Id === userId,
        roundDeadline: userCurrentMatch.roundDeadline
      } : null
    })

  } catch (error) {
    console.error('Error fetching competition:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
