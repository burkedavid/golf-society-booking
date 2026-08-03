import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { isRegistrationOpen } from '@/lib/booking'

// POST - Register interest in a Captain's Pick outing
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ outingId: string }> }
) {
  try {
    const session = await getServerSession(authOptions)

    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { outingId } = await params
    const userId = session.user.id

    const outing = await prisma.outing.findUnique({
      where: { id: outingId }
    })

    if (!outing || outing.eventType !== 'captains_pick') {
      return NextResponse.json({ error: 'Outing not found' }, { status: 404 })
    }

    if (outing.status !== 'open') {
      return NextResponse.json(
        { error: 'This event is not open for interest registration' },
        { status: 409 }
      )
    }

    if (outing.teamAnnouncedAt) {
      return NextResponse.json(
        { error: 'The team has already been announced' },
        { status: 409 }
      )
    }

    if (!isRegistrationOpen(outing.registrationDeadline)) {
      const deadlineFormatted = outing.registrationDeadline!.toLocaleDateString('en-GB', {
        day: 'numeric', month: 'long', year: 'numeric'
      })
      return NextResponse.json(
        { error: `The interest deadline was ${deadlineFormatted}` },
        { status: 409 }
      )
    }

    // No capacity check - interest is unlimited; capacity limits picks, not interest

    const existingInterest = await prisma.outingInterest.findUnique({
      where: {
        outingId_userId: { outingId, userId }
      }
    })

    if (existingInterest && !existingInterest.withdrawn) {
      return NextResponse.json(
        { error: 'You have already registered your interest' },
        { status: 409 }
      )
    }

    // Create or reactivate interest
    let interest
    if (existingInterest) {
      interest = await prisma.outingInterest.update({
        where: { id: existingInterest.id },
        data: {
          withdrawn: false,
          withdrawnAt: null,
          withdrawnReason: null,
          registeredAt: new Date(),
          // Self-registration - clear any admin-added flag from a previous entry
          addedByAdmin: false
        }
      })
    } else {
      interest = await prisma.outingInterest.create({
        data: { outingId, userId }
      })
    }

    return NextResponse.json({
      success: true,
      interest: {
        id: interest.id,
        registeredAt: interest.registeredAt
      }
    })

  } catch (error) {
    console.error('Error registering interest:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// DELETE - Withdraw interest
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ outingId: string }> }
) {
  try {
    const session = await getServerSession(authOptions)

    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { outingId } = await params
    const userId = session.user.id

    const outing = await prisma.outing.findUnique({
      where: { id: outingId }
    })

    if (!outing || outing.eventType !== 'captains_pick') {
      return NextResponse.json({ error: 'Outing not found' }, { status: 404 })
    }

    if (outing.teamAnnouncedAt) {
      return NextResponse.json(
        { error: 'The team has been announced - please contact the Secretary if you can no longer play' },
        { status: 409 }
      )
    }

    if (!isRegistrationOpen(outing.registrationDeadline)) {
      return NextResponse.json(
        { error: 'The interest deadline has passed - please contact the Secretary if you can no longer play' },
        { status: 409 }
      )
    }

    const interest = await prisma.outingInterest.findUnique({
      where: {
        outingId_userId: { outingId, userId }
      }
    })

    if (!interest || interest.withdrawn) {
      return NextResponse.json(
        { error: 'You have not registered interest in this event' },
        { status: 404 }
      )
    }

    await prisma.outingInterest.update({
      where: { id: interest.id },
      data: {
        withdrawn: true,
        withdrawnAt: new Date()
      }
    })

    return NextResponse.json({ success: true })

  } catch (error) {
    console.error('Error withdrawing interest:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
