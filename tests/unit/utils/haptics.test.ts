import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { triggerHaptic, useHapticFeedback } from '@/lib/haptics'

describe('triggerHaptic', () => {
  let vibrateMock: ReturnType<typeof vi.fn>

  beforeEach(() => {
    vibrateMock = vi.fn()
    vi.stubGlobal('navigator', { vibrate: vibrateMock })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('calls navigator.vibrate with light pattern (default)', () => {
    triggerHaptic()
    expect(vibrateMock).toHaveBeenCalledWith(10)
  })

  it('calls navigator.vibrate with light pattern explicitly', () => {
    triggerHaptic('light')
    expect(vibrateMock).toHaveBeenCalledWith(10)
  })

  it('calls navigator.vibrate with medium pattern', () => {
    triggerHaptic('medium')
    expect(vibrateMock).toHaveBeenCalledWith(20)
  })

  it('calls navigator.vibrate with heavy pattern', () => {
    triggerHaptic('heavy')
    expect(vibrateMock).toHaveBeenCalledWith(30)
  })

  it('calls navigator.vibrate with success pattern', () => {
    triggerHaptic('success')
    expect(vibrateMock).toHaveBeenCalledWith([10, 50, 10])
  })

  it('calls navigator.vibrate with warning pattern', () => {
    triggerHaptic('warning')
    expect(vibrateMock).toHaveBeenCalledWith([20, 100, 20])
  })

  it('calls navigator.vibrate with error pattern', () => {
    triggerHaptic('error')
    expect(vibrateMock).toHaveBeenCalledWith([30, 100, 30, 100, 30])
  })

  it('does nothing when vibrate is not in navigator', () => {
    vi.stubGlobal('navigator', {})
    triggerHaptic('light')
    // No error thrown, vibrate not called
    expect(vibrateMock).not.toHaveBeenCalled()
  })

  it('does not throw when vibrate throws', () => {
    vibrateMock.mockImplementation(() => {
      throw new Error('Vibration not allowed')
    })
    expect(() => triggerHaptic('heavy')).not.toThrow()
  })
})

describe('useHapticFeedback', () => {
  let vibrateMock: ReturnType<typeof vi.fn>

  beforeEach(() => {
    vibrateMock = vi.fn()
    vi.stubGlobal('navigator', { vibrate: vibrateMock })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('returns a function that triggers haptic feedback', () => {
    const handler = useHapticFeedback('medium')
    expect(typeof handler).toBe('function')

    handler()
    expect(vibrateMock).toHaveBeenCalledWith(20)
  })

  it('defaults to light feedback', () => {
    const handler = useHapticFeedback()
    handler()
    expect(vibrateMock).toHaveBeenCalledWith(10)
  })
})
