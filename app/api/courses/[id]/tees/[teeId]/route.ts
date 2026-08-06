import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { parseJsonBody, isErrorResponse } from '@/lib/api-utils'
import {
  updateTeeSchema,
  LOCKED_COURSE_MESSAGE,
  TEE_IN_USE_MESSAGE,
} from '@/lib/course-schemas'
import { logCourseActivity, diffTee } from '@/lib/course-audit'
import { validateHoleSetup, HoleSetup } from '@/lib/stableford'

// PUT - Members may correct a tee on an UNLOCKED course (audit-logged with
// before/after, incl. per-hole SI/par changes - the anti-cheat trail).
//
// HARD RULE: a tee linked to a society outing (CourseSetup) is NEVER member-
// editable, locked or not - editing such a tee recalculates official outing
// scores (see recalculateScoresForTee in the admin route). Members get a 403
// pointing them to the secretary; the admin route remains the only path that
// can touch in-use tees.
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; teeId: string }> }
) {
  try {
    const session = await getServerSession(authOptions)

    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
    if (session.user.role === 'admin') {
      // Admins should use the admin route (it handles outing-score recalc)
      return NextResponse.json(
        { error: 'Use the admin course library to edit tees as an admin' },
        { status: 400 }
      )
    }

    const { id: courseId, teeId } = await params
    const tee = await prisma.tee.findFirst({
      where: { id: teeId, courseId },
      include: {
        course: true,
        courseSetups: { select: { id: true }, take: 1 },
      },
    })
    if (!tee) {
      return NextResponse.json({ error: 'Tee not found' }, { status: 404 })
    }
    if (tee.course.locked) {
      return NextResponse.json({ error: LOCKED_COURSE_MESSAGE }, { status: 403 })
    }
    if (tee.courseSetups.length > 0) {
      return NextResponse.json({ error: TEE_IN_USE_MESSAGE }, { status: 403 })
    }

    const body = await parseJsonBody(request)
    if (isErrorResponse(body)) return body

    const parsed = updateTeeSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.errors[0]?.message || 'Invalid request' },
        { status: 400 }
      )
    }

    if (parsed.data.holes) {
      const holeValidation = validateHoleSetup(parsed.data.holes as HoleSetup[])
      if (!holeValidation.valid) {
        return NextResponse.json({ error: holeValidation.errors[0] }, { status: 400 })
      }
    }

    if (parsed.data.name) {
      const duplicate = await prisma.tee.findFirst({
        where: {
          courseId,
          name: { equals: parsed.data.name.trim(), mode: 'insensitive' },
          gender: parsed.data.gender ?? tee.gender,
          id: { not: teeId },
        },
      })
      if (duplicate) {
        return NextResponse.json(
          { error: 'A tee with this name and gender already exists on this course' },
          { status: 400 }
        )
      }
    }

    const updated = await prisma.tee.update({
      where: { id: teeId },
      data: {
        ...(parsed.data.name !== undefined ? { name: parsed.data.name.trim() } : {}),
        ...(parsed.data.colour !== undefined ? { colour: parsed.data.colour || null } : {}),
        ...(parsed.data.gender !== undefined ? { gender: parsed.data.gender } : {}),
        ...(parsed.data.courseRating !== undefined ? { courseRating: parsed.data.courseRating } : {}),
        ...(parsed.data.slopeRating !== undefined ? { slopeRating: parsed.data.slopeRating } : {}),
        ...(parsed.data.par !== undefined ? { par: parsed.data.par } : {}),
        ...(parsed.data.holes !== undefined ? { holes: parsed.data.holes as object } : {}),
      },
    })

    const changes = diffTee(
      { ...tee, holes: tee.holes as unknown as HoleSetup[] },
      { ...parsed.data, holes: parsed.data.holes as HoleSetup[] | undefined }
    )
    if (Object.keys(changes).length > 0) {
      await logCourseActivity({
        userId: session.user.id,
        userName: session.user.name,
        userRole: session.user.role,
        action: 'tee_updated',
        courseId: tee.course.id,
        courseName: tee.course.name,
        teeId: updated.id,
        teeName: updated.name,
        changes,
      })
    }

    // No score recalculation here by construction: tees with any CourseSetup
    // are rejected above, and casual rounds snapshot their holes at creation.
    return NextResponse.json({ tee: updated })
  } catch (error) {
    console.error('Error updating tee:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
