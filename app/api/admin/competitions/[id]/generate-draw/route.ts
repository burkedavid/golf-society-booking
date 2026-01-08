import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { z } from 'zod'

const generateDrawSchema = z.object({
  roundDeadlines: z.array(z.object({
    round: z.number(),
    deadline: z.string().optional().nullable()
  })).optional()
})

// POST - Generate draw/bracket for competition
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)

    if (!session?.user || session.user.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id } = await params
    const body = await request.json()
    const { roundDeadlines } = generateDrawSchema.parse(body)

    // Get competition with entries (include entry id for placeholders)
    const competition = await prisma.competition.findUnique({
      where: { id },
      include: {
        entries: {
          where: { withdrawn: false },
          select: {
            id: true,
            userId: true,
            placeholderName: true,
            placeholderHandicap: true,
            user: { select: { id: true, name: true, handicap: true } }
          }
        }
      }
    })

    if (!competition) {
      return NextResponse.json({ error: 'Competition not found' }, { status: 404 })
    }

    if (competition.drawGeneratedAt) {
      return NextResponse.json(
        { error: 'Draw has already been generated' },
        { status: 400 }
      )
    }

    const entries = competition.entries
    const entryCount = entries.length

    if (entryCount < 2) {
      return NextResponse.json(
        { error: 'At least 2 entries required to generate draw' },
        { status: 400 }
      )
    }

    // Calculate bracket size (next power of 2)
    const bracketSize = Math.pow(2, Math.ceil(Math.log2(entryCount)))
    const byesNeeded = bracketSize - entryCount
    const totalRounds = Math.log2(bracketSize)

    // Shuffle entries randomly
    const shuffledEntries = [...entries].sort(() => Math.random() - 0.5)

    // Build round deadlines map
    const deadlineMap = new Map<number, Date | null>()
    if (roundDeadlines) {
      roundDeadlines.forEach(rd => {
        deadlineMap.set(rd.round, rd.deadline ? new Date(rd.deadline) : null)
      })
    }

    // Generate matches in a transaction
    const result = await prisma.$transaction(async (tx: any) => {
      const matches: any[] = []
      let entryIndex = 0

      // Generate first round matches
      const firstRoundMatches = bracketSize / 2

      // Helper to get player ID (userId for registered, entry.id for placeholders)
      const getPlayerId = (entry: any) => entry.userId || entry.id

      for (let matchNum = 1; matchNum <= firstRoundMatches; matchNum++) {
        const isByeMatch = matchNum <= byesNeeded

        if (isByeMatch) {
          // Bye match - player 1 auto-advances
          const player = shuffledEntries[entryIndex++]
          const playerId = getPlayerId(player)
          const match = await tx.match.create({
            data: {
              competitionId: id,
              roundNumber: 1,
              matchNumber: matchNum,
              player1Id: playerId,
              player2Id: null,
              winnerId: playerId, // Auto-advance
              status: 'completed',
              resultNotes: 'Bye',
              completedAt: new Date(),
              roundDeadline: deadlineMap.get(1) || null
            }
          })
          matches.push(match)
        } else {
          // Normal match - two players
          const player1 = shuffledEntries[entryIndex++]
          const player2 = shuffledEntries[entryIndex++]
          const match = await tx.match.create({
            data: {
              competitionId: id,
              roundNumber: 1,
              matchNumber: matchNum,
              player1Id: getPlayerId(player1),
              player2Id: getPlayerId(player2),
              status: 'ready',
              roundDeadline: deadlineMap.get(1) || null
            }
          })
          matches.push(match)
        }
      }

      // Generate empty matches for subsequent rounds
      for (let round = 2; round <= totalRounds; round++) {
        const matchesInRound = bracketSize / Math.pow(2, round)

        for (let matchNum = 1; matchNum <= matchesInRound; matchNum++) {
          const match = await tx.match.create({
            data: {
              competitionId: id,
              roundNumber: round,
              matchNumber: matchNum,
              player1Id: null,
              player2Id: null,
              status: 'pending',
              roundDeadline: deadlineMap.get(round) || null
            }
          })
          matches.push(match)
        }
      }

      // Place bye winners into round 2
      const round1Matches = matches.filter(m => m.roundNumber === 1)
      for (const match of round1Matches) {
        if (match.status === 'completed' && match.winnerId) {
          await advanceWinner(tx, id, match, totalRounds)
        }
      }

      // Update competition status
      await tx.competition.update({
        where: { id },
        data: {
          drawGeneratedAt: new Date(),
          drawGeneratedBy: session.user.id,
          status: 'draw_made'
        }
      })

      return matches
    })

    return NextResponse.json({
      success: true,
      bracketSize,
      totalRounds,
      byesNeeded,
      matchesCreated: result.length
    })

  } catch (error) {
    console.error('Error generating draw:', error)

    if (error instanceof z.ZodError) {
      return NextResponse.json({
        error: 'Validation failed',
        details: error.errors
      }, { status: 400 })
    }

    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// Helper function to advance winner to next round
async function advanceWinner(tx: any, competitionId: string, match: any, totalRounds: number) {
  if (match.roundNumber >= totalRounds) return // Already at final

  const nextRound = match.roundNumber + 1
  const isOddMatch = match.matchNumber % 2 === 1
  const nextMatchNumber = Math.ceil(match.matchNumber / 2)

  // Find next match
  const nextMatch = await tx.match.findUnique({
    where: {
      competitionId_roundNumber_matchNumber: {
        competitionId,
        roundNumber: nextRound,
        matchNumber: nextMatchNumber
      }
    }
  })

  if (nextMatch) {
    // Place winner in correct slot (odd match -> player1, even match -> player2)
    const updateData = isOddMatch
      ? { player1Id: match.winnerId }
      : { player2Id: match.winnerId }

    // Check if match is now ready (both players set)
    const updatedMatch = await tx.match.update({
      where: { id: nextMatch.id },
      data: updateData
    })

    // If both players are now set, mark as ready
    if (updatedMatch.player1Id && updatedMatch.player2Id) {
      await tx.match.update({
        where: { id: nextMatch.id },
        data: { status: 'ready' }
      })
    }
  }
}
