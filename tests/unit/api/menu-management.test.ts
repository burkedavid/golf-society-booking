import { describe, it, expect } from 'vitest'
import { z } from 'zod'

/**
 * Menu Management Tests
 *
 * Tests for menu and meal option handling including:
 * - Menu schema validation
 * - Allergen handling
 * - Menu item ID generation
 */

// Menu item schema
const menuItemSchema = z.object({
  id: z.string().optional(),
  name: z.string().min(1),
  description: z.string().optional(),
  dietary: z.array(z.string()).optional(),
  allergens: z.array(z.string()).optional(),
})

const menuSchema = z.object({
  starter: z.array(menuItemSchema).optional(),
  mainCourse: z.array(menuItemSchema),
  dessert: z.array(menuItemSchema),
})

describe('Menu Item Schema Validation', () => {
  it('should accept valid menu item', () => {
    const result = menuItemSchema.safeParse({
      name: 'Roast Beef',
      description: 'Served with Yorkshire pudding and gravy',
      dietary: ['gluten-free'],
      allergens: ['celery', 'mustard'],
    })
    expect(result.success).toBe(true)
  })

  it('should accept minimal menu item', () => {
    const result = menuItemSchema.safeParse({
      name: 'Soup of the Day',
    })
    expect(result.success).toBe(true)
  })

  it('should reject empty name', () => {
    const result = menuItemSchema.safeParse({
      name: '',
    })
    expect(result.success).toBe(false)
  })

  it('should accept with generated ID', () => {
    const result = menuItemSchema.safeParse({
      id: 'roast-beef',
      name: 'Roast Beef',
    })
    expect(result.success).toBe(true)
  })
})

describe('Menu Schema Validation', () => {
  const validMainCourse = [
    { name: 'Roast Beef' },
    { name: 'Grilled Salmon' },
  ]
  const validDessert = [
    { name: 'Chocolate Cake' },
    { name: 'Ice Cream' },
  ]

  it('should accept menu without starters', () => {
    const result = menuSchema.safeParse({
      mainCourse: validMainCourse,
      dessert: validDessert,
    })
    expect(result.success).toBe(true)
  })

  it('should accept full menu with starters', () => {
    const result = menuSchema.safeParse({
      starter: [{ name: 'Soup' }, { name: 'Salad' }],
      mainCourse: validMainCourse,
      dessert: validDessert,
    })
    expect(result.success).toBe(true)
  })

  it('should require main course', () => {
    const result = menuSchema.safeParse({
      dessert: validDessert,
    })
    expect(result.success).toBe(false)
  })

  it('should require dessert', () => {
    const result = menuSchema.safeParse({
      mainCourse: validMainCourse,
    })
    expect(result.success).toBe(false)
  })

  it('should accept empty starter array', () => {
    const result = menuSchema.safeParse({
      starter: [],
      mainCourse: validMainCourse,
      dessert: validDessert,
    })
    expect(result.success).toBe(true)
  })
})

describe('Menu Item ID Generation', () => {
  const generateMenuItemId = (name: string): string => {
    return name
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '')
  }

  it('should generate kebab-case ID', () => {
    expect(generateMenuItemId('Roast Beef')).toBe('roast-beef')
    expect(generateMenuItemId('Chocolate Cake')).toBe('chocolate-cake')
  })

  it('should handle special characters', () => {
    expect(generateMenuItemId("Chef's Special")).toBe('chef-s-special')
    expect(generateMenuItemId('Fish & Chips')).toBe('fish-chips')
  })

  it('should handle multiple spaces', () => {
    expect(generateMenuItemId('Soup   of   the   Day')).toBe('soup-of-the-day')
  })

  it('should trim leading/trailing hyphens', () => {
    expect(generateMenuItemId(' Soup ')).toBe('soup')
  })
})

describe('Allergen Handling', () => {
  const COMMON_ALLERGENS = [
    'gluten', 'crustaceans', 'eggs', 'fish', 'peanuts',
    'soybeans', 'milk', 'nuts', 'celery', 'mustard',
    'sesame', 'sulphites', 'lupin', 'molluscs'
  ]

  const formatAllergens = (allergens: string[]): string => {
    if (allergens.length === 0) return ''
    return `Contains: ${allergens.join(', ')}`
  }

  const isValidAllergen = (allergen: string): boolean => {
    return COMMON_ALLERGENS.includes(allergen.toLowerCase())
  }

  it('should format allergen list', () => {
    expect(formatAllergens(['gluten', 'milk'])).toBe('Contains: gluten, milk')
    expect(formatAllergens(['eggs'])).toBe('Contains: eggs')
    expect(formatAllergens([])).toBe('')
  })

  it('should validate common allergens', () => {
    expect(isValidAllergen('gluten')).toBe(true)
    expect(isValidAllergen('milk')).toBe(true)
    expect(isValidAllergen('nuts')).toBe(true)
    expect(isValidAllergen('unknown')).toBe(false)
  })
})

describe('Dietary Tags', () => {
  const DIETARY_TAGS = ['vegetarian', 'vegan', 'gluten-free', 'dairy-free']

  const formatDietaryTags = (tags: string[]): string => {
    return tags.map(tag => {
      switch (tag) {
        case 'vegetarian': return '🥬 Vegetarian'
        case 'vegan': return '🌱 Vegan'
        case 'gluten-free': return '🌾 Gluten-Free'
        case 'dairy-free': return '🥛 Dairy-Free'
        default: return tag
      }
    }).join(' | ')
  }

  it('should format dietary tags with icons', () => {
    expect(formatDietaryTags(['vegetarian'])).toBe('🥬 Vegetarian')
    expect(formatDietaryTags(['vegan', 'gluten-free'])).toBe('🌱 Vegan | 🌾 Gluten-Free')
  })

  it('should handle empty tags', () => {
    expect(formatDietaryTags([])).toBe('')
  })
})

describe('Menu Availability', () => {
  const hasMenuItems = (menu: { starter?: unknown[]; mainCourse?: unknown[]; dessert?: unknown[] }): boolean => {
    const hasMain = (menu.mainCourse?.length ?? 0) > 0
    const hasDessert = (menu.dessert?.length ?? 0) > 0
    return hasMain && hasDessert
  }

  const shouldEnableMealOrdering = (menu: { mainCourse?: unknown[]; dessert?: unknown[] }): boolean => {
    return hasMenuItems(menu)
  }

  it('should detect valid menu', () => {
    expect(hasMenuItems({
      mainCourse: [{ name: 'Beef' }],
      dessert: [{ name: 'Cake' }],
    })).toBe(true)
  })

  it('should detect incomplete menu', () => {
    expect(hasMenuItems({
      mainCourse: [{ name: 'Beef' }],
      dessert: [],
    })).toBe(false)

    expect(hasMenuItems({
      mainCourse: [],
      dessert: [{ name: 'Cake' }],
    })).toBe(false)
  })

  it('should enable ordering with complete menu', () => {
    expect(shouldEnableMealOrdering({
      mainCourse: [{ name: 'Beef' }],
      dessert: [{ name: 'Cake' }],
    })).toBe(true)
  })
})

describe('Menu JSON Parsing', () => {
  const safeJsonParse = <T>(json: string, fallback: T): T => {
    try {
      return JSON.parse(json) as T
    } catch {
      return fallback
    }
  }

  it('should parse valid JSON', () => {
    const json = '{"mainCourse":[{"name":"Beef"}]}'
    const result = safeJsonParse(json, { mainCourse: [] })
    expect(result.mainCourse[0].name).toBe('Beef')
  })

  it('should return fallback for invalid JSON', () => {
    const json = 'not valid json'
    const fallback = { mainCourse: [] }
    const result = safeJsonParse(json, fallback)
    expect(result).toBe(fallback)
  })

  it('should return fallback for empty string', () => {
    const fallback = { mainCourse: [] }
    const result = safeJsonParse('', fallback)
    expect(result).toBe(fallback)
  })
})

describe('Menu Option Count', () => {
  const countMenuOptions = (menu: { starter?: unknown[]; mainCourse?: unknown[]; dessert?: unknown[] }): number => {
    return (menu.starter?.length ?? 0) +
           (menu.mainCourse?.length ?? 0) +
           (menu.dessert?.length ?? 0)
  }

  it('should count all options', () => {
    expect(countMenuOptions({
      starter: [1, 2],
      mainCourse: [1, 2, 3],
      dessert: [1, 2],
    })).toBe(7)
  })

  it('should handle missing sections', () => {
    expect(countMenuOptions({
      mainCourse: [1, 2],
      dessert: [1],
    })).toBe(3)
  })
})
