import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'

export async function POST(request: NextRequest) {
  try {
    // Check authentication and admin role
    const session = await getServerSession(authOptions)

    if (!session || session.user.role !== 'admin') {
      return NextResponse.json(
        { error: 'Unauthorized. Admin access required.' },
        { status: 401 }
      )
    }

    // Parse request body to check if we should increment year
    let incrementYear = true // Default: increment year (Start New Year)
    try {
      const body = await request.json()
      if (body.incrementYear === false) {
        incrementYear = false // Reset Current Year mode
      }
    } catch {
      // No body or invalid JSON - use default (increment year)
    }

    // Get current year from any member
    const firstMember = await prisma.user.findFirst({
      where: { role: 'member' },
      select: { subscriptionYear: true }
    })

    if (!firstMember) {
      return NextResponse.json(
        { error: 'No members found in the system' },
        { status: 404 }
      )
    }

    const currentYear = firstMember.subscriptionYear
    const targetYear = incrementYear ? currentYear + 1 : currentYear

    // Reset all member subscriptions to unpaid
    const result = await prisma.user.updateMany({
      where: { role: 'member' },
      data: {
        subscriptionPaid: false,
        subscriptionYear: targetYear,
        subscriptionPaidDate: null
        // Note: subscriptionReference is NOT regenerated - format is already correct
        // Note: Handicap cuts have their own 1-year expiry in HandicapCut table
      }
    })

    const action = incrementYear ? 'started new year' : 'reset current year'
    console.log(`Subscription ${action}: ${result.count} members updated to year ${targetYear}`)

    return NextResponse.json({
      success: true,
      count: result.count,
      previousYear: currentYear,
      newYear: targetYear,
      yearIncremented: incrementYear,
      message: incrementYear
        ? `Successfully started year ${targetYear} - ${result.count} members reset to unpaid`
        : `Successfully reset ${result.count} members to unpaid for year ${targetYear}`
    })

  } catch (error) {
    console.error('Error resetting subscriptions:', error)
    return NextResponse.json(
      { error: 'Failed to reset subscriptions. Please try again.' },
      { status: 500 }
    )
  }
}
