import {
  shouldRequireCaptcha,
  getTurnstileSiteKey,
  verifyTurnstileToken,
} from '@/lib/captcha'

describe('shouldRequireCaptcha', () => {
  it('should return false for 0 failed attempts', () => {
    expect(shouldRequireCaptcha(0)).toBe(false)
  })

  it('should return false for 1 failed attempt', () => {
    expect(shouldRequireCaptcha(1)).toBe(false)
  })

  it('should return true for 2 failed attempts (threshold)', () => {
    expect(shouldRequireCaptcha(2)).toBe(true)
  })

  it('should return true for more than 2 failed attempts', () => {
    expect(shouldRequireCaptcha(3)).toBe(true)
    expect(shouldRequireCaptcha(10)).toBe(true)
    expect(shouldRequireCaptcha(100)).toBe(true)
  })
})

describe('getTurnstileSiteKey', () => {
  const originalEnv = process.env

  beforeEach(() => {
    process.env = { ...originalEnv }
  })

  afterEach(() => {
    process.env = originalEnv
  })

  it('should return the site key when set', () => {
    process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY = 'test-site-key-123'
    expect(getTurnstileSiteKey()).toBe('test-site-key-123')
  })

  it('should return undefined when not set', () => {
    delete process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY
    expect(getTurnstileSiteKey()).toBeUndefined()
  })
})

describe('verifyTurnstileToken', () => {
  const originalEnv = process.env
  const originalFetch = globalThis.fetch

  beforeEach(() => {
    process.env = { ...originalEnv }
    vi.restoreAllMocks()
  })

  afterEach(() => {
    process.env = originalEnv
    globalThis.fetch = originalFetch
  })

  it('should return success when secret key is not configured', async () => {
    delete process.env.TURNSTILE_SECRET_KEY
    const result = await verifyTurnstileToken('some-token')
    expect(result.success).toBe(true)
  })

  it('should return failure when token is empty', async () => {
    process.env.TURNSTILE_SECRET_KEY = 'test-secret'
    const result = await verifyTurnstileToken('')
    expect(result.success).toBe(false)
    expect(result.error).toBe('CAPTCHA token missing')
  })

  it('should return success for valid token verification', async () => {
    process.env.TURNSTILE_SECRET_KEY = 'test-secret'
    globalThis.fetch = vi.fn().mockResolvedValue({
      json: () =>
        Promise.resolve({
          success: true,
          challenge_ts: '2026-01-01T00:00:00Z',
          hostname: 'example.com',
        }),
    })

    const result = await verifyTurnstileToken('valid-token')
    expect(result.success).toBe(true)
    expect(result.challengeTs).toBe('2026-01-01T00:00:00Z')
    expect(result.hostname).toBe('example.com')
  })

  it('should send remoteIp when provided', async () => {
    process.env.TURNSTILE_SECRET_KEY = 'test-secret'
    globalThis.fetch = vi.fn().mockResolvedValue({
      json: () => Promise.resolve({ success: true }),
    })

    await verifyTurnstileToken('valid-token', '1.2.3.4')

    const fetchCall = (globalThis.fetch as ReturnType<typeof vi.fn>).mock.calls[0]
    const body = fetchCall[1].body as string
    expect(body).toContain('remoteip=1.2.3.4')
  })

  it('should return error for invalid-input-response', async () => {
    process.env.TURNSTILE_SECRET_KEY = 'test-secret'
    globalThis.fetch = vi.fn().mockResolvedValue({
      json: () =>
        Promise.resolve({
          success: false,
          'error-codes': ['invalid-input-response'],
        }),
    })

    const result = await verifyTurnstileToken('expired-token')
    expect(result.success).toBe(false)
    expect(result.error).toBe('CAPTCHA expired or invalid. Please try again.')
  })

  it('should return generic error for other failure codes', async () => {
    process.env.TURNSTILE_SECRET_KEY = 'test-secret'
    globalThis.fetch = vi.fn().mockResolvedValue({
      json: () =>
        Promise.resolve({
          success: false,
          'error-codes': ['timeout-or-duplicate'],
        }),
    })

    const result = await verifyTurnstileToken('bad-token')
    expect(result.success).toBe(false)
    expect(result.error).toBe('CAPTCHA verification failed. Please try again.')
  })

  it('should return success on network error (fail open)', async () => {
    process.env.TURNSTILE_SECRET_KEY = 'test-secret'
    globalThis.fetch = vi.fn().mockRejectedValue(new Error('Network error'))

    const result = await verifyTurnstileToken('some-token')
    expect(result.success).toBe(true)
  })
})
