import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { z } from 'zod'

const linkSchema = z.object({
  memberId: z.string().min(1, 'Member ID is required')
})

// POST - Link a placeholder entry to a registered member
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; entryId: string }> }
) {
  try {
    const session = await getServerSession(authOptions)

    if (!session?.user || session.user.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id: competitionId, entryId } = await params
    const body = await request.json()
    const { memberId } = linkSchema.parse(body)

    // Find the placeholder entry
    const entry = await prisma.competitionEntry.findUnique({
      where: { id: entryId }
    })

    if (!entry) {
      return NextResponse.json({ error: 'Entry not found' }, { status: 404 })
    }

    if (entry.competitionId !== competitionId) {
      return NextResponse.json({ error: 'Entry does not belong to this competition' }, { status: 400 })
    }

    if (entry.userId) {
      return NextResponse.json({ error: 'This entry is already linked to a member' }, { status: 400 })
    }

    // Check the member exists
    const member = await prisma.user.findUnique({
      where: { id: memberId },
      select: { id: true, name: true, email: true, memberNumber: true, handicap: true }
    })

    if (!member) {
      return NextResponse.json({ error: 'Member not found' }, { status: 404 })
    }

    // Check if member is already entered in this competition
    const existingEntry = await prisma.competitionEntry.findFirst({
      where: {
        competitionId,
        userId: memberId,
        withdrawn: false
      }
    })

    if (existingEntry) {
      return NextResponse.json(
        { error: 'This member is already entered in the competition' },
        { status: 400 }
      )
    }

    // Use a transaction to update entry and all related matches
    const result = await prisma.$transaction(async (tx) => {
      // Update the entry to link to the member
      const updatedEntry = await tx.competitionEntry.update({
        where: { id: entryId },
        data: {
          userId: memberId,
          placeholderName: null,
          placeholderHandicap: null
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

      // Update all matches where the placeholder entry ID was used as player1Id
      await tx.match.updateMany({
        where: {
          competitionId,
          player1Id: entryId
        },
        data: {
          player1Id: memberId
        }
      })

      // Update all matches where the placeholder entry ID was used as player2Id
      await tx.match.updateMany({
        where: {
          competitionId,
          player2Id: entryId
        },
        data: {
          player2Id: memberId
        }
      })

      // Update all matches where the placeholder entry ID was used as winnerId
      await tx.match.updateMany({
        where: {
          competitionId,
          winnerId: entryId
        },
        data: {
          winnerId: memberId
        }
      })

      return updatedEntry
    })

    return NextResponse.json({
      success: true,
      entry: result,
      message: `Entry linked to ${member.name}`
    })

  } catch (error) {
    console.error('Error linking entry:', error)

    if (error instanceof z.ZodError) {
      return NextResponse.json({
        error: 'Validation failed',
        details: error.errors
      }, { status: 400 })
    }

    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
