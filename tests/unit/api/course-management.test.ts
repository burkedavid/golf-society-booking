import { describe, it, expect } from 'vitest'
import { z } from 'zod'

/**
 * Course Management Tests
 *
 * Tests for course and tee CRUD operations including:
 * - Schema validation
 * - Par calculation
 * - Slope/rating validation
 */

// Schemas for course management
const courseSchema = z.object({
  name: z.string().min(2),
  location: z.string().optional(),
  website: z.string().url().optional().or(z.literal('')),
})

const teeSchema = z.object({
  name: z.string().min(1),
  colour: z.string().optional(),
  gender: z.enum(['mens', 'ladies', 'unisex']).optional(),
  par: z.number().min(60).max(80),
  courseRating: z.number().min(55).max(85).nullable(),
  slopeRating: z.number().min(55).max(155).nullable(),
  holes: z.array(z.object({
    hole: z.number().min(1).max(18),
    par: z.number().min(3).max(5),
    strokeIndex: z.number().min(1).max(18),
    yards: z.number().optional(),
  })).length(18),
})

describe('Course Schema Validation', () => {
  it('should accept valid course', () => {
    const result = courseSchema.safeParse({
      name: 'Royal Dublin Golf Club',
      location: 'Dublin, Ireland',
      website: 'https://royaldublin.ie',
    })
    expect(result.success).toBe(true)
  })

  it('should accept minimal course', () => {
    const result = courseSchema.safeParse({
      name: 'Local Course',
    })
    expect(result.success).toBe(true)
  })

  it('should reject short name', () => {
    const result = courseSchema.safeParse({
      name: 'A',
    })
    expect(result.success).toBe(false)
  })

  it('should accept empty website', () => {
    const result = courseSchema.safeParse({
      name: 'Local Course',
      website: '',
    })
    expect(result.success).toBe(true)
  })

  it('should reject invalid URL', () => {
    const result = courseSchema.safeParse({
      name: 'Local Course',
      website: 'not-a-url',
    })
    expect(result.success).toBe(false)
  })
})

describe('Tee Schema Validation', () => {
  const validHoles = Array.from({ length: 18 }, (_, i) => ({
    hole: i + 1,
    par: i % 3 === 0 ? 3 : i % 3 === 1 ? 4 : 5,
    strokeIndex: i + 1,
    yards: 350 + i * 10,
  }))

  it('should accept valid tee', () => {
    const result = teeSchema.safeParse({
      name: 'White Tees',
      colour: 'white',
      gender: 'mens',
      par: 72,
      courseRating: 70.5,
      slopeRating: 120,
      holes: validHoles,
    })
    expect(result.success).toBe(true)
  })

  it('should accept null ratings (quick setup)', () => {
    const result = teeSchema.safeParse({
      name: 'White Tees',
      par: 72,
      courseRating: null,
      slopeRating: null,
      holes: validHoles,
    })
    expect(result.success).toBe(true)
  })

  it('should reject par below 60', () => {
    const result = teeSchema.safeParse({
      name: 'White Tees',
      par: 59,
      courseRating: null,
      slopeRating: null,
      holes: validHoles,
    })
    expect(result.success).toBe(false)
  })

  it('should reject par above 80', () => {
    const result = teeSchema.safeParse({
      name: 'White Tees',
      par: 81,
      courseRating: null,
      slopeRating: null,
      holes: validHoles,
    })
    expect(result.success).toBe(false)
  })

  it('should reject wrong number of holes', () => {
    const result = teeSchema.safeParse({
      name: 'White Tees',
      par: 72,
      courseRating: null,
      slopeRating: null,
      holes: validHoles.slice(0, 9), // Only 9 holes
    })
    expect(result.success).toBe(false)
  })
})

describe('Course Rating Validation', () => {
  const isValidCourseRating = (rating: number): boolean => {
    return rating >= 55 && rating <= 85
  }

  it('should accept typical ratings', () => {
    expect(isValidCourseRating(70.5)).toBe(true)
    expect(isValidCourseRating(72.0)).toBe(true)
    expect(isValidCourseRating(68.3)).toBe(true)
  })

  it('should reject out of range', () => {
    expect(isValidCourseRating(54)).toBe(false)
    expect(isValidCourseRating(86)).toBe(false)
  })
})

describe('Slope Rating Validation', () => {
  const isValidSlopeRating = (slope: number): boolean => {
    return slope >= 55 && slope <= 155
  }

  const getSlopeDifficulty = (slope: number): string => {
    if (slope < 100) return 'Easy'
    if (slope < 120) return 'Standard'
    if (slope < 140) return 'Difficult'
    return 'Very Difficult'
  }

  it('should accept typical slopes', () => {
    expect(isValidSlopeRating(113)).toBe(true) // Standard
    expect(isValidSlopeRating(120)).toBe(true)
    expect(isValidSlopeRating(135)).toBe(true)
  })

  it('should categorize difficulty', () => {
    expect(getSlopeDifficulty(90)).toBe('Easy')
    expect(getSlopeDifficulty(113)).toBe('Standard')
    expect(getSlopeDifficulty(125)).toBe('Difficult')
    expect(getSlopeDifficulty(145)).toBe('Very Difficult')
  })
})

describe('Par Calculation', () => {
  interface Hole {
    par: number
  }

  const calculateTotalPar = (holes: Hole[]): number => {
    return holes.reduce((sum, hole) => sum + hole.par, 0)
  }

  it('should calculate par 72', () => {
    const holes = [
      // Front 9
      { par: 4 }, { par: 4 }, { par: 3 }, { par: 5 }, { par: 4 },
      { par: 4 }, { par: 3 }, { par: 4 }, { par: 5 },
      // Back 9
      { par: 4 }, { par: 4 }, { par: 3 }, { par: 5 }, { par: 4 },
      { par: 4 }, { par: 3 }, { par: 4 }, { par: 5 },
    ]
    expect(calculateTotalPar(holes)).toBe(72)
  })

  it('should calculate par 70', () => {
    const holes = Array(18).fill({ par: 4 }) // All par 4s
    holes[2] = { par: 3 } // One par 3
    holes[7] = { par: 3 } // Another par 3
    expect(calculateTotalPar(holes)).toBe(70)
  })
})

describe('Stroke Index Validation', () => {
  interface Hole {
    strokeIndex: number
  }

  const validateStrokeIndexes = (holes: Hole[]): { valid: boolean; error?: string } => {
    const indexes = holes.map(h => h.strokeIndex)
    const uniqueIndexes = new Set(indexes)

    if (indexes.length !== 18) {
      return { valid: false, error: 'Must have exactly 18 holes' }
    }

    if (uniqueIndexes.size !== 18) {
      return { valid: false, error: 'Each stroke index (1-18) must be used exactly once' }
    }

    const hasAllIndexes = Array.from({ length: 18 }, (_, i) => i + 1)
      .every(i => indexes.includes(i))

    if (!hasAllIndexes) {
      return { valid: false, error: 'Stroke indexes must be 1-18' }
    }

    return { valid: true }
  }

  it('should accept valid stroke indexes', () => {
    const holes = Array.from({ length: 18 }, (_, i) => ({ strokeIndex: i + 1 }))
    const result = validateStrokeIndexes(holes)
    expect(result.valid).toBe(true)
  })

  it('should reject duplicate indexes', () => {
    const holes = Array.from({ length: 18 }, (_, i) => ({
      strokeIndex: i < 17 ? i + 1 : 1, // Last hole duplicates first
    }))
    const result = validateStrokeIndexes(holes)
    expect(result.valid).toBe(false)
  })

  it('should reject missing indexes', () => {
    const holes = Array.from({ length: 18 }, (_, i) => ({
      strokeIndex: i + 2, // Missing 1, has 2-19
    }))
    const result = validateStrokeIndexes(holes)
    expect(result.valid).toBe(false)
  })
})

describe('Hole Par Validation', () => {
  const isValidHolePar = (par: number): boolean => {
    return par >= 3 && par <= 5
  }

  it('should accept valid pars', () => {
    expect(isValidHolePar(3)).toBe(true)
    expect(isValidHolePar(4)).toBe(true)
    expect(isValidHolePar(5)).toBe(true)
  })

  it('should reject invalid pars', () => {
    expect(isValidHolePar(2)).toBe(false)
    expect(isValidHolePar(6)).toBe(false)
  })
})
