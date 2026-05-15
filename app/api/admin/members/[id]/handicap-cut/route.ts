import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { revalidatePath } from 'next/cache'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { applyCut, getEffectiveCut, hasCutForOuting } from '@/lib/handicap-cuts'
import { recalculateScoresForMember } from '@/lib/score-recalc'

/**
 * POST - Apply handicap cut from competition win
 * Used by Scores Tab after prize assignment
 * Creates a new HandicapCut record that expires in 1 year
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: userId } = await params
    const session = await getServerSession(authOptions)

    if (!session?.user || session.user.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const { addStrokes, outingId } = body

    // Validate required fields
    if (addStrokes === undefined || !outingId) {
      return NextResponse.json({ error: 'Missing required fields: addStrokes and outingId' }, { status: 400 })
    }

    // Validate addStrokes (should be 1 per win in new system)
    const strokesToAdd = parseInt(addStrokes)
    if (isNaN(strokesToAdd) || strokesToAdd < 1 || strokesToAdd > 5) {
      return NextResponse.json({ error: 'addStrokes must be between 1 and 5' }, { status: 400 })
    }

    // Fetch the outing to get its name
    const outing = await prisma.outing.findUnique({
      where: { id: outingId },
      select: { name: true }
    })

    if (!outing) {
      return NextResponse.json({ error: 'Outing not found' }, { status: 404 })
    }

    // Fetch member info
    const member = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, name: true }
    })

    if (!member) {
      return NextResponse.json({ error: 'Member not found' }, { status: 404 })
    }

    // Check if cut already applied for this outing
    const alreadyApplied = await hasCutForOuting(userId, outingId)
    if (alreadyApplied) {
      return NextResponse.json({
        error: 'Cut already applied for this outing',
        cutAlreadyAppliedForOuting: true
      }, { status: 400 })
    }

    // Get current effective cut before applying
    const previousCut = await getEffectiveCut(userId)

    // Apply the cut(s) - create individual records
    const reason = `1st Place - ${outing.name}`
    for (let i = 0; i < strokesToAdd; i++) {
      await applyCut({
        userId,
        reason: strokesToAdd > 1 ? `${reason} (${i + 1}/${strokesToAdd})` : reason,
        outingId,
        amount: 1
      })
    }

    // Get new effective cut
    const newCut = await getEffectiveCut(userId)

    console.log(`Handicap cut applied: ${member.name} - ${previousCut} -> ${newCut} (${reason})`)

    // Recalculate any in-progress scores — cut affects playing handicap
    const recalcResults = await recalculateScoresForMember(userId)
    if (recalcResults.length > 0) {
      console.log(`Cut applied — recalculated ${recalcResults.length} in-progress score(s) for ${userId}`)
    }

    // Revalidate pages that display handicap data
    revalidatePath('/dashboard')
    revalidatePath('/profile')
    revalidatePath('/admin/cuts')

    return NextResponse.json({
      success: true,
      member: {
        id: member.id,
        name: member.name
      },
      previousCut,
      newCut,
      strokesAdded: strokesToAdd
    })

  } catch (error) {
    console.error('Error applying handicap cut:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

/**
 * GET - Get member's current handicap cut info
 * Used by Scores Tab to show current state
 * Query params: outingId (optional) - to check if cut already applied for this outing
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: userId } = await params
    const session = await getServerSession(authOptions)

    if (!session?.user || session.user.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Check if outingId was provided to check for existing cut
    const { searchParams } = new URL(request.url)
    const outingId = searchParams.get('outingId')

    const member = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        handicap: true
      }
    })

    if (!member) {
      return NextResponse.json({ error: 'Member not found' }, { status: 404 })
    }

    // Get effective cut from new HandicapCut table
    const effectiveCut = await getEffectiveCut(userId)

    // Check if cut was already applied for this specific outing
    let cutAlreadyAppliedForOuting = false
    if (outingId) {
      cutAlreadyAppliedForOuting = await hasCutForOuting(userId, outingId)
    }

    return NextResponse.json({
      id: member.id,
      name: member.name,
      handicap: member.handicap,
      handicapCut: effectiveCut,
      effectiveHandicap: parseFloat((member.handicap - effectiveCut).toFixed(1)),
      cutAlreadyAppliedForOuting
    })

  } catch (error) {
    console.error('Error fetching handicap cut:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
