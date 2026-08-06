import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { parseJsonBody, isErrorResponse } from '@/lib/api-utils'
import { courseSchema } from '@/lib/course-schemas'
import { logCourseActivity } from '@/lib/course-audit'

// GET - List all courses
export async function GET() {
  try {
    const session = await getServerSession(authOptions)

    if (!session?.user || session.user.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const courses = await prisma.course.findMany({
      include: {
        tees: {
          select: {
            id: true,
            name: true,
            colour: true,
            gender: true,
            courseRating: true,
            slopeRating: true,
            par: true,
            holes: true,
          },
          orderBy: { name: 'asc' }
        },
        _count: {
          select: {
            tees: true
          }
        }
      },
      orderBy: { name: 'asc' }
    })

    // Also get usage count (how many outings use each course)
    const courseSetups = await prisma.courseSetup.groupBy({
      by: ['teeId'],
      _count: true
    })

    const teeUsageMap = new Map(courseSetups.map(cs => [cs.teeId, cs._count]))

    const coursesWithUsage = courses.map(course => {
      const usageCount = course.tees.reduce((sum, tee) => {
        return sum + (teeUsageMap.get(tee.id) || 0)
      }, 0)
      return {
        ...course,
        usageCount
      }
    })

    return NextResponse.json({ courses: coursesWithUsage })
  } catch (error) {
    console.error('Error fetching courses:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// POST - Create a new course
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)

    if (!session?.user || session.user.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await parseJsonBody(request)
    if (isErrorResponse(body)) return body

    const validation = courseSchema.safeParse(body)

    if (!validation.success) {
      return NextResponse.json({
        error: 'Invalid course data',
        details: validation.error.errors
      }, { status: 400 })
    }

    const { name, location } = validation.data

    // Check for duplicate name
    const existing = await prisma.course.findFirst({
      where: { name: { equals: name, mode: 'insensitive' } }
    })

    if (existing) {
      return NextResponse.json({ error: 'A course with this name already exists' }, { status: 400 })
    }

    const course = await prisma.course.create({
      data: {
        name,
        location: location || null,
        createdById: session.user.id,
      },
      include: {
        tees: true
      }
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
