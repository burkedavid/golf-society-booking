import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import crypto from 'crypto'

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex')
}

// GET - Validate invite token (public)
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const token = searchParams.get('token')

    if (!token) {
      return NextResponse.json({ valid: false, error: 'No token provided' }, { status: 400 })
    }

    const hashedToken = hashToken(token)

    const invite = await prisma.inviteToken.findUnique({
      where: { token: hashedToken }
    })

    if (!invite) {
      return NextResponse.json({ valid: false, error: 'Invalid invitation link' })
    }

    if (invite.status === 'used') {
      return NextResponse.json({ valid: false, error: 'This invitation has already been used' })
    }

    if (invite.status === 'revoked') {
      return NextResponse.json({ valid: false, error: 'This invitation has been revoked' })
    }

    if (invite.status === 'expired' || invite.expiresAt < new Date()) {
      // Auto-expire if needed
      if (invite.status === 'pending') {
        await prisma.inviteToken.update({
          where: { id: invite.id },
          data: { status: 'expired' }
        })
      }
      return NextResponse.json({ valid: false, error: 'This invitation has expired. Please contact the society for a new one.' })
    }

    return NextResponse.json({
      valid: true,
      email: invite.email,
      name: invite.name
    })

  } catch (error) {
    console.error('Error validating invite token:', error)
    return NextResponse.json({ valid: false, error: 'An error occurred' }, { status: 500 })
  }
}
