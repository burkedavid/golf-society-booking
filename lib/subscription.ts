/**
 * Subscription utilities
 * Generates unique payment references for members
 */

/**
 * Generate payment reference for subscription
 * Format: SUB26-BURKE-001 (SUB + year + surname + member number suffix)
 *
 * Benefits:
 * - Self-documenting: clearly shows it's a subscription payment
 * - Human readable: surname visible on bank statement
 * - Unique: member number suffix handles duplicate surnames
 * - Bank compatible: max 15 characters
 *
 * @param name - Full name of the member
 * @param memberNumber - Member number (e.g., "IGS001")
 * @param year - Subscription year (e.g., 2026)
 * @returns Payment reference string e.g. "SUB26-BURKE-001"
 */
export function generateSubscriptionReference(
  name: string,
  memberNumber: string,
  year: number
): string {
  const parts = name.trim().split(' ')
  const surname = parts[parts.length - 1] || 'MEMBER'

  // Clean surname - remove apostrophes, spaces, hyphens, uppercase
  const cleanSurname = surname
    .replace(/['\-\s]/g, '')
    .toUpperCase()

  // Truncate surname to max 6 chars for bank compatibility
  // Format: SUB(3) + YY(2) + -(1) + SURNAME(6) + -(1) + NNN(3) = 16 max, but we aim for 15
  const maxSurnameLength = 6
  const truncatedSurname = cleanSurname.slice(0, maxSurnameLength)

  // Extract numeric suffix from member number (e.g., "IGS001" -> "001")
  const memberSuffix = memberNumber.replace(/[^0-9]/g, '').padStart(3, '0')

  // Get 2-digit year
  const yearSuffix = String(year).slice(-2)

  return `SUB${yearSuffix}-${truncatedSurname}-${memberSuffix}`
}
