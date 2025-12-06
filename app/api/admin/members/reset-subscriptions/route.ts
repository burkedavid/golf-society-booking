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

    // Get all members to determine current year
    const sampleMember = await prisma.user.findFirst({
      where: { role: 'member' },
      select: { subscriptionYear: true }
    })

    if (!sampleMember) {
      return NextResponse.json(
        { error: 'No members found in the system' },
        { status: 404 }
      )
    }

    const currentYear = sampleMember.subscriptionYear
    const newYear = currentYear + 1

    // Reset all member subscriptions in a transaction
    const result = await prisma.user.updateMany({
      where: {
        role: 'member'
      },
      data: {
        subscriptionPaid: false,
        subscriptionYear: newYear,
        subscriptionPaidDate: null
      }
    })

    console.log(`Subscription reset completed: ${result.count} members updated from year ${currentYear} to ${newYear}`)

    return NextResponse.json({
      success: true,
      count: result.count,
      previousYear: currentYear,
      newYear: newYear,
      message: `Successfully reset ${result.count} member subscriptions to year ${newYear}`
    })

  } catch (error) {
    console.error('Error resetting subscriptions:', error)
    return NextResponse.json(
      { error: 'Failed to reset subscriptions. Please try again.' },
      { status: 500 }
    )
  }
}
