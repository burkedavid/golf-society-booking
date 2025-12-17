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
          include: {
            player1: {
              select: { id: true, name: true, memberNumber: true, handicap: true, profileImageUrl: true }
            },
            player2: {
              select: { id: true, name: true, memberNumber: true, handicap: true, profileImageUrl: true }
            },
            winner: {
              select: { id: true, name: true }
            }
          },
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

    // Build a map of entry IDs to placeholder info for quick lookup
    const placeholderMap = new Map<string, { name: string; handicap: number | null }>()
    for (const entry of competition.entries) {
      if (!entry.userId && entry.placeholderName) {
        placeholderMap.set(entry.id, {
          name: entry.placeholderName,
          handicap: entry.placeholderHandicap
        })
      }
    }

    // Enrich matches with placeholder info where User relation is null
    const enrichedMatches = competition.matches.map(match => {
      const enriched: any = { ...match }

      // If player1 relation is null but player1Id exists, check for placeholder
      if (!match.player1 && match.player1Id) {
        const placeholder = placeholderMap.get(match.player1Id)
        if (placeholder) {
          enriched.player1 = {
            id: match.player1Id,
            name: placeholder.name,
            memberNumber: null,
            handicap: placeholder.handicap,
            profileImageUrl: null,
            isPlaceholder: true
          }
        }
      }

      // If player2 relation is null but player2Id exists, check for placeholder
      if (!match.player2 && match.player2Id) {
        const placeholder = placeholderMap.get(match.player2Id)
        if (placeholder) {
          enriched.player2 = {
            id: match.player2Id,
            name: placeholder.name,
            memberNumber: null,
            handicap: placeholder.handicap,
            profileImageUrl: null,
            isPlaceholder: true
          }
        }
      }

      // If winner relation is null but winnerId exists, check for placeholder
      if (!match.winner && match.winnerId) {
        const placeholder = placeholderMap.get(match.winnerId)
        if (placeholder) {
          enriched.winner = {
            id: match.winnerId,
            name: placeholder.name,
            isPlaceholder: true
          }
        }
      }

      return enriched
    })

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
