import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { z } from 'zod'

const swapPlayersSchema = z.object({
  match1Id: z.string(),
  match1Slot: z.enum(['player1', 'player2']),
  match2Id: z.string(),
  match2Slot: z.enum(['player1', 'player2'])
})

// POST - Swap two players in the bracket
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
    const { match1Id, match1Slot, match2Id, match2Slot } = swapPlayersSchema.parse(body)

    // Get the competition and both matches
    const competition = await prisma.competition.findUnique({
      where: { id }
    })

    if (!competition) {
      return NextResponse.json({ error: 'Competition not found' }, { status: 404 })
    }

    // Only allow swaps before any matches have been played (except byes)
    const playedMatches = await prisma.match.count({
      where: {
        competitionId: id,
        winnerId: { not: null },
        resultNotes: { not: 'Bye' }
      }
    })

    if (playedMatches > 0) {
      return NextResponse.json(
        { error: 'Cannot swap players after matches have been played' },
        { status: 400 }
      )
    }

    // Get both matches
    const [match1, match2] = await Promise.all([
      prisma.match.findUnique({ where: { id: match1Id } }),
      prisma.match.findUnique({ where: { id: match2Id } })
    ])

    if (!match1 || !match2) {
      return NextResponse.json({ error: 'One or both matches not found' }, { status: 404 })
    }

    if (match1.competitionId !== id || match2.competitionId !== id) {
      return NextResponse.json({ error: 'Matches do not belong to this competition' }, { status: 400 })
    }

    // Only allow swaps in round 1
    if (match1.roundNumber !== 1 || match2.roundNumber !== 1) {
      return NextResponse.json(
        { error: 'Can only swap players in the first round' },
        { status: 400 }
      )
    }

    // Get player IDs to swap
    const player1Id = match1Slot === 'player1' ? match1.player1Id : match1.player2Id
    const player2Id = match2Slot === 'player1' ? match2.player1Id : match2.player2Id

    // Perform the swap in a transaction
    await prisma.$transaction(async (tx: any) => {
      // Update match 1
      await tx.match.update({
        where: { id: match1Id },
        data: {
          [match1Slot === 'player1' ? 'player1Id' : 'player2Id']: player2Id,
          // Reset winner if this was a bye match
          winnerId: null,
          status: 'ready',
          resultNotes: null,
          completedAt: null
        }
      })

      // Update match 2
      await tx.match.update({
        where: { id: match2Id },
        data: {
          [match2Slot === 'player1' ? 'player1Id' : 'player2Id']: player1Id,
          // Reset winner if this was a bye match
          winnerId: null,
          status: 'ready',
          resultNotes: null,
          completedAt: null
        }
      })

      // Recalculate bye status for both matches
      const updatedMatch1 = await tx.match.findUnique({ where: { id: match1Id } })
      const updatedMatch2 = await tx.match.findUnique({ where: { id: match2Id } })

      // Handle match 1 bye status
      if (!updatedMatch1.player1Id || !updatedMatch1.player2Id) {
        const winnerId = updatedMatch1.player1Id || updatedMatch1.player2Id
        await tx.match.update({
          where: { id: match1Id },
          data: {
            winnerId,
            status: 'completed',
            resultNotes: 'Bye',
            completedAt: new Date()
          }
        })
        // Advance to next round
        await advanceWinnerAfterSwap(tx, id, match1Id, winnerId)
      } else {
        // Clear any advancement from round 2 if this match is no longer a bye
        await clearAdvancement(tx, id, match1.matchNumber)
      }

      // Handle match 2 bye status
      if (!updatedMatch2.player1Id || !updatedMatch2.player2Id) {
        const winnerId = updatedMatch2.player1Id || updatedMatch2.player2Id
        await tx.match.update({
          where: { id: match2Id },
          data: {
            winnerId,
            status: 'completed',
            resultNotes: 'Bye',
            completedAt: new Date()
          }
        })
        // Advance to next round
        await advanceWinnerAfterSwap(tx, id, match2Id, winnerId)
      } else {
        // Clear any advancement from round 2 if this match is no longer a bye
        await clearAdvancement(tx, id, match2.matchNumber)
      }
    })

    return NextResponse.json({ success: true })

  } catch (error) {
    console.error('Error swapping players:', error)

    if (error instanceof z.ZodError) {
      return NextResponse.json({
        error: 'Validation failed',
        details: error.errors
      }, { status: 400 })
    }

    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// Helper to advance winner after swap
async function advanceWinnerAfterSwap(tx: any, competitionId: string, matchId: string, winnerId: string | null) {
  if (!winnerId) return

  const match = await tx.match.findUnique({ where: { id: matchId } })
  if (!match || match.roundNumber !== 1) return

  const nextMatchNumber = Math.ceil(match.matchNumber / 2)
  const isOddMatch = match.matchNumber % 2 === 1

  const nextMatch = await tx.match.findUnique({
    where: {
      competitionId_roundNumber_matchNumber: {
        competitionId,
        roundNumber: 2,
        matchNumber: nextMatchNumber
      }
    }
  })

  if (nextMatch) {
    await tx.match.update({
      where: { id: nextMatch.id },
      data: isOddMatch
        ? { player1Id: winnerId }
        : { player2Id: winnerId }
    })
  }
}

// Helper to clear advancement when a bye becomes a real match
async function clearAdvancement(tx: any, competitionId: string, matchNumber: number) {
  const nextMatchNumber = Math.ceil(matchNumber / 2)
  const isOddMatch = matchNumber % 2 === 1

  const nextMatch = await tx.match.findUnique({
    where: {
      competitionId_roundNumber_matchNumber: {
        competitionId,
        roundNumber: 2,
        matchNumber: nextMatchNumber
      }
    }
  })

  if (nextMatch) {
    await tx.match.update({
      where: { id: nextMatch.id },
      data: isOddMatch
        ? { player1Id: null }
        : { player2Id: null }
    })
  }
}
