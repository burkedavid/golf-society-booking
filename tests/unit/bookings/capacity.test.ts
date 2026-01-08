import { describe, it, expect } from 'vitest'

/**
 * Capacity Management Tests
 *
 * Tests for capacity tracking and display including:
 * - Capacity calculation
 * - Color coding for warnings
 * - Capacity updates on booking changes
 */

describe('Capacity Calculation', () => {
  interface Booking {
    guestCount: number
  }

  const calculateTotalBooked = (bookings: Booking[]): number => {
    // Each booking = 1 member + their guests
    return bookings.reduce((total, booking) => total + 1 + booking.guestCount, 0)
  }

  it('should count member only bookings', () => {
    const bookings: Booking[] = [
      { guestCount: 0 },
      { guestCount: 0 },
      { guestCount: 0 },
    ]
    expect(calculateTotalBooked(bookings)).toBe(3)
  })

  it('should include guests in count', () => {
    const bookings: Booking[] = [
      { guestCount: 2 },
      { guestCount: 1 },
      { guestCount: 0 },
    ]
    expect(calculateTotalBooked(bookings)).toBe(6) // 3 members + 3 guests
  })

  it('should handle max guests', () => {
    const bookings: Booking[] = [
      { guestCount: 5 }, // Member + 5 guests = 6
    ]
    expect(calculateTotalBooked(bookings)).toBe(6)
  })

  it('should handle empty bookings', () => {
    expect(calculateTotalBooked([])).toBe(0)
  })
})

describe('Capacity Color Coding', () => {
  type CapacityStatus = 'green' | 'yellow' | 'red'

  const getCapacityStatus = (booked: number, capacity: number): CapacityStatus => {
    const percentage = (booked / capacity) * 100

    if (percentage >= 90) return 'red'
    if (percentage >= 70) return 'yellow'
    return 'green'
  }

  it('should return green for low capacity', () => {
    expect(getCapacityStatus(10, 40)).toBe('green') // 25%
    expect(getCapacityStatus(27, 40)).toBe('green') // 67.5%
  })

  it('should return yellow for moderate capacity', () => {
    expect(getCapacityStatus(28, 40)).toBe('yellow') // 70%
    expect(getCapacityStatus(35, 40)).toBe('yellow') // 87.5%
  })

  it('should return red for high capacity', () => {
    expect(getCapacityStatus(36, 40)).toBe('red') // 90%
    expect(getCapacityStatus(40, 40)).toBe('red') // 100%
  })

  it('should handle edge cases', () => {
    expect(getCapacityStatus(0, 40)).toBe('green')
    expect(getCapacityStatus(40, 40)).toBe('red')
  })
})

describe('Capacity Display', () => {
  const formatCapacity = (booked: number, capacity: number): string => {
    const remaining = capacity - booked
    if (remaining <= 0) return 'FULLY BOOKED'
    if (remaining === 1) return '1 spot left'
    return `${remaining} spots left`
  }

  it('should show spots remaining', () => {
    expect(formatCapacity(20, 40)).toBe('20 spots left')
    expect(formatCapacity(39, 40)).toBe('1 spot left')
  })

  it('should show fully booked', () => {
    expect(formatCapacity(40, 40)).toBe('FULLY BOOKED')
    expect(formatCapacity(41, 40)).toBe('FULLY BOOKED') // Over capacity edge case
  })
})

describe('Capacity Updates on Booking Changes', () => {
  interface BookingChange {
    type: 'create' | 'update' | 'cancel'
    oldGuestCount?: number
    newGuestCount?: number
  }

  const calculateCapacityDelta = (change: BookingChange): number => {
    switch (change.type) {
      case 'create':
        return 1 + (change.newGuestCount || 0) // Member + guests
      case 'cancel':
        return -(1 + (change.oldGuestCount || 0)) // Remove member + guests
      case 'update':
        const oldTotal = 1 + (change.oldGuestCount || 0)
        const newTotal = 1 + (change.newGuestCount || 0)
        return newTotal - oldTotal
      default:
        return 0
    }
  }

  it('should add capacity for new booking', () => {
    expect(calculateCapacityDelta({ type: 'create', newGuestCount: 2 })).toBe(3)
  })

  it('should remove capacity for cancelled booking', () => {
    expect(calculateCapacityDelta({ type: 'cancel', oldGuestCount: 2 })).toBe(-3)
  })

  it('should adjust for guest count increase', () => {
    expect(calculateCapacityDelta({
      type: 'update',
      oldGuestCount: 1,
      newGuestCount: 3
    })).toBe(2)
  })

  it('should adjust for guest count decrease', () => {
    expect(calculateCapacityDelta({
      type: 'update',
      oldGuestCount: 3,
      newGuestCount: 1
    })).toBe(-2)
  })

  it('should handle no guest change', () => {
    expect(calculateCapacityDelta({
      type: 'update',
      oldGuestCount: 2,
      newGuestCount: 2
    })).toBe(0)
  })
})

describe('Capacity Progress Bar', () => {
  const getProgressPercentage = (booked: number, capacity: number): number => {
    const percentage = (booked / capacity) * 100
    return Math.min(100, Math.round(percentage))
  }

  it('should calculate correct percentage', () => {
    expect(getProgressPercentage(20, 40)).toBe(50)
    expect(getProgressPercentage(30, 40)).toBe(75)
    expect(getProgressPercentage(40, 40)).toBe(100)
  })

  it('should cap at 100%', () => {
    expect(getProgressPercentage(50, 40)).toBe(100)
  })

  it('should handle zero', () => {
    expect(getProgressPercentage(0, 40)).toBe(0)
  })

  it('should round to whole number', () => {
    expect(getProgressPercentage(10, 40)).toBe(25) // Exactly 25%
    expect(getProgressPercentage(11, 40)).toBe(28) // 27.5% -> 28%
  })
})
