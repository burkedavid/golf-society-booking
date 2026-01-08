import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import {
  cn,
  formatDateUK,
  safeJsonParse,
  handleApiError,
} from '@/lib/utils'

// ============================================
// cn() - Tailwind Class Merging
// ============================================

describe('cn', () => {
  it('merges multiple class strings', () => {
    expect(cn('foo', 'bar')).toBe('foo bar')
  })

  it('handles conditional classes', () => {
    expect(cn('base', true && 'active')).toBe('base active')
    expect(cn('base', false && 'active')).toBe('base')
  })

  it('merges Tailwind classes correctly', () => {
    // twMerge should resolve conflicting classes
    expect(cn('px-2', 'px-4')).toBe('px-4')
    expect(cn('text-red-500', 'text-blue-500')).toBe('text-blue-500')
  })

  it('handles arrays of classes', () => {
    expect(cn(['foo', 'bar'])).toBe('foo bar')
  })

  it('handles undefined and null values', () => {
    expect(cn('foo', undefined, 'bar', null)).toBe('foo bar')
  })

  it('handles empty input', () => {
    expect(cn()).toBe('')
  })

  it('handles object syntax', () => {
    expect(cn({ foo: true, bar: false, baz: true })).toBe('foo baz')
  })

  it('combines all input types', () => {
    expect(cn('base', ['arr1', 'arr2'], { cond: true })).toBe('base arr1 arr2 cond')
  })
})

// ============================================
// formatDateUK() - UK Date Formatting
// ============================================

describe('formatDateUK', () => {
  describe('with valid dates', () => {
    it('formats Date object correctly', () => {
      const date = new Date('2025-03-15')
      expect(formatDateUK(date)).toBe('15/03/2025')
    })

    it('formats ISO date string correctly', () => {
      expect(formatDateUK('2025-12-25')).toBe('25/12/2025')
    })

    it('formats date with time correctly', () => {
      expect(formatDateUK('2025-06-01T10:30:00Z')).toMatch(/01\/06\/2025/)
    })

    it('handles single digit days and months with padding', () => {
      expect(formatDateUK('2025-01-05')).toBe('05/01/2025')
    })

    it('handles year 2024', () => {
      expect(formatDateUK('2024-07-04')).toBe('04/07/2024')
    })
  })

  describe('with invalid/null dates', () => {
    it('returns TBC for null', () => {
      expect(formatDateUK(null)).toBe('TBC')
    })

    it('returns TBC for undefined', () => {
      expect(formatDateUK(undefined)).toBe('TBC')
    })

    it('returns TBC for empty string', () => {
      expect(formatDateUK('')).toBe('TBC')
    })
  })
})

// ============================================
// safeJsonParse() - Safe JSON Parsing
// ============================================

describe('safeJsonParse', () => {
  // Suppress console.error during tests
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  describe('with valid JSON', () => {
    it('parses simple object', () => {
      const result = safeJsonParse('{"name":"John","age":30}', {})
      expect(result).toEqual({ name: 'John', age: 30 })
    })

    it('parses array', () => {
      const result = safeJsonParse('[1, 2, 3]', [])
      expect(result).toEqual([1, 2, 3])
    })

    it('parses nested object', () => {
      const json = '{"user":{"name":"John","address":{"city":"London"}}}'
      const result = safeJsonParse(json, {})
      expect(result).toEqual({
        user: { name: 'John', address: { city: 'London' } }
      })
    })

    it('parses primitives', () => {
      expect(safeJsonParse('"hello"', '')).toBe('hello')
      expect(safeJsonParse('42', 0)).toBe(42)
      expect(safeJsonParse('true', false)).toBe(true)
      expect(safeJsonParse('null', 'default')).toBe(null)
    })

    it('parses empty object', () => {
      expect(safeJsonParse('{}', { default: true })).toEqual({})
    })

    it('parses empty array', () => {
      expect(safeJsonParse('[]', [1, 2, 3])).toEqual([])
    })
  })

  describe('with invalid JSON', () => {
    it('returns fallback for malformed JSON', () => {
      const fallback = { default: true }
      expect(safeJsonParse('{invalid}', fallback)).toEqual(fallback)
    })

    it('returns fallback for truncated JSON', () => {
      expect(safeJsonParse('{"name":"Jo', {})).toEqual({})
    })

    it('returns fallback for JavaScript (not JSON)', () => {
      expect(safeJsonParse("{'name':'John'}", {})).toEqual({}) // Single quotes
    })

    it('logs error for invalid JSON', () => {
      safeJsonParse('{broken', {})
      expect(console.error).toHaveBeenCalled()
    })
  })

  describe('with null/undefined input', () => {
    it('returns fallback for null', () => {
      expect(safeJsonParse(null, { default: true })).toEqual({ default: true })
    })

    it('returns fallback for undefined', () => {
      expect(safeJsonParse(undefined, [])).toEqual([])
    })

    it('returns fallback for empty string', () => {
      expect(safeJsonParse('', 'fallback')).toBe('fallback')
    })
  })

  describe('with different fallback types', () => {
    it('returns object fallback', () => {
      expect(safeJsonParse(null, { id: 1 })).toEqual({ id: 1 })
    })

    it('returns array fallback', () => {
      expect(safeJsonParse(null, [1, 2, 3])).toEqual([1, 2, 3])
    })

    it('returns string fallback', () => {
      expect(safeJsonParse(null, 'default')).toBe('default')
    })

    it('returns number fallback', () => {
      expect(safeJsonParse(null, 42)).toBe(42)
    })

    it('returns boolean fallback', () => {
      expect(safeJsonParse(null, false)).toBe(false)
    })
  })
})

// ============================================
// handleApiError() - API Error Handler
// ============================================

describe('handleApiError', () => {
  describe('business logic errors (known errors)', () => {
    it('returns 404 for "Outing not found"', () => {
      const error = new Error('Outing not found')
      expect(handleApiError(error)).toEqual({
        message: 'Outing not found',
        status: 404
      })
    })

    it('returns 400 for "Registration deadline has passed"', () => {
      const error = new Error('Registration deadline has passed')
      expect(handleApiError(error)).toEqual({
        message: 'Registration deadline has passed',
        status: 400
      })
    })

    it('returns 400 for duplicate booking', () => {
      const error = new Error('You already have a booking for this outing')
      expect(handleApiError(error)).toEqual({
        message: 'You already have a booking for this outing',
        status: 400
      })
    })

    it('returns 400 for capacity errors', () => {
      const error = new Error('Not enough spaces available')
      expect(handleApiError(error)).toEqual({
        message: 'Not enough spaces available',
        status: 400
      })
    })

    it('returns 400 for email in use', () => {
      const error = new Error('Email address is already in use')
      expect(handleApiError(error)).toEqual({
        message: 'Email address is already in use',
        status: 400
      })
    })

    it('returns 400 for missing fields', () => {
      const error = new Error('Missing required fields')
      expect(handleApiError(error)).toEqual({
        message: 'Missing required fields',
        status: 400
      })
    })

    it('returns 400 for invalid data', () => {
      const error = new Error('Invalid data')
      expect(handleApiError(error)).toEqual({
        message: 'Invalid data',
        status: 400
      })
    })

    it('returns 401 for unauthorized', () => {
      const error = new Error('Unauthorized')
      expect(handleApiError(error)).toEqual({
        message: 'Unauthorized',
        status: 401
      })
    })
  })

  describe('unknown errors', () => {
    it('returns 500 for unknown Error objects', () => {
      const error = new Error('Something unexpected happened')
      expect(handleApiError(error)).toEqual({
        message: 'Internal server error',
        status: 500
      })
    })

    it('returns 500 for string errors', () => {
      expect(handleApiError('string error')).toEqual({
        message: 'Internal server error',
        status: 500
      })
    })

    it('returns 500 for null', () => {
      expect(handleApiError(null)).toEqual({
        message: 'Internal server error',
        status: 500
      })
    })

    it('returns 500 for undefined', () => {
      expect(handleApiError(undefined)).toEqual({
        message: 'Internal server error',
        status: 500
      })
    })

    it('returns 500 for objects', () => {
      expect(handleApiError({ error: 'test' })).toEqual({
        message: 'Internal server error',
        status: 500
      })
    })

    it('returns 500 for numbers', () => {
      expect(handleApiError(404)).toEqual({
        message: 'Internal server error',
        status: 500
      })
    })
  })

  describe('edge cases', () => {
    it('handles empty Error message', () => {
      const error = new Error('')
      expect(handleApiError(error)).toEqual({
        message: 'Internal server error',
        status: 500
      })
    })

    it('handles Error with similar but not exact message', () => {
      // Slight variation shouldn't match
      const error = new Error('Outing was not found') // "was" added
      expect(handleApiError(error)).toEqual({
        message: 'Internal server error',
        status: 500
      })
    })

    it('handles TypeError', () => {
      const error = new TypeError('Cannot read property of undefined')
      expect(handleApiError(error)).toEqual({
        message: 'Internal server error',
        status: 500
      })
    })

    it('handles RangeError', () => {
      const error = new RangeError('Invalid array length')
      expect(handleApiError(error)).toEqual({
        message: 'Internal server error',
        status: 500
      })
    })
  })
})
