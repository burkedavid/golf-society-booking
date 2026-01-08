import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { z } from 'zod'

const manualDrawSchema = z.object({
  matches: z.array(z.object({
    matchNumber: z.number().min(1),
    player1Id: z.string().nullable(),
    player2Id: z.string().nullable()
  }))
})

// POST - Create manual draw for competition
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
    const { matches: matchData } = manualDrawSchema.parse(body)

    // Get competition with entries (include id for placeholder entries)
    const competition = await prisma.competition.findUnique({
      where: { id },
      include: {
        entries: {
          where: { withdrawn: false },
          select: { id: true, userId: true }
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

    // Calculate bracket size
    const bracketSize = Math.pow(2, Math.ceil(Math.log2(entryCount)))
    const expectedFirstRoundMatches = bracketSize / 2
    const byesNeeded = bracketSize - entryCount
    const totalRounds = Math.log2(bracketSize)

    // Validate match count
    if (matchData.length !== expectedFirstRoundMatches) {
      return NextResponse.json(
        { error: `Expected ${expectedFirstRoundMatches} matches, got ${matchData.length}` },
        { status: 400 }
      )
    }

    // Validate all entries are placed exactly once
    // Build a set of valid player IDs: userId for registered members, entry.id for placeholders
    const validPlayerIds = new Set<string>()
    for (const entry of entries) {
      if (entry.userId) {
        validPlayerIds.add(entry.userId)
      } else {
        // Placeholder entry - use entry ID as player ID
        validPlayerIds.add(entry.id)
      }
    }

    const placedPlayerIds: string[] = []
    let byeCount = 0

    for (const match of matchData) {
      if (match.player1Id) {
        if (!validPlayerIds.has(match.player1Id)) {
          return NextResponse.json(
            { error: `Player ${match.player1Id} is not entered in this competition` },
            { status: 400 }
          )
        }
        placedPlayerIds.push(match.player1Id)
      } else {
        byeCount++
      }

      if (match.player2Id) {
        if (!validPlayerIds.has(match.player2Id)) {
          return NextResponse.json(
            { error: `Player ${match.player2Id} is not entered in this competition` },
            { status: 400 }
          )
        }
        placedPlayerIds.push(match.player2Id)
      } else {
        byeCount++
      }
    }

    // Check for duplicates
    const uniquePlaced = new Set(placedPlayerIds)
    if (uniquePlaced.size !== placedPlayerIds.length) {
      return NextResponse.json(
        { error: 'Each player can only be placed once' },
        { status: 400 }
      )
    }

    // Check all entries are placed
    if (uniquePlaced.size !== entryCount) {
      return NextResponse.json(
        { error: `All ${entryCount} entries must be placed in the bracket` },
        { status: 400 }
      )
    }

    // Check bye count
    if (byeCount !== byesNeeded) {
      return NextResponse.json(
        { error: `Expected ${byesNeeded} byes, got ${byeCount}` },
        { status: 400 }
      )
    }

    // Generate matches in a transaction
    const result = await prisma.$transaction(async (tx: any) => {
      const matches: any[] = []

      // Create first round matches
      for (const matchInput of matchData) {
        const isByeMatch = !matchInput.player1Id || !matchInput.player2Id
        const winnerId = isByeMatch
          ? (matchInput.player1Id || matchInput.player2Id)
          : null

        const match = await tx.match.create({
          data: {
            competitionId: id,
            roundNumber: 1,
            matchNumber: matchInput.matchNumber,
            player1Id: matchInput.player1Id,
            player2Id: matchInput.player2Id,
            winnerId,
            status: isByeMatch ? 'completed' : 'ready',
            resultNotes: isByeMatch ? 'Bye' : null,
            completedAt: isByeMatch ? new Date() : null
          }
        })
        matches.push(match)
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
              status: 'pending'
            }
          })
          matches.push(match)
        }
      }

      // Advance bye winners to round 2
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
    console.error('Error creating manual draw:', error)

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
  if (match.roundNumber >= totalRounds) return

  const nextRound = match.roundNumber + 1
  const isOddMatch = match.matchNumber % 2 === 1
  const nextMatchNumber = Math.ceil(match.matchNumber / 2)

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
    const updateData = isOddMatch
      ? { player1Id: match.winnerId }
      : { player2Id: match.winnerId }

    const updatedMatch = await tx.match.update({
      where: { id: nextMatch.id },
      data: updateData
    })

    if (updatedMatch.player1Id && updatedMatch.player2Id) {
      await tx.match.update({
        where: { id: nextMatch.id },
        data: { status: 'ready' }
      })
    }
  }
}
