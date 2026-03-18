import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { getEventAnnouncementEmailContent } from '@/lib/event-announcement-email'
import { getBookingReminderEmailContent } from '@/lib/booking-reminder-email'
import { getGuestReminderEmailContent } from '@/lib/guest-reminder-email'
import {
  getCompetitionAnnouncementEmailContent,
  getCompetitionReminderEmailContent,
  getCompetitionDrawEmailContent,
} from '@/lib/competition-announcement-email'
import { getSubscriptionEmailContent, type SubscriptionEmailType } from '@/lib/subscription-emails'

/**
 * POST - Generate email preview without sending
 * Returns rendered HTML for preview in the admin dialog
 */
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user || session.user.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const { templateType, entityId, customSubject, customMessage, emailSubType } = body

    const overrides = {
      customSubject: customSubject || undefined,
      customMessage: customMessage || undefined,
    }

    const sampleName = 'John Smith'

    if (templateType === 'event_announce' || templateType === 'event_remind') {
      const outing = await prisma.outing.findUnique({
        where: { id: entityId },
        select: {
          id: true,
          name: true,
          description: true,
          eventType: true,
          date: true,
          time: true,
          venue: true,
          memberPrice: true,
          guestPrice: true,
          guestsEnabled: true,
          registrationDeadline: true,
          capacity: true,
        },
      })

      if (!outing) {
        return NextResponse.json({ error: 'Outing not found' }, { status: 404 })
      }

      if (templateType === 'event_announce') {
        const { subject, html } = getEventAnnouncementEmailContent(
          {
            memberName: sampleName,
            memberEmail: 'preview@example.com',
            outing: {
              name: outing.name,
              description: outing.description,
              eventType: outing.eventType,
              date: outing.date,
              time: outing.time,
              venue: outing.venue,
              memberPrice: outing.memberPrice,
              guestPrice: outing.guestPrice,
              guestsEnabled: outing.guestsEnabled,
              registrationDeadline: outing.registrationDeadline,
            },
          },
          overrides
        )
        return NextResponse.json({ subject, html })
      } else {
        const { subject, html } = getBookingReminderEmailContent(
          {
            memberName: sampleName,
            memberEmail: 'preview@example.com',
            outing: {
              id: outing.id,
              name: outing.name,
              description: outing.description,
              eventType: outing.eventType,
              date: outing.date,
              time: outing.time,
              venue: outing.venue,
              memberPrice: outing.memberPrice,
              guestPrice: outing.guestPrice,
              guestsEnabled: outing.guestsEnabled,
              registrationDeadline: outing.registrationDeadline,
              capacity: outing.capacity,
            },
            availableSpaces: 10,
          },
          overrides
        )
        return NextResponse.json({ subject, html })
      }
    }

    if (templateType === 'guest_remind') {
      const outing = await prisma.outing.findUnique({
        where: { id: entityId },
        select: {
          id: true,
          name: true,
          eventType: true,
          date: true,
          venue: true,
          registrationDeadline: true,
        },
      })

      if (!outing) {
        return NextResponse.json({ error: 'Outing not found' }, { status: 404 })
      }

      const { subject, html } = getGuestReminderEmailContent(
        {
          memberName: sampleName,
          outing: {
            id: outing.id,
            name: outing.name,
            eventType: outing.eventType,
            date: outing.date,
            venue: outing.venue,
            registrationDeadline: outing.registrationDeadline,
          },
          expectedGuests: 2,
          actualGuests: 0,
          bookingId: 'sample',
        },
        overrides
      )
      return NextResponse.json({ subject, html })
    }

    if (templateType === 'competition_announce' || templateType === 'competition_remind' || templateType === 'competition_draw') {
      const competition = await prisma.competition.findUnique({
        where: { id: entityId },
        select: {
          id: true,
          name: true,
          description: true,
          startDate: true,
          entryDeadline: true,
          maxEntries: true,
          entries: { where: { withdrawn: false }, select: { id: true } },
        },
      })

      if (!competition) {
        return NextResponse.json({ error: 'Competition not found' }, { status: 404 })
      }

      if (templateType === 'competition_draw') {
        const { subject, html } = getCompetitionDrawEmailContent(
          {
            memberName: sampleName,
            memberEmail: 'preview@example.com',
            competition: { id: competition.id, name: competition.name, startDate: competition.startDate },
            opponent: {
              name: 'Sean Murphy',
              handicap: 18,
              profileImageUrl: null,
              phone: '+44 7700 900000',
              email: 'opponent@example.com',
            },
            isHome: true,
            roundDeadline: null,
          },
          overrides
        )
        // Add info banner for draw preview
        const previewBanner = `<div style="background:#dbeafe;border:1px solid #93c5fd;border-radius:8px;padding:12px 16px;margin:0 20px 0;text-align:center;font-family:sans-serif;font-size:13px;color:#1e40af;">This is a sample draw email. Each player receives personalised opponent details.</div>`
        const htmlWithBanner = html.replace('<body', `<body`).replace('</body>', `${previewBanner}</body>`)
        return NextResponse.json({ subject, html: htmlWithBanner })
      }

      const getContent = templateType === 'competition_remind'
        ? getCompetitionReminderEmailContent
        : getCompetitionAnnouncementEmailContent

      const { subject, html } = getContent(
        {
          memberName: sampleName,
          memberEmail: 'preview@example.com',
          competition: {
            name: competition.name,
            description: competition.description,
            startDate: competition.startDate,
            entryDeadline: competition.entryDeadline,
            maxEntries: competition.maxEntries,
            currentEntries: competition.entries.length,
          },
        },
        overrides
      )
      return NextResponse.json({ subject, html })
    }

    if (templateType === 'subscription') {
      const subType = (emailSubType || 'welcome') as SubscriptionEmailType
      const { subject, html } = getSubscriptionEmailContent(
        subType,
        { name: sampleName, email: 'preview@example.com', subscriptionReference: 'SMITH-SUB-2026' },
        overrides
      )
      return NextResponse.json({ subject, html })
    }

    return NextResponse.json({ error: 'Invalid template type' }, { status: 400 })
  } catch (error) {
    console.error('Error generating email preview:', error)
    return NextResponse.json({ error: 'Failed to generate preview' }, { status: 500 })
  }
}
