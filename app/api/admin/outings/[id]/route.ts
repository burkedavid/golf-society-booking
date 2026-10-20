import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { parseDeadlineDate } from '@/lib/utils'

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const session = await getServerSession(authOptions)

    if (!session || session.user.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const {
      name,
      description,
      status,
      date,
      time,
      venue,
      capacity,
      memberPrice,
      guestPrice,
      registrationDeadline,
      mealOrderingEnabled,
      mealOrderingDeadline,
      guestsEnabled,
      allowMemberScoreEntry,
      memberEntryDeadline,
      showLiveLeaderboard,
      scoresFinalized,
      applyHandicapCuts,
      dressCode,
    } = body

    // Check if this is a partial update (only specific fields)
    const isPartialUpdate = (allowMemberScoreEntry !== undefined || showLiveLeaderboard !== undefined || scoresFinalized !== undefined || applyHandicapCuts !== undefined) && name === undefined

    // Check if outing exists (needed before validation - price rules depend on eventType)
    const existingOuting = await prisma.outing.findUnique({
      where: { id: id }
    })

    if (!existingOuting) {
      return NextResponse.json({ error: 'Outing not found' }, { status: 404 })
    }

    // Validate required fields for full updates
    if (!isPartialUpdate) {
      const isDraft = status === 'draft'

      // Always required: name, date, capacity
      if (!name || !date || capacity === undefined) {
        return NextResponse.json({ error: 'Missing required fields: name, date, and capacity are required' }, { status: 400 })
      }

      // For non-draft events, require venue, time, prices, and registration deadline
      if (!isDraft) {
        if (!venue) {
          return NextResponse.json({ error: 'Venue is required for non-draft events' }, { status: 400 })
        }
        if (!time) {
          return NextResponse.json({ error: 'Time is required for non-draft events' }, { status: 400 })
        }
        // Captain's Pick: price may stay TBC during the interest phase
        // (announcing the team is blocked until a price is set)
        if ((memberPrice === undefined || memberPrice === null) && existingOuting.eventType !== 'captains_pick') {
          return NextResponse.json({ error: 'Member price is required for non-draft events' }, { status: 400 })
        }
        if (!registrationDeadline) {
          return NextResponse.json({ error: 'Registration deadline is required for non-draft events' }, { status: 400 })
        }
      }
    }

    // Handle partial update (just allowMemberScoreEntry toggle)
    if (isPartialUpdate) {
      const updatedOuting = await prisma.outing.update({
        where: { id: id },
        data: {
          ...(allowMemberScoreEntry !== undefined && { allowMemberScoreEntry }),
          ...(memberEntryDeadline && { memberEntryDeadline: new Date(memberEntryDeadline) }),
          ...(showLiveLeaderboard !== undefined && { showLiveLeaderboard }),
          ...(applyHandicapCuts !== undefined && { applyHandicapCuts }),
          ...(scoresFinalized !== undefined && { scoresFinalized: scoresFinalized ? new Date() : null }),
        }
      })

      // When finalizing scores, auto-cleanup:
      // 1. Batch submit all unsubmitted scores that have points (member entered but didn't tap Submit)
      // 2. Batch verify ALL scores with points (submitted, admin-entered, or just auto-submitted)
      // 3. Mark stale entries with no points as DNS
      if (scoresFinalized) {
        // Step 1: Auto-submit unsubmitted scores that have points
        await prisma.score.updateMany({
          where: {
            outingId: id,
            isSubmitted: false,
            totalPoints: { not: null },
          },
          data: {
            isSubmitted: true,
            submittedAt: new Date(),
          }
        })

        // Step 2: Auto-verify all scores with points
        await prisma.score.updateMany({
          where: {
            outingId: id,
            isVerified: false,
            totalPoints: { not: null },
          },
          data: {
            isVerified: true,
            verifiedAt: new Date(),
          }
        })

        // Step 3: Mark entries with no points as DNS
        await prisma.score.updateMany({
          where: {
            outingId: id,
            totalPoints: null,
            didNotPlay: false,
          },
          data: { didNotPlay: true }
        })
      }

      return NextResponse.json({
        message: 'Outing updated successfully',
        outing: updatedOuting
      })
    }

    // Full update
    const updatedOuting = await prisma.outing.update({
      where: { id: id },
      data: {
        name: name.trim(),
        description: description?.trim() || null,
        status: status || existingOuting.status,
        date: new Date(date),
        time: time?.trim() || null,
        venue: venue?.trim() || null,
        capacity: parseInt(capacity),
        memberPrice: memberPrice !== undefined && memberPrice !== null && memberPrice !== '' ? parseFloat(memberPrice) : null,
        guestPrice: guestPrice !== undefined && guestPrice !== null && guestPrice !== '' ? parseFloat(guestPrice) : null,
        registrationDeadline: parseDeadlineDate(registrationDeadline),
        mealOrderingEnabled: mealOrderingEnabled !== undefined ? mealOrderingEnabled : existingOuting.mealOrderingEnabled,
        mealOrderingDeadline: parseDeadlineDate(mealOrderingDeadline),
        guestsEnabled: guestsEnabled !== undefined ? guestsEnabled : existingOuting.guestsEnabled,
        allowMemberScoreEntry: allowMemberScoreEntry !== undefined ? allowMemberScoreEntry : existingOuting.allowMemberScoreEntry,
        memberEntryDeadline: parseDeadlineDate(memberEntryDeadline) || existingOuting.memberEntryDeadline,
        showLiveLeaderboard: showLiveLeaderboard !== undefined ? showLiveLeaderboard : existingOuting.showLiveLeaderboard,
        applyHandicapCuts: applyHandicapCuts !== undefined ? applyHandicapCuts : existingOuting.applyHandicapCuts,
        dressCode: dressCode !== undefined ? ((typeof dressCode === 'string' && dressCode.trim()) ? dressCode.trim().slice(0, 60) : null) : existingOuting.dressCode
      }
    })

    // If prices changed, recalculate totalCost for all bookings without a costOverride
    const newMemberPrice = updatedOuting.memberPrice
    const newGuestPrice = updatedOuting.guestPrice
    const oldMemberPrice = existingOuting.memberPrice
    const oldGuestPrice = existingOuting.guestPrice

    if (newMemberPrice !== null && (newMemberPrice !== oldMemberPrice || newGuestPrice !== oldGuestPrice)) {
      // Recalculate ALL bookings — including those with costOverride
      const bookings = await prisma.booking.findMany({
        where: { outingId: id },
        select: { id: true, guests: true, costOverride: true }
      })

      for (const booking of bookings) {
        const guests = JSON.parse((booking.guests as string) || '[]')
        const guestCount = Array.isArray(guests) ? guests.length : 0
        const newTotal = newMemberPrice + (guestCount * (newGuestPrice || 0))

        // Update totalCost to the new price
        // If booking had a costOverride that now matches the new price, clear it (no longer needed)
        const clearOverride = booking.costOverride !== null && booking.costOverride === newTotal

        await prisma.booking.update({
          where: { id: booking.id },
          data: {
            totalCost: newTotal,
            ...(clearOverride ? { costOverride: null } : {})
          }
        })
      }

      if (bookings.length > 0) {
        console.log(`Recalculated ${bookings.length} booking(s) for outing ${id}: member £${newMemberPrice}, guest £${newGuestPrice}`)
      }
    }

    return NextResponse.json({
      message: 'Outing updated successfully',
      outing: updatedOuting
    })
  } catch (error) {
    console.error('Error updating outing:', error)

    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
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

    // Check if outing exists and get booking count
    const existingOuting = await prisma.outing.findUnique({
      where: { id: id },
      include: {
        _count: {
          select: {
            bookings: true
          }
        }
      }
    })

    if (!existingOuting) {
      return NextResponse.json({ error: 'Outing not found' }, { status: 404 })
    }

    // Delete all associated data in the correct order (due to foreign key constraints)
    // Use transaction to ensure atomic deletion
    await prisma.$transaction(async (tx) => {
      // 1. Delete hole scores (child of scores)
      await tx.holeScore.deleteMany({
        where: { score: { outingId: id } }
      })

      // 2. Delete scores (has player stats, prizes, etc.)
      await tx.score.deleteMany({
        where: { outingId: id }
      })

      // 3. Delete course setup (tee selection for the outing)
      await tx.courseSetup.deleteMany({
        where: { outingId: id }
      })

      // 4. Delete all bookings (guest data, meal selections, payment records)
      await tx.booking.deleteMany({
        where: { outingId: id }
      })

      // 5. Delete menu
      await tx.menu.deleteMany({
        where: { outingId: id }
      })

      // 6. Finally delete the outing
      await tx.outing.delete({
        where: { id: id }
      })
    })

    return NextResponse.json({ 
      message: 'Outing and all associated data deleted successfully',
      deletedOuting: {
        id: existingOuting.id,
        name: existingOuting.name,
        bookingsDeleted: existingOuting._count.bookings
      }
    })
  } catch (error) {
    console.error('Error deleting outing:', error)
    
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
} 