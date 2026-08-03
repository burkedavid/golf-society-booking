import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { Resend } from 'resend'
import { getBookingReminderEmailContent } from '@/lib/booking-reminder-email'
import { getTeamPickedEmailContent } from '@/lib/captains-pick-email'

const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null

// Service account email to exclude from member emails
const SERVICE_ACCOUNT_EMAIL = process.env.REPLY_TO_EMAIL || 'igss1994@yahoo.co.uk'

/**
 * Captain's Pick reminders are phase-aware:
 *  - before the announcement: remind members who have NOT registered interest
 *    (copy: event details + interest deadline + who/how many are in so far)
 *  - after the announcement: remind PICKED members who have NOT booked yet
 *    (copy: the "you've been picked" email with a reminder subject)
 */
async function getCaptainsPickContext(outing: { id: string; eventType: string; teamAnnouncedAt: Date | null }) {
  if (outing.eventType !== 'captains_pick') return null
  const interests = await prisma.outingInterest.findMany({
    where: { outingId: outing.id, withdrawn: false },
    select: { userId: true, picked: true, user: { select: { name: true } } }
  })
  return {
    phase: outing.teamAnnouncedAt ? ('picked_unbooked' as const) : ('interest' as const),
    interestedUserIds: new Set(interests.map(i => i.userId)),
    pickedUserIds: new Set(interests.filter(i => i.picked).map(i => i.userId)),
    interestedNames: interests.map(i => i.user.name).sort(),
    interestedCount: interests.length
  }
}

/**
 * DELETE - Reset reminder logs for an outing
 * Allows re-sending reminders to all unbooked members
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user || session.user.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id: outingId } = await params

    const deleted = await prisma.bookingReminderLog.deleteMany({
      where: { outingId }
    })

    console.log(`Reset reminder logs for outing ${outingId}: ${deleted.count} records deleted`)

    return NextResponse.json({
      success: true,
      deletedCount: deleted.count
    })

  } catch (error) {
    console.error('Error resetting reminder logs:', error)
    return NextResponse.json({ error: 'Failed to reset reminder logs' }, { status: 500 })
  }
}

/**
 * GET - Preview reminder send
 * Returns counts of booked/unbooked members and already-reminded members
 */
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

    // Get outing details including capacity
    const outing = await prisma.outing.findUnique({
      where: { id: outingId },
      select: {
        id: true,
        name: true,
        description: true,
        status: true,
        eventType: true,
        date: true,
        time: true,
        venue: true,
        memberPrice: true,
        guestPrice: true,
        guestsEnabled: true,
        registrationDeadline: true,
        capacity: true,
        mealOrderingEnabled: true,
        teamAnnouncedAt: true
      }
    })

    if (!outing) {
      return NextResponse.json({ error: 'Outing not found' }, { status: 404 })
    }

    const cp = await getCaptainsPickContext(outing)

    // Get all members (excluding service account)
    const allMembers = await prisma.user.findMany({
      where: {
        email: { not: SERVICE_ACCOUNT_EMAIL }
      },
      select: { id: true, name: true, email: true }
    })

    // Get bookings for this outing (to find who has booked and calculate capacity)
    const bookings = await prisma.booking.findMany({
      where: { outingId },
      select: { userId: true, guests: true }
    })

    const bookedUserIds = new Set(bookings.map(b => b.userId))

    // Calculate total people (members + guests) for available spaces
    const totalPeople = bookings.reduce((total, b) => {
      const guests = JSON.parse(b.guests || '[]')
      return total + 1 + guests.length
    }, 0)
    const availableSpaces = Math.max(0, outing.capacity - totalPeople)

    // Get already-reminded members
    const alreadyRemindedLogs = await prisma.bookingReminderLog.findMany({
      where: { outingId },
      select: { userId: true }
    })
    const alreadyRemindedUserIds = new Set(alreadyRemindedLogs.map(log => log.userId))

    // Calculate target members per event type / phase
    const targetMembers = cp
      ? (cp.phase === 'interest'
          ? allMembers.filter(m => !cp.interestedUserIds.has(m.id))
          : allMembers.filter(m => cp.pickedUserIds.has(m.id) && !bookedUserIds.has(m.id)))
      : allMembers.filter(m => !bookedUserIds.has(m.id))
    const willReceiveCount = targetMembers.filter(m => !alreadyRemindedUserIds.has(m.id)).length

    // Generate initial email preview
    const emailPreview = cp && cp.phase === 'picked_unbooked'
      ? getTeamPickedEmailContent({
          memberName: 'John Smith',
          outing: {
            id: outing.id,
            name: outing.name,
            date: outing.date,
            time: outing.time,
            venue: outing.venue,
            memberPrice: outing.memberPrice,
            mealOrderingEnabled: outing.mealOrderingEnabled
          }
        }, { customSubject: `⏰ Reminder: complete your booking - ${outing.name}` })
      : getBookingReminderEmailContent({
          memberName: 'John Smith',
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
            capacity: outing.capacity
          },
          availableSpaces,
          captainsPick: cp && cp.phase === 'interest'
            ? { interestedCount: cp.interestedCount, interestedNames: cp.interestedNames }
            : undefined
        })

    return NextResponse.json({
      outing: {
        id: outing.id,
        name: outing.name,
        status: outing.status,
        eventType: outing.eventType,
        date: outing.date
      },
      totalMembers: allMembers.length,
      bookedCount: bookedUserIds.size,
      unbookedCount: targetMembers.length,
      alreadyRemindedCount: alreadyRemindedUserIds.size,
      willReceiveCount,
      availableSpaces,
      captainsPick: cp ? { phase: cp.phase, interestedCount: cp.interestedCount } : null,
      emailPreview
    })

  } catch (error) {
    console.error('Error previewing reminder:', error)
    return NextResponse.json({ error: 'Failed to preview reminder' }, { status: 500 })
  }
}

/**
 * POST - Send booking reminder emails to unbooked members (or single test recipient)
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user || session.user.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id: outingId } = await params
    const body = await request.json().catch(() => ({}))
    const testEmail = body.testEmail as string | undefined
    const overrides = {
      customSubject: body.customSubject as string | undefined,
      customMessage: body.customMessage as string | undefined,
    }

    if (!resend) {
      console.log('Resend not configured - emails not sent')
      return NextResponse.json({
        success: false,
        error: 'Email service not configured'
      }, { status: 500 })
    }

    // Get outing details including capacity
    const outing = await prisma.outing.findUnique({
      where: { id: outingId },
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
        status: true,
        capacity: true,
        mealOrderingEnabled: true,
        teamAnnouncedAt: true
      }
    })

    if (!outing) {
      return NextResponse.json({ error: 'Outing not found' }, { status: 404 })
    }

    const cp = await getCaptainsPickContext(outing)

    // Shared per-recipient content builder (phase-aware for Captain's Pick)
    const buildReminderContent = (memberName: string, memberEmail: string) => {
      if (cp && cp.phase === 'picked_unbooked') {
        return getTeamPickedEmailContent({
          memberName,
          outing: {
            id: outing.id,
            name: outing.name,
            date: outing.date,
            time: outing.time,
            venue: outing.venue,
            memberPrice: outing.memberPrice,
            mealOrderingEnabled: outing.mealOrderingEnabled
          }
        }, {
          customSubject: overrides.customSubject || `⏰ Reminder: complete your booking - ${outing.name}`,
          customMessage: overrides.customMessage
        })
      }
      return getBookingReminderEmailContent({
        memberName,
        memberEmail,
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
          capacity: outing.capacity
        },
        availableSpaces,
        captainsPick: cp && cp.phase === 'interest'
          ? { interestedCount: cp.interestedCount, interestedNames: cp.interestedNames }
          : undefined
      }, overrides)
    }

    // Calculate available spaces
    const bookings = await prisma.booking.findMany({
      where: { outingId },
      select: { userId: true, guests: true }
    })
    const bookedUserIds = new Set(bookings.map(b => b.userId))
    const totalPeople = bookings.reduce((total, b) => {
      const guests = JSON.parse(b.guests || '[]')
      return total + 1 + guests.length
    }, 0)
    const availableSpaces = Math.max(0, outing.capacity - totalPeople)

    // TEST MODE: Send to single email address
    if (testEmail) {
      const testMember = await prisma.user.findFirst({
        where: { email: testEmail },
        select: { id: true, name: true, email: true }
      })

      const recipientName = testMember?.name || session.user.name || 'Test User'

      try {
        const { subject, html } = buildReminderContent(recipientName, testEmail)

        const replyTo = process.env.REPLY_TO_EMAIL || process.env.SECRETARY_EMAIL

        await resend.emails.send({
          from: 'Irish Golf Society Scotland <notifications@irishgolfsocietyscotland.com>',
          to: [testEmail],
          replyTo: replyTo ? [replyTo] : undefined,
          subject: `[TEST] ${subject}`,
          html
        })

        console.log(`Test reminder sent to ${testEmail} for outing ${outingId}`)

        return NextResponse.json({
          success: true,
          isTest: true,
          results: { sent: 1, failed: 0, skipped: 0 }
        })
      } catch (error) {
        console.error(`Failed to send test reminder to ${testEmail}:`, error)
        return NextResponse.json({
          success: false,
          error: 'Failed to send test email'
        }, { status: 500 })
      }
    }

    // NORMAL MODE: Send to all unbooked, un-reminded members
    const batchId = `remind-${outingId}-${Date.now()}`

    // Get all members (excluding service account)
    const allMembers = await prisma.user.findMany({
      where: {
        email: { not: SERVICE_ACCOUNT_EMAIL }
      },
      select: { id: true, name: true, email: true }
    })

    // Get already-reminded list
    const alreadyRemindedLogs = await prisma.bookingReminderLog.findMany({
      where: { outingId },
      select: { userId: true }
    })
    const alreadyRemindedUserIds = new Set(alreadyRemindedLogs.map(log => log.userId))

    // Filter to target members (phase-aware for Captain's Pick) minus already-reminded
    const recipients = (cp
      ? (cp.phase === 'interest'
          ? allMembers.filter(m => !cp.interestedUserIds.has(m.id))
          : allMembers.filter(m => cp.pickedUserIds.has(m.id) && !bookedUserIds.has(m.id)))
      : allMembers.filter(m => !bookedUserIds.has(m.id))
    ).filter(m => !alreadyRemindedUserIds.has(m.id))

    const results = {
      sent: 0,
      failed: 0,
      skipped: alreadyRemindedUserIds.size + (cp
        ? (cp.phase === 'interest' ? cp.interestedCount : bookedUserIds.size)
        : bookedUserIds.size)
    }

    const replyTo = process.env.REPLY_TO_EMAIL || process.env.SECRETARY_EMAIL

    // Build batch of emails
    const emailBatch = recipients.map(member => {
      const { subject, html } = buildReminderContent(member.name, member.email)

      return {
        from: 'Irish Golf Society Scotland <notifications@irishgolfsocietyscotland.com>',
        to: [member.email],
        replyTo: replyTo ? [replyTo] : undefined,
        subject,
        html
      }
    })

    // Send in batches of 100 (Resend limit)
    const BATCH_SIZE = 100
    for (let i = 0; i < emailBatch.length; i += BATCH_SIZE) {
      const batch = emailBatch.slice(i, i + BATCH_SIZE)
      const batchRecipients = recipients.slice(i, i + BATCH_SIZE)

      try {
        const response = await resend.batch.send(
          batch,
          { batchValidation: 'permissive' } as Record<string, unknown>
        )

        console.log(`Reminder batch ${Math.floor(i / BATCH_SIZE) + 1} response:`, JSON.stringify(response, null, 2))

        if (response.error && !response.data) {
          console.error('Batch completely failed:', response.error)
          results.failed += batch.length
          continue
        }

        // Batch was accepted by Resend — treat all recipients as sent
        // The permissive mode response structure varies, so rather than parsing
        // individual results (which can miscount), trust the batch acceptance
        const successfulMembers = batchRecipients.map(member => ({
          outingId,
          userId: member.id,
          sentByAdminId: session.user.id || '',
          batchId
        }))
        results.sent += batchRecipients.length
        for (const member of batchRecipients) {
          console.log(`✓ Reminder sent to ${member.email}`)
        }

        // Batch insert all successful logs
        if (successfulMembers.length > 0) {
          try {
            await prisma.bookingReminderLog.createMany({
              data: successfulMembers,
              skipDuplicates: true
            })
            console.log(`Logged ${successfulMembers.length} successful reminder sends to database`)
          } catch (logError) {
            console.error('Failed to log reminder sends to database:', logError)
          }
        }

        console.log(`Reminder batch complete: ${batch.length} emails processed`)
      } catch (error) {
        console.error(`Reminder batch send failed:`, error)
        results.failed += batch.length
      }
    }

    console.log(`Reminders complete: ${results.sent} sent, ${results.failed} failed, ${results.skipped} skipped`)

    return NextResponse.json({
      success: true,
      batchId,
      results
    })

  } catch (error) {
    console.error('Error sending reminder emails:', error)
    return NextResponse.json({ error: 'Failed to send reminder emails' }, { status: 500 })
  }
}
