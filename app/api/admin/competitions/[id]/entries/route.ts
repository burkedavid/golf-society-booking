import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { z } from 'zod'

const addEntrySchema = z.object({
  memberId: z.string().optional(),
  placeholderName: z.string().optional(),
  placeholderHandicap: z.number().optional()
}).refine(
  data => data.memberId || data.placeholderName,
  { message: 'Either member ID or placeholder name is required' }
)

// GET - Get all entries for a competition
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

    const entries = await prisma.competitionEntry.findMany({
      where: {
        competitionId: id,
        withdrawn: false
      },
      select: {
        id: true,
        competitionId: true,
        userId: true,
        enteredAt: true,
        enteredByAdmin: true,
        placeholderName: true,
        placeholderHandicap: true,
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
    })

    return NextResponse.json(entries)

  } catch (error) {
    console.error('Error fetching entries:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// POST - Admin adds a member to competition (bypasses deadline)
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
    const validatedData = addEntrySchema.parse(body)
    const { memberId, placeholderName, placeholderHandicap } = validatedData

    // Check competition exists
    const competition = await prisma.competition.findUnique({
      where: { id }
    })

    if (!competition) {
      return NextResponse.json({ error: 'Competition not found' }, { status: 404 })
    }

    if (competition.drawGeneratedAt) {
      return NextResponse.json(
        { error: 'Cannot add entries after draw has been generated' },
        { status: 400 }
      )
    }

    let entry

    if (memberId) {
      // Adding a registered member
      const member = await prisma.user.findUnique({
        where: { id: memberId }
      })

      if (!member) {
        return NextResponse.json({ error: 'Member not found' }, { status: 404 })
      }

      // Check if already entered
      const existingEntry = await prisma.competitionEntry.findUnique({
        where: {
          competitionId_userId: {
            competitionId: id,
            userId: memberId
          }
        }
      })

      if (existingEntry && !existingEntry.withdrawn) {
        return NextResponse.json(
          { error: 'Member already entered in this competition' },
          { status: 400 }
        )
      }

      // If previously withdrawn, reactivate; otherwise create new entry
      if (existingEntry) {
        entry = await prisma.competitionEntry.update({
          where: { id: existingEntry.id },
          data: {
            withdrawn: false,
            withdrawnAt: null,
            withdrawnReason: null,
            enteredByAdmin: true,
            enteredAt: new Date()
          },
          include: {
            user: {
              select: {
                id: true,
                name: true,
                email: true,
                memberNumber: true,
                handicap: true
              }
            }
          }
        })
      } else {
        entry = await prisma.competitionEntry.create({
          data: {
            competitionId: id,
            userId: memberId,
            enteredByAdmin: true
          },
          include: {
            user: {
              select: {
                id: true,
                name: true,
                email: true,
                memberNumber: true,
                handicap: true
              }
            }
          }
        })
      }
    } else {
      // Adding a placeholder entry (non-registered player)
      entry = await prisma.competitionEntry.create({
        data: {
          competitionId: id,
          placeholderName: placeholderName!,
          placeholderHandicap: placeholderHandicap || null,
          enteredByAdmin: true
        },
        select: {
          id: true,
          competitionId: true,
          userId: true,
          enteredAt: true,
          enteredByAdmin: true,
          placeholderName: true,
          placeholderHandicap: true,
          user: true
        }
      })
    }

    return NextResponse.json({ success: true, entry }, { status: 201 })

  } catch (error) {
    console.error('Error adding entry:', error)

    if (error instanceof z.ZodError) {
      return NextResponse.json({
        error: 'Validation failed',
        details: error.errors
      }, { status: 400 })
    }

    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// DELETE - Admin removes an entry from competition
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
    const { searchParams } = new URL(request.url)
    const entryId = searchParams.get('entryId')

    if (!entryId) {
      return NextResponse.json({ error: 'Entry ID is required' }, { status: 400 })
    }

    // Check competition exists and draw hasn't been generated
    const competition = await prisma.competition.findUnique({
      where: { id }
    })

    if (!competition) {
      return NextResponse.json({ error: 'Competition not found' }, { status: 404 })
    }

    if (competition.drawGeneratedAt) {
      return NextResponse.json(
        { error: 'Cannot remove entries after draw has been generated' },
        { status: 400 }
      )
    }

    // Check entry exists
    const entry = await prisma.competitionEntry.findUnique({
      where: { id: entryId }
    })

    if (!entry || entry.competitionId !== id) {
      return NextResponse.json({ error: 'Entry not found' }, { status: 404 })
    }

    // Delete the entry
    await prisma.competitionEntry.delete({
      where: { id: entryId }
    })

    return NextResponse.json({ success: true })

  } catch (error) {
    console.error('Error removing entry:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
