import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { getAllCuts, getActiveCuts, getEffectiveCut, applyCut, removeCut, getDaysUntilExpiry, isCutExpired } from '@/lib/handicap-cuts'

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
    const { reason, amount, outingId } = body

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
      ...(outingId ? { outingId } : {})
    })

    return NextResponse.json({
      success: true,
      cut: {
        id: cut.id,
        amount: cut.amount,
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

    return NextResponse.json({
      success: true,
      message: 'Cut cancelled successfully'
    })
  } catch (error) {
    console.error('Error removing cut:', error)
    return NextResponse.json({ error: 'Failed to remove cut' }, { status: 500 })
  }
}
