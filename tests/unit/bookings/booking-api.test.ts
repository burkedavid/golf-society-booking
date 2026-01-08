import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { z } from 'zod'

/**
 * Booking API Validation Tests
 *
 * Tests for booking creation and validation at API level including:
 * - Capacity validation
 * - Guest limits
 * - Meal selection requirements
 * - Payment reference generation
 * - Past event rejection
 */

// Schema extracted from booking API
const bookingSchema = z.object({
  outingId: z.string(),
  guestCount: z.number().min(0).max(5),
  guests: z.array(z.object({
    name: z.string().min(1),
    handicap: z.number().min(0).max(54).optional(),
  })).optional(),
  memberMainCourse: z.string().optional(),
  memberDessert: z.string().optional(),
  memberStarter: z.string().optional(),
  guestMainCourses: z.array(z.string()).optional(),
  guestDesserts: z.array(z.string()).optional(),
  guestStarters: z.array(z.string()).optional(),
  specialDietaryRequirements: z.string().optional(),
})

describe('Booking Schema Validation', () => {
  it('should accept valid booking with no guests', () => {
    const result = bookingSchema.safeParse({
      outingId: 'outing-123',
      guestCount: 0,
    })
    expect(result.success).toBe(true)
  })

  it('should accept booking with guests', () => {
    const result = bookingSchema.safeParse({
      outingId: 'outing-123',
      guestCount: 2,
      guests: [
        { name: 'Guest One', handicap: 20 },
        { name: 'Guest Two', handicap: 18 },
      ],
    })
    expect(result.success).toBe(true)
  })

  it('should reject more than 5 guests', () => {
    const result = bookingSchema.safeParse({
      outingId: 'outing-123',
      guestCount: 6,
    })
    expect(result.success).toBe(false)
  })

  it('should reject negative guest count', () => {
    const result = bookingSchema.safeParse({
      outingId: 'outing-123',
      guestCount: -1,
    })
    expect(result.success).toBe(false)
  })

  it('should accept maximum 5 guests', () => {
    const result = bookingSchema.safeParse({
      outingId: 'outing-123',
      guestCount: 5,
    })
    expect(result.success).toBe(true)
  })
})

describe('Capacity Validation', () => {
  interface Outing {
    id: string
    capacity: number
    currentBookedCount: number
  }

  const validateCapacity = (
    outing: Outing,
    memberCount: number,
    guestCount: number
  ): { valid: boolean; error?: string } => {
    const totalRequested = memberCount + guestCount
    const spotsRemaining = outing.capacity - outing.currentBookedCount

    if (totalRequested > spotsRemaining) {
      return {
        valid: false,
        error: `Not enough capacity. Only ${spotsRemaining} spots remaining.`
      }
    }

    return { valid: true }
  }

  it('should allow booking when under capacity', () => {
    const outing: Outing = { id: '1', capacity: 40, currentBookedCount: 20 }
    const result = validateCapacity(outing, 1, 2)
    expect(result.valid).toBe(true)
  })

  it('should allow booking that fills capacity', () => {
    const outing: Outing = { id: '1', capacity: 40, currentBookedCount: 38 }
    const result = validateCapacity(outing, 1, 1)
    expect(result.valid).toBe(true)
  })

  it('should reject booking that exceeds capacity', () => {
    const outing: Outing = { id: '1', capacity: 40, currentBookedCount: 39 }
    const result = validateCapacity(outing, 1, 2)
    expect(result.valid).toBe(false)
    expect(result.error).toContain('1 spots remaining')
  })

  it('should reject booking when fully booked', () => {
    const outing: Outing = { id: '1', capacity: 40, currentBookedCount: 40 }
    const result = validateCapacity(outing, 1, 0)
    expect(result.valid).toBe(false)
  })
})

describe('Meal Selection Validation', () => {
  interface MealValidation {
    valid: boolean
    errors: string[]
  }

  const validateMealSelections = (
    mealOrderingEnabled: boolean,
    hasStarters: boolean,
    memberStarter: string | undefined,
    memberMain: string | undefined,
    memberDessert: string | undefined,
    guestCount: number,
    guestStarters: string[],
    guestMains: string[],
    guestDesserts: string[]
  ): MealValidation => {
    const errors: string[] = []

    if (!mealOrderingEnabled) {
      return { valid: true, errors: [] }
    }

    // Member selections
    if (hasStarters && !memberStarter) {
      errors.push('You need to select a starter for yourself')
    }
    if (!memberMain) {
      errors.push('You need to select a main course for yourself')
    }
    if (!memberDessert) {
      errors.push('You need to select a dessert for yourself')
    }

    // Guest selections
    for (let i = 0; i < guestCount; i++) {
      if (hasStarters && !guestStarters[i]) {
        errors.push(`Guest ${i + 1} needs to select a starter`)
      }
      if (!guestMains[i]) {
        errors.push(`Guest ${i + 1} needs to select a main course`)
      }
      if (!guestDesserts[i]) {
        errors.push(`Guest ${i + 1} needs to select a dessert`)
      }
    }

    return {
      valid: errors.length === 0,
      errors
    }
  }

  it('should pass when meal ordering disabled', () => {
    const result = validateMealSelections(
      false, false,
      undefined, undefined, undefined,
      2, [], [], []
    )
    expect(result.valid).toBe(true)
  })

  it('should require member selections', () => {
    const result = validateMealSelections(
      true, true,
      undefined, undefined, undefined,
      0, [], [], []
    )
    expect(result.valid).toBe(false)
    expect(result.errors).toContain('You need to select a starter for yourself')
    expect(result.errors).toContain('You need to select a main course for yourself')
    expect(result.errors).toContain('You need to select a dessert for yourself')
  })

  it('should require guest selections', () => {
    const result = validateMealSelections(
      true, false,
      undefined, 'beef', 'cake',
      2, [], [], []
    )
    expect(result.valid).toBe(false)
    expect(result.errors).toContain('Guest 1 needs to select a main course')
    expect(result.errors).toContain('Guest 2 needs to select a dessert')
  })

  it('should pass with all selections', () => {
    const result = validateMealSelections(
      true, true,
      'soup', 'beef', 'cake',
      1, ['soup'], ['chicken'], ['ice-cream']
    )
    expect(result.valid).toBe(true)
  })

  it('should skip starters when not available', () => {
    const result = validateMealSelections(
      true, false,
      undefined, 'beef', 'cake',
      0, [], [], []
    )
    expect(result.valid).toBe(true)
    expect(result.errors).not.toContain('starter')
  })
})

describe('Payment Reference Generation', () => {
  const generatePaymentReference = (
    lastName: string,
    eventType: 'Golf Outing' | 'AGM' | 'Christmas Dinner',
    eventDate: Date,
    bookingId: string
  ): string => {
    const lastNamePart = lastName.toUpperCase().replace(/[^A-Z]/g, '')
    const typePart = eventType === 'Golf Outing' ? 'GOLF' :
                     eventType === 'AGM' ? 'AGM' : 'XMAS'
    const months = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN',
                   'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC']
    const datePart = `${months[eventDate.getMonth()]}${eventDate.getDate().toString().padStart(2, '0')}`
    const idPart = bookingId.slice(-4).toUpperCase()

    return `${lastNamePart}-${typePart}-${datePart}-${idPart}`
  }

  it('should generate correct format for golf outing', () => {
    const ref = generatePaymentReference(
      "O'Sullivan",
      'Golf Outing',
      new Date('2026-03-15'),
      'booking-abc123'
    )
    expect(ref).toBe('OSULLIVAN-GOLF-MAR15-C123')
  })

  it('should generate correct format for Christmas dinner', () => {
    const ref = generatePaymentReference(
      'Smith',
      'Christmas Dinner',
      new Date('2026-12-25'),
      'booking-xyz789'
    )
    expect(ref).toBe('SMITH-XMAS-DEC25-Z789')
  })

  it('should generate correct format for AGM', () => {
    const ref = generatePaymentReference(
      'Murphy',
      'AGM',
      new Date('2026-01-20'),
      'booking-def456'
    )
    expect(ref).toBe('MURPHY-AGM-JAN20-F456')
  })

  it('should handle hyphenated names', () => {
    const ref = generatePaymentReference(
      'Smith-Jones',
      'Golf Outing',
      new Date('2026-06-01'),
      'booking-aaa111'
    )
    expect(ref).toBe('SMITHJONES-GOLF-JUN01-A111')
  })
})

describe('Past Event Rejection', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-01-15T12:00:00.000Z'))
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  const canBookEvent = (eventDate: Date): boolean => {
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const event = new Date(eventDate)
    event.setHours(0, 0, 0, 0)
    return event >= today
  }

  it('should allow booking for today', () => {
    expect(canBookEvent(new Date('2026-01-15'))).toBe(true)
  })

  it('should allow booking for future', () => {
    expect(canBookEvent(new Date('2026-01-20'))).toBe(true)
  })

  it('should reject booking for yesterday', () => {
    expect(canBookEvent(new Date('2026-01-14'))).toBe(false)
  })

  it('should reject booking for past event', () => {
    expect(canBookEvent(new Date('2025-12-01'))).toBe(false)
  })
})

describe('Duplicate Booking Prevention', () => {
  const hasDuplicateBooking = (
    userId: string,
    outingId: string,
    existingBookings: Array<{ userId: string; outingId: string }>
  ): boolean => {
    return existingBookings.some(
      b => b.userId === userId && b.outingId === outingId
    )
  }

  it('should detect duplicate booking', () => {
    const existing = [
      { userId: 'user-1', outingId: 'outing-1' },
      { userId: 'user-2', outingId: 'outing-1' },
    ]
    expect(hasDuplicateBooking('user-1', 'outing-1', existing)).toBe(true)
  })

  it('should allow new booking', () => {
    const existing = [
      { userId: 'user-1', outingId: 'outing-1' },
    ]
    expect(hasDuplicateBooking('user-2', 'outing-1', existing)).toBe(false)
  })

  it('should allow same user for different outing', () => {
    const existing = [
      { userId: 'user-1', outingId: 'outing-1' },
    ]
    expect(hasDuplicateBooking('user-1', 'outing-2', existing)).toBe(false)
  })
})

describe('Guest Name Validation', () => {
  const validateGuestNames = (
    guests: Array<{ name: string }>
  ): { valid: boolean; error?: string } => {
    for (const guest of guests) {
      if (!guest.name || guest.name.trim().length === 0) {
        return { valid: false, error: 'Guest name is required' }
      }
    }

    // Check for duplicates
    const names = guests.map(g => g.name.toLowerCase().trim())
    const uniqueNames = new Set(names)
    if (names.length !== uniqueNames.size) {
      return { valid: false, error: 'Guest names must be unique' }
    }

    return { valid: true }
  }

  it('should accept valid guest names', () => {
    const result = validateGuestNames([
      { name: 'John Doe' },
      { name: 'Jane Smith' },
    ])
    expect(result.valid).toBe(true)
  })

  it('should reject empty name', () => {
    const result = validateGuestNames([
      { name: 'John Doe' },
      { name: '' },
    ])
    expect(result.valid).toBe(false)
    expect(result.error).toBe('Guest name is required')
  })

  it('should reject duplicate names', () => {
    const result = validateGuestNames([
      { name: 'John Doe' },
      { name: 'john doe' },
    ])
    expect(result.valid).toBe(false)
    expect(result.error).toBe('Guest names must be unique')
  })
})
