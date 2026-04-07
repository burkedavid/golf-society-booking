import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { Resend } from 'resend'
import { getEventAnnouncementEmailContent } from '@/lib/event-announcement-email'

const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null

// Service account email to exclude from member emails
const SERVICE_ACCOUNT_EMAIL = process.env.REPLY_TO_EMAIL || 'igss1994@yahoo.co.uk'

/**
 * DELETE - Reset announcement logs for an outing
 * Allows re-sending to all members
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

    // Delete all announcement logs for this outing
    const deleted = await prisma.eventAnnouncementLog.deleteMany({
      where: { outingId }
    })

    console.log(`Reset announcement logs for outing ${outingId}: ${deleted.count} records deleted`)

    return NextResponse.json({
      success: true,
      deletedCount: deleted.count
    })

  } catch (error) {
    console.error('Error resetting announcement logs:', error)
    return NextResponse.json({ error: 'Failed to reset announcement logs' }, { status: 500 })
  }
}

/**
 * GET - Preview announcement send
 * Returns count of recipients and already-sent list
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

    // Get outing details
    const outing = await prisma.outing.findUnique({
      where: { id: outingId },
      select: {
        id: true,
        name: true,
        status: true,
        eventType: true,
        date: true
      }
    })

    if (!outing) {
      return NextResponse.json({ error: 'Outing not found' }, { status: 404 })
    }

    // Get outing full details for email preview
    const outingFull = await prisma.outing.findUnique({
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
        registrationDeadline: true
      }
    })

    // Get all members (excluding service account)
    const allMembers = await prisma.user.findMany({
      where: {
        email: { not: SERVICE_ACCOUNT_EMAIL }
      },
      select: { id: true, name: true, email: true }
    })

    // Get already-sent list for this outing
    const alreadySentLogs = await prisma.eventAnnouncementLog.findMany({
      where: { outingId },
      select: { userId: true }
    })

    const alreadySentUserIds = new Set(alreadySentLogs.map(log => log.userId))
    const alreadySentCount = alreadySentUserIds.size
    const totalMembers = allMembers.length
    const willReceiveCount = totalMembers - alreadySentCount

    // Generate initial email preview
    const emailPreview = outingFull ? getEventAnnouncementEmailContent({
      memberName: 'John Smith',
      memberEmail: 'preview@example.com',
      outing: {
        name: outingFull.name,
        description: outingFull.description,
        eventType: outingFull.eventType,
        date: outingFull.date,
        time: outingFull.time,
        venue: outingFull.venue,
        memberPrice: outingFull.memberPrice,
        guestPrice: outingFull.guestPrice,
        guestsEnabled: outingFull.guestsEnabled,
        registrationDeadline: outingFull.registrationDeadline
      }
    }) : null

    return NextResponse.json({
      outing: {
        id: outing.id,
        name: outing.name,
        status: outing.status,
        eventType: outing.eventType,
        date: outing.date
      },
      totalMembers,
      alreadySentCount,
      willReceiveCount,
      emailPreview
    })

  } catch (error) {
    console.error('Error previewing announcement:', error)
    return NextResponse.json({ error: 'Failed to preview announcement' }, { status: 500 })
  }
}

/**
 * POST - Send announcement emails to all members (or single test recipient)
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

    // Get outing details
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
        status: true
      }
    })

    if (!outing) {
      return NextResponse.json({ error: 'Outing not found' }, { status: 404 })
    }

    // TEST MODE: Send to single email address
    if (testEmail) {
      // Find member by email (or use admin's name if not found)
      const testMember = await prisma.user.findFirst({
        where: { email: testEmail },
        select: { id: true, name: true, email: true }
      })

      const recipientName = testMember?.name || session.user.name || 'Test User'

      try {
        const { subject, html } = getEventAnnouncementEmailContent({
          memberName: recipientName,
          memberEmail: testEmail,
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
            registrationDeadline: outing.registrationDeadline
          }
        }, overrides)

        const replyTo = process.env.REPLY_TO_EMAIL || process.env.SECRETARY_EMAIL

        await resend.emails.send({
          from: 'Irish Golf Society Scotland <notifications@irishgolfsocietyscotland.com>',
          to: [testEmail],
          replyTo: replyTo ? [replyTo] : undefined,
          subject: `[TEST] ${subject}`,
          html
        })

        console.log(`Test announcement sent to ${testEmail} for outing ${outingId}`)

        return NextResponse.json({
          success: true,
          isTest: true,
          results: { sent: 1, failed: 0, skipped: 0 }
        })
      } catch (error) {
        console.error(`Failed to send test email to ${testEmail}:`, error)
        return NextResponse.json({
          success: false,
          error: 'Failed to send test email'
        }, { status: 500 })
      }
    }

    // NORMAL MODE: Send to all members
    const batchId = `announce-${outingId}-${Date.now()}`

    // Get all members (excluding service account)
    const allMembers = await prisma.user.findMany({
      where: {
        email: { not: SERVICE_ACCOUNT_EMAIL }
      },
      select: { id: true, name: true, email: true }
    })

    // Get already-sent list
    const alreadySentLogs = await prisma.eventAnnouncementLog.findMany({
      where: { outingId },
      select: { userId: true }
    })
    const alreadySentUserIds = new Set(alreadySentLogs.map(log => log.userId))

    // Filter to only unsent members
    const recipients = allMembers.filter(m => !alreadySentUserIds.has(m.id))

    const results = {
      sent: 0,
      failed: 0,
      skipped: alreadySentUserIds.size
    }

    const replyTo = process.env.REPLY_TO_EMAIL || process.env.SECRETARY_EMAIL

    // Build batch of emails for Resend batch API (max 100 per batch)
    const emailBatch = recipients.map(member => {
      const { subject, html } = getEventAnnouncementEmailContent({
        memberName: member.name,
        memberEmail: member.email,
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
          registrationDeadline: outing.registrationDeadline
        }
      }, overrides)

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
        // Use Resend batch API with permissive mode - allows partial success
        // If some emails fail (e.g., Yahoo bounces), others still get sent
        const response = await resend.batch.send(
          batch,
          { batchValidation: 'permissive' } as Record<string, unknown>
        )

        console.log(`Batch ${Math.floor(i / BATCH_SIZE) + 1} response:`, JSON.stringify(response, null, 2))

        // Check for complete batch failure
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
          console.log(`✓ Sent to ${member.email}`)
        }

        // Batch insert all successful logs at once (much faster than individual inserts)
        if (successfulMembers.length > 0) {
          try {
            await prisma.eventAnnouncementLog.createMany({
              data: successfulMembers,
              skipDuplicates: true
            })
            console.log(`Logged ${successfulMembers.length} successful sends to database`)
          } catch (logError) {
            console.error('Failed to log sends to database:', logError)
            // Emails were sent, just logging failed - don't change counts
          }
        }

        console.log(`Batch complete: ${batch.length} emails processed`)
      } catch (error) {
        console.error(`Batch send failed:`, error)
        results.failed += batch.length
      }
    }

    console.log(`Announcement complete: ${results.sent} sent, ${results.failed} failed, ${results.skipped} skipped`)

    return NextResponse.json({
      success: true,
      batchId,
      results
    })

  } catch (error) {
    console.error('Error sending announcement emails:', error)
    return NextResponse.json({ error: 'Failed to send announcement emails' }, { status: 500 })
  }
}
