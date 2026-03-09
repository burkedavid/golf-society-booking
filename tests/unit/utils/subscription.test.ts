import { generateSubscriptionReference } from '@/lib/subscription'

describe('generateSubscriptionReference', () => {
  it('should generate correct format for standard input', () => {
    const result = generateSubscriptionReference('David Burke', 'IGS001', 2026)
    expect(result).toBe('SUB26-BURKE-001')
  })

  it('should use last name from multi-part names', () => {
    const result = generateSubscriptionReference("Sean O'Sullivan", 'IGS042', 2026)
    expect(result).toBe('SUB26-OSULLI-042')
  })

  it('should remove apostrophes from surnames', () => {
    const result = generateSubscriptionReference("Patrick O'Brien", 'IGS010', 2026)
    expect(result).toBe('SUB26-OBRIEN-010')
  })

  it('should remove hyphens from surnames', () => {
    const result = generateSubscriptionReference('Mary Smith-Jones', 'IGS005', 2026)
    expect(result).toBe('SUB26-SMITHJ-005')
  })

  it('should truncate long surnames to 6 characters', () => {
    const result = generateSubscriptionReference('John Fitzpatrick', 'IGS020', 2026)
    expect(result).toBe('SUB26-FITZPA-020')
  })

  it('should handle short surnames without padding', () => {
    const result = generateSubscriptionReference('Tom Lee', 'IGS003', 2025)
    expect(result).toBe('SUB25-LEE-003')
  })

  it('should extract correct 2-digit year', () => {
    expect(generateSubscriptionReference('A B', 'IGS001', 2025)).toContain('SUB25-')
    expect(generateSubscriptionReference('A B', 'IGS001', 2030)).toContain('SUB30-')
  })

  it('should pad member number suffix to 3 digits', () => {
    const result = generateSubscriptionReference('Test User', 'IGS1', 2026)
    expect(result).toBe('SUB26-USER-001')
  })

  it('should handle member number with no leading zeros', () => {
    const result = generateSubscriptionReference('Test User', 'IGS42', 2026)
    expect(result).toBe('SUB26-USER-042')
  })

  it('should use MEMBER as fallback for empty name parts', () => {
    const result = generateSubscriptionReference(' ', 'IGS001', 2026)
    expect(result).toBe('SUB26-MEMBER-001')
  })

  it('should uppercase the surname', () => {
    const result = generateSubscriptionReference('john burke', 'IGS001', 2026)
    expect(result).toBe('SUB26-BURKE-001')
  })

  it('should handle single name', () => {
    const result = generateSubscriptionReference('Madonna', 'IGS099', 2026)
    expect(result).toBe('SUB26-MADONN-099')
  })

  it('should produce different references for different members with same surname', () => {
    const ref1 = generateSubscriptionReference('John Smith', 'IGS001', 2026)
    const ref2 = generateSubscriptionReference('Jane Smith', 'IGS002', 2026)
    expect(ref1).not.toBe(ref2)
    expect(ref1).toBe('SUB26-SMITH-001')
    expect(ref2).toBe('SUB26-SMITH-002')
  })

  it('should produce different references for different years', () => {
    const ref1 = generateSubscriptionReference('John Smith', 'IGS001', 2025)
    const ref2 = generateSubscriptionReference('John Smith', 'IGS001', 2026)
    expect(ref1).not.toBe(ref2)
  })

  it('should handle trimming whitespace from name', () => {
    const result = generateSubscriptionReference('  David Burke  ', 'IGS001', 2026)
    expect(result).toBe('SUB26-BURKE-001')
  })
})
