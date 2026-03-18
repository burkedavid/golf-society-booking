import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { Resend } from 'resend'
import { getGuestReminderEmailContent } from '@/lib/guest-reminder-email'

const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null

/**
 * GET - Preview guest chase-up reminder
 * Returns members who indicated expected guests but haven't booked them all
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

    const outing = await prisma.outing.findUnique({
      where: { id: outingId },
      select: {
        id: true,
        name: true,
        eventType: true,
        date: true,
        venue: true,
        registrationDeadline: true,
      }
    })

    if (!outing) {
      return NextResponse.json({ error: 'Outing not found' }, { status: 404 })
    }

    // Get bookings where expectedGuests > 0
    const bookings = await prisma.booking.findMany({
      where: {
        outingId,
        expectedGuests: { gt: 0 }
      },
      select: {
        id: true,
        expectedGuests: true,
        guests: true,
        user: {
          select: { id: true, name: true, email: true }
        }
      }
    })

    // Filter to those where actual guests < expected guests
    const pendingBookings = bookings
      .map(b => {
        const actualGuests = JSON.parse(b.guests || '[]').length
        return {
          bookingId: b.id,
          userId: b.user.id,
          name: b.user.name,
          email: b.user.email,
          expected: b.expectedGuests,
          actual: actualGuests,
        }
      })
      .filter(b => b.actual < b.expected)

    // Generate email preview with sample data
    const emailPreview = getGuestReminderEmailContent({
      memberName: 'John Smith',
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
    })

    return NextResponse.json({
      outing: {
        id: outing.id,
        name: outing.name,
        eventType: outing.eventType,
        date: outing.date,
        registrationDeadline: outing.registrationDeadline,
      },
      pendingCount: pendingBookings.length,
      willReceiveCount: pendingBookings.length,
      recipients: pendingBookings.map(b => ({
        name: b.name,
        expected: b.expected,
        actual: b.actual,
      })),
      emailPreview,
    })

  } catch (error) {
    console.error('Error previewing guest reminder:', error)
    return NextResponse.json({ error: 'Failed to preview guest reminder' }, { status: 500 })
  }
}

/**
 * POST - Send guest chase-up reminder emails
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
      return NextResponse.json({
        success: false,
        error: 'Email service not configured'
      }, { status: 500 })
    }

    const outing = await prisma.outing.findUnique({
      where: { id: outingId },
      select: {
        id: true,
        name: true,
        eventType: true,
        date: true,
        venue: true,
        registrationDeadline: true,
      }
    })

    if (!outing) {
      return NextResponse.json({ error: 'Outing not found' }, { status: 404 })
    }

    const replyTo = process.env.REPLY_TO_EMAIL || process.env.SECRETARY_EMAIL

    // TEST MODE
    if (testEmail) {
      const { subject, html } = getGuestReminderEmailContent({
        memberName: session.user.name || 'Test User',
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
        bookingId: 'test',
      }, overrides)

      try {
        await resend.emails.send({
          from: 'Irish Golf Society Scotland <notifications@irishgolfsocietyscotland.com>',
          to: [testEmail],
          replyTo: replyTo ? [replyTo] : undefined,
          subject: `[TEST] ${subject}`,
          html
        })

        return NextResponse.json({
          success: true,
          isTest: true,
          results: { sent: 1, failed: 0, skipped: 0 }
        })
      } catch (error) {
        console.error(`Failed to send test guest reminder to ${testEmail}:`, error)
        return NextResponse.json({
          success: false,
          error: 'Failed to send test email'
        }, { status: 500 })
      }
    }

    // NORMAL MODE - Send to all members with pending guests
    const bookings = await prisma.booking.findMany({
      where: {
        outingId,
        expectedGuests: { gt: 0 }
      },
      select: {
        id: true,
        expectedGuests: true,
        guests: true,
        user: {
          select: { id: true, name: true, email: true }
        }
      }
    })

    const pendingBookings = bookings
      .map(b => {
        const actualGuests = JSON.parse(b.guests || '[]').length
        return {
          bookingId: b.id,
          name: b.user.name,
          email: b.user.email,
          expected: b.expectedGuests,
          actual: actualGuests,
        }
      })
      .filter(b => b.actual < b.expected)

    const results = { sent: 0, failed: 0, skipped: 0 }

    const emailBatch = pendingBookings.map(member => {
      const { subject, html } = getGuestReminderEmailContent({
        memberName: member.name,
        outing: {
          id: outing.id,
          name: outing.name,
          eventType: outing.eventType,
          date: outing.date,
          venue: outing.venue,
          registrationDeadline: outing.registrationDeadline,
        },
        expectedGuests: member.expected,
        actualGuests: member.actual,
        bookingId: member.bookingId,
      }, overrides)

      return {
        from: 'Irish Golf Society Scotland <notifications@irishgolfsocietyscotland.com>',
        to: [member.email],
        replyTo: replyTo ? [replyTo] : undefined,
        subject,
        html
      }
    })

    // Send in batches of 100
    const BATCH_SIZE = 100
    for (let i = 0; i < emailBatch.length; i += BATCH_SIZE) {
      const batch = emailBatch.slice(i, i + BATCH_SIZE)

      try {
        const response = await resend.batch.send(
          batch,
          { batchValidation: 'permissive' } as Record<string, unknown>
        )

        if (response.error && !response.data) {
          console.error('Guest reminder batch failed:', response.error)
          results.failed += batch.length
          continue
        }

        results.sent += batch.length
        for (const member of pendingBookings.slice(i, i + BATCH_SIZE)) {
          console.log(`✓ Guest reminder sent to ${member.email} (expected: ${member.expected}, actual: ${member.actual})`)
        }
      } catch (error) {
        console.error('Guest reminder batch send failed:', error)
        results.failed += batch.length
      }
    }

    console.log(`Guest reminders complete: ${results.sent} sent, ${results.failed} failed`)

    return NextResponse.json({
      success: true,
      results
    })

  } catch (error) {
    console.error('Error sending guest reminder emails:', error)
    return NextResponse.json({ error: 'Failed to send guest reminder emails' }, { status: 500 })
  }
}
