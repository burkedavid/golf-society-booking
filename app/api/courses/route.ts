import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { parseJsonBody, isErrorResponse } from '@/lib/api-utils'
import { courseSchema } from '@/lib/course-schemas'
import { logCourseActivity } from '@/lib/course-audit'

// GET - Course library for signed-in members (thin projection).
// Backs the casual-round wizard's course/tee picker; the admin variant at
// /api/admin/courses additionally carries usage counts and stays admin-only.
// `locked` + per-tee `inUse` tell the wizard whether to offer member editing.
export async function GET() {
  try {
    const session = await getServerSession(authOptions)

    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const courses = await prisma.course.findMany({
      orderBy: { name: 'asc' },
      select: {
        id: true,
        name: true,
        location: true,
        locked: true,
        tees: {
          orderBy: { name: 'asc' },
          select: {
            id: true,
            name: true,
            colour: true,
            gender: true,
            courseRating: true,
            slopeRating: true,
            par: true,
            holes: true,
            _count: { select: { courseSetups: true } },
          },
        },
      },
    })

    return NextResponse.json({
      courses: courses.map(course => ({
        ...course,
        tees: course.tees.map(({ _count, ...tee }) => ({
          ...tee,
          // Tees linked to society outings are protected from member edits -
          // editing them would rewrite official outing scores
          inUse: _count.courseSetups > 0,
        })),
      })),
    })
  } catch (error) {
    console.error('Error listing courses:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// POST - Any signed-in member can add a missing course (audit-logged)
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)

    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await parseJsonBody(request)
    if (isErrorResponse(body)) return body

    const parsed = courseSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.errors[0]?.message || 'Invalid request' },
        { status: 400 }
      )
    }

    // Case-insensitive duplicate check (same rule as the admin route)
    const existing = await prisma.course.findFirst({
      where: { name: { equals: parsed.data.name.trim(), mode: 'insensitive' } },
    })
    if (existing) {
      return NextResponse.json(
        { error: 'A course with this name already exists' },
        { status: 400 }
      )
    }

    const course = await prisma.course.create({
      data: {
        name: parsed.data.name.trim(),
        location: parsed.data.location?.trim() || null,
        createdById: session.user.id,
      },
    })

    await logCourseActivity({
      userId: session.user.id,
      userName: session.user.name,
      userRole: session.user.role,
      action: 'course_added',
      courseId: course.id,
      courseName: course.name,
    })

    return NextResponse.json({ course }, { status: 201 })
  } catch (error) {
    console.error('Error creating course:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
