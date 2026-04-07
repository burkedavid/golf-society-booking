import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { Resend } from 'resend'
import { getCompetitionAnnouncementEmailContent, getCompetitionReminderEmailContent, getCompetitionDrawEmailContent } from '@/lib/competition-announcement-email'

const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null

// Service account email to exclude from member emails
const SERVICE_ACCOUNT_EMAIL = process.env.REPLY_TO_EMAIL || 'igss1994@yahoo.co.uk'

/**
 * DELETE - Reset announcement/reminder logs for a competition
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

    const { id: competitionId } = await params
    const body = await request.json().catch(() => ({}))
    const emailType = body.type as string | undefined

    const where = emailType
      ? { competitionId, emailType }
      : { competitionId }

    const deleted = await prisma.competitionAnnouncementLog.deleteMany({ where })

    console.log(`Reset competition ${emailType || 'all'} logs for ${competitionId}: ${deleted.count} records deleted`)

    return NextResponse.json({
      success: true,
      deletedCount: deleted.count
    })
  } catch (error) {
    console.error('Error resetting competition announcement logs:', error)
    return NextResponse.json({ error: 'Failed to reset logs' }, { status: 500 })
  }
}

/**
 * GET - Preview announcement/reminder send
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

    const { id: competitionId } = await params
    const { searchParams } = new URL(request.url)
    const emailType = searchParams.get('type') || 'announcement'

    const competition = await prisma.competition.findUnique({
      where: { id: competitionId },
      select: {
        id: true,
        name: true,
        description: true,
        status: true,
        startDate: true,
        entryDeadline: true,
        maxEntries: true,
        drawGeneratedAt: true,
        entries: {
          where: { withdrawn: false },
          select: { userId: true }
        },
        matches: emailType === 'draw_made' ? {
          where: { roundNumber: 1 },
          select: { player1Id: true, player2Id: true }
        } : false
      }
    })

    if (!competition) {
      return NextResponse.json({ error: 'Competition not found' }, { status: 404 })
    }

    // Get already-sent list for this type
    const alreadySentLogs = await prisma.competitionAnnouncementLog.findMany({
      where: { competitionId, emailType },
      select: { userId: true }
    })
    const alreadySentUserIds = new Set(alreadySentLogs.map(log => log.userId))
    const alreadySentCount = alreadySentUserIds.size

    if (emailType === 'draw_made') {
      // For draw emails, count unique players in Round 1 matches
      if (!competition.drawGeneratedAt) {
        return NextResponse.json({ error: 'Draw has not been generated yet' }, { status: 400 })
      }

      const matches = competition.matches || []
      const playerIds = new Set<string>()
      for (const match of matches) {
        if (match.player1Id) playerIds.add(match.player1Id)
        if (match.player2Id) playerIds.add(match.player2Id)
      }

      // Only count players who are registered users (have an email)
      const registeredPlayers = await prisma.user.findMany({
        where: { id: { in: Array.from(playerIds) }, email: { not: SERVICE_ACCOUNT_EMAIL } },
        select: { id: true }
      })
      const registeredIds = new Set(registeredPlayers.map(p => p.id))

      const totalPlayers = registeredIds.size
      const willReceiveCount = Array.from(registeredIds).filter(id => !alreadySentUserIds.has(id)).length

      // Generate draw email preview
      const drawEmailPreview = getCompetitionDrawEmailContent({
        memberName: 'John Smith',
        memberEmail: 'preview@example.com',
        competition: { id: competition.id, name: competition.name, startDate: competition.startDate },
        opponent: { name: 'Sean Murphy', handicap: 18, profileImageUrl: null, phone: '+44 7700 900000', email: 'opponent@example.com' },
        isHome: true,
        roundDeadline: null
      })

      return NextResponse.json({
        competition: {
          id: competition.id,
          name: competition.name,
          status: competition.status,
          startDate: competition.startDate,
          entryDeadline: competition.entryDeadline
        },
        totalMembers: totalPlayers,
        alreadySentCount,
        willReceiveCount,
        currentEntries: competition.entries.length,
        enteredCount: competition.entries.length,
        emailPreview: drawEmailPreview
      })
    }

    // Announcement / Reminder flow
    const allMembers = await prisma.user.findMany({
      where: { email: { not: SERVICE_ACCOUNT_EMAIL } },
      select: { id: true, name: true, email: true }
    })

    const totalMembers = allMembers.length

    // For reminders, exclude members who have already entered
    const enteredUserIds = new Set(competition.entries.map(e => e.userId).filter(Boolean))
    let willReceiveCount: number

    if (emailType === 'reminder') {
      willReceiveCount = allMembers.filter(
        m => !alreadySentUserIds.has(m.id) && !enteredUserIds.has(m.id)
      ).length
    } else {
      willReceiveCount = totalMembers - alreadySentCount
    }

    // Generate email preview based on type
    const getPreviewContent = emailType === 'reminder'
      ? getCompetitionReminderEmailContent
      : getCompetitionAnnouncementEmailContent

    const emailPreview = getPreviewContent({
      memberName: 'John Smith',
      memberEmail: 'preview@example.com',
      competition: {
        name: competition.name,
        description: competition.description || null,
        startDate: competition.startDate,
        entryDeadline: competition.entryDeadline,
        maxEntries: competition.maxEntries,
        currentEntries: competition.entries.length
      }
    })

    return NextResponse.json({
      competition: {
        id: competition.id,
        name: competition.name,
        status: competition.status,
        startDate: competition.startDate,
        entryDeadline: competition.entryDeadline
      },
      totalMembers,
      alreadySentCount,
      willReceiveCount,
      currentEntries: competition.entries.length,
      enteredCount: enteredUserIds.size,
      emailPreview
    })
  } catch (error) {
    console.error('Error previewing competition announcement:', error)
    return NextResponse.json({ error: 'Failed to preview' }, { status: 500 })
  }
}

/**
 * POST - Send announcement or reminder emails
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

    const { id: competitionId } = await params
    const body = await request.json().catch(() => ({}))
    const emailType = (body.type as string) || 'announcement'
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

    const competition = await prisma.competition.findUnique({
      where: { id: competitionId },
      select: {
        id: true,
        name: true,
        description: true,
        startDate: true,
        entryDeadline: true,
        maxEntries: true,
        status: true,
        drawGeneratedAt: true,
        entries: {
          where: { withdrawn: false },
          select: {
            id: true,
            userId: true,
            placeholderName: true,
            placeholderHandicap: true,
            user: {
              select: {
                id: true,
                name: true,
                email: true,
                phone: true,
                handicap: true,
                profileImageUrl: true
              }
            }
          }
        },
        matches: {
          where: { roundNumber: 1 },
          orderBy: { matchNumber: 'asc' },
          select: {
            id: true,
            player1Id: true,
            player2Id: true,
            roundDeadline: true
          }
        }
      }
    })

    if (!competition) {
      return NextResponse.json({ error: 'Competition not found' }, { status: 404 })
    }

    const currentEntries = competition.entries.length
    const replyTo = process.env.REPLY_TO_EMAIL || process.env.SECRETARY_EMAIL

    // DRAW MADE EMAIL
    if (emailType === 'draw_made') {
      if (!competition.drawGeneratedAt) {
        return NextResponse.json({ error: 'Draw has not been generated yet' }, { status: 400 })
      }

      // Build player map from entries (same pattern as matchplay route)
      const playerMap = new Map<string, {
        id: string
        name: string
        email: string | null
        phone: string | null
        handicap: number | null
        profileImageUrl: string | null
        isPlaceholder: boolean
      }>()

      for (const entry of competition.entries) {
        if (entry.userId && entry.user) {
          playerMap.set(entry.userId, {
            id: entry.userId,
            name: entry.user.name,
            email: entry.user.email,
            phone: entry.user.phone,
            handicap: entry.user.handicap,
            profileImageUrl: entry.user.profileImageUrl,
            isPlaceholder: false
          })
        } else if (entry.placeholderName) {
          playerMap.set(entry.id, {
            id: entry.id,
            name: entry.placeholderName,
            email: null,
            phone: null,
            handicap: entry.placeholderHandicap,
            profileImageUrl: null,
            isPlaceholder: true
          })
        }
      }

      // Get already-sent list
      const alreadySentLogs = await prisma.competitionAnnouncementLog.findMany({
        where: { competitionId, emailType: 'draw_made' },
        select: { userId: true }
      })
      const alreadySentUserIds = new Set(alreadySentLogs.map(log => log.userId))

      // Build personalised emails from Round 1 matches
      type DrawEmail = {
        playerId: string
        playerEmail: string
        playerName: string
        from: string
        to: string[]
        replyTo?: string[]
        subject: string
        html: string
      }

      const drawEmails: DrawEmail[] = []

      for (const match of competition.matches) {
        const player1 = match.player1Id ? playerMap.get(match.player1Id) : null
        const player2 = match.player2Id ? playerMap.get(match.player2Id) : null

        // Send to player1 if registered and not already sent
        if (player1 && !player1.isPlaceholder && player1.email && !alreadySentUserIds.has(player1.id)) {
          // For test mode, we still build the email but filter later
          const opponent = player2 ? {
            name: player2.name,
            handicap: player2.handicap,
            profileImageUrl: player2.profileImageUrl,
            phone: player2.phone,
            email: player2.email
          } : null

          const { subject, html } = getCompetitionDrawEmailContent({
            memberName: player1.name,
            memberEmail: player1.email,
            competition: { id: competition.id, name: competition.name, startDate: competition.startDate },
            opponent,
            isHome: true,
            roundDeadline: match.roundDeadline
          }, overrides)

          drawEmails.push({
            playerId: player1.id,
            playerEmail: player1.email,
            playerName: player1.name,
            from: 'Irish Golf Society Scotland <notifications@irishgolfsocietyscotland.com>',
            to: [player1.email],
            replyTo: replyTo ? [replyTo] : undefined,
            subject,
            html
          })
        }

        // Send to player2 if registered and not already sent
        if (player2 && !player2.isPlaceholder && player2.email && !alreadySentUserIds.has(player2.id)) {
          const opponent = player1 ? {
            name: player1.name,
            handicap: player1.handicap,
            profileImageUrl: player1.profileImageUrl,
            phone: player1.phone,
            email: player1.email
          } : null

          const { subject, html } = getCompetitionDrawEmailContent({
            memberName: player2.name,
            memberEmail: player2.email,
            competition: { id: competition.id, name: competition.name, startDate: competition.startDate },
            opponent,
            isHome: false,
            roundDeadline: match.roundDeadline
          }, overrides)

          drawEmails.push({
            playerId: player2.id,
            playerEmail: player2.email,
            playerName: player2.name,
            from: 'Irish Golf Society Scotland <notifications@irishgolfsocietyscotland.com>',
            to: [player2.email],
            replyTo: replyTo ? [replyTo] : undefined,
            subject,
            html
          })
        }
      }

      // TEST MODE for draw
      if (testEmail) {
        // Send the first draw email to the test address
        const sampleEmail = drawEmails[0]
        if (!sampleEmail) {
          return NextResponse.json({ error: 'No draw emails to preview' }, { status: 400 })
        }

        try {
          await resend.emails.send({
            from: sampleEmail.from,
            to: [testEmail],
            replyTo: sampleEmail.replyTo,
            subject: `[TEST] ${sampleEmail.subject}`,
            html: sampleEmail.html
          })

          console.log(`Test draw email sent to ${testEmail} for ${competitionId}`)
          return NextResponse.json({
            success: true,
            isTest: true,
            results: { sent: 1, failed: 0, skipped: 0 }
          })
        } catch (error) {
          console.error(`Failed to send test draw email to ${testEmail}:`, error)
          return NextResponse.json({ success: false, error: 'Failed to send test email' }, { status: 500 })
        }
      }

      // NORMAL MODE for draw - send personalised emails
      const batchId = `comp-draw_made-${competitionId}-${Date.now()}`
      const results = { sent: 0, failed: 0, skipped: alreadySentUserIds.size }

      const BATCH_SIZE = 100
      for (let i = 0; i < drawEmails.length; i += BATCH_SIZE) {
        const batch = drawEmails.slice(i, i + BATCH_SIZE)

        try {
          const response = await resend.batch.send(
            batch.map(e => ({ from: e.from, to: e.to, replyTo: e.replyTo, subject: e.subject, html: e.html })),
            { batchValidation: 'permissive' } as Record<string, unknown>
          )

          console.log(`Draw batch ${Math.floor(i / BATCH_SIZE) + 1} response:`, JSON.stringify(response, null, 2))

          if (response.error && !response.data) {
            console.error('Draw batch completely failed:', response.error)
            results.failed += batch.length
            continue
          }

          results.sent += batch.length

          for (const email of batch) {
            console.log(`\u2713 Sent draw email to ${email.playerEmail}`)
          }

          // Log to database
          try {
            await prisma.competitionAnnouncementLog.createMany({
              data: batch.map(e => ({
                competitionId,
                userId: e.playerId,
                emailType: 'draw_made',
                sentByAdminId: session.user.id || '',
                batchId
              })),
              skipDuplicates: true
            })
          } catch (logError) {
            console.error('Failed to log draw sends to database:', logError)
          }
        } catch (error) {
          console.error('Draw batch send failed:', error)
          results.failed += batch.length
        }
      }

      console.log(`Competition draw emails complete: ${results.sent} sent, ${results.failed} failed, ${results.skipped} skipped`)
      return NextResponse.json({ success: true, batchId, results })
    }

    // ANNOUNCEMENT / REMINDER EMAIL
    const getEmailContent = emailType === 'reminder'
      ? getCompetitionReminderEmailContent
      : getCompetitionAnnouncementEmailContent

    // TEST MODE
    if (testEmail) {
      const testMember = await prisma.user.findFirst({
        where: { email: testEmail },
        select: { id: true, name: true, email: true }
      })

      const recipientName = testMember?.name || session.user.name || 'Test User'

      try {
        const { subject, html } = getEmailContent({
          memberName: recipientName,
          memberEmail: testEmail,
          competition: {
            name: competition.name,
            description: competition.description,
            startDate: competition.startDate,
            entryDeadline: competition.entryDeadline,
            maxEntries: competition.maxEntries,
            currentEntries
          }
        }, overrides)

        await resend.emails.send({
          from: 'Irish Golf Society Scotland <notifications@irishgolfsocietyscotland.com>',
          to: [testEmail],
          replyTo: replyTo ? [replyTo] : undefined,
          subject: `[TEST] ${subject}`,
          html
        })

        console.log(`Test competition ${emailType} sent to ${testEmail} for ${competitionId}`)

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

    // NORMAL MODE
    const batchId = `comp-${emailType}-${competitionId}-${Date.now()}`

    const allMembers = await prisma.user.findMany({
      where: { email: { not: SERVICE_ACCOUNT_EMAIL } },
      select: { id: true, name: true, email: true }
    })

    // Get already-sent list
    const alreadySentLogs = await prisma.competitionAnnouncementLog.findMany({
      where: { competitionId, emailType },
      select: { userId: true }
    })
    const alreadySentUserIds = new Set(alreadySentLogs.map(log => log.userId))

    // For reminders, also exclude members who have already entered
    const enteredUserIds = new Set(competition.entries.map(e => e.userId).filter(Boolean))

    const recipients = allMembers.filter(m => {
      if (alreadySentUserIds.has(m.id)) return false
      if (emailType === 'reminder' && enteredUserIds.has(m.id)) return false
      return true
    })

    const results = {
      sent: 0,
      failed: 0,
      skipped: alreadySentUserIds.size
    }

    const emailBatch = recipients.map(member => {
      const { subject, html } = getEmailContent({
        memberName: member.name,
        memberEmail: member.email,
        competition: {
          name: competition.name,
          description: competition.description,
          startDate: competition.startDate,
          entryDeadline: competition.entryDeadline,
          maxEntries: competition.maxEntries,
          currentEntries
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
        const response = await resend.batch.send(
          batch,
          { batchValidation: 'permissive' } as Record<string, unknown>
        )

        console.log(`Batch ${Math.floor(i / BATCH_SIZE) + 1} response:`, JSON.stringify(response, null, 2))

        if (response.error && !response.data) {
          console.error('Batch completely failed:', response.error)
          results.failed += batch.length
          continue
        }

        const successfulMembers = batchRecipients.map(member => ({
          competitionId,
          userId: member.id,
          emailType,
          sentByAdminId: session.user.id || '',
          batchId
        }))
        results.sent += batchRecipients.length

        for (const member of batchRecipients) {
          console.log(`\u2713 Sent ${emailType} to ${member.email}`)
        }

        if (successfulMembers.length > 0) {
          try {
            await prisma.competitionAnnouncementLog.createMany({
              data: successfulMembers,
              skipDuplicates: true
            })
            console.log(`Logged ${successfulMembers.length} successful sends to database`)
          } catch (logError) {
            console.error('Failed to log sends to database:', logError)
          }
        }
      } catch (error) {
        console.error(`Batch send failed:`, error)
        results.failed += batch.length
      }
    }

    console.log(`Competition ${emailType} complete: ${results.sent} sent, ${results.failed} failed, ${results.skipped} skipped`)

    return NextResponse.json({
      success: true,
      batchId,
      results
    })
  } catch (error) {
    console.error('Error sending competition emails:', error)
    return NextResponse.json({ error: 'Failed to send emails' }, { status: 500 })
  }
}
