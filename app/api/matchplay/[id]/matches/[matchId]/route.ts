import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { z } from 'zod'
import { Resend } from 'resend'
import { getChampionAnnouncementEmailContent, getMatchReadyEmailContent } from '@/lib/competition-announcement-email'

const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null
const SERVICE_ACCOUNT_EMAIL = process.env.REPLY_TO_EMAIL || 'igss1994@yahoo.co.uk'

const reportResultSchema = z.object({
  winnerId: z.string(),
  resultNotes: z.string().optional()
})

// PUT - Report match result
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; matchId: string }> }
) {
  try {
    const session = await getServerSession(authOptions)

    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id, matchId } = await params
    const userId = session.user.id
    const isAdmin = session.user.role === 'admin'

    const body = await request.json()
    const { winnerId, resultNotes } = reportResultSchema.parse(body)

    // Get match with competition
    const match = await prisma.match.findUnique({
      where: { id: matchId },
      include: {
        competition: true
      }
    })

    if (!match || match.competitionId !== id) {
      return NextResponse.json({ error: 'Match not found' }, { status: 404 })
    }

    // Check user is a participant (unless admin)
    if (!isAdmin && match.player1Id !== userId && match.player2Id !== userId) {
      return NextResponse.json(
        { error: 'You are not a participant in this match' },
        { status: 403 }
      )
    }

    // Check match is ready to be played
    if (match.status !== 'ready' && match.status !== 'in_progress') {
      return NextResponse.json(
        { error: 'Match is not ready to be played' },
        { status: 400 }
      )
    }

    // Validate winner is one of the players
    if (winnerId !== match.player1Id && winnerId !== match.player2Id) {
      return NextResponse.json(
        { error: 'Winner must be one of the match participants' },
        { status: 400 }
      )
    }

    // Update match and advance winner in transaction
    const result = await prisma.$transaction(async (tx: any) => {
      // Update match
      const updatedMatch = await tx.match.update({
        where: { id: matchId },
        data: {
          winnerId,
          resultNotes: resultNotes || null,
          status: 'completed',
          completedAt: new Date(),
          reportedBy: userId,
          reportedAt: new Date(),
          adminVerified: isAdmin
        }
      })

      // Calculate total rounds
      const maxRound = await tx.match.aggregate({
        where: { competitionId: id },
        _max: { roundNumber: true }
      })
      const totalRounds = maxRound._max.roundNumber || 1

      let matchBecameReady: { matchId: string; roundNumber: number; player1Id: string; player2Id: string; deadline: Date | null } | null = null

      // Advance winner to next round if not final
      if (match.roundNumber < totalRounds) {
        const nextRound = match.roundNumber + 1
        const isOddMatch = match.matchNumber % 2 === 1
        const nextMatchNumber = Math.ceil(match.matchNumber / 2)

        const nextMatch = await tx.match.findUnique({
          where: {
            competitionId_roundNumber_matchNumber: {
              competitionId: id,
              roundNumber: nextRound,
              matchNumber: nextMatchNumber
            }
          }
        })

        if (nextMatch) {
          const updateData = isOddMatch
            ? { player1Id: winnerId }
            : { player2Id: winnerId }

          const updated = await tx.match.update({
            where: { id: nextMatch.id },
            data: updateData
          })

          // If both players set, mark as ready
          if (updated.player1Id && updated.player2Id) {
            await tx.match.update({
              where: { id: nextMatch.id },
              data: { status: 'ready' }
            })
            matchBecameReady = {
              matchId: nextMatch.id,
              roundNumber: nextRound,
              player1Id: updated.player1Id,
              player2Id: updated.player2Id,
              deadline: nextMatch.deadline
            }
          }
        }
      } else {
        // This was the final - update competition status
        await tx.competition.update({
          where: { id },
          data: { status: 'completed' }
        })
      }

      // Update to in_progress as soon as first result is entered (but not if we just completed)
      if (match.competition.status === 'draw_made' && match.roundNumber < totalRounds) {
        await tx.competition.update({
          where: { id },
          data: { status: 'in_progress' }
        })
      }

      return { updatedMatch, matchBecameReady }
    })

    const { updatedMatch: resultMatch, matchBecameReady } = result

    // Send match-ready email if a next-round match just became ready
    if (matchBecameReady && resend) {
      (async () => {
        try {
          const [player1, player2, comp] = await Promise.all([
            prisma.user.findUnique({
              where: { id: matchBecameReady.player1Id },
              select: { name: true, email: true, handicapIndex: true, profileImageUrl: true, phone: true }
            }),
            prisma.user.findUnique({
              where: { id: matchBecameReady.player2Id },
              select: { name: true, email: true, handicapIndex: true, profileImageUrl: true, phone: true }
            }),
            prisma.competition.findUnique({ where: { id }, select: { id: true, name: true } })
          ])

          if (!player1 || !player2 || !comp) return

          const replyTo = process.env.REPLY_TO_EMAIL || process.env.SECRETARY_EMAIL

          // Email to player1 about player2
          const email1 = getMatchReadyEmailContent({
            memberName: player1.name,
            memberEmail: player1.email,
            competition: { id: comp.id, name: comp.name },
            roundNumber: matchBecameReady.roundNumber,
            opponent: {
              name: player2.name,
              handicap: player2.handicapIndex,
              profileImageUrl: player2.profileImageUrl,
              phone: player2.phone,
              email: player2.email
            },
            roundDeadline: matchBecameReady.deadline
          })

          // Email to player2 about player1
          const email2 = getMatchReadyEmailContent({
            memberName: player2.name,
            memberEmail: player2.email,
            competition: { id: comp.id, name: comp.name },
            roundNumber: matchBecameReady.roundNumber,
            opponent: {
              name: player1.name,
              handicap: player1.handicapIndex,
              profileImageUrl: player1.profileImageUrl,
              phone: player1.phone,
              email: player1.email
            },
            roundDeadline: matchBecameReady.deadline
          })

          await resend.batch.send([
            {
              from: 'Irish Golf Society Scotland <notifications@irishgolfsocietyscotland.com>',
              to: [player1.email],
              replyTo: replyTo ? [replyTo] : undefined,
              subject: email1.subject,
              html: email1.html
            },
            {
              from: 'Irish Golf Society Scotland <notifications@irishgolfsocietyscotland.com>',
              to: [player2.email],
              replyTo: replyTo ? [replyTo] : undefined,
              subject: email2.subject,
              html: email2.html
            }
          ], { batchValidation: 'permissive' } as Record<string, unknown>)

          console.log(`Match ready email sent to ${player1.name} and ${player2.name} for ${comp.name} Round ${matchBecameReady.roundNumber}`)
        } catch (emailError) {
          console.error('Failed to send match ready emails:', emailError)
        }
      })()
    }

    // Send champion email if this was the final
    const maxRound = await prisma.match.aggregate({
      where: { competitionId: id },
      _max: { roundNumber: true }
    })
    const totalRounds = maxRound._max.roundNumber || 1

    if (match.roundNumber === totalRounds && resend) {
      // Fire and forget - don't block the response
      (async () => {
        try {
          const loserId = winnerId === match.player1Id ? match.player2Id : match.player1Id

          const [winner, runnerUp, competition] = await Promise.all([
            prisma.user.findUnique({ where: { id: winnerId }, select: { name: true } }),
            loserId ? prisma.user.findUnique({ where: { id: loserId }, select: { name: true } }) : null,
            prisma.competition.findUnique({ where: { id }, select: { id: true, name: true } })
          ])

          if (!winner || !competition) return

          const winnerName = winner.name
          const runnerUpName = runnerUp?.name || 'Unknown'

          const allMembers = await prisma.user.findMany({
            where: { email: { not: SERVICE_ACCOUNT_EMAIL } },
            select: { id: true, name: true, email: true }
          })

          const replyTo = process.env.REPLY_TO_EMAIL || process.env.SECRETARY_EMAIL

          const emailBatch = allMembers.map(member => {
            const { subject, html } = getChampionAnnouncementEmailContent({
              memberName: member.name,
              competition: { id: competition.id, name: competition.name },
              winnerName,
              runnerUpName
            })
            return {
              from: 'Irish Golf Society Scotland <notifications@irishgolfsocietyscotland.com>',
              to: [member.email],
              replyTo: replyTo ? [replyTo] : undefined,
              subject,
              html
            }
          })

          const BATCH_SIZE = 100
          for (let i = 0; i < emailBatch.length; i += BATCH_SIZE) {
            const batch = emailBatch.slice(i, i + BATCH_SIZE)
            await resend.batch.send(batch, { batchValidation: 'permissive' } as Record<string, unknown>)
          }

          console.log(`Champion email sent to ${allMembers.length} members for ${competition.name}: ${winnerName} wins!`)
        } catch (emailError) {
          console.error('Failed to send champion emails:', emailError)
        }
      })()
    }

    return NextResponse.json({
      success: true,
      match: resultMatch
    })

  } catch (error) {
    console.error('Error reporting match result:', error)

    if (error instanceof z.ZodError) {
      return NextResponse.json({
        error: 'Validation failed',
        details: error.errors
      }, { status: 400 })
    }

    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
