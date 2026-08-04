import { describe, it, expect } from 'vitest'
import {
  calculatePlayingHandicap,
  calculateCourseHandicap,
  calculateStrokesReceived,
  calculateCountback,
  validateHoleSetup,
  isRoundComplete,
  generateEmptyHoles,
  type HoleSetup
} from '@/lib/stableford'

function nineHoles(): HoleSetup[] {
  // Par 35: two par 3s, five par 4s, two par 5s; SI 1-9 each once
  const pars = [4, 5, 3, 4, 4, 5, 3, 4, 4]
  const sis = [3, 7, 9, 1, 5, 8, 6, 2, 4]
  return pars.map((par, i) => ({ hole: i + 1, par, strokeIndex: sis[i] }))
}

describe('9-hole playing handicap (WHS)', () => {
  it('halves the handicap index before applying 9-hole ratings', () => {
    // HI 20 → 10 × (120/113) + (34.8 - 35) = 10.619 - 0.2 = 10.42 → 10
    expect(calculatePlayingHandicap(20, 34.8, 120, 35, 9)).toBe(10)
  })

  it('matches the WHS worked example shape: HI 17.3 on a 9-hole course', () => {
    // 8.65 × (124/113) + (35.9 - 35) = 9.49 + 0.9 = 10.39 → 10
    expect(calculatePlayingHandicap(17.3, 35.9, 124, 35, 9)).toBe(10)
  })

  it('quick setup mode (no ratings) rounds half the index for 9 holes', () => {
    expect(calculatePlayingHandicap(21, null, null, 35, 9)).toBe(11) // 10.5 rounds to 11
    expect(calculatePlayingHandicap(20, null, null, 35, 9)).toBe(10)
  })

  it('18-hole behaviour is unchanged (default param)', () => {
    expect(calculatePlayingHandicap(20, 72, 113, 72)).toBe(20)
    expect(calculatePlayingHandicap(20, 74, 135, 72, 18)).toBe(Math.round(20 * (135 / 113) + 2))
  })

  it('course handicap mirrors the same 9-hole halving', () => {
    expect(calculateCourseHandicap(20, 120, 34.8, 35, 9)).toBe(10)
    expect(calculateCourseHandicap(20, null, null, undefined, 9)).toBe(10)
  })
})

describe('9-hole strokes received', () => {
  it('allocates via mod 9 rather than mod 18', () => {
    // PH 10 on 9 holes: 1 stroke everywhere + 1 extra on SI 1
    expect(calculateStrokesReceived(10, 1, 9)).toBe(2)
    expect(calculateStrokesReceived(10, 2, 9)).toBe(1)
    expect(calculateStrokesReceived(10, 9, 9)).toBe(1)
  })

  it('PH 5 gives a stroke on SI 1-5 only', () => {
    expect(calculateStrokesReceived(5, 5, 9)).toBe(1)
    expect(calculateStrokesReceived(5, 6, 9)).toBe(0)
  })

  it('plus handicaps give strokes back on the hardest holes', () => {
    expect(calculateStrokesReceived(-2, 1, 9)).toBe(-1)
    expect(calculateStrokesReceived(-2, 2, 9)).toBe(-1)
    expect(calculateStrokesReceived(-2, 3, 9)).toBeCloseTo(0) // -(0+0) is JS -0
  })

  it('18-hole behaviour is unchanged (default param)', () => {
    expect(calculateStrokesReceived(24, 6)).toBe(2)
    expect(calculateStrokesReceived(24, 7)).toBe(1)
  })
})

describe('9-hole countback', () => {
  it('computes back 6 / back 3 / last hole with back9 null', () => {
    const points = [2, 3, 1, 2, 0, 4, 2, 1, 3]
    const cb = calculateCountback(points)
    expect(cb.totalPoints).toBe(18)
    expect(cb.back9Points).toBeNull()
    expect(cb.back6Points).toBe(2 + 0 + 4 + 2 + 1 + 3)
    expect(cb.back3Points).toBe(2 + 1 + 3)
    expect(cb.lastHolePoints).toBe(3)
  })

  it('18-hole countback is unchanged', () => {
    const points = Array(18).fill(2)
    const cb = calculateCountback(points)
    expect(cb.totalPoints).toBe(36)
    expect(cb.back9Points).toBe(18)
    expect(cb.back6Points).toBe(12)
    expect(cb.back3Points).toBe(6)
    expect(cb.lastHolePoints).toBe(2)
  })

  it('rejects other lengths', () => {
    expect(() => calculateCountback(Array(12).fill(2))).toThrow(/9 or 18/)
    expect(() => calculateCountback([])).toThrow(/9 or 18/)
  })
})

describe('9-hole setup validation', () => {
  it('accepts a valid 9-hole setup', () => {
    expect(validateHoleSetup(nineHoles()).valid).toBe(true)
  })

  it('requires SI 1-9 exactly once', () => {
    const holes = nineHoles()
    holes[0].strokeIndex = 9 // duplicate
    const result = validateHoleSetup(holes)
    expect(result.valid).toBe(false)
    expect(result.errors.join(' ')).toContain('1-9')
  })

  it('rejects lengths other than 9 or 18', () => {
    const result = validateHoleSetup(nineHoles().slice(0, 7))
    expect(result.valid).toBe(false)
    expect(result.errors[0]).toContain('9 or 18')
  })

  it('generateEmptyHoles produces the requested grid', () => {
    expect(generateEmptyHoles(9)).toHaveLength(9)
    expect(generateEmptyHoles(18)).toHaveLength(18)
    expect(generateEmptyHoles(9)[8]).toEqual({ hole: 9, par: 4, strokeIndex: 0 })
  })
})

describe('9-hole round completion', () => {
  it('is complete when all 9 entries are defined', () => {
    expect(isRoundComplete(Array(9).fill(4), 9)).toBe(true)
    expect(isRoundComplete([4, 4, 4, 4, undefined, 4, 4, 4, 4], 9)).toBe(false)
    expect(isRoundComplete(Array(9).fill(4), 18)).toBe(false)
  })
})
