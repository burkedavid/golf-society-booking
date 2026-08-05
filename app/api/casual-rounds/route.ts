import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { parseJsonBody, isErrorResponse } from '@/lib/api-utils'
import {
  canUseCasualRounds,
  createCasualRoundSchema,
  buildPlayersFromInput,
  buildDerivedState,
  parseCasualPlayers,
  allowanceForFormat,
} from '@/lib/casual-rounds'
import { isFourball, teamLabel } from '@/lib/casual-scoring'

// GET - List the current user's casual rounds (summary projection)
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)

    if (!session?.user || !canUseCasualRounds(session)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const status = searchParams.get('status')
    const limitParam = parseInt(searchParams.get('limit') || '50', 10)
    const limit = Math.min(Math.max(limitParam, 1), 100)

    const rounds = await prisma.casualRound.findMany({
      where: {
        createdById: session.user.id,
        ...(status === 'in_progress' || status === 'completed' ? { status } : {}),
      },
      orderBy: { playedAt: 'desc' },
      take: limit,
    })

    return NextResponse.json({
      rounds: rounds.map(round => {
        const players = parseCasualPlayers(round.players)
        return {
          id: round.id,
          format: round.format,
          allowance: round.allowance,
          status: round.status,
          courseName: round.courseName,
          teeName: round.teeName,
          holeCount: Array.isArray(round.holes) ? round.holes.length : 18,
          playedAt: round.playedAt,
          completedAt: round.completedAt,
          resultSummary: round.resultSummary,
          playerNames: players.map(p => p.name),
          teamNames: isFourball(round.format)
            ? [teamLabel(players, 1), teamLabel(players, 2)]
            : null,
        }
      })
    })
  } catch (error) {
    console.error('Error listing casual rounds:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// POST - Create a casual round (snapshots course/tee, computes playing handicaps)
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)

    if (!session?.user || !canUseCasualRounds(session)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await parseJsonBody(request)
    if (isErrorResponse(body)) return body

    const parsed = createCasualRoundSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.errors[0]?.message || 'Invalid request' },
        { status: 400 }
      )
    }

    const tee = await prisma.tee.findUnique({
      where: { id: parsed.data.teeId },
      include: { course: true },
    })

    if (!tee) {
      return NextResponse.json({ error: 'Tee not found' }, { status: 404 })
    }

    const players = buildPlayersFromInput(
      parsed.data,
      { id: session.user.id, name: session.user.name || 'Me' },
      tee
    )

    const round = await prisma.casualRound.create({
      data: {
        createdById: session.user.id,
        teeId: tee.id,
        courseName: tee.course.name,
        courseLocation: tee.course.location,
        teeName: tee.name,
        par: tee.par,
        courseRating: tee.courseRating,
        slopeRating: tee.slopeRating,
        holes: tee.holes as object,
        format: parsed.data.format,
        allowance: allowanceForFormat(parsed.data),
        players: players as unknown as object,
      },
    })

    return NextResponse.json({
      round,
      derived: buildDerivedState(round),
    }, { status: 201 })
  } catch (error) {
    console.error('Error creating casual round:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
