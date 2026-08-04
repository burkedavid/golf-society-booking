import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { z } from 'zod'
import { validateHoleSetup, HoleSetup } from '@/lib/stableford'
import { recalculateScoresForTee } from '@/lib/score-recalc'

// Schema for hole setup
const holeSetupSchema = z.object({
  hole: z.number().min(1).max(18),
  par: z.number().min(3).max(5),
  strokeIndex: z.number().min(1).max(18),
  yards: z.number().optional(),
  name: z.string().optional(),
})

// Schema for tee update (9- or 18-hole; par range checked against hole count when both present)
const updateTeeSchema = z.object({
  name: z.string().min(1).optional(),
  colour: z.string().optional().nullable(),
  gender: z.enum(['mens', 'ladies']).optional(),
  courseRating: z.number().optional().nullable(),
  slopeRating: z.number().min(55).max(155).optional().nullable(),
  par: z.number().min(25).max(80).optional(),
  holes: z.array(holeSetupSchema).refine(
    holes => holes.length === 9 || holes.length === 18,
    { message: 'A tee must have exactly 9 or 18 holes' }
  ).optional(),
}).superRefine((tee, ctx) => {
  if (tee.par === undefined || tee.holes === undefined) return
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
      where: { id: teeId, courseId }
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
