import { describe, it, expect } from 'vitest'
import { z } from 'zod'

/**
 * Member Management Tests
 *
 * Tests for the admin member CRUD operations including:
 * - Schema validation for create/update
 * - Member number generation
 * - Email uniqueness
 * - Subscription management
 * - Password requirements
 */

// Schemas extracted from the API routes
const createMemberSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  email: z.string().email('Invalid email address'),
  phone: z.string().optional(),
  handicap: z.number().min(0).max(54, 'Handicap must be between 0 and 54'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  placeOfBirth: z.string().optional(),
  homeGolfClub: z.string().optional(),
  proposingMember: z.string().optional()
})

const updateMemberSchema = z.object({
  name: z.string().min(2).optional(),
  email: z.string().email().optional(),
  phone: z.string().optional(),
  handicap: z.number().min(0).max(54).optional(),
  placeOfBirth: z.string().optional(),
  homeGolfClub: z.string().optional(),
  proposingMember: z.string().optional(),
  subscriptionPaid: z.boolean().optional(),
})

describe('Create Member Schema Validation', () => {
  it('should accept valid member data', () => {
    const result = createMemberSchema.safeParse({
      name: 'John Smith',
      email: 'john@example.com',
      handicap: 18.5,
      password: 'password123'
    })
    expect(result.success).toBe(true)
  })

  it('should accept all optional fields', () => {
    const result = createMemberSchema.safeParse({
      name: 'John Smith',
      email: 'john@example.com',
      handicap: 18.5,
      password: 'password123',
      phone: '+44 123 456 7890',
      placeOfBirth: 'Dublin',
      homeGolfClub: 'Royal Dublin',
      proposingMember: 'Mike Jones'
    })
    expect(result.success).toBe(true)
  })

  describe('Name validation', () => {
    it('should reject name less than 2 characters', () => {
      const result = createMemberSchema.safeParse({
        name: 'J',
        email: 'john@example.com',
        handicap: 18,
        password: 'password123'
      })
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.errors[0].message).toContain('2 characters')
      }
    })

    it('should accept 2 character name', () => {
      const result = createMemberSchema.safeParse({
        name: 'Jo',
        email: 'jo@example.com',
        handicap: 18,
        password: 'password123'
      })
      expect(result.success).toBe(true)
    })

    it('should reject empty name', () => {
      const result = createMemberSchema.safeParse({
        name: '',
        email: 'john@example.com',
        handicap: 18,
        password: 'password123'
      })
      expect(result.success).toBe(false)
    })
  })

  describe('Email validation', () => {
    it('should reject invalid email', () => {
      const result = createMemberSchema.safeParse({
        name: 'John Smith',
        email: 'not-an-email',
        handicap: 18,
        password: 'password123'
      })
      expect(result.success).toBe(false)
    })

    it('should reject email without domain', () => {
      const result = createMemberSchema.safeParse({
        name: 'John Smith',
        email: 'john@',
        handicap: 18,
        password: 'password123'
      })
      expect(result.success).toBe(false)
    })

    it('should accept valid email formats', () => {
      const validEmails = [
        'john@example.com',
        'john.smith@example.co.uk',
        'john+tag@example.com',
        'john_smith@example.org',
      ]

      validEmails.forEach(email => {
        const result = createMemberSchema.safeParse({
          name: 'John Smith',
          email,
          handicap: 18,
          password: 'password123'
        })
        expect(result.success).toBe(true)
      })
    })
  })

  describe('Handicap validation', () => {
    it('should accept 0 handicap (scratch)', () => {
      const result = createMemberSchema.safeParse({
        name: 'John Smith',
        email: 'john@example.com',
        handicap: 0,
        password: 'password123'
      })
      expect(result.success).toBe(true)
    })

    it('should accept 54 handicap (maximum)', () => {
      const result = createMemberSchema.safeParse({
        name: 'John Smith',
        email: 'john@example.com',
        handicap: 54,
        password: 'password123'
      })
      expect(result.success).toBe(true)
    })

    it('should accept decimal handicap', () => {
      const result = createMemberSchema.safeParse({
        name: 'John Smith',
        email: 'john@example.com',
        handicap: 18.7,
        password: 'password123'
      })
      expect(result.success).toBe(true)
    })

    it('should reject negative handicap', () => {
      const result = createMemberSchema.safeParse({
        name: 'John Smith',
        email: 'john@example.com',
        handicap: -1,
        password: 'password123'
      })
      expect(result.success).toBe(false)
    })

    it('should reject handicap over 54', () => {
      const result = createMemberSchema.safeParse({
        name: 'John Smith',
        email: 'john@example.com',
        handicap: 55,
        password: 'password123'
      })
      expect(result.success).toBe(false)
    })
  })

  describe('Password validation', () => {
    it('should reject password less than 8 characters', () => {
      const result = createMemberSchema.safeParse({
        name: 'John Smith',
        email: 'john@example.com',
        handicap: 18,
        password: 'short'
      })
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.errors[0].message).toContain('8 characters')
      }
    })

    it('should accept 8 character password', () => {
      const result = createMemberSchema.safeParse({
        name: 'John Smith',
        email: 'john@example.com',
        handicap: 18,
        password: '12345678'
      })
      expect(result.success).toBe(true)
    })

    it('should accept long password', () => {
      const result = createMemberSchema.safeParse({
        name: 'John Smith',
        email: 'john@example.com',
        handicap: 18,
        password: 'this_is_a_very_long_password_123!'
      })
      expect(result.success).toBe(true)
    })
  })
})

describe('Update Member Schema Validation', () => {
  it('should accept empty update (no changes)', () => {
    const result = updateMemberSchema.safeParse({})
    expect(result.success).toBe(true)
  })

  it('should accept partial update', () => {
    const result = updateMemberSchema.safeParse({
      name: 'New Name',
      handicap: 20
    })
    expect(result.success).toBe(true)
  })

  it('should accept subscription update', () => {
    const result = updateMemberSchema.safeParse({
      subscriptionPaid: true
    })
    expect(result.success).toBe(true)
  })

  it('should reject invalid email in update', () => {
    const result = updateMemberSchema.safeParse({
      email: 'not-valid'
    })
    expect(result.success).toBe(false)
  })
})

describe('Member Number Generation', () => {
  // IGS format: IGS001, IGS002, etc.
  const generateMemberNumber = (lastNumber: string | null): string => {
    if (!lastNumber) {
      return 'IGS001'
    }
    const num = parseInt(lastNumber.replace('IGS', ''))
    const nextNum = num + 1
    return `IGS${nextNum.toString().padStart(3, '0')}`
  }

  it('should generate IGS001 for first member', () => {
    expect(generateMemberNumber(null)).toBe('IGS001')
  })

  it('should increment correctly', () => {
    expect(generateMemberNumber('IGS001')).toBe('IGS002')
    expect(generateMemberNumber('IGS009')).toBe('IGS010')
    expect(generateMemberNumber('IGS099')).toBe('IGS100')
  })

  it('should handle three digit numbers', () => {
    expect(generateMemberNumber('IGS100')).toBe('IGS101')
    expect(generateMemberNumber('IGS999')).toBe('IGS1000')
  })
})

describe('Email Uniqueness Check', () => {
  const checkEmailUnique = (
    email: string,
    existingEmails: string[],
    excludeId?: string,
    emailToIdMap?: Map<string, string>
  ): { unique: boolean; error?: string } => {
    const normalizedEmail = email.toLowerCase()

    for (const existing of existingEmails) {
      if (existing.toLowerCase() === normalizedEmail) {
        // If we're updating and it's the same user's email, that's fine
        if (excludeId && emailToIdMap) {
          const existingId = emailToIdMap.get(existing.toLowerCase())
          if (existingId === excludeId) continue
        }
        return { unique: false, error: 'Email already exists' }
      }
    }

    return { unique: true }
  }

  it('should allow new unique email', () => {
    const result = checkEmailUnique('new@example.com', ['existing@example.com'])
    expect(result.unique).toBe(true)
  })

  it('should reject duplicate email', () => {
    const result = checkEmailUnique('existing@example.com', ['existing@example.com'])
    expect(result.unique).toBe(false)
    expect(result.error).toBe('Email already exists')
  })

  it('should be case insensitive', () => {
    const result = checkEmailUnique('EXISTING@EXAMPLE.COM', ['existing@example.com'])
    expect(result.unique).toBe(false)
  })

  it('should allow same email when updating own record', () => {
    const emailMap = new Map([['john@example.com', 'user-1']])
    const result = checkEmailUnique(
      'john@example.com',
      ['john@example.com'],
      'user-1',
      emailMap
    )
    expect(result.unique).toBe(true)
  })

  it('should reject if email belongs to different user', () => {
    const emailMap = new Map([['john@example.com', 'user-1']])
    const result = checkEmailUnique(
      'john@example.com',
      ['john@example.com'],
      'user-2',
      emailMap
    )
    expect(result.unique).toBe(false)
  })
})

describe('Subscription Status', () => {
  interface SubscriptionInfo {
    subscriptionPaid: boolean
    subscriptionYear: number | null
    subscriptionPaidDate: Date | null
  }

  const isSubscriptionCurrent = (info: SubscriptionInfo, currentYear: number): boolean => {
    return info.subscriptionPaid && info.subscriptionYear === currentYear
  }

  it('should return true for current year subscription', () => {
    const info: SubscriptionInfo = {
      subscriptionPaid: true,
      subscriptionYear: 2026,
      subscriptionPaidDate: new Date()
    }
    expect(isSubscriptionCurrent(info, 2026)).toBe(true)
  })

  it('should return false for previous year subscription', () => {
    const info: SubscriptionInfo = {
      subscriptionPaid: true,
      subscriptionYear: 2025,
      subscriptionPaidDate: new Date()
    }
    expect(isSubscriptionCurrent(info, 2026)).toBe(false)
  })

  it('should return false when not paid', () => {
    const info: SubscriptionInfo = {
      subscriptionPaid: false,
      subscriptionYear: null,
      subscriptionPaidDate: null
    }
    expect(isSubscriptionCurrent(info, 2026)).toBe(false)
  })
})

describe('Member Statistics Calculation', () => {
  interface Booking {
    totalCost: number
    createdAt: Date
  }

  const calculateMemberStats = (bookings: Booking[]) => {
    const totalBookings = bookings.length
    const totalSpent = bookings.reduce((sum, b) => sum + b.totalCost, 0)
    const lastBooking = bookings.length > 0
      ? bookings.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())[0]
      : null

    return {
      totalBookings,
      totalSpent,
      lastBookingDate: lastBooking?.createdAt || null
    }
  }

  it('should calculate stats for multiple bookings', () => {
    const bookings: Booking[] = [
      { totalCost: 100, createdAt: new Date('2025-01-01') },
      { totalCost: 150, createdAt: new Date('2025-06-01') },
      { totalCost: 75, createdAt: new Date('2025-03-01') },
    ]

    const stats = calculateMemberStats(bookings)
    expect(stats.totalBookings).toBe(3)
    expect(stats.totalSpent).toBe(325)
    expect(stats.lastBookingDate?.toISOString()).toContain('2025-06-01')
  })

  it('should handle no bookings', () => {
    const stats = calculateMemberStats([])
    expect(stats.totalBookings).toBe(0)
    expect(stats.totalSpent).toBe(0)
    expect(stats.lastBookingDate).toBeNull()
  })

  it('should handle single booking', () => {
    const bookings: Booking[] = [
      { totalCost: 50, createdAt: new Date('2025-01-15') }
    ]

    const stats = calculateMemberStats(bookings)
    expect(stats.totalBookings).toBe(1)
    expect(stats.totalSpent).toBe(50)
    expect(stats.lastBookingDate).not.toBeNull()
  })
})

describe('Member Search', () => {
  interface Member {
    id: string
    name: string
    email: string
    memberNumber: string
  }

  const searchMembers = (members: Member[], query: string): Member[] => {
    const lowerQuery = query.toLowerCase()
    return members.filter(m =>
      m.name.toLowerCase().includes(lowerQuery) ||
      m.email.toLowerCase().includes(lowerQuery) ||
      m.memberNumber.toLowerCase().includes(lowerQuery)
    )
  }

  const sampleMembers: Member[] = [
    { id: '1', name: 'John Smith', email: 'john@example.com', memberNumber: 'IGS001' },
    { id: '2', name: 'Jane Doe', email: 'jane@example.com', memberNumber: 'IGS002' },
    { id: '3', name: 'Michael Johnson', email: 'michael@example.com', memberNumber: 'IGS003' },
  ]

  it('should search by name', () => {
    const results = searchMembers(sampleMembers, 'john')
    expect(results).toHaveLength(2) // John Smith and Michael Johnson
  })

  it('should search by email', () => {
    const results = searchMembers(sampleMembers, 'jane@')
    expect(results).toHaveLength(1)
    expect(results[0].name).toBe('Jane Doe')
  })

  it('should search by member number', () => {
    const results = searchMembers(sampleMembers, 'IGS002')
    expect(results).toHaveLength(1)
    expect(results[0].name).toBe('Jane Doe')
  })

  it('should be case insensitive', () => {
    const results = searchMembers(sampleMembers, 'JOHN')
    expect(results).toHaveLength(2)
  })

  it('should return empty for no match', () => {
    const results = searchMembers(sampleMembers, 'xyz')
    expect(results).toHaveLength(0)
  })

  it('should return all for empty query', () => {
    const results = searchMembers(sampleMembers, '')
    expect(results).toHaveLength(3)
  })
})

describe('Role Management', () => {
  type Role = 'member' | 'admin'

  const canChangeRole = (
    currentUserRole: Role,
    targetUserId: string,
    currentUserId: string
  ): boolean => {
    // Only admins can change roles
    if (currentUserRole !== 'admin') return false
    // Cannot change own role (prevents last admin from demoting themselves)
    if (targetUserId === currentUserId) return false
    return true
  }

  it('should allow admin to change member role', () => {
    expect(canChangeRole('admin', 'user-2', 'admin-1')).toBe(true)
  })

  it('should prevent member from changing roles', () => {
    expect(canChangeRole('member', 'user-2', 'user-1')).toBe(false)
  })

  it('should prevent admin from changing own role', () => {
    expect(canChangeRole('admin', 'admin-1', 'admin-1')).toBe(false)
  })
})
