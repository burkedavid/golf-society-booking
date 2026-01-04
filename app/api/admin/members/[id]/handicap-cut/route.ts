import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'

/**
 * POST - Apply additive handicap cut from competition win
 * Used by Scores Tab after prize assignment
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

    // Validate addStrokes range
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

    // Fetch current member data
    const member = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        handicapCut: true,
        handicapCutReason: true
      }
    })

    if (!member) {
      return NextResponse.json({ error: 'Member not found' }, { status: 404 })
    }

    // Calculate new cut (additive)
    const currentCut = member.handicapCut || 0
    const newCut = Math.min(currentCut + strokesToAdd, 10) // Cap at 10

    // Build new reason (append to existing)
    const newReasonPart = `Won ${outing.name}`
    const newReason = member.handicapCutReason
      ? `${member.handicapCutReason}, ${newReasonPart}`
      : newReasonPart

    // Update the member
    const updatedMember = await prisma.user.update({
      where: { id: userId },
      data: {
        handicapCut: newCut,
        handicapCutReason: newReason,
        handicapCutAt: new Date()
      }
    })

    console.log(`Handicap cut applied: ${member.name} - ${currentCut} -> ${newCut} (${newReasonPart})`)

    return NextResponse.json({
      success: true,
      member: {
        id: updatedMember.id,
        name: updatedMember.name,
        handicapCut: updatedMember.handicapCut,
        handicapCutReason: updatedMember.handicapCutReason
      },
      previousCut: currentCut,
      newCut: newCut,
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
        handicap: true,
        handicapCut: true,
        handicapCutReason: true,
        handicapCutAt: true
      }
    })

    if (!member) {
      return NextResponse.json({ error: 'Member not found' }, { status: 404 })
    }

    // Check if cut was already applied for this specific outing
    let cutAlreadyAppliedForOuting = false
    if (outingId && member.handicapCutReason) {
      const outing = await prisma.outing.findUnique({
        where: { id: outingId },
        select: { name: true }
      })
      if (outing) {
        // Check if "Won [outing name]" appears in the reason
        cutAlreadyAppliedForOuting = member.handicapCutReason.includes(`Won ${outing.name}`)
      }
    }

    return NextResponse.json({
      id: member.id,
      name: member.name,
      handicap: member.handicap,
      handicapCut: member.handicapCut,
      handicapCutReason: member.handicapCutReason,
      handicapCutAt: member.handicapCutAt,
      effectiveHandicap: member.handicap - (member.handicapCut || 0),
      cutAlreadyAppliedForOuting
    })

  } catch (error) {
    console.error('Error fetching handicap cut:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
