import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { z } from 'zod'
import { validateHoleSetup, HoleSetup } from '@/lib/stableford'

// Schema for hole setup
const holeSetupSchema = z.object({
  hole: z.number().min(1).max(18),
  par: z.number().min(3).max(5),
  strokeIndex: z.number().min(1).max(18),
  yards: z.number().optional(),
  name: z.string().optional(),
})

// Schema for tee validation (9- or 18-hole courses; par range depends on hole count)
const teeSchema = z.object({
  name: z.string().min(1, 'Tee name is required'),
  colour: z.string().optional().nullable(),
  gender: z.enum(['mens', 'ladies']).default('mens'),
  courseRating: z.number().optional().nullable(),
  slopeRating: z.number().min(55).max(155).optional().nullable(),
  par: z.number().min(25).max(80),
  holes: z.array(holeSetupSchema).refine(
    holes => holes.length === 9 || holes.length === 18,
    { message: 'A tee must have exactly 9 or 18 holes' }
  ),
}).superRefine((tee, ctx) => {
  const isNine = tee.holes.length === 9
  const [min, max] = isNine ? [25, 45] : [60, 80]
  if (tee.par < min || tee.par > max) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['par'],
      message: `Par must be between ${min} and ${max} for a ${tee.holes.length}-hole course`
    })
  }
})

// GET - List all tees for a course
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: courseId } = await params
    const session = await getServerSession(authOptions)

    if (!session?.user || session.user.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Check course exists
    const course = await prisma.course.findUnique({ where: { id: courseId } })
    if (!course) {
      return NextResponse.json({ error: 'Course not found' }, { status: 404 })
    }

    const tees = await prisma.tee.findMany({
      where: { courseId },
      orderBy: { name: 'asc' }
    })

    return NextResponse.json({ tees })
  } catch (error) {
    console.error('Error fetching tees:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// POST - Create a new tee
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: courseId } = await params
    const session = await getServerSession(authOptions)

    if (!session?.user || session.user.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Check course exists
    const course = await prisma.course.findUnique({ where: { id: courseId } })
    if (!course) {
      return NextResponse.json({ error: 'Course not found' }, { status: 404 })
    }

    const body = await request.json()
    const validation = teeSchema.safeParse(body)

    if (!validation.success) {
      return NextResponse.json({
        error: 'Invalid tee data',
        details: validation.error.errors
      }, { status: 400 })
    }

    const { name, colour, gender, courseRating, slopeRating, par, holes } = validation.data

    // Validate hole setup
    const holeValidation = validateHoleSetup(holes as HoleSetup[])
    if (!holeValidation.valid) {
      return NextResponse.json({
        error: 'Invalid hole setup',
        details: holeValidation.errors
      }, { status: 400 })
    }

    // Check for duplicate tee name/gender combination
    const existing = await prisma.tee.findFirst({
      where: {
        courseId,
        name: { equals: name, mode: 'insensitive' },
        gender
      }
    })

    if (existing) {
      return NextResponse.json({
        error: `A ${gender} tee named "${name}" already exists for this course`
      }, { status: 400 })
    }

    const tee = await prisma.tee.create({
      data: {
        courseId,
        name,
        colour: colour || null,
        gender,
        courseRating: courseRating || null,
        slopeRating: slopeRating || null,
        par,
        holes,
      }
    })

    return NextResponse.json({ tee }, { status: 201 })
  } catch (error) {
    console.error('Error creating tee:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
