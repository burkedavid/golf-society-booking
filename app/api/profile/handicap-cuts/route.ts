import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { getActiveCuts, getEffectiveCut, getDaysUntilExpiry } from '@/lib/handicap-cuts'

// GET - Get current user's active handicap cuts
export async function GET() {
  try {
    const session = await getServerSession(authOptions)

    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const activeCuts = await getActiveCuts(session.user.id)
    const totalCut = await getEffectiveCut(session.user.id)

    // Add days until expiry to each cut
    const cutsWithExpiry = activeCuts.map(cut => ({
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

    return NextResponse.json({
      cuts: cutsWithExpiry,
      totalCut,
      baseHandicap: session.user.handicap,
      playingHandicap: parseFloat(Math.max(0, session.user.handicap - totalCut).toFixed(1))
    })
  } catch (error) {
    console.error('Error fetching handicap cuts:', error)
    return NextResponse.json({ error: 'Failed to fetch handicap cuts' }, { status: 500 })
  }
}
