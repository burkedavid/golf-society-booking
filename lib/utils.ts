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