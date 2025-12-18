/**
 * Subscription utilities
 * Generates unique payment references for members
 */

// Generate a random 4-character alphanumeric suffix
// Removed confusing chars: I, O, 0, 1
function generateSuffix(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let result = ''
  for (let i = 0; i < 4; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length))
  }
  return result
}

/**
 * Generate payment reference from member name
 * Format: XSURNAME-XXXX (first initial + surname + random suffix)
 * Max 14 characters for bank compatibility
 *
 * @param name - Full name of the member
 * @returns Payment reference string e.g. "JMURPHY-C3D4"
 */
export function generateSubscriptionReference(name: string): string {
  const parts = name.trim().split(' ')
  const firstName = parts[0] || ''
  const surname = parts[parts.length - 1] || ''

  // First initial
  const firstInitial = firstName.charAt(0).toUpperCase()

  // Surname - remove apostrophes, spaces, hyphens, uppercase
  const cleanSurname = surname
    .replace(/['\-\s]/g, '')
    .toUpperCase()

  // Truncate surname to max 8 chars to keep total under 14 chars
  // Format: X + SURNAME + - + XXXX = initial(1) + surname(8) + hyphen(1) + suffix(4) = 14 max
  const maxSurnameLength = 8
  const truncatedSurname = cleanSurname.slice(0, maxSurnameLength)

  const suffix = generateSuffix()

  return `${firstInitial}${truncatedSurname}-${suffix}`
}
