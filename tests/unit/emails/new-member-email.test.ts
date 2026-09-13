import { getNewMemberEmailContent, NewMemberEmailData } from '@/lib/new-member-email'

function makeData(overrides: Partial<NewMemberEmailData> = {}): NewMemberEmailData {
  return {
    name: 'Seamus O\'Sullivan',
    email: 'seamus@email.com',
    phone: '+44 7700 900456',
    memberNumber: 'IGS042',
    membershipType: 'full',
    handicap: 18,
    placeOfBirth: 'Dublin',
    homeGolfClub: 'Royal Dublin',
    proposingMember: 'Patrick Murphy',
    createdAt: new Date('2026-03-01T14:30:00'),
    ...overrides,
  }
}

describe('getNewMemberEmailContent', () => {
  it('returns an HTML string', () => {
    const result = getNewMemberEmailContent(makeData())
    expect(typeof result).toBe('string')
    expect(result).toContain('<!DOCTYPE html>')
  })

  it('includes the member name (HTML-escaped)', () => {
    const result = getNewMemberEmailContent(makeData())
    expect(result).toContain('Seamus O&#39;Sullivan')
    expect(result).not.toContain("Seamus O'Sullivan")
  })

  it('includes the member email', () => {
    const result = getNewMemberEmailContent(makeData())
    expect(result).toContain('seamus@email.com')
    expect(result).toContain('mailto:seamus@email.com')
  })

  it('includes the member phone', () => {
    const result = getNewMemberEmailContent(makeData())
    expect(result).toContain('+44 7700 900456')
    expect(result).toContain('tel:+44 7700 900456')
  })

  it('includes the member number', () => {
    const result = getNewMemberEmailContent(makeData())
    expect(result).toContain('IGS042')
  })

  it('includes the handicap', () => {
    const result = getNewMemberEmailContent(makeData())
    expect(result).toContain('18')
  })

  it('shows Full Member label for full membership type', () => {
    const result = getNewMemberEmailContent(makeData({ membershipType: 'full' }))
    expect(result).toContain('Full Member')
  })

  it('shows Associate Member label for associate membership type', () => {
    const result = getNewMemberEmailContent(makeData({ membershipType: 'associate' }))
    expect(result).toContain('Associate Member')
  })

  it('uses green badge style for full membership', () => {
    const result = getNewMemberEmailContent(makeData({ membershipType: 'full' }))
    expect(result).toContain('background-color: #d1fae5; color: #059669;')
  })

  it('uses amber badge style for associate membership', () => {
    const result = getNewMemberEmailContent(makeData({ membershipType: 'associate' }))
    expect(result).toContain('background-color: #fef3c7; color: #d97706;')
  })

  it('includes place of birth when provided', () => {
    const result = getNewMemberEmailContent(makeData())
    expect(result).toContain('Place of Birth')
    expect(result).toContain('Dublin')
  })

  it('excludes place of birth when null', () => {
    const result = getNewMemberEmailContent(makeData({ placeOfBirth: null }))
    expect(result).not.toContain('Place of Birth')
  })

  it('excludes place of birth when undefined', () => {
    const data = makeData()
    delete (data as Record<string, unknown>).placeOfBirth
    const result = getNewMemberEmailContent(data)
    expect(result).not.toContain('Place of Birth')
  })

  it('includes home golf club when provided', () => {
    const result = getNewMemberEmailContent(makeData())
    expect(result).toContain('Home Golf Club')
    expect(result).toContain('Royal Dublin')
  })

  it('excludes home golf club when null', () => {
    const result = getNewMemberEmailContent(makeData({ homeGolfClub: null }))
    expect(result).not.toContain('Home Golf Club')
  })

  it('includes proposing member (referred by) when provided', () => {
    const result = getNewMemberEmailContent(makeData())
    expect(result).toContain('Referred By')
    expect(result).toContain('Patrick Murphy')
  })

  it('excludes proposing member when null', () => {
    const result = getNewMemberEmailContent(makeData({ proposingMember: null }))
    expect(result).not.toContain('Referred By')
  })

  it('includes Additional Info section when optional fields are present', () => {
    const result = getNewMemberEmailContent(makeData())
    expect(result).toContain('Additional Info')
  })

  it('excludes Additional Info section when no optional fields', () => {
    const result = getNewMemberEmailContent(makeData({
      placeOfBirth: null,
      homeGolfClub: null,
      proposingMember: null,
    }))
    expect(result).not.toContain('Additional Info')
  })

  it('includes the registration timestamp', () => {
    const result = getNewMemberEmailContent(makeData())
    expect(result).toContain('Registered')
    // The exact format depends on locale, but should contain date parts
    expect(result).toContain('2026')
  })

  it('includes NEW MEMBER badge', () => {
    const result = getNewMemberEmailContent(makeData())
    expect(result).toContain('NEW MEMBER')
  })

  it('includes Irish Golf Society Scotland branding', () => {
    const result = getNewMemberEmailContent(makeData())
    expect(result).toContain('Irish Golf Society Scotland')
    expect(result).toContain('Est. 1994')
  })

  it('includes automated notification footer', () => {
    const result = getNewMemberEmailContent(makeData())
    expect(result).toContain('Automated notification from the membership system')
  })
})
