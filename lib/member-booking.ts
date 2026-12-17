import { calculateCurrentCapacity } from './booking'
import type { Booking } from '@prisma/client'

// A transfer reference and a price are useful to the member. Reconciliation
// can lag behind a transfer and is private to the organisers.
export function memberBooking<T extends Booking>(booking: T) {
  const {
    paymentStatus, paymentReceivedAt, amountPaid, adminNotes, bookedByAdminId,
    ...visible
  } = booking
  return visible
}

// The member views need a headcount and a list of members, never another
// member's guest details, meal choices or payment information.
export function memberAttendance(bookings: { guests: string; user: { name: string } }[]) {
  return {
    attendees: bookings.map(b => b.user.name).sort(),
    guestCount: calculateCurrentCapacity(bookings) - bookings.length,
  }
}
