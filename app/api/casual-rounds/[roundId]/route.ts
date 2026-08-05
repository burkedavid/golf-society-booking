import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { parseJsonBody, isErrorResponse } from '@/lib/api-utils'
import {
  canUseCasualRounds,
  casualRoundActionSchema,
  buildDerivedState,
  parseCasualPlayers,
  parseCasualHoles,
} from '@/lib/casual-rounds'
import { buildResultSummary, isMatchFormat } from '@/lib/casual-scoring'

async function loadOwnRound(roundId: string, userId: string) {
  const round = await prisma.casualRound.findUnique({ where: { id: roundId } })
  if (!round) {
    return { error: NextResponse.json({ error: 'Round not found' }, { status: 404 }) }
  }
  if (round.createdById !== userId) {
    return { error: NextResponse.json({ error: 'Forbidden' }, { status: 403 }) }
  }
  return { round }
}

// GET - Full round with server-computed derived state
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ roundId: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user || !canUseCasualRounds(session)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { roundId } = await params
    const { round, error } = await loadOwnRound(roundId, session.user.id)
    if (error) return error

    return NextResponse.json({ round, derived: buildDerivedState(round!) })
  } catch (error) {
    console.error('Error fetching casual round:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// PATCH - Complete or reopen a round
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ roundId: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user || !canUseCasualRounds(session)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { roundId } = await params
    const { round, error } = await loadOwnRound(roundId, session.user.id)
    if (error) return error

    const body = await parseJsonBody(request)
    if (isErrorResponse(body)) return body

    const parsed = casualRoundActionSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid action' }, { status: 400 })
    }

    if (parsed.data.action === 'reopen') {
      const updated = await prisma.casualRound.update({
        where: { id: roundId },
        data: { status: 'in_progress', completedAt: null, resultSummary: null },
      })
      return NextResponse.json({ round: updated, derived: buildDerivedState(updated) })
    }

    // action === 'complete'
    if (round!.status === 'completed') {
      return NextResponse.json({ error: 'Round is already completed' }, { status: 400 })
    }

    const holes = parseCasualHoles(round!.holes)
    const players = parseCasualPlayers(round!.players)
    const derived = buildDerivedState(round!)

    if (isMatchFormat(round!.format)) {
      if (!derived.matchState?.result && !derived.fourballState?.result) {
        return NextResponse.json(
          { error: 'The match has not been decided yet - enter the remaining holes first' },
          { status: 400 }
        )
      }
    } else {
      const incomplete = players.filter(p =>
        p.grossScores.length !== holes.length ||
        p.grossScores.some(s => s === null || s === undefined)
      )
      if (incomplete.length > 0) {
        return NextResponse.json(
          { error: `Missing scores for ${incomplete.map(p => p.name).join(', ')} - enter every hole (0 = picked up)` },
          { status: 400 }
        )
      }
    }

    const updated = await prisma.casualRound.update({
      where: { id: roundId },
      data: {
        status: 'completed',
        completedAt: new Date(),
        resultSummary: buildResultSummary({ format: round!.format, holes, players }),
      },
    })

    return NextResponse.json({ round: updated, derived: buildDerivedState(updated) })
  } catch (error) {
    console.error('Error updating casual round:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// DELETE - Remove a round
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ roundId: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user || !canUseCasualRounds(session)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { roundId } = await params
    const { error } = await loadOwnRound(roundId, session.user.id)
    if (error) return error

    await prisma.casualRound.delete({ where: { id: roundId } })
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error deleting casual round:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
