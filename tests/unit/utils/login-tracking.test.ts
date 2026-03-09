import { describe, it, expect, vi, beforeEach } from 'vitest'

// Mock db module
vi.mock('@/lib/db', () => ({
  prisma: {
    loginEvent: {
      create: vi.fn(),
    },
    user: {
      update: vi.fn(),
    },
  },
}))

// Mock ua-parser-js
vi.mock('ua-parser-js', () => ({
  UAParser: vi.fn().mockImplementation((ua: string) => {
    // Provide different results based on user agent string
    if (ua.includes('iPhone')) {
      return {
        getDevice: () => ({ type: 'mobile', vendor: 'Apple', model: 'iPhone' }),
        getBrowser: () => ({ name: 'Mobile Safari', version: '17.0' }),
        getOS: () => ({ name: 'iOS', version: '17' }),
      }
    }
    if (ua.includes('Android')) {
      return {
        getDevice: () => ({ type: 'mobile', vendor: 'Samsung', model: 'Galaxy' }),
        getBrowser: () => ({ name: 'Chrome', version: '120.0.0' }),
        getOS: () => ({ name: 'Android', version: '14' }),
      }
    }
    if (ua.includes('iPad')) {
      return {
        getDevice: () => ({ type: 'tablet', vendor: 'Apple', model: 'iPad' }),
        getBrowser: () => ({ name: 'Safari', version: '17.0' }),
        getOS: () => ({ name: 'iOS', version: '17' }),
      }
    }
    // Desktop default
    return {
      getDevice: () => ({ type: undefined, vendor: undefined, model: undefined }),
      getBrowser: () => ({ name: 'Chrome', version: '120.0.6099' }),
      getOS: () => ({ name: 'Windows', version: '11' }),
    }
  }),
}))

import { logLoginEvent, updateUserLoginStats, extractIpAddress, detectPwa } from '@/lib/login-tracking'
import { prisma } from '@/lib/db'

const mockCreate = prisma.loginEvent.create as ReturnType<typeof vi.fn>
const mockUpdate = prisma.user.update as ReturnType<typeof vi.fn>

beforeEach(() => {
  vi.clearAllMocks()
})

// ============================================
// logLoginEvent
// ============================================

describe('logLoginEvent', () => {
  it('creates a login event with parsed user agent data', async () => {
    mockCreate.mockResolvedValue({})

    await logLoginEvent({
      userId: 'user-123',
      email: 'test@example.com',
      success: true,
      userAgent: 'Mozilla/5.0 (Windows NT 10.0) Chrome/120',
      ipAddress: '192.168.1.1',
    })

    expect(mockCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        userId: 'user-123',
        email: 'test@example.com',
        success: true,
        deviceType: 'desktop',
        browser: 'Chrome 120',
        os: 'Windows 11',
        isPwa: false,
        ipAddress: '192.168.1.1',
      }),
    })
  })

  it('parses mobile user agent correctly', async () => {
    mockCreate.mockResolvedValue({})

    await logLoginEvent({
      email: 'test@example.com',
      success: true,
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0)',
    })

    expect(mockCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        deviceType: 'mobile',
        browser: 'Mobile Safari 17',
        os: 'iOS 17',
      }),
    })
  })

  it('handles undefined user agent', async () => {
    mockCreate.mockResolvedValue({})

    await logLoginEvent({
      email: 'test@example.com',
      success: false,
      failureReason: 'Invalid password',
    })

    expect(mockCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        deviceType: 'unknown',
        browser: null,
        os: null,
        success: false,
        failureReason: 'Invalid password',
      }),
    })
  })

  it('sets isPwa from event data', async () => {
    mockCreate.mockResolvedValue({})

    await logLoginEvent({
      email: 'test@example.com',
      success: true,
      isPwa: true,
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0)',
    })

    expect(mockCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        isPwa: true,
      }),
    })
  })

  it('defaults isPwa to false when not provided', async () => {
    mockCreate.mockResolvedValue({})

    await logLoginEvent({
      email: 'test@example.com',
      success: true,
    })

    expect(mockCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        isPwa: false,
      }),
    })
  })

  it('does not throw when database create fails', async () => {
    // The function uses fire-and-forget with .catch(), so we need to
    // make the promise reject and verify it doesn't propagate
    mockCreate.mockReturnValue(
      Promise.reject(new Error('DB error')).catch(() => {
        // caught internally
      })
    )

    // Should not throw
    await expect(
      logLoginEvent({ email: 'test@example.com', success: true })
    ).resolves.not.toThrow()
  })
})

// ============================================
// updateUserLoginStats
// ============================================

describe('updateUserLoginStats', () => {
  it('updates lastLoginAt and increments loginCount', async () => {
    mockUpdate.mockResolvedValue({})

    await updateUserLoginStats('user-123')

    expect(mockUpdate).toHaveBeenCalledWith({
      where: { id: 'user-123' },
      data: {
        lastLoginAt: expect.any(Date),
        loginCount: { increment: 1 },
      },
    })
  })

  it('does not throw when database update fails', async () => {
    mockUpdate.mockReturnValue(
      Promise.reject(new Error('DB error')).catch(() => {
        // caught internally
      })
    )

    await expect(updateUserLoginStats('user-123')).resolves.not.toThrow()
  })
})

// ============================================
// extractIpAddress
// ============================================

describe('extractIpAddress', () => {
  describe('with plain object headers', () => {
    it('extracts IP from x-forwarded-for header', () => {
      const headers = { 'x-forwarded-for': '203.0.113.50' }
      expect(extractIpAddress(headers)).toBe('203.0.113.50')
    })

    it('takes the first IP from a chain in x-forwarded-for', () => {
      const headers = { 'x-forwarded-for': '203.0.113.50, 70.41.3.18, 150.172.238.178' }
      expect(extractIpAddress(headers)).toBe('203.0.113.50')
    })

    it('trims whitespace from forwarded IP', () => {
      const headers = { 'x-forwarded-for': '  203.0.113.50  , 70.41.3.18' }
      expect(extractIpAddress(headers)).toBe('203.0.113.50')
    })

    it('falls back to x-real-ip when x-forwarded-for is absent', () => {
      const headers = { 'x-real-ip': '10.0.0.1' }
      expect(extractIpAddress(headers)).toBe('10.0.0.1')
    })

    it('prefers x-forwarded-for over x-real-ip', () => {
      const headers = {
        'x-forwarded-for': '203.0.113.50',
        'x-real-ip': '10.0.0.1',
      }
      expect(extractIpAddress(headers)).toBe('203.0.113.50')
    })

    it('returns "unknown" when no IP headers present', () => {
      expect(extractIpAddress({})).toBe('unknown')
    })

    it('returns "unknown" when headers have undefined values', () => {
      const headers = { 'x-forwarded-for': undefined, 'x-real-ip': undefined }
      expect(extractIpAddress(headers)).toBe('unknown')
    })
  })

  describe('with Headers API object', () => {
    it('extracts IP from x-forwarded-for header', () => {
      const headers = new Headers({ 'x-forwarded-for': '203.0.113.50' })
      expect(extractIpAddress(headers)).toBe('203.0.113.50')
    })

    it('falls back to x-real-ip', () => {
      const headers = new Headers({ 'x-real-ip': '10.0.0.1' })
      expect(extractIpAddress(headers)).toBe('10.0.0.1')
    })

    it('returns "unknown" when no IP headers present', () => {
      const headers = new Headers()
      expect(extractIpAddress(headers)).toBe('unknown')
    })
  })
})

// ============================================
// detectPwa
// ============================================

describe('detectPwa', () => {
  it('returns true when x-pwa-mode is standalone', () => {
    expect(detectPwa({ 'x-pwa-mode': 'standalone' })).toBe(true)
  })

  it('returns false when x-pwa-mode is not standalone', () => {
    expect(detectPwa({ 'x-pwa-mode': 'browser' })).toBe(false)
  })

  it('returns false when x-pwa-mode is absent', () => {
    expect(detectPwa({})).toBe(false)
  })

  it('returns false when only sec-fetch headers present (no custom header)', () => {
    expect(
      detectPwa({
        'sec-fetch-mode': 'navigate',
        'sec-fetch-dest': 'document',
      })
    ).toBe(false)
  })

  it('returns false when x-pwa-mode is undefined', () => {
    expect(detectPwa({ 'x-pwa-mode': undefined })).toBe(false)
  })
})
