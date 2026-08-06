import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { validateHoleSetup, HoleSetup } from '@/lib/stableford'
import { recalculateScoresForTee } from '@/lib/score-recalc'
import { updateTeeSchema } from '@/lib/course-schemas'
import { logCourseActivity, diffTee } from '@/lib/course-audit'

// GET - Get a single tee
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; teeId: string }> }
) {
  try {
    const { id: courseId, teeId } = await params
    const session = await getServerSession(authOptions)

    if (!session?.user || session.user.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const tee = await prisma.tee.findFirst({
      where: { id: teeId, courseId },
      include: {
        course: true
      }
    })

    if (!tee) {
      return NextResponse.json({ error: 'Tee not found' }, { status: 404 })
    }

    return NextResponse.json({ tee })
  } catch (error) {
    console.error('Error fetching tee:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// PUT - Update a tee
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; teeId: string }> }
) {
  try {
    const { id: courseId, teeId } = await params
    const session = await getServerSession(authOptions)

    if (!session?.user || session.user.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Check tee exists
    const existing = await prisma.tee.findFirst({
      where: { id: teeId, courseId },
      include: { course: { select: { id: true, name: true } } }
    })

    if (!existing) {
      return NextResponse.json({ error: 'Tee not found' }, { status: 404 })
    }

    const body = await request.json()
    const validation = updateTeeSchema.safeParse(body)

    if (!validation.success) {
      return NextResponse.json({
        error: 'Invalid tee data',
        details: validation.error.errors
      }, { status: 400 })
    }

    const data = validation.data

    // Validate hole setup if provided
    if (data.holes) {
      const holeValidation = validateHoleSetup(data.holes as HoleSetup[])
      if (!holeValidation.valid) {
        return NextResponse.json({
          error: 'Invalid hole setup',
          details: holeValidation.errors
        }, { status: 400 })
      }
    }

    // Check for duplicate tee name/gender combination if name or gender is being changed
    const newName = data.name || existing.name
    const newGender = data.gender || existing.gender

    if (newName !== existing.name || newGender !== existing.gender) {
      const duplicate = await prisma.tee.findFirst({
        where: {
          courseId,
          name: { equals: newName, mode: 'insensitive' },
          gender: newGender,
          id: { not: teeId }
        }
      })
      if (duplicate) {
        return NextResponse.json({
          error: `A ${newGender} tee named "${newName}" already exists for this course`
        }, { status: 400 })
      }
    }

    const tee = await prisma.tee.update({
      where: { id: teeId },
      data
    })

    const changes = diffTee(
      { ...existing, holes: existing.holes as unknown as HoleSetup[] },
      { ...data, holes: data.holes as HoleSetup[] | undefined }
    )
    if (Object.keys(changes).length > 0) {
      await logCourseActivity({
        userId: session.user.id,
        userName: session.user.name,
        userRole: session.user.role,
        action: 'tee_updated',
        courseId: existing.course.id,
        courseName: existing.course.name,
        teeId: tee.id,
        teeName: tee.name,
        changes,
      })
    }

    // Check if anything that affects PH/scoring changed
    const phAffectingChange =
      data.slopeRating !== undefined ||
      data.courseRating !== undefined ||
      data.par !== undefined ||
      data.holes !== undefined

    // Recalculate all in-progress scores that use this tee
    let recalculated = 0
    if (phAffectingChange) {
      try {
        const results = await recalculateScoresForTee(teeId)
        recalculated = results.length
        if (recalculated > 0) {
          console.log(`Tee ${teeId} updated — recalculated ${recalculated} in-progress score(s)`)
        }
      } catch (recalcErr) {
        // Don't fail the tee update if recalc fails — log and continue
        console.error('[score-recalc] Failed to recalculate scores after tee update:', recalcErr)
      }
    }

    return NextResponse.json({ tee, recalculated })
  } catch (error) {
    console.error('Error updating tee:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// DELETE - Delete a tee
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; teeId: string }> }
) {
  try {
    const { id: courseId, teeId } = await params
    const session = await getServerSession(authOptions)

    if (!session?.user || session.user.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Check tee exists and isn't in use
    const tee = await prisma.tee.findFirst({
      where: { id: teeId, courseId },
      include: {
        courseSetups: true
      }
    })

    if (!tee) {
      return NextResponse.json({ error: 'Tee not found' }, { status: 404 })
    }

    if (tee.courseSetups.length > 0) {
      return NextResponse.json({
        error: 'Cannot delete tee - it is being used by one or more outings'
      }, { status: 400 })
    }

    await prisma.tee.delete({ where: { id: teeId } })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error deleting tee:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
