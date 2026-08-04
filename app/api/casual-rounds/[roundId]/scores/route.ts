import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { parseJsonBody, isErrorResponse } from '@/lib/api-utils'
import {
  canUseCasualRounds,
  updateCasualScoresSchema,
  buildDerivedState,
  parseCasualPlayers,
  parseCasualHoles,
} from '@/lib/casual-rounds'

// PUT - Autosave-friendly partial score merge
// Body: { scores: [{ position, holes: [{ hole, gross }] }] }
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ roundId: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user || !canUseCasualRounds(session)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { roundId } = await params

    const body = await parseJsonBody(request)
    if (isErrorResponse(body)) return body

    const parsed = updateCasualScoresSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.errors[0]?.message || 'Invalid request' },
        { status: 400 }
      )
    }

    // The whole players blob is read-merge-written, so concurrent autosaves
    // must serialize on the row - without FOR UPDATE a second PUT can read a
    // stale blob and silently wipe the first PUT's holes (lost update)
    const result = await prisma.$transaction(async tx => {
      await tx.$queryRaw`SELECT id FROM casual_rounds WHERE id = ${roundId} FOR UPDATE`
      const round = await tx.casualRound.findUnique({ where: { id: roundId } })

      if (!round) return { status: 404 as const, error: 'Round not found' }
      if (round.createdById !== session.user.id) {
        return { status: 403 as const, error: 'Forbidden' }
      }
      if (round.status === 'completed') {
        return { status: 400 as const, error: 'Round is completed - reopen it to edit scores' }
      }

      const holes = parseCasualHoles(round.holes)
      const players = parseCasualPlayers(round.players)
      const holeCount = holes.length

      for (const entry of parsed.data.scores) {
        const player = players.find(p => p.position === entry.position)
        if (!player) {
          return { status: 400 as const, error: `No player at position ${entry.position}` }
        }
        for (const holeEntry of entry.holes) {
          if (holeEntry.hole > holeCount) {
            return {
              status: 400 as const,
              error: `This course has ${holeCount} holes - received hole ${holeEntry.hole}`,
            }
          }
          player.grossScores[holeEntry.hole - 1] = holeEntry.gross
        }
      }

      const updated = await tx.casualRound.update({
        where: { id: roundId },
        data: { players: players as unknown as object },
      })
      return { status: 200 as const, updated }
    })

    if (result.status !== 200) {
      return NextResponse.json({ error: result.error }, { status: result.status })
    }

    return NextResponse.json({
      round: result.updated,
      derived: buildDerivedState(result.updated),
    })
  } catch (error) {
    console.error('Error saving casual round scores:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
