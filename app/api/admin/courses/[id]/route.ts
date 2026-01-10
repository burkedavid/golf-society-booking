import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { parseJsonBody, isErrorResponse } from '@/lib/api-utils'
import { z } from 'zod'

// Schema for course update
const updateCourseSchema = z.object({
  name: z.string().min(1, 'Course name is required').optional(),
  location: z.string().optional().nullable(),
})

// GET - Get a single course with tees
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const session = await getServerSession(authOptions)

    if (!session?.user || session.user.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const course = await prisma.course.findUnique({
      where: { id },
      include: {
        tees: {
          orderBy: { name: 'asc' }
        }
      }
    })

    if (!course) {
      return NextResponse.json({ error: 'Course not found' }, { status: 404 })
    }

    return NextResponse.json({ course })
  } catch (error) {
    console.error('Error fetching course:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// PUT - Update a course
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const session = await getServerSession(authOptions)

    if (!session?.user || session.user.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await parseJsonBody(request)
    if (isErrorResponse(body)) return body

    const validation = updateCourseSchema.safeParse(body)

    if (!validation.success) {
      return NextResponse.json({
        error: 'Invalid course data',
        details: validation.error.errors
      }, { status: 400 })
    }

    // Check course exists
    const existing = await prisma.course.findUnique({ where: { id } })
    if (!existing) {
      return NextResponse.json({ error: 'Course not found' }, { status: 404 })
    }

    // Check for duplicate name if name is being changed
    if (validation.data.name && validation.data.name !== existing.name) {
      const duplicate = await prisma.course.findFirst({
        where: {
          name: { equals: validation.data.name, mode: 'insensitive' },
          id: { not: id }
        }
      })
      if (duplicate) {
        return NextResponse.json({ error: 'A course with this name already exists' }, { status: 400 })
      }
    }

    const course = await prisma.course.update({
      where: { id },
      data: validation.data,
      include: {
        tees: true
      }
    })

    return NextResponse.json({ course })
  } catch (error) {
    console.error('Error updating course:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// DELETE - Delete a course (and all its tees)
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const session = await getServerSession(authOptions)

    if (!session?.user || session.user.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Check course exists
    const existing = await prisma.course.findUnique({
      where: { id },
      include: {
        tees: {
          include: {
            courseSetups: true
          }
        }
      }
    })

    if (!existing) {
      return NextResponse.json({ error: 'Course not found' }, { status: 404 })
    }

    // Check if any tees are in use
    const inUse = existing.tees.some(tee => tee.courseSetups.length > 0)
    if (inUse) {
      return NextResponse.json({
        error: 'Cannot delete course - it is being used by one or more outings'
      }, { status: 400 })
    }

    // Delete course (cascades to tees)
    await prisma.course.delete({ where: { id } })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error deleting course:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
