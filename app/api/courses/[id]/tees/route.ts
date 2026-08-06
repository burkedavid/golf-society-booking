import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { parseJsonBody, isErrorResponse } from '@/lib/api-utils'
import { teeSchema, LOCKED_COURSE_MESSAGE } from '@/lib/course-schemas'
import { logCourseActivity } from '@/lib/course-audit'
import { validateHoleSetup, HoleSetup } from '@/lib/stableford'

// POST - Members may add a tee to an UNLOCKED course (audit-logged)
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)

    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id: courseId } = await params
    const course = await prisma.course.findUnique({ where: { id: courseId } })
    if (!course) {
      return NextResponse.json({ error: 'Course not found' }, { status: 404 })
    }
    if (course.locked && session.user.role !== 'admin') {
      return NextResponse.json({ error: LOCKED_COURSE_MESSAGE }, { status: 403 })
    }

    const body = await parseJsonBody(request)
    if (isErrorResponse(body)) return body

    const parsed = teeSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.errors[0]?.message || 'Invalid request' },
        { status: 400 }
      )
    }

    const holeValidation = validateHoleSetup(parsed.data.holes as HoleSetup[])
    if (!holeValidation.valid) {
      return NextResponse.json({ error: holeValidation.errors[0] }, { status: 400 })
    }

    const duplicate = await prisma.tee.findFirst({
      where: {
        courseId,
        name: { equals: parsed.data.name.trim(), mode: 'insensitive' },
        gender: parsed.data.gender,
      },
    })
    if (duplicate) {
      return NextResponse.json(
        { error: 'A tee with this name and gender already exists on this course' },
        { status: 400 }
      )
    }

    const tee = await prisma.tee.create({
      data: {
        courseId,
        name: parsed.data.name.trim(),
        colour: parsed.data.colour || null,
        gender: parsed.data.gender,
        courseRating: parsed.data.courseRating ?? null,
        slopeRating: parsed.data.slopeRating ?? null,
        par: parsed.data.par,
        holes: parsed.data.holes as object,
      },
    })

    await logCourseActivity({
      userId: session.user.id,
      userName: session.user.name,
      userRole: session.user.role,
      action: 'tee_added',
      courseId: course.id,
      courseName: course.name,
      teeId: tee.id,
      teeName: tee.name,
    })

    return NextResponse.json({ tee }, { status: 201 })
  } catch (error) {
    console.error('Error creating tee:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
