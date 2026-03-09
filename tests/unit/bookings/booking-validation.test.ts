/**
 * Booking Validation Unit Tests
 *
 * Tests cover:
 * - Payment reference generation
 * - Capacity calculations
 * - Guest count validation
 * - Meal selection validation
 * - Deadline validation
 * - Pricing validation
 * - Full booking validation
 */

import { describe, it, expect } from 'vitest'
import {
  generatePaymentReference,
  calculateCurrentCapacity,
  validateCapacity,
  validateGuestCount,
  validateMealSelections,
  isRegistrationOpen,
  isMealOrderingOpen,
  calculateBookingTotal,
  validateBookingTotal,
  getMaxGuestsForEventType,
  validateGuestNames,
  validateGuestHandicaps,
  validateBooking,
  type MealChoice,
  type Outing,
  type BookingData
} from '@/lib/booking'

// ============================================================================
// Payment Reference Generation Tests
// ============================================================================

describe('generatePaymentReference', () => {
  it('should generate correct format: SSSS-ET-MMDD-###', () => {
    const ref = generatePaymentReference(
      'John Smith',
      'IGS042',
      'golf_outing',
      new Date('2025-03-15')
    )
    expect(ref).toBe('SMIT-GO-0315-042')
  })

  it('should handle single name (no surname)', () => {
    const ref = generatePaymentReference(
      'Madonna',
      'IGS001',
      'golf_outing',
      new Date('2025-06-20')
    )
    expect(ref).toBe('MADO-GO-0620-001')
  })

  it('should handle multi-part surnames', () => {
    const ref = generatePaymentReference(
      "Patrick O'Sullivan",
      'IGS123',
      'christmas_dinner',
      new Date('2025-12-25')
    )
    expect(ref).toBe("O'SU-XM-1225-123")
  })

  it('should pad short surnames to 4 characters', () => {
    const ref = generatePaymentReference(
      'John Li',
      'IGS099',
      'agm',
      new Date('2025-01-20')
    )
    expect(ref).toBe('LIXX-AG-0120-099')
  })

  it('should truncate long surnames to 4 characters', () => {
    const ref = generatePaymentReference(
      'David Fitzgerald',
      'IGS007',
      'golf_outing',
      new Date('2025-07-04')
    )
    expect(ref).toBe('FITZ-GO-0704-007')
  })

  it('should use correct event type codes', () => {
    const golfRef = generatePaymentReference('Test User', 'IGS001', 'golf_outing', new Date('2025-01-01'))
    const xmasRef = generatePaymentReference('Test User', 'IGS001', 'christmas_dinner', new Date('2025-01-01'))
    const agmRef = generatePaymentReference('Test User', 'IGS001', 'agm', new Date('2025-01-01'))
    const unknownRef = generatePaymentReference('Test User', 'IGS001', 'unknown_event', new Date('2025-01-01'))

    expect(golfRef).toContain('-GO-')
    expect(xmasRef).toContain('-XM-')
    expect(agmRef).toContain('-AG-')
    expect(unknownRef).toContain('-EV-') // Default for unknown
  })

  it('should handle member numbers without prefix', () => {
    const ref = generatePaymentReference('Test User', '042', 'golf_outing', new Date('2025-01-01'))
    expect(ref).toBe('USER-GO-0101-042')
  })

  it('should handle empty member number', () => {
    const ref = generatePaymentReference('Test User', '', 'golf_outing', new Date('2025-01-01'))
    expect(ref).toBe('USER-GO-0101-000')
  })

  it('should handle missing name gracefully', () => {
    const ref = generatePaymentReference('', 'IGS001', 'golf_outing', new Date('2025-01-01'))
    expect(ref).toBe('MEMB-GO-0101-001')
  })

  it('should format single-digit months and days with leading zeros', () => {
    const ref = generatePaymentReference('Test User', 'IGS001', 'golf_outing', new Date('2025-01-05'))
    expect(ref).toContain('-0105-')
  })

  it('should format double-digit months and days correctly', () => {
    const ref = generatePaymentReference('Test User', 'IGS001', 'golf_outing', new Date('2025-12-25'))
    expect(ref).toContain('-1225-')
  })

  it('should handle 3-letter surname exactly', () => {
    const ref = generatePaymentReference('John Lee', 'IGS010', 'golf_outing', new Date('2025-03-01'))
    expect(ref).toBe('LEEX-GO-0301-010')
  })

  it('should handle 4-letter surname exactly without padding', () => {
    const ref = generatePaymentReference('John Ryan', 'IGS010', 'golf_outing', new Date('2025-03-01'))
    expect(ref).toBe('RYAN-GO-0301-010')
  })

  it('should produce consistent output for same inputs', () => {
    const ref1 = generatePaymentReference('John Smith', 'IGS042', 'golf_outing', new Date('2025-03-15'))
    const ref2 = generatePaymentReference('John Smith', 'IGS042', 'golf_outing', new Date('2025-03-15'))
    expect(ref1).toBe(ref2)
  })
})

// ============================================================================
// Capacity Calculation Tests
// ============================================================================

describe('calculateCurrentCapacity', () => {
  it('should return 0 for empty bookings array', () => {
    expect(calculateCurrentCapacity([])).toBe(0)
  })

  it('should count 1 for booking with no guests', () => {
    expect(calculateCurrentCapacity([{ guests: '[]' }])).toBe(1)
  })

  it('should count member + guests correctly', () => {
    const bookings = [
      { guests: JSON.stringify([{ name: 'Guest 1' }, { name: 'Guest 2' }]) }
    ]
    expect(calculateCurrentCapacity(bookings)).toBe(3) // 1 member + 2 guests
  })

  it('should sum multiple bookings correctly', () => {
    const bookings = [
      { guests: JSON.stringify([{ name: 'Guest 1' }]) }, // 2 people
      { guests: JSON.stringify([{ name: 'Guest A' }, { name: 'Guest B' }]) }, // 3 people
      { guests: '[]' } // 1 person
    ]
    expect(calculateCurrentCapacity(bookings)).toBe(6)
  })

  it('should handle null guests field', () => {
    expect(calculateCurrentCapacity([{ guests: null }])).toBe(1)
  })

  it('should handle invalid JSON gracefully', () => {
    expect(calculateCurrentCapacity([{ guests: 'invalid json' }])).toBe(1)
  })

  it('should handle mixed valid and invalid guests', () => {
    const bookings = [
      { guests: JSON.stringify([{ name: 'Guest 1' }]) }, // 2 people
      { guests: 'invalid' }, // 1 person (fallback)
      { guests: null } // 1 person
    ]
    expect(calculateCurrentCapacity(bookings)).toBe(4)
  })
})

describe('validateCapacity', () => {
  it('should validate when capacity is available', () => {
    const result = validateCapacity(20, 10, 1, 2)
    expect(result.valid).toBe(true)
    expect(result.errors).toHaveLength(0)
  })

  it('should fail when not enough capacity', () => {
    const result = validateCapacity(20, 19, 1, 2) // Need 3, only 1 available
    expect(result.valid).toBe(false)
    expect(result.errors[0]).toContain('Not enough spaces')
  })

  it('should pass when exactly filling capacity', () => {
    const result = validateCapacity(20, 18, 1, 1) // Need 2, exactly 2 available
    expect(result.valid).toBe(true)
  })

  it('should fail when outing is at full capacity', () => {
    const result = validateCapacity(20, 20, 1, 0)
    expect(result.valid).toBe(false)
  })

  it('should handle zero capacity outing', () => {
    const result = validateCapacity(0, 0, 1, 0)
    expect(result.valid).toBe(false)
  })
})

// ============================================================================
// Guest Count Validation Tests
// ============================================================================

describe('validateGuestCount', () => {
  it('should allow 0 guests', () => {
    const result = validateGuestCount(0, 5, true, 'golf_outing')
    expect(result.valid).toBe(true)
  })

  it('should allow guests within limit', () => {
    const result = validateGuestCount(3, 5, true, 'golf_outing')
    expect(result.valid).toBe(true)
  })

  it('should allow guests at max limit', () => {
    const result = validateGuestCount(5, 5, true, 'golf_outing')
    expect(result.valid).toBe(true)
  })

  it('should fail when exceeding max guests', () => {
    const result = validateGuestCount(6, 5, true, 'golf_outing')
    expect(result.valid).toBe(false)
    expect(result.errors[0]).toContain('Maximum 5 guests')
  })

  it('should fail when guests disabled', () => {
    const result = validateGuestCount(1, 5, false, 'golf_outing')
    expect(result.valid).toBe(false)
    expect(result.errors[0]).toContain('not currently available')
  })

  it('should fail when guests requested for AGM', () => {
    const result = validateGuestCount(1, 0, true, 'agm')
    expect(result.valid).toBe(false)
    expect(result.errors[0]).toContain('Maximum 0 guests')
  })

  it('should allow 0 guests for AGM', () => {
    const result = validateGuestCount(0, 0, false, 'agm')
    expect(result.valid).toBe(true)
  })

  it('should fail for negative guest count', () => {
    const result = validateGuestCount(-1, 5, true, 'golf_outing')
    expect(result.valid).toBe(false)
    expect(result.errors[0]).toContain('cannot be negative')
  })

  it('should accumulate multiple errors', () => {
    const result = validateGuestCount(6, 5, false, 'golf_outing')
    expect(result.valid).toBe(false)
    expect(result.errors.length).toBeGreaterThan(1)
  })
})

describe('getMaxGuestsForEventType', () => {
  it('should return 5 for golf outings', () => {
    expect(getMaxGuestsForEventType('golf_outing')).toBe(5)
  })

  it('should return 5 for Christmas dinner', () => {
    expect(getMaxGuestsForEventType('christmas_dinner')).toBe(5)
  })

  it('should return 5 for AGM', () => {
    expect(getMaxGuestsForEventType('agm')).toBe(5)
  })

  it('should return 0 for unknown event types', () => {
    expect(getMaxGuestsForEventType('unknown')).toBe(0)
  })
})

// ============================================================================
// Meal Selection Validation Tests
// ============================================================================

describe('validateMealSelections', () => {
  const validMemberMeal: MealChoice = {
    mainCourse: 'Beef',
    dessert: 'Cheesecake'
  }

  const validMemberMealWithStarter: MealChoice = {
    starter: 'Soup',
    mainCourse: 'Beef',
    dessert: 'Cheesecake'
  }

  it('should pass when meal ordering is disabled', () => {
    const result = validateMealSelections(false, undefined, undefined, 0)
    expect(result.valid).toBe(true)
  })

  it('should fail when meal ordering enabled but no member meals', () => {
    const result = validateMealSelections(true, undefined, undefined, 0)
    expect(result.valid).toBe(false)
    expect(result.errors[0]).toContain('Member meal selection is required')
  })

  it('should fail when main course missing', () => {
    const result = validateMealSelections(true, { dessert: 'Cheesecake' }, undefined, 0)
    expect(result.valid).toBe(false)
    expect(result.errors).toContain('Member main course selection is required')
  })

  it('should fail when dessert missing', () => {
    const result = validateMealSelections(true, { mainCourse: 'Beef' }, undefined, 0)
    expect(result.valid).toBe(false)
    expect(result.errors).toContain('Member dessert selection is required')
  })

  it('should pass with valid member meals and no guests', () => {
    const result = validateMealSelections(true, validMemberMeal, undefined, 0)
    expect(result.valid).toBe(true)
  })

  it('should fail when starter required but missing', () => {
    const result = validateMealSelections(true, validMemberMeal, undefined, 0, true)
    expect(result.valid).toBe(false)
    expect(result.errors).toContain('Member starter selection is required')
  })

  it('should pass with starter when required', () => {
    const result = validateMealSelections(true, validMemberMealWithStarter, undefined, 0, true)
    expect(result.valid).toBe(true)
  })

  it('should fail when guest meals missing', () => {
    const result = validateMealSelections(true, validMemberMeal, undefined, 2)
    expect(result.valid).toBe(false)
    expect(result.errors[0]).toContain('Meal selections required for all 2 guests')
  })

  it('should fail when guest meal count mismatch', () => {
    const guestMeals = [validMemberMeal] // Only 1 guest meal for 2 guests
    const result = validateMealSelections(true, validMemberMeal, guestMeals, 2)
    expect(result.valid).toBe(false)
  })

  it('should pass with correct guest meals', () => {
    const guestMeals = [validMemberMeal, validMemberMeal]
    const result = validateMealSelections(true, validMemberMeal, guestMeals, 2)
    expect(result.valid).toBe(true)
  })

  it('should fail when guest meal is incomplete', () => {
    const guestMeals = [
      validMemberMeal,
      { mainCourse: 'Fish' } // Missing dessert
    ]
    const result = validateMealSelections(true, validMemberMeal, guestMeals, 2)
    expect(result.valid).toBe(false)
    expect(result.errors).toContain('Guest 2 dessert selection is required')
  })

  it('should validate guest starters when required', () => {
    const guestMeals = [
      validMemberMeal, // Missing starter
      validMemberMeal
    ]
    const result = validateMealSelections(true, validMemberMealWithStarter, guestMeals, 2, true)
    expect(result.valid).toBe(false)
    expect(result.errors).toContain('Guest 1 starter selection is required')
  })

  it('should pass with valid guest starters when required', () => {
    const guestMealsWithStarters: MealChoice[] = [
      { starter: 'Soup', mainCourse: 'Beef', dessert: 'Cake' },
      { starter: 'Salad', mainCourse: 'Fish', dessert: 'Ice Cream' }
    ]
    const result = validateMealSelections(true, validMemberMealWithStarter, guestMealsWithStarters, 2, true)
    expect(result.valid).toBe(true)
  })

  it('should fail when member meals is an empty object', () => {
    const emptyMeals: MealChoice = {}
    const result = validateMealSelections(true, emptyMeals, undefined, 0)
    expect(result.valid).toBe(false)
    expect(result.errors).toContain('Member main course selection is required')
    expect(result.errors).toContain('Member dessert selection is required')
  })

  it('should accumulate multiple guest errors', () => {
    const incompleteMeals: MealChoice[] = [
      {}, // Missing both main and dessert
      { mainCourse: 'Beef' } // Missing dessert
    ]
    const result = validateMealSelections(true, validMemberMeal, incompleteMeals, 2)
    expect(result.valid).toBe(false)
    expect(result.errors).toContain('Guest 1 main course selection is required')
    expect(result.errors).toContain('Guest 1 dessert selection is required')
    expect(result.errors).toContain('Guest 2 dessert selection is required')
    expect(result.errors.length).toBe(3)
  })

  it('should not require starters when hasStarters is false', () => {
    const mealsNoStarter: MealChoice = { mainCourse: 'Beef', dessert: 'Cake' }
    const result = validateMealSelections(true, mealsNoStarter, undefined, 0, false)
    expect(result.valid).toBe(true)
  })
})

// ============================================================================
// Deadline Validation Tests
// ============================================================================

describe('isRegistrationOpen', () => {
  it('should return true when no deadline set', () => {
    expect(isRegistrationOpen(null)).toBe(true)
  })

  it('should return true when deadline is in the future', () => {
    const futureDate = new Date()
    futureDate.setDate(futureDate.getDate() + 7)
    expect(isRegistrationOpen(futureDate)).toBe(true)
  })

  it('should return false when deadline has passed', () => {
    const pastDate = new Date()
    pastDate.setDate(pastDate.getDate() - 1)
    expect(isRegistrationOpen(pastDate)).toBe(false)
  })

  it('should return true when current date equals deadline', () => {
    const now = new Date()
    expect(isRegistrationOpen(now, now)).toBe(true)
  })

  it('should accept custom current date for testing', () => {
    const deadline = new Date('2025-06-01')
    const beforeDeadline = new Date('2025-05-31')
    const afterDeadline = new Date('2025-06-02')

    expect(isRegistrationOpen(deadline, beforeDeadline)).toBe(true)
    expect(isRegistrationOpen(deadline, afterDeadline)).toBe(false)
  })

  it('should return true when deadline is undefined', () => {
    expect(isRegistrationOpen(undefined)).toBe(true)
  })

  it('should return false when deadline is well in the past', () => {
    const farPast = new Date('2020-01-01')
    expect(isRegistrationOpen(farPast)).toBe(false)
  })
})

describe('isMealOrderingOpen', () => {
  it('should return true when no deadline set', () => {
    expect(isMealOrderingOpen(null)).toBe(true)
  })

  it('should return true when deadline is undefined', () => {
    expect(isMealOrderingOpen(undefined)).toBe(true)
  })

  it('should return true when deadline is in the future', () => {
    const futureDate = new Date()
    futureDate.setDate(futureDate.getDate() + 7)
    expect(isMealOrderingOpen(futureDate)).toBe(true)
  })

  it('should return false when deadline has passed', () => {
    const pastDate = new Date()
    pastDate.setDate(pastDate.getDate() - 1)
    expect(isMealOrderingOpen(pastDate)).toBe(false)
  })

  it('should return true when current date equals deadline', () => {
    const now = new Date()
    expect(isMealOrderingOpen(now, now)).toBe(true)
  })

  it('should accept custom current date for testing', () => {
    const deadline = new Date('2025-06-01')
    const beforeDeadline = new Date('2025-05-31')
    const afterDeadline = new Date('2025-06-02')

    expect(isMealOrderingOpen(deadline, beforeDeadline)).toBe(true)
    expect(isMealOrderingOpen(deadline, afterDeadline)).toBe(false)
  })
})

// ============================================================================
// Pricing Validation Tests
// ============================================================================

describe('calculateBookingTotal', () => {
  it('should calculate member-only booking', () => {
    expect(calculateBookingTotal(50, 40, 0)).toBe(50)
  })

  it('should calculate member + 1 guest', () => {
    expect(calculateBookingTotal(50, 40, 1)).toBe(90)
  })

  it('should calculate member + multiple guests', () => {
    expect(calculateBookingTotal(50, 40, 3)).toBe(170)
  })

  it('should handle decimal prices', () => {
    expect(calculateBookingTotal(49.99, 39.99, 2)).toBeCloseTo(129.97, 2)
  })

  it('should handle zero prices', () => {
    expect(calculateBookingTotal(0, 0, 5)).toBe(0)
  })

  it('should handle max guests (5)', () => {
    expect(calculateBookingTotal(50, 40, 5)).toBe(250) // 50 + 40*5
  })

  it('should handle free member with paid guests', () => {
    expect(calculateBookingTotal(0, 30, 2)).toBe(60)
  })

  it('should handle paid member with free guests', () => {
    expect(calculateBookingTotal(75, 0, 3)).toBe(75)
  })
})

describe('validateBookingTotal', () => {
  it('should pass when totals match exactly', () => {
    const result = validateBookingTotal(90, 50, 40, 1)
    expect(result.valid).toBe(true)
  })

  it('should fail when totals mismatch', () => {
    const result = validateBookingTotal(100, 50, 40, 1) // Should be 90
    expect(result.valid).toBe(false)
    expect(result.errors[0]).toContain('Total mismatch')
  })

  it('should allow small floating point differences', () => {
    const result = validateBookingTotal(129.97, 49.99, 39.99, 2)
    expect(result.valid).toBe(true)
  })

  it('should fail for differences over 1 penny', () => {
    const result = validateBookingTotal(92, 50, 40, 1) // Should be 90
    expect(result.valid).toBe(false)
  })

  it('should pass when within 1 penny tolerance', () => {
    const result = validateBookingTotal(90.005, 50, 40, 1)
    expect(result.valid).toBe(true)
  })

  it('should fail when provided total is zero but expected nonzero', () => {
    const result = validateBookingTotal(0, 50, 40, 1) // Expected 90
    expect(result.valid).toBe(false)
  })

  it('should pass for member-only booking with zero guests', () => {
    const result = validateBookingTotal(50, 50, 40, 0)
    expect(result.valid).toBe(true)
  })

  it('should include expected and provided values in error message', () => {
    const result = validateBookingTotal(100, 50, 40, 1)
    expect(result.errors[0]).toContain('100')
    expect(result.errors[0]).toContain('90')
  })
})

// ============================================================================
// Guest Name Validation Tests
// ============================================================================

describe('validateGuestNames', () => {
  it('should pass with no guests', () => {
    const result = validateGuestNames(undefined, 0)
    expect(result.valid).toBe(true)
  })

  it('should pass with correct number of names', () => {
    const result = validateGuestNames(['John Smith', 'Jane Doe'], 2)
    expect(result.valid).toBe(true)
  })

  it('should fail when names count mismatch', () => {
    const result = validateGuestNames(['John Smith'], 2)
    expect(result.valid).toBe(false)
    expect(result.errors[0]).toContain('Expected 2 guest names')
  })

  it('should fail when name is empty', () => {
    const result = validateGuestNames(['John Smith', ''], 2)
    expect(result.valid).toBe(false)
    expect(result.errors[0]).toContain('Guest 2 name is required')
  })

  it('should fail when name is whitespace only', () => {
    const result = validateGuestNames(['John Smith', '   '], 2)
    expect(result.valid).toBe(false)
  })

  it('should fail when names array is undefined with guests', () => {
    const result = validateGuestNames(undefined, 2)
    expect(result.valid).toBe(false)
  })

  it('should report received count of 0 when names undefined', () => {
    const result = validateGuestNames(undefined, 3)
    expect(result.errors[0]).toContain('received 0')
  })

  it('should fail when all names are empty', () => {
    const result = validateGuestNames(['', '', ''], 3)
    expect(result.valid).toBe(false)
    expect(result.errors.length).toBe(3)
  })

  it('should report correct guest index for each empty name', () => {
    const result = validateGuestNames(['Valid Name', '', ''], 3)
    expect(result.valid).toBe(false)
    expect(result.errors).toContain('Guest 2 name is required')
    expect(result.errors).toContain('Guest 3 name is required')
    expect(result.errors.length).toBe(2)
  })

  it('should accept names with special characters', () => {
    const result = validateGuestNames(["O'Brien", 'Jean-Pierre'], 2)
    expect(result.valid).toBe(true)
  })

  it('should fail when too many names provided', () => {
    const result = validateGuestNames(['A', 'B', 'C'], 2)
    expect(result.valid).toBe(false)
    expect(result.errors[0]).toContain('Expected 2 guest names, received 3')
  })
})

// ============================================================================
// Guest Handicap Validation Tests
// ============================================================================

describe('validateGuestHandicaps', () => {
  it('should pass for non-golf events', () => {
    const result = validateGuestHandicaps([100], 1, 'christmas_dinner')
    expect(result.valid).toBe(true)
  })

  it('should pass with no guests', () => {
    const result = validateGuestHandicaps(undefined, 0, 'golf_outing')
    expect(result.valid).toBe(true)
  })

  it('should pass when handicaps not provided (defaults apply)', () => {
    const result = validateGuestHandicaps(undefined, 2, 'golf_outing')
    expect(result.valid).toBe(true)
  })

  it('should pass with valid handicaps', () => {
    const result = validateGuestHandicaps([15, 24, 36], 3, 'golf_outing')
    expect(result.valid).toBe(true)
  })

  it('should pass with handicap of 0 (scratch)', () => {
    const result = validateGuestHandicaps([0], 1, 'golf_outing')
    expect(result.valid).toBe(true)
  })

  it('should pass with handicap of 54 (max)', () => {
    const result = validateGuestHandicaps([54], 1, 'golf_outing')
    expect(result.valid).toBe(true)
  })

  it('should fail with negative handicap', () => {
    const result = validateGuestHandicaps([-1], 1, 'golf_outing')
    expect(result.valid).toBe(false)
    expect(result.errors[0]).toContain('between 0 and 54')
  })

  it('should fail with handicap over 54', () => {
    const result = validateGuestHandicaps([55], 1, 'golf_outing')
    expect(result.valid).toBe(false)
  })

  it('should report all invalid handicaps', () => {
    const result = validateGuestHandicaps([-5, 60, 30], 3, 'golf_outing')
    expect(result.valid).toBe(false)
    expect(result.errors.length).toBe(2)
  })

  it('should pass for AGM event type regardless of handicap values', () => {
    const result = validateGuestHandicaps([100], 1, 'agm')
    expect(result.valid).toBe(true)
  })

  it('should pass with boundary handicap values 0 and 54', () => {
    const result = validateGuestHandicaps([0, 54], 2, 'golf_outing')
    expect(result.valid).toBe(true)
  })

  it('should fail with handicap just outside boundaries', () => {
    const resultLow = validateGuestHandicaps([-0.1], 1, 'golf_outing')
    expect(resultLow.valid).toBe(false)

    const resultHigh = validateGuestHandicaps([54.1], 1, 'golf_outing')
    expect(resultHigh.valid).toBe(false)
  })

  it('should include guest number in error messages', () => {
    const result = validateGuestHandicaps([10, 55, 10], 3, 'golf_outing')
    expect(result.valid).toBe(false)
    expect(result.errors[0]).toContain('Guest 2')
  })
})

// ============================================================================
// Full Booking Validation Tests
// ============================================================================

describe('validateBooking', () => {
  const baseOuting: Outing = {
    id: 'outing-1',
    name: 'Spring Golf Outing',
    eventType: 'golf_outing',
    date: new Date('2025-05-15'),
    capacity: 20,
    maxGuests: 5,
    guestsEnabled: true,
    mealOrderingEnabled: false,
    mealOrderingDeadline: null,
    registrationDeadline: null,
    memberPrice: 50,
    guestPrice: 40
  }

  const validBookingData: BookingData = {
    outingId: 'outing-1',
    guestCount: 2,
    guestNames: ['Guest One', 'Guest Two'],
    guestHandicaps: [20, 25],
    totalCost: 130 // 50 + 40*2
  }

  it('should pass valid golf outing booking', () => {
    const result = validateBooking(validBookingData, baseOuting, 10)
    expect(result.valid).toBe(true)
    expect(result.errors).toHaveLength(0)
  })

  it('should fail when registration closed', () => {
    const closedOuting: Outing = {
      ...baseOuting,
      registrationDeadline: new Date('2025-01-01')
    }
    const result = validateBooking(validBookingData, closedOuting, 10, new Date('2025-02-01'))
    expect(result.valid).toBe(false)
    expect(result.errors).toContain('Registration deadline has passed')
  })

  it('should fail when capacity exceeded', () => {
    const result = validateBooking(validBookingData, baseOuting, 19) // Only 1 space left, need 3
    expect(result.valid).toBe(false)
    expect(result.errors.some(e => e.includes('Not enough spaces'))).toBe(true)
  })

  it('should fail when guest count exceeds max', () => {
    const tooManyGuests: BookingData = {
      ...validBookingData,
      guestCount: 6,
      guestNames: ['G1', 'G2', 'G3', 'G4', 'G5', 'G6'],
      totalCost: 50 + 40 * 6
    }
    const result = validateBooking(tooManyGuests, baseOuting, 0)
    expect(result.valid).toBe(false)
  })

  it('should validate meals when meal ordering enabled', () => {
    const mealOuting: Outing = {
      ...baseOuting,
      mealOrderingEnabled: true
    }
    const result = validateBooking(validBookingData, mealOuting, 0)
    expect(result.valid).toBe(false)
    expect(result.errors.some(e => e.includes('meal'))).toBe(true)
  })

  it('should pass with valid meals', () => {
    const mealOuting: Outing = {
      ...baseOuting,
      mealOrderingEnabled: true
    }
    const bookingWithMeals: BookingData = {
      ...validBookingData,
      memberMeals: { mainCourse: 'Beef', dessert: 'Cake' },
      guestMeals: [
        { mainCourse: 'Fish', dessert: 'Ice Cream' },
        { mainCourse: 'Chicken', dessert: 'Pie' }
      ]
    }
    const result = validateBooking(bookingWithMeals, mealOuting, 0)
    expect(result.valid).toBe(true)
  })

  it('should validate Christmas dinner with starters', () => {
    const xmasOuting: Outing = {
      ...baseOuting,
      eventType: 'christmas_dinner',
      mealOrderingEnabled: true
    }
    const bookingWithoutStarters: BookingData = {
      outingId: 'outing-1',
      guestCount: 1,
      guestNames: ['Guest One'],
      memberMeals: { mainCourse: 'Turkey', dessert: 'Pudding' },
      guestMeals: [{ mainCourse: 'Ham', dessert: 'Trifle' }],
      totalCost: 90
    }
    const result = validateBooking(bookingWithoutStarters, xmasOuting, 0)
    expect(result.valid).toBe(false)
    expect(result.errors).toContain('Member starter selection is required')
  })

  it('should fail AGM with guests', () => {
    const agmOuting: Outing = {
      ...baseOuting,
      eventType: 'agm',
      maxGuests: 0,
      guestsEnabled: false
    }
    const agmBookingWithGuest: BookingData = {
      outingId: 'outing-1',
      guestCount: 1,
      guestNames: ['Guest'],
      totalCost: 90
    }
    const result = validateBooking(agmBookingWithGuest, agmOuting, 0)
    expect(result.valid).toBe(false)
    expect(result.errors.some(e => e.includes('not currently available') || e.includes('Maximum 0 guests'))).toBe(true)
  })

  it('should pass AGM without guests', () => {
    const agmOuting: Outing = {
      ...baseOuting,
      eventType: 'agm',
      maxGuests: 0,
      guestsEnabled: false,
      guestPrice: 0
    }
    const agmBooking: BookingData = {
      outingId: 'outing-1',
      guestCount: 0,
      totalCost: 50
    }
    const result = validateBooking(agmBooking, agmOuting, 0)
    expect(result.valid).toBe(true)
  })

  it('should fail when total cost is wrong', () => {
    const wrongTotal: BookingData = {
      ...validBookingData,
      totalCost: 100 // Should be 130
    }
    const result = validateBooking(wrongTotal, baseOuting, 0)
    expect(result.valid).toBe(false)
    expect(result.errors.some(e => e.includes('Total mismatch'))).toBe(true)
  })

  it('should fail when guest names missing', () => {
    const noNames: BookingData = {
      ...validBookingData,
      guestNames: undefined
    }
    const result = validateBooking(noNames, baseOuting, 0)
    expect(result.valid).toBe(false)
    expect(result.errors.some(e => e.includes('guest names'))).toBe(true)
  })

  it('should fail when meal ordering deadline passed', () => {
    const mealOuting: Outing = {
      ...baseOuting,
      mealOrderingEnabled: true,
      mealOrderingDeadline: new Date('2025-01-01')
    }
    const bookingWithMeals: BookingData = {
      ...validBookingData,
      memberMeals: { mainCourse: 'Beef', dessert: 'Cake' },
      guestMeals: [
        { mainCourse: 'Fish', dessert: 'Ice Cream' },
        { mainCourse: 'Chicken', dessert: 'Pie' }
      ]
    }
    const result = validateBooking(bookingWithMeals, mealOuting, 0, new Date('2025-02-01'))
    expect(result.valid).toBe(false)
    expect(result.errors).toContain('Meal selection deadline has passed')
  })

  it('should accumulate all validation errors', () => {
    const badOuting: Outing = {
      ...baseOuting,
      registrationDeadline: new Date('2025-01-01'),
      mealOrderingEnabled: true
    }
    const badBooking: BookingData = {
      outingId: 'outing-1',
      guestCount: 10, // Too many
      guestNames: [], // Missing names
      totalCost: 0 // Wrong total
    }
    const result = validateBooking(badBooking, badOuting, 19, new Date('2025-02-01'))
    expect(result.valid).toBe(false)
    expect(result.errors.length).toBeGreaterThan(3)
  })

  it('should pass member-only booking with no guests', () => {
    const memberOnlyBooking: BookingData = {
      outingId: 'outing-1',
      guestCount: 0,
      totalCost: 50
    }
    const result = validateBooking(memberOnlyBooking, baseOuting, 0)
    expect(result.valid).toBe(true)
  })

  it('should pass member-only booking with meals enabled', () => {
    const mealOuting: Outing = {
      ...baseOuting,
      mealOrderingEnabled: true
    }
    const memberOnlyWithMeals: BookingData = {
      outingId: 'outing-1',
      guestCount: 0,
      memberMeals: { mainCourse: 'Steak', dessert: 'Tart' },
      totalCost: 50
    }
    const result = validateBooking(memberOnlyWithMeals, mealOuting, 0)
    expect(result.valid).toBe(true)
  })

  it('should validate handicaps for golf outing guests', () => {
    const bookingBadHandicap: BookingData = {
      ...validBookingData,
      guestHandicaps: [20, 60] // 60 is invalid
    }
    const result = validateBooking(bookingBadHandicap, baseOuting, 0)
    expect(result.valid).toBe(false)
    expect(result.errors.some(e => e.includes('between 0 and 54'))).toBe(true)
  })

  it('should skip handicap validation for Christmas dinner', () => {
    const xmasOuting: Outing = {
      ...baseOuting,
      eventType: 'christmas_dinner',
      mealOrderingEnabled: true
    }
    const xmasBooking: BookingData = {
      outingId: 'outing-1',
      guestCount: 1,
      guestNames: ['Guest One'],
      guestHandicaps: [100], // Invalid for golf but irrelevant for xmas
      memberMeals: { starter: 'Soup', mainCourse: 'Turkey', dessert: 'Pudding' },
      guestMeals: [{ starter: 'Prawn', mainCourse: 'Ham', dessert: 'Trifle' }],
      totalCost: 90
    }
    const result = validateBooking(xmasBooking, xmasOuting, 0)
    expect(result.valid).toBe(true)
  })

  it('should pass when registration deadline is in the future', () => {
    const futureDeadlineOuting: Outing = {
      ...baseOuting,
      registrationDeadline: new Date('2030-12-31')
    }
    const result = validateBooking(validBookingData, futureDeadlineOuting, 10)
    expect(result.valid).toBe(true)
  })
})

// ============================================================================
// Edge Cases and Boundary Tests
// ============================================================================

describe('Edge Cases', () => {
  it('should handle exactly full capacity', () => {
    const result = validateCapacity(20, 19, 1, 0)
    expect(result.valid).toBe(true)
  })

  it('should handle Unicode characters in names', () => {
    const ref = generatePaymentReference('日本太郎', 'IGS001', 'golf_outing', new Date('2025-01-01'))
    expect(ref).toMatch(/^.{4}-GO-0101-001$/)
  })

  it('should handle special characters in surnames', () => {
    const ref = generatePaymentReference("Mary O'Brien-Smith", 'IGS001', 'golf_outing', new Date('2025-01-01'))
    expect(ref).toContain("-GO-")
  })

  it('should handle very long member numbers', () => {
    const ref = generatePaymentReference('Test User', 'IGS123456789', 'golf_outing', new Date('2025-01-01'))
    expect(ref).toBe('USER-GO-0101-789')
  })

  it('should handle leap year date', () => {
    const ref = generatePaymentReference('Test User', 'IGS001', 'golf_outing', new Date('2024-02-29'))
    expect(ref).toBe('USER-GO-0229-001')
  })

  it('should handle end of year date', () => {
    const ref = generatePaymentReference('Test User', 'IGS001', 'golf_outing', new Date('2025-12-31'))
    expect(ref).toBe('USER-GO-1231-001')
  })

  it('should handle New Year date', () => {
    const ref = generatePaymentReference('Test User', 'IGS001', 'golf_outing', new Date('2025-01-01'))
    expect(ref).toBe('USER-GO-0101-001')
  })
})
