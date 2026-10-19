import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { del } from '@vercel/blob'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { updateFutureBookingHandicaps } from '@/lib/handicap'
import { recalculateScoresForMember } from '@/lib/score-recalc'
import { generateSubscriptionReference } from '@/lib/subscription'
import bcrypt from 'bcryptjs'
import crypto from 'crypto'

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const session = await getServerSession(authOptions)

    if (!session?.user || session.user.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const { name, email, phone, handicap, homeGolfClub, placeOfBirth, membershipType } = body

    // Validate required fields
    if (!name || !email || handicap === undefined) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 })
    }

    // Validate handicap range
    if (handicap < 0 || handicap > 54) {
      return NextResponse.json({ error: 'Handicap must be between 0 and 54' }, { status: 400 })
    }

    // Check if email is already taken by another user
    const existingUser = await prisma.user.findFirst({
      where: {
        email,
        id: { not: id }
      }
    })

    if (existingUser) {
      return NextResponse.json({ error: 'Email address is already in use' }, { status: 400 })
    }

    // Get current member data to check if name changed
    const currentMember = await prisma.user.findUnique({
      where: { id },
      select: { name: true, memberNumber: true, subscriptionYear: true }
    })

    if (!currentMember) {
      return NextResponse.json({ error: 'Member not found' }, { status: 404 })
    }

    // Regenerate subscription reference if name changed
    const nameChanged = currentMember.name !== name
    const newReference = nameChanged
      ? generateSubscriptionReference(name, currentMember.memberNumber, currentMember.subscriptionYear)
      : undefined

    // Update the member (handicap cuts are now managed via /api/admin/members/[id]/handicap-cuts)
    const updatedMember = await prisma.user.update({
      where: { id },
      data: {
        name,
        email,
        phone: phone || null,
        handicap: parseFloat(handicap),
        homeGolfClub: homeGolfClub || null,
        placeOfBirth: placeOfBirth || null,
        ...(membershipType && { membershipType }), // 'full' or 'associate'
        ...(newReference && { subscriptionReference: newReference })
      }
    })

    // Update handicap on future bookings AND recalculate in-progress scorecards
    await updateFutureBookingHandicaps(id, parseFloat(handicap))
    try {
      await recalculateScoresForMember(id)
    } catch (recalcError) {
      console.error('Admin handicap recalculation failed (non-blocking):', recalcError)
    }

    return NextResponse.json({
      success: true,
      member: {
        id: updatedMember.id,
        name: updatedMember.name,
        email: updatedMember.email,
        phone: updatedMember.phone,
        handicap: updatedMember.handicap,
        memberNumber: updatedMember.memberNumber,
        subscriptionReference: updatedMember.subscriptionReference
      },
      referenceUpdated: nameChanged
    })

  } catch (error) {
    console.error('Error updating member:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const session = await getServerSession(authOptions)

    if (!session?.user || session.user.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const { action } = body

    if (action === 'reset-password') {
      // Fetch user info first to get email for notification
      const user = await prisma.user.findUnique({
        where: { id },
        select: { name: true, email: true, memberNumber: true, role: true }
      })

      if (!user) {
        return NextResponse.json({ error: 'User not found' }, { status: 404 })
      }

      // Security: Prevent resetting admin passwords
      if (user.role === 'admin') {
        return NextResponse.json(
          { error: 'Cannot reset password for admin accounts. Admins must change their own password via Profile.' },
          { status: 403 }
        )
      }

      // Generate a secure temporary password
      const tempPassword = crypto.randomBytes(6).toString('hex') // 12 character hex string
      const hashedPassword = await bcrypt.hash(tempPassword, 12)

      // Update the user's password
      await prisma.user.update({
        where: { id },
        data: {
          passwordHash: hashedPassword
        }
      })

      // Log to server console as backup
      console.log('🔐 ============================================')
      console.log(`   PASSWORD RESET FOR: ${user.name} (${user.email})`)
      console.log(`   Member Number: ${user.memberNumber}`)
      console.log(`   Temporary Password: ${tempPassword}`)
      console.log('   ⚠️  Provide this password to the user securely')
      console.log('🔐 ============================================')

      // Return password to admin UI (admins are authenticated and need to communicate this to members)
      return NextResponse.json({
        success: true,
        message: `Password has been reset successfully.`,
        tempPassword: tempPassword, // Send to authenticated admin only
        userInfo: {
          name: user.name,
          email: user.email,
          memberNumber: user.memberNumber
        }
      })
    }

    if (action === 'promote-to-admin') {
      const user = await prisma.user.findUnique({
        where: { id },
        select: { name: true, email: true, role: true }
      })

      if (!user) {
        return NextResponse.json({ error: 'User not found' }, { status: 404 })
      }

      if (user.role === 'admin') {
        return NextResponse.json({ error: 'User is already an admin' }, { status: 400 })
      }

      await prisma.user.update({
        where: { id },
        data: { role: 'admin' }
      })

      return NextResponse.json({
        success: true,
        message: `${user.name} has been promoted to admin`
      })
    }

    if (action === 'demote-to-member') {
      // Guard: an admin cannot remove their own admin access
      if (session.user.id === id) {
        return NextResponse.json(
          { error: 'You cannot demote yourself. Ask another admin to do it.' },
          { status: 400 }
        )
      }

      const user = await prisma.user.findUnique({
        where: { id },
        select: { name: true, email: true, role: true }
      })

      if (!user) {
        return NextResponse.json({ error: 'User not found' }, { status: 404 })
      }

      if (user.role !== 'admin') {
        return NextResponse.json({ error: 'User is not an admin' }, { status: 400 })
      }

      // Guard: never leave the society with no admin at all
      const adminCount = await prisma.user.count({ where: { role: 'admin' } })
      if (adminCount <= 1) {
        return NextResponse.json(
          { error: 'Cannot demote the last remaining admin. Promote another member to admin first.' },
          { status: 400 }
        )
      }

      await prisma.user.update({
        where: { id },
        data: { role: 'member' }
      })

      return NextResponse.json({
        success: true,
        message: `${user.name} is now a regular member`
      })
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 })

  } catch (error) {
    console.error('Error processing member action:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const session = await getServerSession(authOptions)

    if (!session || session.user.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Check if member exists
    const existingMember = await prisma.user.findUnique({
      where: { id },
      include: {
        bookings: true,
        _count: {
          select: {
            bookings: true
          }
        }
      }
    })

    if (!existingMember) {
      return NextResponse.json({ error: 'Member not found' }, { status: 404 })
    }

    // Prevent deletion of admin users
    if (existingMember.role === 'admin') {
      return NextResponse.json({ error: 'Cannot delete admin users' }, { status: 400 })
    }

    // Delete profile image from Vercel Blob if exists
    if (existingMember.profileImageKey) {
      try {
        await del(existingMember.profileImageKey)
      } catch (error) {
        console.error('Failed to delete profile image from blob:', error)
        // Continue with user deletion even if blob deletion fails
      }
    }

    // Delete the member and all related data (cascade will handle bookings and password reset tokens)
    await prisma.user.delete({
      where: { id }
    })

    return NextResponse.json({ 
      success: true,
      message: 'Member deleted successfully',
      deletedMember: {
        id: existingMember.id,
        name: existingMember.name,
        memberNumber: existingMember.memberNumber,
        bookingsDeleted: existingMember._count.bookings
      }
    })
  } catch (error) {
    console.error('Error deleting member:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
} 