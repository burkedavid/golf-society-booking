import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { z } from 'zod'

const replaceByeSchema = z.object({
  matchId: z.string(),
  memberId: z.string(),
})

// POST - Replace a BYE with a late entry member
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)

    if (!session?.user || session.user.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id: competitionId } = await params
    const body = await request.json()
    const { matchId, memberId } = replaceByeSchema.parse(body)

    // Fetch competition
    const competition = await prisma.competition.findUnique({
      where: { id: competitionId }
    })

    if (!competition) {
      return NextResponse.json({ error: 'Competition not found' }, { status: 404 })
    }

    if (!['draw_made', 'in_progress'].includes(competition.status)) {
      return NextResponse.json({ error: 'Competition is not in a valid state for this action' }, { status: 400 })
    }

    // Fetch the BYE match
    const match = await prisma.match.findUnique({
      where: { id: matchId }
    })

    if (!match || match.competitionId !== competitionId) {
      return NextResponse.json({ error: 'Match not found' }, { status: 404 })
    }

    if (match.roundNumber !== 1) {
      return NextResponse.json({ error: 'Can only replace BYEs in Round 1' }, { status: 400 })
    }

    if (match.resultNotes !== 'Bye' || match.player2Id !== null) {
      return NextResponse.json({ error: 'This match is not a BYE' }, { status: 400 })
    }

    // Check the Round 2 match hasn't been played yet
    const nextMatchNumber = Math.ceil(match.matchNumber / 2)
    const nextMatch = await prisma.match.findUnique({
      where: {
        competitionId_roundNumber_matchNumber: {
          competitionId,
          roundNumber: 2,
          matchNumber: nextMatchNumber
        }
      }
    })

    if (nextMatch?.winnerId && nextMatch.resultNotes !== 'Bye') {
      return NextResponse.json(
        { error: 'Cannot replace this BYE — the Round 2 match has already been played' },
        { status: 400 }
      )
    }

    // Verify the member exists
    const member = await prisma.user.findUnique({
      where: { id: memberId },
      select: { id: true, name: true }
    })

    if (!member) {
      return NextResponse.json({ error: 'Member not found' }, { status: 404 })
    }

    // Check member isn't already entered
    const existingEntry = await prisma.competitionEntry.findUnique({
      where: {
        competitionId_userId: {
          competitionId,
          userId: memberId
        }
      }
    })

    if (existingEntry && !existingEntry.withdrawn) {
      return NextResponse.json({ error: 'Member is already entered in this competition' }, { status: 400 })
    }

    // All checks passed — execute in transaction
    const result = await prisma.$transaction(async (tx: any) => {
      // 1. Create or reactivate competition entry
      let entry
      if (existingEntry) {
        entry = await tx.competitionEntry.update({
          where: { id: existingEntry.id },
          data: {
            withdrawn: false,
            withdrawnAt: null,
            withdrawnReason: null,
            enteredByAdmin: true,
            enteredAt: new Date()
          }
        })
      } else {
        entry = await tx.competitionEntry.create({
          data: {
            competitionId,
            userId: memberId,
            enteredByAdmin: true
          }
        })
      }

      // 2. Update the BYE match — add new player, clear BYE status
      const updatedMatch = await tx.match.update({
        where: { id: matchId },
        data: {
          player2Id: memberId,
          winnerId: null,
          status: 'ready',
          resultNotes: null,
          completedAt: null
        }
      })

      // 3. Clear advancement from Round 2
      if (nextMatch) {
        const isOddMatch = match.matchNumber % 2 === 1
        await tx.match.update({
          where: { id: nextMatch.id },
          data: {
            ...(isOddMatch ? { player1Id: null } : { player2Id: null }),
            // If match was 'ready', revert to 'pending'
            status: 'pending'
          }
        })
      }

      return { entry, match: updatedMatch }
    })

    console.log(`BYE replaced: ${member.name} added to Match ${match.matchNumber} in ${competition.name} by ${session.user.name}`)

    return NextResponse.json({
      success: true,
      entry: result.entry,
      match: result.match,
      message: `${member.name} added to Match ${match.matchNumber}, replacing BYE`
    })

  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: 'Invalid request data' }, { status: 400 })
    }
    console.error('Error replacing BYE:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
