import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { parseJsonBody, isErrorResponse } from '@/lib/api-utils'
import { updateCourseSchema, LOCKED_COURSE_MESSAGE } from '@/lib/course-schemas'
import { logCourseActivity, diffCourse } from '@/lib/course-audit'

// PUT - Members may correct an UNLOCKED course's name/location (audit-logged).
// Locked courses are protected: contact the secretary. Members can never
// set/unset the lock (field is ignored here; admin route handles it).
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)

    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id } = await params
    const course = await prisma.course.findUnique({ where: { id } })
    if (!course) {
      return NextResponse.json({ error: 'Course not found' }, { status: 404 })
    }
    if (course.locked && session.user.role !== 'admin') {
      return NextResponse.json({ error: LOCKED_COURSE_MESSAGE }, { status: 403 })
    }

    const body = await parseJsonBody(request)
    if (isErrorResponse(body)) return body

    const parsed = updateCourseSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.errors[0]?.message || 'Invalid request' },
        { status: 400 }
      )
    }

    // Members can never touch the lock through this route
    const { locked: _locked, ...data } = parsed.data

    if (data.name) {
      const duplicate = await prisma.course.findFirst({
        where: { name: { equals: data.name.trim(), mode: 'insensitive' }, id: { not: id } },
      })
      if (duplicate) {
        return NextResponse.json(
          { error: 'A course with this name already exists' },
          { status: 400 }
        )
      }
    }

    const updated = await prisma.course.update({
      where: { id },
      data: {
        ...(data.name !== undefined ? { name: data.name.trim() } : {}),
        ...(data.location !== undefined ? { location: data.location?.trim() || null } : {}),
      },
    })

    const changes = diffCourse(course, {
      name: data.name?.trim(),
      location: data.location !== undefined ? data.location?.trim() || null : undefined,
    })
    if (Object.keys(changes).length > 0) {
      await logCourseActivity({
        userId: session.user.id,
        userName: session.user.name,
        userRole: session.user.role,
        action: 'course_updated',
        courseId: updated.id,
        courseName: updated.name,
        changes,
      })
    }

    return NextResponse.json({ course: updated })
  } catch (error) {
    console.error('Error updating course:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
