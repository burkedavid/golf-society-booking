import { describe, it, expect, vi, beforeEach } from 'vitest'

// Mock the db module before importing the module under test
vi.mock('@/lib/db', () => ({
  prisma: {
    loginEvent: {
      count: vi.fn(),
      findFirst: vi.fn(),
      deleteMany: vi.fn(),
    },
  },
}))

import { checkRateLimit, getRateLimitStatus, cleanupOldLoginEvents } from '@/lib/rate-limit'
import { prisma } from '@/lib/db'

const mockCount = prisma.loginEvent.count as ReturnType<typeof vi.fn>
const mockFindFirst = prisma.loginEvent.findFirst as ReturnType<typeof vi.fn>
const mockDeleteMany = prisma.loginEvent.deleteMany as ReturnType<typeof vi.fn>

beforeEach(() => {
  vi.clearAllMocks()
})

// ============================================
// checkRateLimit
// ============================================

describe('checkRateLimit', () => {
  it('allows request when no failed attempts', async () => {
    mockCount.mockResolvedValue(0)

    const result = await checkRateLimit('192.168.1.1')

    expect(result.allowed).toBe(true)
    expect(result.remainingAttempts).toBe(5)
  })

  it('allows request with fewer than 5 failed attempts', async () => {
    mockCount.mockResolvedValue(3)

    const result = await checkRateLimit('192.168.1.1')

    expect(result.allowed).toBe(true)
    expect(result.remainingAttempts).toBe(2)
  })

  it('blocks request when 5+ failed attempts and still within block window', async () => {
    mockCount.mockResolvedValue(5)
    // Last attempt was 5 minutes ago (still within 15-min block)
    mockFindFirst.mockResolvedValue({
      createdAt: new Date(Date.now() - 5 * 60 * 1000),
    })

    const result = await checkRateLimit('192.168.1.1')

    expect(result.allowed).toBe(false)
    expect(result.remainingAttempts).toBe(0)
    expect(result.blockedUntil).toBeDefined()
    expect(result.message).toContain('Too many failed login attempts')
  })

  it('allows request when block window has expired', async () => {
    mockCount.mockResolvedValue(5)
    // Last attempt was 20 minutes ago (block expired after 15 min)
    mockFindFirst.mockResolvedValue({
      createdAt: new Date(Date.now() - 20 * 60 * 1000),
    })

    const result = await checkRateLimit('192.168.1.1')

    // blockedUntil is in the past, so allowed
    expect(result.allowed).toBe(true)
    expect(result.remainingAttempts).toBe(0)
  })

  it('skips rate limiting for empty IP', async () => {
    const result = await checkRateLimit('')

    expect(result.allowed).toBe(true)
    expect(result.remainingAttempts).toBe(5)
    expect(mockCount).not.toHaveBeenCalled()
  })

  it('skips rate limiting for "unknown" IP', async () => {
    const result = await checkRateLimit('unknown')

    expect(result.allowed).toBe(true)
    expect(result.remainingAttempts).toBe(5)
    expect(mockCount).not.toHaveBeenCalled()
  })

  it('fails open when database error occurs', async () => {
    mockCount.mockRejectedValue(new Error('DB connection failed'))

    const result = await checkRateLimit('192.168.1.1')

    expect(result.allowed).toBe(true)
    expect(result.remainingAttempts).toBe(5)
  })

  it('includes minutes remaining in block message', async () => {
    mockCount.mockResolvedValue(6)
    // Last attempt was 1 minute ago → blocked for 14 more minutes
    mockFindFirst.mockResolvedValue({
      createdAt: new Date(Date.now() - 1 * 60 * 1000),
    })

    const result = await checkRateLimit('192.168.1.1')

    expect(result.allowed).toBe(false)
    expect(result.message).toMatch(/\d+ minutes?/)
  })

  it('handles case when findFirst returns null for blocked IP', async () => {
    mockCount.mockResolvedValue(5)
    mockFindFirst.mockResolvedValue(null)

    const result = await checkRateLimit('192.168.1.1')

    // Falls back to Date.now() + block duration, so still blocked
    expect(result.allowed).toBe(false)
    expect(result.blockedUntil).toBeDefined()
  })
})

// ============================================
// getRateLimitStatus
// ============================================

describe('getRateLimitStatus', () => {
  it('returns zero failed attempts and not blocked', async () => {
    mockCount.mockResolvedValue(0)

    const result = await getRateLimitStatus('192.168.1.1')

    expect(result.failedAttempts).toBe(0)
    expect(result.isBlocked).toBe(false)
    expect(result.blockedUntil).toBeUndefined()
  })

  it('returns failed count below threshold as not blocked', async () => {
    mockCount.mockResolvedValue(3)

    const result = await getRateLimitStatus('192.168.1.1')

    expect(result.failedAttempts).toBe(3)
    expect(result.isBlocked).toBe(false)
  })

  it('returns blocked status when at threshold', async () => {
    mockCount.mockResolvedValue(5)
    mockFindFirst.mockResolvedValue({
      createdAt: new Date(Date.now() - 2 * 60 * 1000),
    })

    const result = await getRateLimitStatus('192.168.1.1')

    expect(result.failedAttempts).toBe(5)
    expect(result.isBlocked).toBe(true)
    expect(result.blockedUntil).toBeDefined()
  })

  it('returns blocked without blockedUntil when findFirst returns null', async () => {
    mockCount.mockResolvedValue(5)
    mockFindFirst.mockResolvedValue(null)

    const result = await getRateLimitStatus('192.168.1.1')

    expect(result.isBlocked).toBe(true)
    expect(result.blockedUntil).toBeUndefined()
  })
})

// ============================================
// cleanupOldLoginEvents
// ============================================

describe('cleanupOldLoginEvents', () => {
  it('deletes old events and returns count', async () => {
    mockDeleteMany.mockResolvedValue({ count: 42 })

    const result = await cleanupOldLoginEvents()

    expect(result).toBe(42)
    expect(mockDeleteMany).toHaveBeenCalledWith({
      where: {
        createdAt: { lt: expect.any(Date) },
      },
    })
  })

  it('returns 0 when no old events', async () => {
    mockDeleteMany.mockResolvedValue({ count: 0 })

    const result = await cleanupOldLoginEvents()

    expect(result).toBe(0)
  })

  it('uses 30-day cutoff', async () => {
    mockDeleteMany.mockResolvedValue({ count: 0 })

    const before = Date.now() - 30 * 24 * 60 * 60 * 1000
    await cleanupOldLoginEvents()
    const after = Date.now() - 30 * 24 * 60 * 60 * 1000

    const callArgs = mockDeleteMany.mock.calls[0][0]
    const cutoff = callArgs.where.createdAt.lt.getTime()
    // Cutoff should be approximately 30 days ago (within 1 second tolerance)
    expect(cutoff).toBeGreaterThanOrEqual(before - 1000)
    expect(cutoff).toBeLessThanOrEqual(after + 1000)
  })
})
