/**
 * Booking validation and utility functions
 * Extracted for testability and reuse
 */

export interface MealChoice {
  starter?: string
  mainCourse?: string
  dessert?: string
  specialRequests?: string
}

export interface Guest {
  name: string
  handicap?: number | null
}

export interface BookingData {
  outingId: string
  guestCount: number
  guestNames?: string[]
  guestHandicaps?: number[]
  memberMeals?: MealChoice
  guestMeals?: MealChoice[]
  specialRequests?: string
  totalCost: number
}

export interface Outing {
  id: string
  name: string
  eventType: 'golf_outing' | 'christmas_dinner' | 'agm'
  date: Date
  capacity: number
  maxGuests: number
  guestsEnabled: boolean
  mealOrderingEnabled: boolean
  mealOrderingDeadline?: Date | null
  registrationDeadline?: Date | null
  memberPrice: number
  guestPrice: number
}

export interface ValidationResult {
  valid: boolean
  errors: string[]
}

/**
 * Generate payment reference from booking details
 * Format: SSSS-ET-MMDD-### (max 16 chars, bank-safe)
 */
export function generatePaymentReference(
  memberName: string,
  memberNumber: string,
  eventType: string,
  eventDate: Date
): string {
  // Extract and format surname (first 4 letters, padded)
  const lastName = memberName.split(' ').pop()?.toUpperCase() || 'MEMB'
  const surnameShort = lastName.substring(0, 4).padEnd(4, 'X')

  // Get 2-letter event type code
  const eventTypeMap: Record<string, string> = {
    'golf_outing': 'GO',
    'christmas_dinner': 'XM',
    'agm': 'AG',
    'captains_pick': 'CP'
  }
  const eventCode = eventTypeMap[eventType] || 'EV'

  // Format date as MMDD
  const month = (eventDate.getMonth() + 1).toString().padStart(2, '0')
  const day = eventDate.getDate().toString().padStart(2, '0')
  const dateCode = `${month}${day}`

  // Get last 3 digits of member number
  const memberNumberShort = memberNumber.replace(/\D/g, '').slice(-3).padStart(3, '0')

  return `${surnameShort}-${eventCode}-${dateCode}-${memberNumberShort}`
}

/**
 * Calculate total people from existing bookings
 */
export function calculateCurrentCapacity(bookings: { guests: string | null }[]): number {
  return bookings.reduce((total, booking) => {
    try {
      const guests = JSON.parse(booking.guests || '[]')
      return total + 1 + (Array.isArray(guests) ? guests.length : 0)
    } catch {
      return total + 1
    }
  }, 0)
}

/**
 * Check if there's enough capacity for a new booking
 */
export function validateCapacity(
  outingCapacity: number,
  currentPeople: number,
  memberCount: number,
  guestCount: number
): ValidationResult {
  const totalSpacesNeeded = memberCount + guestCount
  const availableSpaces = outingCapacity - currentPeople

  if (totalSpacesNeeded > availableSpaces) {
    return {
      valid: false,
      errors: [`Not enough spaces available. Need ${totalSpacesNeeded}, only ${availableSpaces} available.`]
    }
  }

  return { valid: true, errors: [] }
}

/**
 * Validate guest count against outing limits
 */
export function validateGuestCount(
  guestCount: number,
  maxGuests: number,
  guestsEnabled: boolean,
  eventType: string
): ValidationResult {
  const errors: string[] = []

  // Check if guests are enabled (applies to all event types including AGM)
  if (guestCount > 0 && !guestsEnabled) {
    errors.push('Guest bookings are not currently available for this event')
  }

  // Check against max guests limit
  if (guestCount > maxGuests) {
    errors.push(`Maximum ${maxGuests} guests allowed for this event`)
  }

  // Validate non-negative
  if (guestCount < 0) {
    errors.push('Guest count cannot be negative')
  }

  return {
    valid: errors.length === 0,
    errors
  }
}

/**
 * Validate meal selections when meal ordering is enabled
 */
export function validateMealSelections(
  mealOrderingEnabled: boolean,
  memberMeals: MealChoice | undefined,
  guestMeals: MealChoice[] | undefined,
  guestCount: number,
  hasStarters: boolean = false
): ValidationResult {
  const errors: string[] = []

  if (!mealOrderingEnabled) {
    return { valid: true, errors: [] }
  }

  // Member meal validation
  if (!memberMeals) {
    errors.push('Member meal selection is required')
  } else {
    if (!memberMeals.mainCourse) {
      errors.push('Member main course selection is required')
    }
    if (!memberMeals.dessert) {
      errors.push('Member dessert selection is required')
    }
    if (hasStarters && !memberMeals.starter) {
      errors.push('Member starter selection is required')
    }
  }

  // Guest meal validation
  if (guestCount > 0) {
    if (!guestMeals || guestMeals.length !== guestCount) {
      errors.push(`Meal selections required for all ${guestCount} guests`)
    } else {
      guestMeals.forEach((meal, index) => {
        const guestNum = index + 1
        if (!meal.mainCourse) {
          errors.push(`Guest ${guestNum} main course selection is required`)
        }
        if (!meal.dessert) {
          errors.push(`Guest ${guestNum} dessert selection is required`)
        }
        if (hasStarters && !meal.starter) {
          errors.push(`Guest ${guestNum} starter selection is required`)
        }
      })
    }
  }

  return {
    valid: errors.length === 0,
    errors
  }
}

/**
 * Check if registration deadline has passed
 */
export function isRegistrationOpen(
  registrationDeadline: Date | null | undefined,
  currentDate: Date = new Date()
): boolean {
  if (!registrationDeadline) return true
  return currentDate <= new Date(registrationDeadline)
}

/**
 * Check if meal ordering deadline has passed
 */
export function isMealOrderingOpen(
  mealOrderingDeadline: Date | null | undefined,
  currentDate: Date = new Date()
): boolean {
  if (!mealOrderingDeadline) return true
  return currentDate <= new Date(mealOrderingDeadline)
}

/**
 * Calculate booking total cost
 */
export function calculateBookingTotal(
  memberPrice: number,
  guestPrice: number,
  guestCount: number
): number {
  return memberPrice + (guestPrice * guestCount)
}

/**
 * Validate that provided total matches calculated total
 */
export function validateBookingTotal(
  providedTotal: number,
  memberPrice: number,
  guestPrice: number,
  guestCount: number
): ValidationResult {
  const calculatedTotal = calculateBookingTotal(memberPrice, guestPrice, guestCount)

  // Allow for floating point precision issues (within 1 penny)
  if (Math.abs(providedTotal - calculatedTotal) > 0.01) {
    return {
      valid: false,
      errors: [`Total mismatch: provided ${providedTotal}, expected ${calculatedTotal}`]
    }
  }

  return { valid: true, errors: [] }
}

/**
 * Get max guests allowed for an event type
 */
export function getMaxGuestsForEventType(eventType: string): number {
  switch (eventType) {
    case 'golf_outing':
      return 5
    case 'christmas_dinner':
      return 5
    case 'agm':
      return 5  // AGM can now have guests (controlled by guestsEnabled toggle)
    case 'captains_pick':
      return 0  // Members only - the captain picks the team
    default:
      return 0
  }
}

/**
 * Whether an event type is a golf event (handicaps, scores, course setup apply)
 */
export function isGolfEvent(eventType: string): boolean {
  return eventType === 'golf_outing' || eventType === 'captains_pick'
}

/**
 * Validate guest names are provided for each guest
 */
export function validateGuestNames(
  guestNames: string[] | undefined,
  guestCount: number
): ValidationResult {
  if (guestCount === 0) {
    return { valid: true, errors: [] }
  }

  if (!guestNames || guestNames.length !== guestCount) {
    return {
      valid: false,
      errors: [`Expected ${guestCount} guest names, received ${guestNames?.length || 0}`]
    }
  }

  const errors: string[] = []
  guestNames.forEach((name, index) => {
    if (!name || name.trim().length === 0) {
      errors.push(`Guest ${index + 1} name is required`)
    }
  })

  return {
    valid: errors.length === 0,
    errors
  }
}

/**
 * Validate guest handicaps for golf outings
 */
export function validateGuestHandicaps(
  guestHandicaps: number[] | undefined,
  guestCount: number,
  eventType: string
): ValidationResult {
  // Only validate for golf outings
  if (eventType !== 'golf_outing') {
    return { valid: true, errors: [] }
  }

  if (guestCount === 0) {
    return { valid: true, errors: [] }
  }

  // Handicaps are optional, default to 28 if not provided
  if (!guestHandicaps) {
    return { valid: true, errors: [] }
  }

  const errors: string[] = []
  guestHandicaps.forEach((handicap, index) => {
    if (handicap < 0 || handicap > 54) {
      errors.push(`Guest ${index + 1} handicap must be between 0 and 54`)
    }
  })

  return {
    valid: errors.length === 0,
    errors
  }
}

/**
 * Run full booking validation
 */
export function validateBooking(
  data: BookingData,
  outing: Outing,
  currentCapacity: number,
  currentDate: Date = new Date()
): ValidationResult {
  const allErrors: string[] = []

  // Check registration deadline
  if (!isRegistrationOpen(outing.registrationDeadline, currentDate)) {
    allErrors.push('Registration deadline has passed')
  }

  // Validate guest count
  const guestValidation = validateGuestCount(
    data.guestCount,
    outing.maxGuests,
    outing.guestsEnabled,
    outing.eventType
  )
  allErrors.push(...guestValidation.errors)

  // Validate capacity
  const capacityValidation = validateCapacity(
    outing.capacity,
    currentCapacity,
    1, // One member
    data.guestCount
  )
  allErrors.push(...capacityValidation.errors)

  // Validate guest names
  const namesValidation = validateGuestNames(data.guestNames, data.guestCount)
  allErrors.push(...namesValidation.errors)

  // Validate guest handicaps
  const handicapsValidation = validateGuestHandicaps(
    data.guestHandicaps,
    data.guestCount,
    outing.eventType
  )
  allErrors.push(...handicapsValidation.errors)

  // Validate meals if meal ordering is enabled
  if (outing.mealOrderingEnabled) {
    // Check meal ordering deadline
    if (!isMealOrderingOpen(outing.mealOrderingDeadline, currentDate)) {
      allErrors.push('Meal selection deadline has passed')
    }

    const mealValidation = validateMealSelections(
      outing.mealOrderingEnabled,
      data.memberMeals,
      data.guestMeals,
      data.guestCount,
      outing.eventType === 'christmas_dinner' // Christmas dinners have starters
    )
    allErrors.push(...mealValidation.errors)
  }

  // Validate total cost
  const totalValidation = validateBookingTotal(
    data.totalCost,
    outing.memberPrice,
    outing.guestPrice,
    data.guestCount
  )
  allErrors.push(...totalValidation.errors)

  return {
    valid: allErrors.length === 0,
    errors: allErrors
  }
}

/**
 * Re-derive payment status after a booking's total changes (e.g. a member adds or
 * removes a guest). `amountPaid` is what the member had paid when last marked paid.
 * - Paid, and the total rose above what was paid  -> back to pending (balance due)
 * - Pending with a part payment that now covers the total -> paid again
 * Comp/refunded bookings, and bookings never paid, are left alone.
 */
export function reconcilePaymentStatus(
  paymentStatus: string,
  amountPaid: number | null | undefined,
  newTotal: number
): string {
  if (amountPaid === null || amountPaid === undefined) return paymentStatus
  if (paymentStatus === 'paid' && newTotal > amountPaid + 0.005) return 'pending'
  if (paymentStatus === 'pending' && amountPaid > 0 && newTotal <= amountPaid + 0.005) return 'paid'
  return paymentStatus
}

/** Balance still owed (positive) or overpaid (negative) against what was paid. 0 when unknown. */
export function paymentBalance(amountPaid: number | null | undefined, total: number): number {
  if (amountPaid === null || amountPaid === undefined) return 0
  return Math.round((total - amountPaid) * 100) / 100
}
