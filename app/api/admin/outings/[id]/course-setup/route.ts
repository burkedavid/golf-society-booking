import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { z } from 'zod'
import { recalculateOutingScores } from '@/lib/score-recalc'
import { isGolfEvent } from '@/lib/booking'

// Schema for course setup
const courseSetupSchema = z.object({
  teeId: z.string().min(1, 'Tee selection is required'),
})

// GET - Get course setup for an outing
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: outingId } = await params
    const session = await getServerSession(authOptions)

    if (!session?.user || session.user.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Check outing exists and is a golf outing
    const outing = await prisma.outing.findUnique({
      where: { id: outingId },
      select: { id: true, eventType: true }
    })

    if (!outing) {
      return NextResponse.json({ error: 'Outing not found' }, { status: 404 })
    }

    if (!isGolfEvent(outing.eventType)) {
      return NextResponse.json({ error: 'Course setup only applies to golf events' }, { status: 400 })
    }

    const courseSetup = await prisma.courseSetup.findUnique({
      where: { outingId },
      include: {
        tee: {
          include: {
            course: true
          }
        }
      }
    })

    return NextResponse.json({ courseSetup })
  } catch (error) {
    console.error('Error fetching course setup:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// POST - Create or update course setup for an outing
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: outingId } = await params
    const session = await getServerSession(authOptions)

    if (!session?.user || session.user.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Check outing exists and is a golf outing
    const outing = await prisma.outing.findUnique({
      where: { id: outingId },
      select: { id: true, eventType: true }
    })

    if (!outing) {
      return NextResponse.json({ error: 'Outing not found' }, { status: 404 })
    }

    if (!isGolfEvent(outing.eventType)) {
      return NextResponse.json({ error: 'Course setup only applies to golf events' }, { status: 400 })
    }

    const body = await request.json()
    const validation = courseSetupSchema.safeParse(body)

    if (!validation.success) {
      return NextResponse.json({
        error: 'Invalid course setup data',
        details: validation.error.errors
      }, { status: 400 })
    }

    const { teeId } = validation.data

    // Verify tee exists
    const tee = await prisma.tee.findUnique({
      where: { id: teeId },
      include: { course: true }
    })

    if (!tee) {
      return NextResponse.json({ error: 'Tee not found' }, { status: 404 })
    }

    // Check if tee is changing for an existing setup
    const previousSetup = await prisma.courseSetup.findUnique({
      where: { outingId },
      select: { teeId: true }
    })
    const teeChanged = previousSetup && previousSetup.teeId !== teeId

    // Upsert course setup (create or update)
    const courseSetup = await prisma.courseSetup.upsert({
      where: { outingId },
      create: {
        outingId,
        teeId,
      },
      update: {
        teeId,
      },
      include: {
        tee: {
          include: {
            course: true
          }
        }
      }
    })

    // If tee changed for an outing with in-progress scores, recalculate them
    let recalculated = 0
    if (teeChanged) {
      const results = await recalculateOutingScores(outingId)
      recalculated = results.length
      if (recalculated > 0) {
        console.log(`Course setup tee changed for outing ${outingId} — recalculated ${recalculated} in-progress score(s)`)
      }
    }

    return NextResponse.json({ courseSetup, recalculated })
  } catch (error) {
    console.error('Error saving course setup:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// DELETE - Remove course setup from an outing
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: outingId } = await params
    const session = await getServerSession(authOptions)

    if (!session?.user || session.user.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Check course setup exists
    const existing = await prisma.courseSetup.findUnique({
      where: { outingId }
    })

    if (!existing) {
      return NextResponse.json({ error: 'Course setup not found' }, { status: 404 })
    }

    // Check if any hole scores exist for this outing's scores
    const holeScoresExist = await prisma.holeScore.findFirst({
      where: {
        score: {
          outingId
        }
      }
    })

    if (holeScoresExist) {
      return NextResponse.json({
        error: 'Cannot remove course setup - hole scores have been entered for this outing'
      }, { status: 400 })
    }

    await prisma.courseSetup.delete({ where: { outingId } })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error deleting course setup:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
