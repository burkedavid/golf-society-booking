import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { z } from 'zod'

const updateCompetitionSchema = z.object({
  name: z.string().min(1).optional(),
  description: z.string().optional().nullable(),
  startDate: z.string().optional(),
  endDate: z.string().optional().nullable(),
  entryDeadline: z.string().optional(),
  maxEntries: z.number().min(2).max(128).optional().nullable(),
  status: z.enum(['open', 'draw_made', 'in_progress', 'completed', 'cancelled', 'archived']).optional()
})

// GET - Get single competition with details
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)

    if (!session?.user || session.user.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id } = await params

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
            enteredAt: true,
            enteredByAdmin: true,
            user: {
              select: {
                id: true,
                name: true,
                email: true,
                memberNumber: true,
                handicap: true,
                phone: true,
                profileImageUrl: true
              }
            }
          },
          orderBy: { enteredAt: 'asc' }
        },
        matches: {
          orderBy: [
            { roundNumber: 'asc' },
            { matchNumber: 'asc' }
          ]
        },
        creator: {
          select: { name: true }
        },
        _count: {
          select: {
            entries: { where: { withdrawn: false } },
            matches: true
          }
        }
      }
    })

    if (!competition) {
      return NextResponse.json({ error: 'Competition not found' }, { status: 404 })
    }

    // Build maps for looking up player info by ID
    // playerMap: maps both userId and entry.id to player info
    const playerMap = new Map<string, {
      id: string
      name: string
      memberNumber: string | null
      handicap: number | null
      profileImageUrl: string | null
      isPlaceholder: boolean
    }>()

    for (const entry of competition.entries) {
      if (entry.userId && entry.user) {
        // Registered user - map by userId
        playerMap.set(entry.userId, {
          id: entry.userId,
          name: entry.user.name,
          memberNumber: entry.user.memberNumber,
          handicap: entry.user.handicap,
          profileImageUrl: entry.user.profileImageUrl,
          isPlaceholder: false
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

    // Helper to get player info
    const getPlayer = (playerId: string | null) => {
      if (!playerId) return null
      return playerMap.get(playerId) || null
    }

    // Enrich matches with player info
    const enrichedMatches = competition.matches.map(match => ({
      ...match,
      player1: getPlayer(match.player1Id),
      player2: getPlayer(match.player2Id),
      winner: getPlayer(match.winnerId)
    }))

    return NextResponse.json({
      ...competition,
      matches: enrichedMatches
    })

  } catch (error) {
    console.error('Error fetching competition:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// PUT - Update competition
export async function PUT(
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
    const validatedData = updateCompetitionSchema.parse(body)

    // Check competition exists
    const existing = await prisma.competition.findUnique({
      where: { id },
      include: { _count: { select: { entries: true, matches: true } } }
    })

    if (!existing) {
      return NextResponse.json({ error: 'Competition not found' }, { status: 404 })
    }

    // Build update data
    const updateData: any = {}

    if (validatedData.name) updateData.name = validatedData.name
    if (validatedData.description !== undefined) updateData.description = validatedData.description
    if (validatedData.startDate) updateData.startDate = new Date(validatedData.startDate)
    if (validatedData.endDate !== undefined) {
      updateData.endDate = validatedData.endDate ? new Date(validatedData.endDate) : null
    }
    if (validatedData.entryDeadline) updateData.entryDeadline = new Date(validatedData.entryDeadline)
    if (validatedData.maxEntries !== undefined) updateData.maxEntries = validatedData.maxEntries
    if (validatedData.status) updateData.status = validatedData.status

    const competition = await prisma.competition.update({
      where: { id },
      data: updateData
    })

    return NextResponse.json({ success: true, competition })

  } catch (error) {
    console.error('Error updating competition:', error)

    if (error instanceof z.ZodError) {
      return NextResponse.json({
        error: 'Validation failed',
        details: error.errors
      }, { status: 400 })
    }

    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// DELETE - Delete competition (with tiered warnings handled by frontend)
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)

    if (!session?.user || session.user.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id } = await params

    // Get competition with counts for validation
    const competition = await prisma.competition.findUnique({
      where: { id },
      include: {
        _count: {
          select: {
            entries: true,
            matches: true
          }
        }
      }
    })

    if (!competition) {
      return NextResponse.json({ error: 'Competition not found' }, { status: 404 })
    }

    // Prevent deletion of competitions with active matches
    if (competition.status === 'in_progress' || competition.status === 'completed') {
      return NextResponse.json({
        error: `Cannot delete a competition that is ${competition.status.replace('_', ' ')}. Archive it instead.`
      }, { status: 400 })
    }

    // Delete competition (cascade will handle entries and matches)
    await prisma.competition.delete({
      where: { id }
    })

    return NextResponse.json({ success: true })

  } catch (error) {
    console.error('Error deleting competition:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
