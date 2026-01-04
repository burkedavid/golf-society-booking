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

    // Get all members with their current data
    const members = await prisma.user.findMany({
      where: { role: 'member' },
      select: {
        id: true,
        name: true,
        memberNumber: true,
        subscriptionYear: true,
        subscriptionReference: true
      }
    })

    if (members.length === 0) {
      return NextResponse.json(
        { error: 'No members found in the system' },
        { status: 404 }
      )
    }

    const currentYear = members[0].subscriptionYear

    // Reset all members for current year: unpaid + new references
    const updates: { memberNumber: string; oldRef: string | null; newRef: string }[] = []

    await prisma.$transaction(async (tx) => {
      for (const member of members) {
        // Generate new reference with current year
        const newReference = generateSubscriptionReference(
          member.name,
          member.memberNumber,
          member.subscriptionYear
        )

        updates.push({
          memberNumber: member.memberNumber,
          oldRef: member.subscriptionReference,
          newRef: newReference
        })

        await tx.user.update({
          where: { id: member.id },
          data: {
            subscriptionReference: newReference,
            subscriptionPaid: false,
            subscriptionStatus: 'unpaid',
            subscriptionPaidDate: null,
            subscriptionPendingDate: null,
            // Clear handicap cuts on year reset
            handicapCut: 0,
            handicapCutReason: null,
            handicapCutAt: null
          }
        })
      }
    })

    console.log(`Current year reset: ${members.length} members reset to unpaid for year ${currentYear}`)

    return NextResponse.json({
      success: true,
      count: members.length,
      year: currentYear,
      updates: updates.slice(0, 5), // Return first 5 as preview
      message: `Successfully regenerated ${members.length} payment references for ${currentYear}`
    })

  } catch (error) {
    console.error('Error regenerating references:', error)
    return NextResponse.json(
      { error: 'Failed to regenerate references. Please try again.' },
      { status: 500 }
    )
  }
}
