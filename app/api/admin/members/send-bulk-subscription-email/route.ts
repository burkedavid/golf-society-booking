import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { Resend } from 'resend'
import { z } from 'zod'
import { getSubscriptionEmailContent, type SubscriptionEmailType } from '@/lib/subscription-emails'

const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null

const sendBulkEmailSchema = z.object({
  emailType: z.enum(['welcome', 'reminder', 'final']),
  skipAlreadySent: z.boolean().default(true),
  testEmail: z.string().email().optional(),
  customSubject: z.string().optional(),
  customMessage: z.string().optional()
})

/**
 * GET - Preview bulk email send
 * Returns count of recipients and any warnings about duplicates
 */
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user || session.user.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const searchParams = request.nextUrl.searchParams
    const emailType = searchParams.get('emailType') as SubscriptionEmailType
    const skipAlreadySent = searchParams.get('skipAlreadySent') !== 'false'

    if (!emailType || !['welcome', 'reminder', 'final'].includes(emailType)) {
      return NextResponse.json({ error: 'Invalid email type' }, { status: 400 })
    }

    const currentYear = new Date().getFullYear()

    // Get all unpaid members
    const unpaidMembers = await prisma.user.findMany({
      where: {
        role: 'member',
        subscriptionPaid: false
      },
      select: { id: true }
    })

    const totalUnpaid = unpaidMembers.length

    // Check how many have already received this email type this year
    const alreadySentLogs = await prisma.subscriptionEmailLog.findMany({
      where: {
        emailType,
        subscriptionYear: currentYear,
        userId: { in: unpaidMembers.map(m => m.id) }
      },
      select: { userId: true }
    })

    const alreadySentUserIds = new Set(alreadySentLogs.map(log => log.userId))
    const alreadySentCount = alreadySentUserIds.size

    // Calculate who will receive the email
    const willReceiveCount = skipAlreadySent
      ? totalUnpaid - alreadySentCount
      : totalUnpaid

    // Generate initial email preview
    const emailPreview = getSubscriptionEmailContent(
      emailType,
      { name: 'John Smith', email: 'preview@example.com', subscriptionReference: 'SMITH-SUB-2026' }
    )

    return NextResponse.json({
      currentYear,
      emailType,
      totalUnpaid,
      alreadySentCount,
      willReceiveCount,
      skipAlreadySent,
      emailPreview
    })

  } catch (error) {
    console.error('Error previewing bulk email:', error)
    return NextResponse.json({ error: 'Failed to preview bulk email' }, { status: 500 })
  }
}

/**
 * POST - Send bulk subscription emails
 * Sends emails to all unpaid members, with optional skip for already sent
 */
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user || session.user.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const { emailType, skipAlreadySent, testEmail, customSubject, customMessage } = sendBulkEmailSchema.parse(body)
    const overrides = {
      customSubject: customSubject || undefined,
      customMessage: customMessage || undefined,
    }

    if (!resend) {
      console.log('⚠️ Resend not configured - emails not sent')
      return NextResponse.json({
        success: false,
        error: 'Email service not configured'
      }, { status: 500 })
    }

    const replyTo = process.env.REPLY_TO_EMAIL || process.env.SECRETARY_EMAIL

    // Test mode — send a single sample email, no logging
    if (testEmail) {
      const sampleMember = { id: 'test', name: 'Test Member', email: testEmail, subscriptionReference: 'TEST-REF-2026' }
      const { subject, html } = getSubscriptionEmailContent(emailType, sampleMember, overrides)

      await resend.emails.send({
        from: 'Irish Golf Society Scotland <notifications@irishgolfsocietyscotland.com>',
        to: [testEmail],
        replyTo: replyTo ? [replyTo] : undefined,
        subject: `[TEST] ${subject}`,
        html
      })

      console.log(`🧪 Test ${emailType} email sent to ${testEmail}`)
      return NextResponse.json({
        success: true,
        isTest: true,
        results: { sent: 1, failed: 0, skipped: 0 }
      })
    }

    const currentYear = new Date().getFullYear()
    const batchId = `bulk-${emailType}-${Date.now()}`

    // Get all unpaid members
    const unpaidMembers = await prisma.user.findMany({
      where: {
        role: 'member',
        subscriptionPaid: false
      },
      select: {
        id: true,
        name: true,
        email: true,
        subscriptionReference: true
      }
    })

    // Get already sent list if skipping
    let alreadySentUserIds = new Set<string>()
    if (skipAlreadySent) {
      const alreadySentLogs = await prisma.subscriptionEmailLog.findMany({
        where: {
          emailType,
          subscriptionYear: currentYear,
          userId: { in: unpaidMembers.map(m => m.id) }
        },
        select: { userId: true }
      })
      alreadySentUserIds = new Set(alreadySentLogs.map(log => log.userId))
    }

    // Filter recipients
    const recipients = skipAlreadySent
      ? unpaidMembers.filter(m => !alreadySentUserIds.has(m.id))
      : unpaidMembers

    const results = {
      sent: 0,
      failed: 0,
      skipped: alreadySentUserIds.size
    }

    // Send emails with rate limiting (100ms between sends)
    for (const member of recipients) {
      try {
        const { subject, html } = getSubscriptionEmailContent(emailType, member, overrides)

        await resend.emails.send({
          from: 'Irish Golf Society Scotland <notifications@irishgolfsocietyscotland.com>',
          to: [member.email],
          replyTo: replyTo ? [replyTo] : undefined,
          subject,
          html
        })

        // Log the sent email
        await prisma.subscriptionEmailLog.create({
          data: {
            userId: member.id,
            emailType,
            subscriptionYear: currentYear,
            sentByAdminId: session.user.id,
            batchId
          }
        })

        results.sent++
        console.log(`✉️ Sent ${emailType} email to ${member.email}`)

        // Rate limiting - 100ms delay between sends
        await new Promise(resolve => setTimeout(resolve, 100))

      } catch (error) {
        results.failed++
        console.error(`❌ Failed to send to ${member.email}:`, error)
      }
    }

    console.log(`📬 Bulk email complete: ${results.sent} sent, ${results.failed} failed, ${results.skipped} skipped`)

    return NextResponse.json({
      success: true,
      batchId,
      results
    })

  } catch (error) {
    console.error('Error sending bulk emails:', error)

    if (error instanceof z.ZodError) {
      return NextResponse.json({
        error: 'Invalid request',
        details: error.errors
      }, { status: 400 })
    }

    return NextResponse.json({ error: 'Failed to send bulk emails' }, { status: 500 })
  }
}
