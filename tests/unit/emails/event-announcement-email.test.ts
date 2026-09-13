import { getEventAnnouncementEmailContent, EventAnnouncementData } from '@/lib/event-announcement-email'

function makeData(overrides: Partial<EventAnnouncementData> = {}): EventAnnouncementData {
  return {
    memberName: 'Seamus O\'Sullivan',
    memberEmail: 'seamus@email.com',
    outing: {
      name: 'Autumn Golf Outing',
      description: 'Beautiful course in the Highlands',
      eventType: 'golf_outing',
      date: new Date('2026-09-20'),
      time: '09:30 AM',
      venue: 'Gleneagles',
      memberPrice: 75.00,
      guestPrice: 85.00,
      guestsEnabled: true,
      registrationDeadline: new Date('2026-09-10'),
    },
    ...overrides,
  }
}

describe('getEventAnnouncementEmailContent', () => {
  it('returns an object with subject and html properties', () => {
    const result = getEventAnnouncementEmailContent(makeData())
    expect(result).toHaveProperty('subject')
    expect(result).toHaveProperty('html')
    expect(typeof result.subject).toBe('string')
    expect(typeof result.html).toBe('string')
  })

  it('includes the outing name in the subject', () => {
    const result = getEventAnnouncementEmailContent(makeData())
    expect(result.subject).toContain('Autumn Golf Outing')
    expect(result.subject).toContain('Booking Now Open')
  })

  it('uses the golf outing emoji in the subject', () => {
    const result = getEventAnnouncementEmailContent(makeData())
    expect(result.subject).toContain('\u26f3')
  })

  it('includes the member first name in the HTML', () => {
    const result = getEventAnnouncementEmailContent(makeData())
    expect(result.html).toContain('Hi Seamus')
  })

  it('includes the outing name in the HTML body', () => {
    const result = getEventAnnouncementEmailContent(makeData())
    expect(result.html).toContain('Autumn Golf Outing')
  })

  it('includes the formatted event date', () => {
    const result = getEventAnnouncementEmailContent(makeData())
    expect(result.html).toContain('20 September 2026')
  })

  it('includes time when provided', () => {
    const result = getEventAnnouncementEmailContent(makeData())
    expect(result.html).toContain('09:30 AM')
  })

  it('excludes time when null', () => {
    const result = getEventAnnouncementEmailContent(makeData({
      outing: { ...makeData().outing, time: null },
    }))
    expect(result.html).not.toContain('09:30 AM')
  })

  it('includes venue when provided', () => {
    const result = getEventAnnouncementEmailContent(makeData())
    expect(result.html).toContain('Gleneagles')
  })

  it('excludes venue when null', () => {
    const result = getEventAnnouncementEmailContent(makeData({
      outing: { ...makeData().outing, venue: null },
    }))
    expect(result.html).not.toContain('Gleneagles')
  })

  it('includes member price when provided', () => {
    const result = getEventAnnouncementEmailContent(makeData())
    expect(result.html).toContain('£75.00')
  })

  it('excludes member price when null', () => {
    const result = getEventAnnouncementEmailContent(makeData({
      outing: { ...makeData().outing, memberPrice: null },
    }))
    expect(result.html).not.toContain('Member Price')
  })

  it('includes guest price when guests enabled and price provided', () => {
    const result = getEventAnnouncementEmailContent(makeData())
    expect(result.html).toContain('£85.00')
    expect(result.html).toContain('Guest Price')
  })

  it('excludes guest price when guests disabled', () => {
    const result = getEventAnnouncementEmailContent(makeData({
      outing: { ...makeData().outing, guestsEnabled: false },
    }))
    expect(result.html).not.toContain('Guest Price')
  })

  it('excludes guest price when guest price is null', () => {
    const result = getEventAnnouncementEmailContent(makeData({
      outing: { ...makeData().outing, guestPrice: null },
    }))
    expect(result.html).not.toContain('Guest Price')
  })

  it('includes description when provided', () => {
    const result = getEventAnnouncementEmailContent(makeData())
    expect(result.html).toContain('Beautiful course in the Highlands')
  })

  it('excludes description when null', () => {
    const result = getEventAnnouncementEmailContent(makeData({
      outing: { ...makeData().outing, description: null },
    }))
    expect(result.html).not.toContain('Beautiful course in the Highlands')
  })

  it('includes registration deadline when provided', () => {
    const result = getEventAnnouncementEmailContent(makeData())
    expect(result.html).toContain('Registration Deadline')
    expect(result.html).toContain('10 September 2026')
  })

  it('excludes registration deadline when null', () => {
    const result = getEventAnnouncementEmailContent(makeData({
      outing: { ...makeData().outing, registrationDeadline: null },
    }))
    expect(result.html).not.toContain('Registration Deadline')
  })

  it('includes the portal URL', () => {
    const result = getEventAnnouncementEmailContent(makeData())
    expect(result.html).toContain('https://igss-portal.vercel.app/')
  })

  it('includes Book Your Place Now CTA', () => {
    const result = getEventAnnouncementEmailContent(makeData())
    expect(result.html).toContain('Book Your Place Now')
  })

  it('includes Irish Golf Society Scotland branding', () => {
    const result = getEventAnnouncementEmailContent(makeData())
    expect(result.html).toContain('Irish Golf Society Scotland')
    expect(result.html).toContain('Est. 1994')
  })

  describe('event type variations', () => {
    it('handles golf_outing event type', () => {
      const result = getEventAnnouncementEmailContent(makeData())
      expect(result.subject).toContain('\u26f3')
      expect(result.html).toContain('NEW GOLF OUTING')
      expect(result.html).toContain('golf outing')
    })

    it('handles christmas_dinner event type', () => {
      const result = getEventAnnouncementEmailContent(makeData({
        outing: { ...makeData().outing, eventType: 'christmas_dinner' },
      }))
      expect(result.subject).toContain('\ud83c\udf84')
      expect(result.html).toContain('NEW CHRISTMAS DINNER')
      expect(result.html).toContain('christmas dinner')
    })

    it('handles agm event type', () => {
      const result = getEventAnnouncementEmailContent(makeData({
        outing: { ...makeData().outing, eventType: 'agm' },
      }))
      expect(result.subject).toContain('\ud83d\udccb')
      expect(result.html).toContain('NEW AGM')
      expect(result.html).toContain('agm')
    })

    it('defaults to golf_outing config for unknown event type', () => {
      const result = getEventAnnouncementEmailContent(makeData({
        outing: { ...makeData().outing, eventType: 'something_else' },
      }))
      expect(result.subject).toContain('\u26f3')
      expect(result.html).toContain('golf outing')
    })
  })

  it('mentions Booking is now open', () => {
    const result = getEventAnnouncementEmailContent(makeData())
    expect(result.html).toContain('Booking is now open')
  })

  describe('HTML escaping of admin-entered text', () => {
    const hostileName = 'Spring <script>alert(1)</script> Outing & Dinner'

    it('escapes the outing name in the HTML body', () => {
      const result = getEventAnnouncementEmailContent(makeData({
        outing: { ...makeData().outing, name: hostileName },
      }))
      expect(result.html).not.toContain('<script>')
      expect(result.html).toContain('Spring &lt;script&gt;alert(1)&lt;/script&gt; Outing &amp; Dinner')
    })

    it('leaves the plain-text subject unescaped', () => {
      const result = getEventAnnouncementEmailContent(makeData({
        outing: { ...makeData().outing, name: hostileName },
      }))
      expect(result.subject).toContain(hostileName)
    })

    it('escapes venue, time and description', () => {
      const result = getEventAnnouncementEmailContent(makeData({
        outing: {
          ...makeData().outing,
          venue: 'Royal "Troon" & Co',
          time: '<b>09:00</b>',
          description: 'Tom & Jerry\'s <i>day</i>',
        },
      }))
      expect(result.html).toContain('Royal &quot;Troon&quot; &amp; Co')
      expect(result.html).toContain('&lt;b&gt;09:00&lt;/b&gt;')
      expect(result.html).toContain('Tom &amp; Jerry&#39;s &lt;i&gt;day&lt;/i&gt;')
      expect(result.html).not.toContain('<b>09:00</b>')
    })

    it('does not double-escape the already-escaped custom message', () => {
      const result = getEventAnnouncementEmailContent(makeData(), { customMessage: 'Bring & share' })
      expect(result.html).toContain('Bring &amp; share')
      expect(result.html).not.toContain('&amp;amp;')
    })
  })
})
