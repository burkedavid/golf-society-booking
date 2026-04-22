import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import crypto from 'crypto'
import { Resend } from 'resend'
import { getInviteEmailContent } from '@/lib/invite-email'

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex')
}

// POST - Resend invite with new token
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session || session.user.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id } = await params

    const invite = await prisma.inviteToken.findUnique({ where: { id } })
    if (!invite) {
      return NextResponse.json({ error: 'Invite not found' }, { status: 404 })
    }

    if (invite.status !== 'pending' && invite.status !== 'expired') {
      return NextResponse.json(
        { error: 'Only pending or expired invites can be resent' },
        { status: 400 }
      )
    }

    // Generate new token and expiry
    const plaintextToken = crypto.randomUUID()
    const hashedToken = hashToken(plaintextToken)
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) // 7 days

    await prisma.inviteToken.update({
      where: { id },
      data: {
        token: hashedToken,
        expiresAt,
        status: 'pending',
        resentAt: new Date(),
        resentCount: { increment: 1 }
      }
    })

    // Send email
    const inviteUrl = `${process.env.NEXTAUTH_URL}/auth/join?token=${plaintextToken}`

    if (process.env.RESEND_API_KEY) {
      const resend = new Resend(process.env.RESEND_API_KEY)
      await resend.emails.send({
        from: 'Irish Golf Society Scotland <notifications@irishgolfsocietyscotland.com>',
        to: [invite.email],
        replyTo: process.env.REPLY_TO_EMAIL || process.env.SECRETARY_EMAIL,
        subject: "You're Invited to Join Irish Golf Society Scotland",
        html: getInviteEmailContent({
          email: invite.email,
          name: invite.name,
          inviteUrl,
          expiresAt
        })
      })
    }

    // Return inviteUrl so admin can share via WhatsApp/SMS if email fails
    return NextResponse.json({ success: true, inviteUrl })

  } catch (error) {
    console.error('Error resending invite:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
