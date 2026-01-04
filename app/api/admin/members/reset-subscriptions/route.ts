import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { generateSubscriptionReference } from '@/lib/subscription'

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
    const members = await prisma.user.findMany({
      where: { role: 'member' },
      select: {
        id: true,
        name: true,
        memberNumber: true,
        subscriptionYear: true
      }
    })

    if (members.length === 0) {
      return NextResponse.json(
        { error: 'No members found in the system' },
        { status: 404 }
      )
    }

    const currentYear = members[0].subscriptionYear
    const newYear = currentYear + 1

    // Reset all member subscriptions and regenerate references with new year
    // Use transaction for consistency
    await prisma.$transaction(async (tx) => {
      for (const member of members) {
        // Generate new reference with updated year
        const newReference = generateSubscriptionReference(
          member.name,
          member.memberNumber,
          newYear
        )

        await tx.user.update({
          where: { id: member.id },
          data: {
            subscriptionPaid: false,
            subscriptionYear: newYear,
            subscriptionPaidDate: null,
            subscriptionReference: newReference,
            // Clear handicap cuts on year reset
            handicapCut: 0,
            handicapCutReason: null,
            handicapCutAt: null
          }
        })
      }
    })

    console.log(`Subscription reset completed: ${members.length} members updated from year ${currentYear} to ${newYear}`)

    return NextResponse.json({
      success: true,
      count: members.length,
      previousYear: currentYear,
      newYear: newYear,
      message: `Successfully reset ${members.length} member subscriptions to year ${newYear} with new payment references`
    })

  } catch (error) {
    console.error('Error resetting subscriptions:', error)
    return NextResponse.json(
      { error: 'Failed to reset subscriptions. Please try again.' },
      { status: 500 }
    )
  }
}
