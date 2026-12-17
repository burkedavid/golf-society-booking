import { describe, expect, it } from 'vitest'
import type { Booking } from '@prisma/client'
import { memberAttendance, memberBooking } from '@/lib/member-booking'

describe('Member booking details', () => {
  it.each(['pending', 'paid', 'comp', 'refunded'])('keeps %s reconciliation private', paymentStatus => {
    const details = {
      id: 'booking', userId: 'member', outingId: 'outing', memberHandicap: 14,
      totalCost: 90, costOverride: 75, status: 'confirmed', paymentReference: 'TEST-GO-123',
      guests: '[]', expectedGuests: 0, memberMeals: '{}', guestMeals: '[]',
      dietaryRequirements: null, createdAt: new Date(), updatedAt: new Date(),
    }
    const record: Booking = {
      ...details, paymentStatus, amountPaid: 75, paymentReceivedAt: new Date(),
      bookedByAdminId: 'organiser', adminNotes: 'Internal notes',
    }

    expect(memberBooking(record)).toEqual(details)
    expect(record.paymentStatus).toBe(paymentStatus)
  })

  it('shares member names and guest numbers without guest details', () => {
    const bookings = [
      { user: { name: 'Sam' }, guests: '[{"name":"Guest","handicap":18}]' },
      { user: { name: 'Alex' }, guests: '[]' },
    ]
    expect(memberAttendance(bookings)).toEqual({ attendees: ['Alex', 'Sam'], guestCount: 1 })
  })
})
