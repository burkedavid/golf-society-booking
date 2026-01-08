import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { z } from 'zod'

const updateResultSchema = z.object({
  winnerId: z.string(),
  resultNotes: z.string().optional()
})

// PUT - Admin update/correct match result (can override existing result)
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; matchId: string }> }
) {
  try {
    const session = await getServerSession(authOptions)

    if (!session?.user || session.user.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id, matchId } = await params
    const body = await request.json()
    const { winnerId, resultNotes } = updateResultSchema.parse(body)

    // Get match with competition
    const match = await prisma.match.findUnique({
      where: { id: matchId },
      include: {
        competition: true
      }
    })

    if (!match || match.competitionId !== id) {
      return NextResponse.json({ error: 'Match not found' }, { status: 404 })
    }

    // Validate winner is one of the players
    if (winnerId !== match.player1Id && winnerId !== match.player2Id) {
      return NextResponse.json(
        { error: 'Winner must be one of the match participants' },
        { status: 400 }
      )
    }

    // If winner is the same, just update notes
    if (match.winnerId === winnerId) {
      const updated = await prisma.match.update({
        where: { id: matchId },
        data: {
          resultNotes: resultNotes || null,
          adminVerified: true
        }
      })
      return NextResponse.json({ success: true, match: updated })
    }

    // Calculate total rounds
    const maxRound = await prisma.match.aggregate({
      where: { competitionId: id },
      _max: { roundNumber: true }
    })
    const totalRounds = maxRound._max.roundNumber || 1

    // Check if changing winner would affect subsequent rounds that already have results
    if (match.roundNumber < totalRounds) {
      const nextRound = match.roundNumber + 1
      const nextMatchNumber = Math.ceil(match.matchNumber / 2)

      const nextMatch = await prisma.match.findUnique({
        where: {
          competitionId_roundNumber_matchNumber: {
            competitionId: id,
            roundNumber: nextRound,
            matchNumber: nextMatchNumber
          }
        }
      })

      // If next match has a result, we can't change this one without cascading
      if (nextMatch?.winnerId) {
        return NextResponse.json(
          {
            error: 'Cannot change result - subsequent round has already been played. Reset the later matches first.',
            nextMatchId: nextMatch.id
          },
          { status: 400 }
        )
      }
    }

    // Update match and fix next round in transaction
    const result = await prisma.$transaction(async (tx: any) => {
      const oldWinnerId = match.winnerId

      // Update this match with new winner
      const updatedMatch = await tx.match.update({
        where: { id: matchId },
        data: {
          winnerId,
          resultNotes: resultNotes || null,
          status: 'completed',
          completedAt: new Date(),
          reportedBy: session.user.id,
          reportedAt: new Date(),
          adminVerified: true
        }
      })

      // Update next round if not final
      if (match.roundNumber < totalRounds) {
        const nextRound = match.roundNumber + 1
        const isOddMatch = match.matchNumber % 2 === 1
        const nextMatchNumber = Math.ceil(match.matchNumber / 2)

        const nextMatch = await tx.match.findUnique({
          where: {
            competitionId_roundNumber_matchNumber: {
              competitionId: id,
              roundNumber: nextRound,
              matchNumber: nextMatchNumber
            }
          }
        })

        if (nextMatch) {
          // Remove old winner and add new winner
          const updateData = isOddMatch
            ? { player1Id: winnerId }
            : { player2Id: winnerId }

          const updated = await tx.match.update({
            where: { id: nextMatch.id },
            data: updateData
          })

          // Update status based on whether both players are set
          if (updated.player1Id && updated.player2Id) {
            await tx.match.update({
              where: { id: nextMatch.id },
              data: { status: 'ready' }
            })
          } else {
            await tx.match.update({
              where: { id: nextMatch.id },
              data: { status: 'pending' }
            })
          }
        }
      }

      // Update competition status to 'in_progress' when first result is entered
      if (match.competition.status === 'draw_made') {
        await tx.competition.update({
          where: { id },
          data: { status: 'in_progress' }
        })
      }

      // Update to 'completed' if this was the final match
      if (match.roundNumber === totalRounds) {
        await tx.competition.update({
          where: { id },
          data: { status: 'completed' }
        })
      }

      return updatedMatch
    })

    return NextResponse.json({
      success: true,
      match: result,
      message: 'Match result updated successfully'
    })

  } catch (error) {
    console.error('Error updating match result:', error)

    if (error instanceof z.ZodError) {
      return NextResponse.json({
        error: 'Validation failed',
        details: error.errors
      }, { status: 400 })
    }

    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// DELETE - Admin reset match result (clears winner, reverts to ready state)
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; matchId: string }> }
) {
  try {
    const session = await getServerSession(authOptions)

    if (!session?.user || session.user.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id, matchId } = await params

    // Get match
    const match = await prisma.match.findUnique({
      where: { id: matchId },
      include: { competition: true }
    })

    if (!match || match.competitionId !== id) {
      return NextResponse.json({ error: 'Match not found' }, { status: 404 })
    }

    if (!match.winnerId) {
      return NextResponse.json({ error: 'Match has no result to reset' }, { status: 400 })
    }

    // Calculate total rounds
    const maxRound = await prisma.match.aggregate({
      where: { competitionId: id },
      _max: { roundNumber: true }
    })
    const totalRounds = maxRound._max.roundNumber || 1

    // Check if this affects subsequent rounds
    if (match.roundNumber < totalRounds) {
      const nextRound = match.roundNumber + 1
      const nextMatchNumber = Math.ceil(match.matchNumber / 2)

      const nextMatch = await prisma.match.findUnique({
        where: {
          competitionId_roundNumber_matchNumber: {
            competitionId: id,
            roundNumber: nextRound,
            matchNumber: nextMatchNumber
          }
        }
      })

      // If next match has a result, we can't reset this one
      if (nextMatch?.winnerId) {
        return NextResponse.json(
          {
            error: 'Cannot reset - subsequent round has already been played. Reset later matches first.',
            nextMatchId: nextMatch.id
          },
          { status: 400 }
        )
      }
    }

    // Reset match in transaction
    const result = await prisma.$transaction(async (tx: any) => {
      const oldWinnerId = match.winnerId

      // Reset this match
      const updatedMatch = await tx.match.update({
        where: { id: matchId },
        data: {
          winnerId: null,
          resultNotes: null,
          status: 'ready',
          completedAt: null,
          reportedBy: null,
          reportedAt: null,
          adminVerified: false
        }
      })

      // Remove player from next round if not final
      if (match.roundNumber < totalRounds && oldWinnerId) {
        const nextRound = match.roundNumber + 1
        const isOddMatch = match.matchNumber % 2 === 1
        const nextMatchNumber = Math.ceil(match.matchNumber / 2)

        const nextMatch = await tx.match.findUnique({
          where: {
            competitionId_roundNumber_matchNumber: {
              competitionId: id,
              roundNumber: nextRound,
              matchNumber: nextMatchNumber
            }
          }
        })

        if (nextMatch) {
          const updateData = isOddMatch
            ? { player1Id: null }
            : { player2Id: null }

          await tx.match.update({
            where: { id: nextMatch.id },
            data: {
              ...updateData,
              status: 'pending'
            }
          })
        }
      } else if (match.roundNumber === totalRounds) {
        // This was the final - revert competition status
        await tx.competition.update({
          where: { id },
          data: { status: 'in_progress' }
        })
      }

      return updatedMatch
    })

    return NextResponse.json({
      success: true,
      match: result,
      message: 'Match result has been reset'
    })

  } catch (error) {
    console.error('Error resetting match result:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
