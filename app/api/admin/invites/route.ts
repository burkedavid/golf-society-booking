import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { z } from 'zod'
import crypto from 'crypto'
import { Resend } from 'resend'
import { getInviteEmailContent } from '@/lib/invite-email'

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex')
}

const inviteSchema = z.object({
  email: z.string().email('Invalid email address'),
  name: z.string().optional()
})

// POST - Send invite
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session || session.user.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const { email, name } = inviteSchema.parse(body)
    const normalizedEmail = email.toLowerCase()

    // Check if email already belongs to a member
    const existingUser = await prisma.user.findUnique({
      where: { email: normalizedEmail }
    })
    if (existingUser) {
      return NextResponse.json(
        { error: 'This email is already registered as a member' },
        { status: 409 }
      )
    }

    // Revoke any existing pending invites for this email
    await prisma.inviteToken.updateMany({
      where: { email: normalizedEmail, status: 'pending' },
      data: { status: 'revoked' }
    })

    // Generate token
    const plaintextToken = crypto.randomUUID()
    const hashedToken = hashToken(plaintextToken)
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) // 7 days

    // Store invite
    const invite = await prisma.inviteToken.create({
      data: {
        email: normalizedEmail,
        name: name || null,
        token: hashedToken,
        expiresAt,
        createdByAdminId: session.user.id
      }
    })

    // Send email
    const inviteUrl = `${process.env.NEXTAUTH_URL}/auth/join?token=${plaintextToken}`

    if (process.env.RESEND_API_KEY) {
      const resend = new Resend(process.env.RESEND_API_KEY)
      await resend.emails.send({
        from: 'Irish Golf Society Scotland <notifications@irishgolfsocietyscotland.com>',
        to: [normalizedEmail],
        replyTo: process.env.REPLY_TO_EMAIL || process.env.SECRETARY_EMAIL,
        subject: "You're Invited to Join Irish Golf Society Scotland",
        html: getInviteEmailContent({
          email: normalizedEmail,
          name,
          inviteUrl,
          expiresAt
        })
      })
    }

    return NextResponse.json({
      success: true,
      invite: {
        id: invite.id,
        email: invite.email,
        name: invite.name,
        status: invite.status,
        expiresAt: invite.expiresAt,
        createdAt: invite.createdAt,
        // Return the URL so admin can share via WhatsApp/SMS if email fails (e.g. Yahoo blocks Resend)
        inviteUrl,
      }
    }, { status: 201 })

  } catch (error) {
    console.error('Error creating invite:', error)
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: 'Validation failed', details: error.errors }, { status: 400 })
    }
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// GET - List all invites
export async function GET() {
  try {
    const session = await getServerSession(authOptions)
    if (!session || session.user.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Auto-expire pending invites that have passed their expiry
    await prisma.inviteToken.updateMany({
      where: {
        status: 'pending',
        expiresAt: { lt: new Date() }
      },
      data: { status: 'expired' }
    })

    const invites = await prisma.inviteToken.findMany({
      orderBy: { createdAt: 'desc' }
    })

    // Don't return the hashed token
    const safeInvites = invites.map(({ token, ...rest }) => rest)

    return NextResponse.json({ invites: safeInvites })

  } catch (error) {
    console.error('Error fetching invites:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
