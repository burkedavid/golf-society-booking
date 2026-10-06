import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { z } from 'zod'
import { Resend } from 'resend'
import { getCaptainsPickPhase, sortReserves } from '@/lib/captains-pick'
import { getTeamPickedEmailContent } from '@/lib/captains-pick-email'

const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null

const teamActionSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('pick'), interestId: z.string() }),
  z.object({ action: z.literal('unpick'), interestId: z.string() }),
  z.object({ action: z.literal('promote'), interestId: z.string() }),
  z.object({ action: z.literal('reorder_reserves'), orderedInterestIds: z.array(z.string()).min(1) }),
  z.object({ action: z.literal('add'), memberId: z.string() }),
  z.object({ action: z.literal('remove'), interestId: z.string() })
])

const userSelect = {
  id: true,
  name: true,
  email: true,
  memberNumber: true,
  handicap: true,
  phone: true,
  profileImageUrl: true
} as const

// GET - Everything the admin Team tab needs
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user || session.user.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id: outingId } = await params

    const outing = await prisma.outing.findUnique({
      where: { id: outingId },
      select: {
        id: true,
        name: true,
        eventType: true,
        status: true,
        capacity: true,
        registrationDeadline: true,
        teamAnnouncedAt: true,
        // For the captain's "share team" message
        date: true,
        time: true,
        venue: true
      }
    })

    if (!outing || outing.eventType !== 'captains_pick') {
      return NextResponse.json({ error: 'Outing not found' }, { status: 404 })
    }

    const [interests, bookings, emailLogs] = await Promise.all([
      prisma.outingInterest.findMany({
        where: { outingId },
        include: { user: { select: userSelect } },
        orderBy: { registeredAt: 'asc' }
      }),
      prisma.booking.findMany({
        where: { outingId },
        select: { userId: true, paymentStatus: true }
      }),
      prisma.outingTeamEmailLog.findMany({
        where: { outingId },
        select: { userId: true, emailType: true }
      })
    ])

    const bookingByUser = new Map(bookings.map(b => [b.userId, b]))
    const pickedEmailSent = new Set(
      emailLogs.filter(l => l.emailType === 'team_picked').map(l => l.userId)
    )
    const reserveEmailSent = new Set(
      emailLogs.filter(l => l.emailType === 'team_reserve').map(l => l.userId)
    )

    const active = interests.filter(i => !i.withdrawn)

    const team = active
      .filter(i => i.picked)
      .sort((a, b) => new Date(a.pickedAt || a.registeredAt).getTime() - new Date(b.pickedAt || b.registeredAt).getTime())
      .map(i => {
        const booking = bookingByUser.get(i.userId)
        return {
          ...i,
          hasBooked: !!booking,
          paymentStatus: booking?.paymentStatus || null,
          emailSent: pickedEmailSent.has(i.userId)
        }
      })

    const reserves = sortReserves(active.filter(i => !i.picked)).map(i => ({
      ...i,
      emailSent: reserveEmailSent.has(i.userId)
    }))

    const withdrawn = interests.filter(i => i.withdrawn)

    return NextResponse.json({
      outing: {
        ...outing,
        phase: getCaptainsPickPhase(outing)
      },
      team,
      reserves,
      withdrawn
    })

  } catch (error) {
    console.error('Error fetching team data:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// PUT - Pick / unpick / promote / reorder / add / remove
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user || session.user.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id: outingId } = await params
    const body = await request.json()
    const parsed = teamActionSchema.safeParse(body)

    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid request', details: parsed.error.flatten() }, { status: 400 })
    }

    const data = parsed.data

    const outing = await prisma.outing.findUnique({
      where: { id: outingId },
      select: {
        id: true,
        name: true,
        eventType: true,
        status: true,
        date: true,
        time: true,
        venue: true,
        memberPrice: true,
        mealOrderingEnabled: true,
        teamAnnouncedAt: true
      }
    })

    if (!outing || outing.eventType !== 'captains_pick') {
      return NextResponse.json({ error: 'Outing not found' }, { status: 404 })
    }

    switch (data.action) {
      case 'pick': {
        const interest = await getActiveInterest(outingId, data.interestId)
        if (!interest) {
          return NextResponse.json({ error: 'Interest entry not found' }, { status: 404 })
        }
        if (interest.picked) {
          return NextResponse.json({ error: 'Member is already picked' }, { status: 409 })
        }
        const updated = await prisma.outingInterest.update({
          where: { id: interest.id },
          data: { picked: true, pickedAt: new Date(), reservePosition: null }
        })
        return NextResponse.json({ success: true, interest: updated })
      }

      case 'unpick': {
        const interest = await getActiveInterest(outingId, data.interestId)
        if (!interest) {
          return NextResponse.json({ error: 'Interest entry not found' }, { status: 404 })
        }
        if (!interest.picked) {
          return NextResponse.json({ error: 'Member is not picked' }, { status: 409 })
        }
        const booking = await prisma.booking.findUnique({
          where: { userId_outingId: { userId: interest.userId, outingId } }
        })
        if (booking) {
          return NextResponse.json(
            { error: 'This member has already booked - delete their booking first' },
            { status: 409 }
          )
        }
        const updated = await prisma.outingInterest.update({
          where: { id: interest.id },
          data: { picked: false, pickedAt: null, promotedAt: null, reservePosition: null }
        })
        return NextResponse.json({ success: true, interest: updated })
      }

      case 'promote': {
        const interest = await getActiveInterest(outingId, data.interestId)
        if (!interest) {
          return NextResponse.json({ error: 'Interest entry not found' }, { status: 404 })
        }
        if (interest.picked) {
          return NextResponse.json({ error: 'Member is already picked' }, { status: 409 })
        }

        const updated = await prisma.outingInterest.update({
          where: { id: interest.id },
          data: { picked: true, pickedAt: new Date(), promotedAt: new Date(), reservePosition: null },
          include: { user: { select: userSelect } }
        })

        // If the team has been announced, email the promoted member immediately
        // (idempotent - the unique log key means we only ever send once)
        let emailSent = false
        if (outing.teamAnnouncedAt && resend && updated.user.email) {
          const alreadySent = await prisma.outingTeamEmailLog.findUnique({
            where: {
              outingId_userId_emailType: {
                outingId,
                userId: updated.userId,
                emailType: 'team_picked'
              }
            }
          })

          if (!alreadySent) {
            try {
              const { subject, html } = getTeamPickedEmailContent({
                memberName: updated.user.name,
                outing: {
                  id: outing.id,
                  name: outing.name,
                  date: outing.date,
                  time: outing.time,
                  venue: outing.venue,
                  memberPrice: outing.memberPrice,
                  mealOrderingEnabled: outing.mealOrderingEnabled
                }
              })
              const replyTo = process.env.REPLY_TO_EMAIL || process.env.SECRETARY_EMAIL
              await resend.emails.send({
                from: 'Irish Golf Society Scotland <notifications@irishgolfsocietyscotland.com>',
                to: [updated.user.email],
                replyTo: replyTo ? [replyTo] : undefined,
                subject,
                html
              })
              await prisma.outingTeamEmailLog.create({
                data: {
                  outingId,
                  userId: updated.userId,
                  emailType: 'team_picked',
                  sentByAdminId: session.user.id || '',
                  batchId: `promote-${outingId}-${Date.now()}`
                }
              })
              emailSent = true
            } catch (emailError) {
              console.error('Failed to send promotion email:', emailError)
            }
          }
        }

        return NextResponse.json({ success: true, interest: updated, emailSent })
      }

      case 'reorder_reserves': {
        await prisma.$transaction(
          data.orderedInterestIds.map((interestId, index) =>
            prisma.outingInterest.update({
              where: { id: interestId },
              data: { reservePosition: index + 1 }
            })
          )
        )
        return NextResponse.json({ success: true })
      }

      case 'add': {
        const member = await prisma.user.findUnique({
          where: { id: data.memberId },
          select: { id: true }
        })
        if (!member) {
          return NextResponse.json({ error: 'Member not found' }, { status: 404 })
        }

        const existing = await prisma.outingInterest.findUnique({
          where: { outingId_userId: { outingId, userId: data.memberId } }
        })

        if (existing && !existing.withdrawn) {
          return NextResponse.json({ error: 'Member has already registered interest' }, { status: 409 })
        }

        let interest
        if (existing) {
          interest = await prisma.outingInterest.update({
            where: { id: existing.id },
            data: {
              withdrawn: false,
              withdrawnAt: null,
              withdrawnReason: null,
              registeredAt: new Date(),
              addedByAdmin: true
            }
          })
        } else {
          interest = await prisma.outingInterest.create({
            data: { outingId, userId: data.memberId, addedByAdmin: true }
          })
        }
        return NextResponse.json({ success: true, interest })
      }

      case 'remove': {
        const interest = await getActiveInterest(outingId, data.interestId)
        if (!interest) {
          return NextResponse.json({ error: 'Interest entry not found' }, { status: 404 })
        }
        if (interest.picked) {
          const booking = await prisma.booking.findUnique({
            where: { userId_outingId: { userId: interest.userId, outingId } }
          })
          if (booking) {
            return NextResponse.json(
              { error: 'This member has already booked - delete their booking first' },
              { status: 409 }
            )
          }
        }
        const updated = await prisma.outingInterest.update({
          where: { id: interest.id },
          data: {
            withdrawn: true,
            withdrawnAt: new Date(),
            withdrawnReason: 'removed_by_admin',
            picked: false,
            pickedAt: null,
            promotedAt: null,
            reservePosition: null
          }
        })
        return NextResponse.json({ success: true, interest: updated })
      }
    }

  } catch (error) {
    console.error('Error updating team:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

async function getActiveInterest(outingId: string, interestId: string) {
  const interest = await prisma.outingInterest.findUnique({
    where: { id: interestId }
  })
  if (!interest || interest.outingId !== outingId || interest.withdrawn) {
    return null
  }
  return interest
}
