import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { Resend } from 'resend'
import {
  getTeamPickedEmailContent,
  getTeamReserveEmailContent,
  type CaptainsPickEmailData
} from '@/lib/captains-pick-email'

const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null

// Sending a batch and writing the per-member log can exceed Vercel's default
// function timeout; a timeout after Resend accepted the batch leaves the admin
// seeing an error while the emails (and the dedup log) have already gone out.
export const maxDuration = 60

// Service account email to exclude from member emails
const SERVICE_ACCOUNT_EMAIL = process.env.REPLY_TO_EMAIL || 'igss1994@yahoo.co.uk'

const FROM = 'Irish Golf Society Scotland <notifications@irishgolfsocietyscotland.com>'

interface OutingForEmails {
  id: string
  name: string
  eventType: string
  date: Date
  time: string | null
  venue: string | null
  memberPrice: number | null
  mealOrderingEnabled: boolean
  registrationDeadline: Date | null
  teamAnnouncedAt: Date | null
}

async function loadOuting(outingId: string): Promise<OutingForEmails | null> {
  const outing = await prisma.outing.findUnique({
    where: { id: outingId },
    select: {
      id: true,
      name: true,
      eventType: true,
      date: true,
      time: true,
      venue: true,
      memberPrice: true,
      mealOrderingEnabled: true,
      registrationDeadline: true,
      teamAnnouncedAt: true
    }
  })
  if (!outing || outing.eventType !== 'captains_pick') return null
  return outing
}

function emailDataFor(memberName: string, outing: OutingForEmails): CaptainsPickEmailData {
  return {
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
  }
}

/**
 * GET - Preview the team announcement send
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
    const outing = await loadOuting(outingId)
    if (!outing) {
      return NextResponse.json({ error: 'Outing not found' }, { status: 404 })
    }

    const [interests, logs] = await Promise.all([
      prisma.outingInterest.findMany({
        where: { outingId, withdrawn: false },
        select: { userId: true, picked: true, user: { select: { email: true } } }
      }),
      prisma.outingTeamEmailLog.findMany({
        where: { outingId },
        select: { userId: true, emailType: true }
      })
    ])

    const pickedSent = new Set(logs.filter(l => l.emailType === 'team_picked').map(l => l.userId))
    const reserveSent = new Set(logs.filter(l => l.emailType === 'team_reserve').map(l => l.userId))

    const eligible = interests.filter(i => i.user.email !== SERVICE_ACCOUNT_EMAIL)
    const picked = eligible.filter(i => i.picked)
    const reserves = eligible.filter(i => !i.picked)

    const deadlinePassed = outing.registrationDeadline
      ? new Date() > new Date(outing.registrationDeadline)
      : true

    return NextResponse.json({
      outing: {
        id: outing.id,
        name: outing.name,
        teamAnnouncedAt: outing.teamAnnouncedAt,
        registrationDeadline: outing.registrationDeadline,
        deadlinePassed,
        priceMissing: outing.memberPrice == null
      },
      pickedCount: picked.length,
      reserveCount: reserves.length,
      alreadySentPicked: picked.filter(i => pickedSent.has(i.userId)).length,
      alreadySentReserve: reserves.filter(i => reserveSent.has(i.userId)).length,
      willReceivePicked: picked.filter(i => !pickedSent.has(i.userId)).length,
      willReceiveReserve: reserves.filter(i => !reserveSent.has(i.userId)).length,
      pickedEmailPreview: getTeamPickedEmailContent(emailDataFor('John Smith', outing)),
      reserveEmailPreview: getTeamReserveEmailContent(emailDataFor('John Smith', outing))
    })
  } catch (error) {
    console.error('Error previewing team announcement:', error)
    return NextResponse.json({ error: 'Failed to preview' }, { status: 500 })
  }
}

/**
 * POST - Send team announcement emails (picked + reserve)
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
      customMessage: body.customMessage as string | undefined
    }

    if (!resend) {
      return NextResponse.json({
        success: false,
        error: 'Email service not configured'
      }, { status: 500 })
    }

    const outing = await loadOuting(outingId)
    if (!outing) {
      return NextResponse.json({ error: 'Outing not found' }, { status: 404 })
    }

    // Announcing opens booking for picked members, and the picked email quotes
    // the price - so a real announce requires the price to be set. (Test sends
    // are allowed so the admin can still preview the templates.)
    if (!testEmail && outing.memberPrice == null) {
      return NextResponse.json(
        { error: 'Set the member price (Edit Outing) before announcing - picked members are asked to book and pay' },
        { status: 400 }
      )
    }

    const replyTo = process.env.REPLY_TO_EMAIL || process.env.SECRETARY_EMAIL

    // TEST MODE - send both templates to the test address, touch nothing
    if (testEmail) {
      try {
        const recipientName = session.user.name || 'Test User'
        const picked = getTeamPickedEmailContent(emailDataFor(recipientName, outing), overrides)
        const reserve = getTeamReserveEmailContent(emailDataFor(recipientName, outing), overrides)

        await resend.batch.send([
          {
            from: FROM,
            to: [testEmail],
            replyTo: replyTo ? [replyTo] : undefined,
            subject: `[TEST] ${picked.subject}`,
            html: picked.html
          },
          {
            from: FROM,
            to: [testEmail],
            replyTo: replyTo ? [replyTo] : undefined,
            subject: `[TEST] ${reserve.subject}`,
            html: reserve.html
          }
        ])

        console.log(`Test team announcement sent to ${testEmail} for ${outingId}`)
        return NextResponse.json({
          success: true,
          isTest: true,
          results: { sent: 2, failed: 0, skipped: 0 }
        })
      } catch (error) {
        console.error(`Failed to send test team announcement to ${testEmail}:`, error)
        return NextResponse.json({ success: false, error: 'Failed to send test email' }, { status: 500 })
      }
    }

    // NORMAL MODE
    const [interests, logs] = await Promise.all([
      prisma.outingInterest.findMany({
        where: { outingId, withdrawn: false },
        select: {
          userId: true,
          picked: true,
          user: { select: { id: true, name: true, email: true } }
        }
      }),
      prisma.outingTeamEmailLog.findMany({
        where: { outingId },
        select: { userId: true, emailType: true }
      })
    ])

    const pickedSent = new Set(logs.filter(l => l.emailType === 'team_picked').map(l => l.userId))
    const reserveSent = new Set(logs.filter(l => l.emailType === 'team_reserve').map(l => l.userId))

    const eligible = interests.filter(i => i.user.email && i.user.email !== SERVICE_ACCOUNT_EMAIL)

    type Recipient = { userId: string; email: string; subject: string; html: string; emailType: string }

    const recipients: Recipient[] = []
    for (const interest of eligible) {
      if (interest.picked && !pickedSent.has(interest.userId)) {
        const { subject, html } = getTeamPickedEmailContent(emailDataFor(interest.user.name, outing), overrides)
        recipients.push({ userId: interest.userId, email: interest.user.email, subject, html, emailType: 'team_picked' })
      } else if (!interest.picked && !reserveSent.has(interest.userId)) {
        const { subject, html } = getTeamReserveEmailContent(emailDataFor(interest.user.name, outing), overrides)
        recipients.push({ userId: interest.userId, email: interest.user.email, subject, html, emailType: 'team_reserve' })
      }
    }

    const batchId = `team-announce-${outingId}-${Date.now()}`
    const results = {
      sent: 0,
      failed: 0,
      skipped: pickedSent.size + reserveSent.size
    }
    let lastError: string | null = null

    // Send in batches of 100 (Resend limit)
    const BATCH_SIZE = 100
    for (let i = 0; i < recipients.length; i += BATCH_SIZE) {
      const batch = recipients.slice(i, i + BATCH_SIZE)

      try {
        // Note: resend 6.x batch validation is strict - one bad address rejects the
        // whole batch with `error` set and `data` null. Nothing is logged in that case
        // so a retry goes to everyone.
        const response = await resend.batch.send(
          batch.map(r => ({
            from: FROM,
            to: [r.email],
            replyTo: replyTo ? [replyTo] : undefined,
            subject: r.subject,
            html: r.html
          }))
        )

        console.log(`Team announce batch ${Math.floor(i / BATCH_SIZE) + 1} response:`, JSON.stringify(response, null, 2))

        if (response.error || !response.data) {
          console.error('Team announce batch completely failed:', response.error)
          results.failed += batch.length
          lastError = response.error?.message || 'Email service rejected the batch'
          continue
        }

        // Only count (and log as notified) what Resend actually accepted
        const acceptedCount = Array.isArray(response.data.data) ? response.data.data.length : batch.length
        const accepted = batch.slice(0, acceptedCount)
        results.sent += accepted.length
        results.failed += batch.length - accepted.length

        for (const r of accepted) {
          console.log(`✓ Sent ${r.emailType} to ${r.email}`)
        }

        try {
          await prisma.outingTeamEmailLog.createMany({
            data: accepted.map(r => ({
              outingId,
              userId: r.userId,
              emailType: r.emailType,
              sentByAdminId: session.user.id || '',
              batchId
            })),
            skipDuplicates: true
          })
        } catch (logError) {
          console.error('Failed to log team announce sends to database:', logError)
        }
      } catch (error) {
        console.error('Team announce batch send failed:', error)
        results.failed += batch.length
        lastError = error instanceof Error ? error.message : 'Email service unavailable'
      }
    }

    console.log(`Team announcement complete: ${results.sent} sent, ${results.failed} failed, ${results.skipped} skipped`)

    // Nothing went out and nothing had gone out before: do NOT mark the team as
    // announced, and tell the admin why so they can fix the cause and retry.
    if (results.sent === 0 && results.skipped === 0) {
      return NextResponse.json(
        { success: false, error: `No emails were sent: ${lastError || 'unknown error'}`, batchId, results },
        { status: 502 }
      )
    }

    // Mark the team as announced on the first real send - this opens booking
    // for picked members and locks interest registration
    if (!outing.teamAnnouncedAt) {
      await prisma.outing.update({
        where: { id: outingId },
        data: { teamAnnouncedAt: new Date() }
      })
    }

    return NextResponse.json({ success: true, batchId, results, ...(lastError ? { warning: lastError } : {}) })
  } catch (error) {
    console.error('Error sending team announcement:', error)
    return NextResponse.json({ error: 'Failed to send emails' }, { status: 500 })
  }
}

/**
 * DELETE - Reset team email logs (escape hatch, mirrors competition announce)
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
    const body = await request.json().catch(() => ({}))
    const emailType = body.type as string | undefined

    const where = emailType ? { outingId, emailType } : { outingId }
    const deleted = await prisma.outingTeamEmailLog.deleteMany({ where })

    console.log(`Reset team email ${emailType || 'all'} logs for ${outingId}: ${deleted.count} records deleted`)

    return NextResponse.json({ success: true, deletedCount: deleted.count })
  } catch (error) {
    console.error('Error resetting team email logs:', error)
    return NextResponse.json({ error: 'Failed to reset logs' }, { status: 500 })
  }
}
