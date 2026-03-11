import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'

// DELETE - Revoke invite
export async function DELETE(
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

    if (invite.status !== 'pending') {
      return NextResponse.json(
        { error: 'Only pending invites can be revoked' },
        { status: 400 }
      )
    }

    await prisma.inviteToken.update({
      where: { id },
      data: { status: 'revoked' }
    })

    return NextResponse.json({ success: true })

  } catch (error) {
    console.error('Error revoking invite:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
