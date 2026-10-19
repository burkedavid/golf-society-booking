import { type ClassValue, clsx } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatDateUK(date: Date | string | null | undefined): string {
  if (!date) return 'TBC'
  const dateObj = typeof date === 'string' ? new Date(date) : date
  return dateObj.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  })
}

export function formatMonthYear(date: Date | string | null | undefined): string {
  if (!date) return 'TBC'
  const dateObj = typeof date === 'string' ? new Date(date) : date
  return dateObj.toLocaleDateString('en-GB', {
    month: 'long',
    year: 'numeric'
  })
}

// Short date format: "Dec 17th"
export function formatDateShort(date: Date | string | null | undefined): string {
  if (!date) return 'TBC'
  const dateObj = typeof date === 'string' ? new Date(date) : date
  const day = dateObj.getDate()
  const month = dateObj.toLocaleDateString('en-GB', { month: 'short' })

  // Add ordinal suffix
  const suffix = day === 1 || day === 21 || day === 31 ? 'st'
    : day === 2 || day === 22 ? 'nd'
    : day === 3 || day === 23 ? 'rd'
    : 'th'

  return `${month} ${day}${suffix}`
}

// Safe JSON parsing helper
export function safeJsonParse<T>(jsonString: string | null | undefined, fallback: T): T {
  if (!jsonString) return fallback
  try {
    return JSON.parse(jsonString) as T
  } catch (error) {
    console.error('JSON parse error:', error, 'Raw string:', jsonString)
    return fallback
  }
}

/**
 * Parse deadline date strings and ensure they include end of day (23:59:59)
 * This allows bookings/entries until 11:59:59 PM on the deadline day
 *
 * @param dateString - ISO date string or date-only string (e.g., "2026-01-09")
 * @returns Date object set to end of day, or null if invalid
 */
export function parseDeadlineDate(dateString: string | null | undefined): Date | null {
  if (!dateString) return null

  const date = new Date(dateString)
  if (isNaN(date.getTime())) return null

  // If the time is exactly midnight (00:00:00), set it to end of day
  // This handles date-only strings like "2026-01-09"
  if (date.getHours() === 0 && date.getMinutes() === 0 && date.getSeconds() === 0) {
    date.setHours(23, 59, 59, 999)
  }

  return date
}

/**
 * Escape HTML special characters to prevent XSS in email templates
 */
export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

// Generic error handler for API responses
export function handleApiError(error: unknown): { message: string; status: number } {
  if (error instanceof Error) {
    // Known business logic errors
    const businessErrors: Record<string, number> = {
      'Outing not found': 404,
      'Registration deadline has passed': 400,
      'You already have a booking for this outing': 400,
      'Not enough spaces available': 400,
      'Email address is already in use': 400,
      'Missing required fields': 400,
      'Invalid data': 400,
      'Unauthorized': 401
    }

    if (businessErrors[error.message]) {
      return { message: error.message, status: businessErrors[error.message] }
    }
  }

  // Default to internal server error for unknown errors
  return { message: 'Internal server error', status: 500 }
} 

/** £ amount for display: whole pounds stay whole (£75), pence are kept when present (£86.50). */
export function formatGBP(amount: number): string {
  return Number.isInteger(amount) ? `£${amount.toFixed(0)}` : `£${amount.toFixed(2)}`
}
