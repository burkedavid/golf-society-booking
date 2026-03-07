import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'

// POST - Enter competition
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)

    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id } = await params
    const userId = session.user.id

    // Get competition
    const competition = await prisma.competition.findUnique({
      where: { id },
      include: {
        _count: {
          select: {
            entries: { where: { withdrawn: false } }
          }
        }
      }
    })

    if (!competition) {
      return NextResponse.json({ error: 'Competition not found' }, { status: 404 })
    }

    // Check entry deadline (deadline includes the entire day)
    const entryDeadlineEndOfDay = new Date(competition.entryDeadline)
    entryDeadlineEndOfDay.setHours(23, 59, 59, 999)
    if (new Date() > entryDeadlineEndOfDay) {
      const deadlineFormatted = competition.entryDeadline.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
      return NextResponse.json(
        { error: `Entry deadline was ${deadlineFormatted}` },
        { status: 409 }
      )
    }

    // Check if draw already generated
    if (competition.drawGeneratedAt) {
      return NextResponse.json(
        { error: 'Cannot enter after draw has been generated' },
        { status: 409 }
      )
    }

    // Check max entries
    if (competition.maxEntries && competition._count.entries >= competition.maxEntries) {
      return NextResponse.json(
        { error: 'Competition is full' },
        { status: 409 }
      )
    }

    // Check if already entered
    const existingEntry = await prisma.competitionEntry.findUnique({
      where: {
        competitionId_userId: {
          competitionId: id,
          userId
        }
      }
    })

    if (existingEntry && !existingEntry.withdrawn) {
      return NextResponse.json(
        { error: 'You are already entered in this competition' },
        { status: 409 }
      )
    }

    // Create or reactivate entry
    let entry
    if (existingEntry) {
      entry = await prisma.competitionEntry.update({
        where: { id: existingEntry.id },
        data: {
          withdrawn: false,
          withdrawnAt: null,
          withdrawnReason: null,
          enteredAt: new Date()
        }
      })
    } else {
      entry = await prisma.competitionEntry.create({
        data: {
          competitionId: id,
          userId
        }
      })
    }

    return NextResponse.json({
      success: true,
      entry: {
        id: entry.id,
        enteredAt: entry.enteredAt
      }
    })

  } catch (error) {
    console.error('Error entering competition:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// DELETE - Withdraw from competition
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)

    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id } = await params
    const userId = session.user.id

    // Get competition
    const competition = await prisma.competition.findUnique({
      where: { id }
    })

    if (!competition) {
      return NextResponse.json({ error: 'Competition not found' }, { status: 404 })
    }

    // Check entry deadline (deadline includes the entire day)
    const withdrawDeadlineEndOfDay = new Date(competition.entryDeadline)
    withdrawDeadlineEndOfDay.setHours(23, 59, 59, 999)
    if (new Date() > withdrawDeadlineEndOfDay) {
      return NextResponse.json(
        { error: 'Entry deadline has passed, cannot withdraw' },
        { status: 409 }
      )
    }

    // Check if draw already generated
    if (competition.drawGeneratedAt) {
      return NextResponse.json(
        { error: 'Cannot withdraw after draw has been generated' },
        { status: 409 }
      )
    }

    // Find entry
    const entry = await prisma.competitionEntry.findUnique({
      where: {
        competitionId_userId: {
          competitionId: id,
          userId
        }
      }
    })

    if (!entry || entry.withdrawn) {
      return NextResponse.json(
        { error: 'You are not entered in this competition' },
        { status: 404 }
      )
    }

    // Mark as withdrawn
    await prisma.competitionEntry.update({
      where: { id: entry.id },
      data: {
        withdrawn: true,
        withdrawnAt: new Date()
      }
    })

    return NextResponse.json({ success: true })

  } catch (error) {
    console.error('Error withdrawing from competition:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
