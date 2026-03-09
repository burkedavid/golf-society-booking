import {
  getSubscriptionEmailContent,
  EMAIL_TYPE_INFO,
  SubscriptionEmailMember,
  SubscriptionEmailType,
} from '@/lib/subscription-emails'

function makeMember(overrides: Partial<SubscriptionEmailMember> = {}): SubscriptionEmailMember {
  return {
    name: 'Seamus O\'Sullivan',
    email: 'seamus@email.com',
    subscriptionReference: 'OSULLIVAN-SUB-2026-A1B2',
    ...overrides,
  }
}

const currentYear = new Date().getFullYear()

describe('getSubscriptionEmailContent', () => {
  describe.each<SubscriptionEmailType>(['welcome', 'reminder', 'final'])('email type: %s', (emailType) => {
    it('returns an object with subject and html properties', () => {
      const result = getSubscriptionEmailContent(emailType, makeMember())
      expect(result).toHaveProperty('subject')
      expect(result).toHaveProperty('html')
      expect(typeof result.subject).toBe('string')
      expect(typeof result.html).toBe('string')
    })

    it('includes member first name in the HTML', () => {
      const result = getSubscriptionEmailContent(emailType, makeMember())
      expect(result.html).toContain('Hi Seamus')
    })

    it('includes the subscription reference', () => {
      const result = getSubscriptionEmailContent(emailType, makeMember())
      expect(result.html).toContain('OSULLIVAN-SUB-2026-A1B2')
    })

    it('falls back to Contact Secretary when subscriptionReference is null', () => {
      const result = getSubscriptionEmailContent(emailType, makeMember({ subscriptionReference: null }))
      expect(result.html).toContain('Contact Secretary')
    })

    it('includes Irish Golf Society Scotland branding', () => {
      const result = getSubscriptionEmailContent(emailType, makeMember())
      expect(result.html).toContain('Irish Golf Society Scotland')
      expect(result.html).toContain('Est. 1985')
    })

    it('includes Your Payment Reference section', () => {
      const result = getSubscriptionEmailContent(emailType, makeMember())
      expect(result.html).toContain('Your Payment Reference')
    })

    it('contains valid HTML', () => {
      const result = getSubscriptionEmailContent(emailType, makeMember())
      expect(result.html).toContain('<!DOCTYPE html>')
      expect(result.html).toContain('</html>')
    })
  })

  describe('welcome email', () => {
    it('includes the current year and Membership in the subject', () => {
      const result = getSubscriptionEmailContent('welcome', makeMember())
      expect(result.subject).toContain(`${currentYear} Membership`)
      expect(result.subject).toContain('Early Bird')
    })

    it('includes EARLY BIRD badge', () => {
      const result = getSubscriptionEmailContent('welcome', makeMember())
      expect(result.html).toContain('EARLY BIRD')
    })

    it('includes pricing table with all tiers', () => {
      const result = getSubscriptionEmailContent('welcome', makeMember())
      expect(result.html).toContain('£90')
      expect(result.html).toContain('£100')
      expect(result.html).toContain('£110')
    })

    it('includes 1 Apr, 1 May, After 1 Jun labels', () => {
      const result = getSubscriptionEmailContent('welcome', makeMember())
      expect(result.html).toContain('1 Apr')
      expect(result.html).toContain('1 May')
      expect(result.html).toContain('After 1 Jun')
    })

    it('mentions save up to £20', () => {
      const result = getSubscriptionEmailContent('welcome', makeMember())
      expect(result.html).toContain('save up to £20')
    })

    it('uses green accent color', () => {
      const result = getSubscriptionEmailContent('welcome', makeMember())
      expect(result.html).toContain('#059669')
    })
  })

  describe('reminder email', () => {
    it('includes Reminder in the subject', () => {
      const result = getSubscriptionEmailContent('reminder', makeMember())
      expect(result.subject).toContain('Reminder')
      expect(result.subject).toContain('Early Bird Deadline')
    })

    it('includes REMINDER badge', () => {
      const result = getSubscriptionEmailContent('reminder', makeMember())
      expect(result.html).toContain('REMINDER')
    })

    it('includes Deadline Approaching heading', () => {
      const result = getSubscriptionEmailContent('reminder', makeMember())
      expect(result.html).toContain('Deadline Approaching')
    })

    it('includes pricing table', () => {
      const result = getSubscriptionEmailContent('reminder', makeMember())
      expect(result.html).toContain('£90')
      expect(result.html).toContain('£100')
      expect(result.html).toContain('£110')
    })

    it('uses amber accent color', () => {
      const result = getSubscriptionEmailContent('reminder', makeMember())
      expect(result.html).toContain('#d97706')
    })
  })

  describe('final email', () => {
    it('includes current year and Payment Outstanding in the subject', () => {
      const result = getSubscriptionEmailContent('final', makeMember())
      expect(result.subject).toContain(`${currentYear} Membership`)
      expect(result.subject).toContain('Payment Outstanding')
    })

    it('includes ACTION REQUIRED badge', () => {
      const result = getSubscriptionEmailContent('final', makeMember())
      expect(result.html).toContain('ACTION REQUIRED')
    })

    it('includes Payment Outstanding heading', () => {
      const result = getSubscriptionEmailContent('final', makeMember())
      expect(result.html).toContain('Payment Outstanding')
    })

    it('includes Amount Due of £110', () => {
      const result = getSubscriptionEmailContent('final', makeMember())
      expect(result.html).toContain('Amount Due')
      expect(result.html).toContain('£110')
    })

    it('includes Already paid message', () => {
      const result = getSubscriptionEmailContent('final', makeMember())
      expect(result.html).toContain('Already paid')
    })

    it('uses red accent color', () => {
      const result = getSubscriptionEmailContent('final', makeMember())
      expect(result.html).toContain('#dc2626')
    })
  })
})

describe('EMAIL_TYPE_INFO', () => {
  it('has entries for welcome, reminder, and final', () => {
    expect(EMAIL_TYPE_INFO).toHaveProperty('welcome')
    expect(EMAIL_TYPE_INFO).toHaveProperty('reminder')
    expect(EMAIL_TYPE_INFO).toHaveProperty('final')
  })

  it('welcome has correct properties', () => {
    expect(EMAIL_TYPE_INFO.welcome.name).toBe('Welcome Email')
    expect(EMAIL_TYPE_INFO.welcome.description).toBe('Early bird pricing info')
    expect(EMAIL_TYPE_INFO.welcome.color).toBe('text-green-600')
    expect(EMAIL_TYPE_INFO.welcome.bgColor).toBe('bg-green-50')
  })

  it('reminder has correct properties', () => {
    expect(EMAIL_TYPE_INFO.reminder.name).toBe('Reminder Email')
    expect(EMAIL_TYPE_INFO.reminder.description).toBe('Deadline approaching')
    expect(EMAIL_TYPE_INFO.reminder.color).toBe('text-amber-600')
    expect(EMAIL_TYPE_INFO.reminder.bgColor).toBe('bg-amber-50')
  })

  it('final has correct properties', () => {
    expect(EMAIL_TYPE_INFO.final.name).toBe('Final Notice')
    expect(EMAIL_TYPE_INFO.final.description).toBe('Payment outstanding')
    expect(EMAIL_TYPE_INFO.final.color).toBe('text-red-600')
    expect(EMAIL_TYPE_INFO.final.bgColor).toBe('bg-red-50')
  })
})
