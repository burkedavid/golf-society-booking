import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { revalidatePath } from 'next/cache'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { getAllCuts, getActiveCuts, getEffectiveCut, applyCut, updateCut, removeCut, getDaysUntilExpiry, isCutExpired } from '@/lib/handicap-cuts'
import { recalculateScoresForMember } from '@/lib/score-recalc'

// GET - Get member's full cut history (including expired)
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)

    if (!session?.user || session.user.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id: memberId } = await params

    // Get member info
    const member = await prisma.user.findUnique({
      where: { id: memberId },
      select: { id: true, name: true, handicap: true }
    })

    if (!member) {
      return NextResponse.json({ error: 'Member not found' }, { status: 404 })
    }

    // Get all cuts (active and expired)
    const allCuts = await getAllCuts(memberId)
    const effectiveCut = await getEffectiveCut(memberId)

    // Separate active and expired cuts
    const now = new Date()
    const activeCuts = allCuts.filter(cut => cut.expiresAt > now).map(cut => ({
      id: cut.id,
      amount: cut.amount,
      reason: cut.reason,
      appliedAt: cut.appliedAt,
      expiresAt: cut.expiresAt,
      daysUntilExpiry: getDaysUntilExpiry(cut.expiresAt),
      outing: cut.outing ? {
        id: cut.outing.id,
        name: cut.outing.name,
        date: cut.outing.date
      } : null
    }))

    const expiredCuts = allCuts.filter(cut => cut.expiresAt <= now).map(cut => ({
      id: cut.id,
      amount: cut.amount,
      reason: cut.reason,
      appliedAt: cut.appliedAt,
      expiresAt: cut.expiresAt,
      outing: cut.outing ? {
        id: cut.outing.id,
        name: cut.outing.name,
        date: cut.outing.date
      } : null
    }))

    return NextResponse.json({
      member: {
        id: member.id,
        name: member.name,
        baseHandicap: member.handicap,
        totalCut: effectiveCut,
        playingHandicap: parseFloat(Math.max(0, member.handicap - effectiveCut).toFixed(1))
      },
      activeCuts,
      expiredCuts
    })
  } catch (error) {
    console.error('Error fetching member cuts:', error)
    return NextResponse.json({ error: 'Failed to fetch cuts' }, { status: 500 })
  }
}

// POST - Add a manual cut to a member
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)

    if (!session?.user || session.user.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id: memberId } = await params
    const body = await request.json()
    const { reason, amount, outingId, appliedAt, expiresAt } = body

    if (!reason || typeof reason !== 'string' || reason.trim().length === 0) {
      return NextResponse.json({ error: 'Reason is required' }, { status: 400 })
    }

    // Validate amount if provided (1-3 integer)
    const cutAmount = amount ? Number(amount) : 1
    if (!Number.isInteger(cutAmount) || cutAmount < 1 || cutAmount > 3) {
      return NextResponse.json({ error: 'Amount must be 1, 2, or 3' }, { status: 400 })
    }

    // Validate outingId if provided
    if (outingId) {
      const outing = await prisma.outing.findUnique({ where: { id: outingId }, select: { id: true } })
      if (!outing) {
        return NextResponse.json({ error: 'Outing not found' }, { status: 404 })
      }
    }

    // Validate dates if provided
    const parsedAppliedAt = appliedAt ? new Date(appliedAt) : undefined
    const parsedExpiresAt = expiresAt ? new Date(expiresAt) : undefined

    if (parsedAppliedAt && isNaN(parsedAppliedAt.getTime())) {
      return NextResponse.json({ error: 'Invalid applied date' }, { status: 400 })
    }
    if (parsedExpiresAt && isNaN(parsedExpiresAt.getTime())) {
      return NextResponse.json({ error: 'Invalid expiry date' }, { status: 400 })
    }

    // Verify member exists
    const member = await prisma.user.findUnique({
      where: { id: memberId },
      select: { id: true, name: true }
    })

    if (!member) {
      return NextResponse.json({ error: 'Member not found' }, { status: 404 })
    }

    // Apply the cut
    const cut = await applyCut({
      userId: memberId,
      reason: reason.trim(),
      amount: cutAmount,
      ...(outingId ? { outingId } : {}),
      ...(parsedAppliedAt ? { appliedAt: parsedAppliedAt } : {}),
      ...(parsedExpiresAt ? { expiresAt: parsedExpiresAt } : {}),
    })

    // Recalculate any in-progress scores — cut affects playing handicap
    const recalcResults = await recalculateScoresForMember(memberId)
    if (recalcResults.length > 0) {
      console.log(`Cut applied — recalculated ${recalcResults.length} in-progress score(s) for ${memberId}`)
    }

    // Revalidate pages that display handicap data
    revalidatePath('/dashboard')
    revalidatePath('/profile')
    revalidatePath('/admin/cuts')

    return NextResponse.json({
      success: true,
      cut: {
        id: cut.id,
        amount: cut.amount,
        appliedAt: cut.appliedAt,
        expiresAt: cut.expiresAt
      },
      message: `Cut applied to ${member.name}. Expires ${cut.expiresAt.toISOString().split('T')[0]}`
    })
  } catch (error) {
    console.error('Error adding cut:', error)
    return NextResponse.json({ error: 'Failed to add cut' }, { status: 500 })
  }
}

// DELETE - Cancel/remove a specific cut
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)

    if (!session?.user || session.user.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const cutId = searchParams.get('cutId')

    if (!cutId) {
      return NextResponse.json({ error: 'Cut ID is required' }, { status: 400 })
    }

    // Verify the cut exists and belongs to this member
    const { id: memberId } = await params
    const cut = await prisma.handicapCut.findFirst({
      where: {
        id: cutId,
        userId: memberId
      }
    })

    if (!cut) {
      return NextResponse.json({ error: 'Cut not found' }, { status: 404 })
    }

    // Delete the cut
    await removeCut(cutId)

    // Recalculate any in-progress scores — cut removal changes playing handicap
    const recalcResults = await recalculateScoresForMember(memberId)
    if (recalcResults.length > 0) {
      console.log(`Cut removed — recalculated ${recalcResults.length} in-progress score(s) for ${memberId}`)
    }

    // Revalidate pages that display handicap data
    revalidatePath('/dashboard')
    revalidatePath('/profile')
    revalidatePath('/admin/cuts')

    return NextResponse.json({
      success: true,
      message: 'Cut cancelled successfully'
    })
  } catch (error) {
    console.error('Error removing cut:', error)
    return NextResponse.json({ error: 'Failed to remove cut' }, { status: 500 })
  }
}

// PUT - Edit an existing cut
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)

    if (!session?.user || session.user.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id: memberId } = await params
    const body = await request.json()
    const { cutId, amount, reason, expiresAt } = body

    if (!cutId) {
      return NextResponse.json({ error: 'Cut ID is required' }, { status: 400 })
    }

    // Verify the cut exists and belongs to this member
    const existing = await prisma.handicapCut.findFirst({
      where: { id: cutId, userId: memberId }
    })

    if (!existing) {
      return NextResponse.json({ error: 'Cut not found' }, { status: 404 })
    }

    // Validate amount if provided
    if (amount !== undefined) {
      const cutAmount = Number(amount)
      if (!Number.isInteger(cutAmount) || cutAmount < 1 || cutAmount > 3) {
        return NextResponse.json({ error: 'Amount must be 1, 2, or 3' }, { status: 400 })
      }
    }

    // Validate reason if provided
    if (reason !== undefined && (typeof reason !== 'string' || reason.trim().length === 0)) {
      return NextResponse.json({ error: 'Reason cannot be empty' }, { status: 400 })
    }

    // Validate expiry date if provided
    let parsedExpiresAt: Date | undefined
    if (expiresAt) {
      parsedExpiresAt = new Date(expiresAt)
      if (isNaN(parsedExpiresAt.getTime())) {
        return NextResponse.json({ error: 'Invalid expiry date' }, { status: 400 })
      }
    }

    const updated = await updateCut(cutId, {
      ...(amount !== undefined ? { amount: Number(amount) } : {}),
      ...(reason !== undefined ? { reason: reason.trim() } : {}),
      ...(parsedExpiresAt ? { expiresAt: parsedExpiresAt } : {}),
    })

    // Recalculate any in-progress scores — cut amount/expiry may affect PH
    if (amount !== undefined || parsedExpiresAt) {
      const recalcResults = await recalculateScoresForMember(memberId)
      if (recalcResults.length > 0) {
        console.log(`Cut updated — recalculated ${recalcResults.length} in-progress score(s) for ${memberId}`)
      }
    }

    // Revalidate pages that display handicap data
    revalidatePath('/dashboard')
    revalidatePath('/profile')
    revalidatePath('/admin/cuts')

    return NextResponse.json({
      success: true,
      cut: updated
    })
  } catch (error) {
    console.error('Error updating cut:', error)
    return NextResponse.json({ error: 'Failed to update cut' }, { status: 500 })
  }
}
