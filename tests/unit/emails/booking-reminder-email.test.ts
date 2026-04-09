import { getBookingReminderEmailContent, BookingReminderData } from '@/lib/booking-reminder-email'

function makeData(overrides: Partial<BookingReminderData> = {}): BookingReminderData {
  return {
    memberName: 'Seamus O\'Sullivan',
    memberEmail: 'seamus@email.com',
    outing: {
      id: 'outing-123',
      name: 'Spring Golf Outing',
      description: 'A great day out',
      eventType: 'golf_outing',
      date: new Date('2026-05-15'),
      time: '10:00 AM',
      venue: 'Royal Troon',
      memberPrice: 45.00,
      guestPrice: 55.00,
      guestsEnabled: true,
      registrationDeadline: new Date('2026-05-10'),
      capacity: 40,
    },
    availableSpaces: 12,
    ...overrides,
  }
}

describe('getBookingReminderEmailContent', () => {
  it('returns an object with subject and html properties', () => {
    const result = getBookingReminderEmailContent(makeData())
    expect(result).toHaveProperty('subject')
    expect(result).toHaveProperty('html')
    expect(typeof result.subject).toBe('string')
    expect(typeof result.html).toBe('string')
  })

  it('includes the outing name in the subject', () => {
    const result = getBookingReminderEmailContent(makeData())
    expect(result.subject).toContain('Spring Golf Outing')
    expect(result.subject).toContain('Reminder')
  })

  it('uses the golf outing emoji in the subject', () => {
    const result = getBookingReminderEmailContent(makeData())
    expect(result.subject).toContain('\u26f3')
  })

  it('includes the member first name in the HTML', () => {
    const result = getBookingReminderEmailContent(makeData())
    expect(result.html).toContain('Hi Seamus')
  })

  it('includes the outing name in the HTML', () => {
    const result = getBookingReminderEmailContent(makeData())
    expect(result.html).toContain('Spring Golf Outing')
  })

  it('includes the formatted event date in the HTML', () => {
    const result = getBookingReminderEmailContent(makeData())
    // en-GB format: "Thursday, 15 May 2026"
    expect(result.html).toContain('15 May 2026')
  })

  it('includes time when provided', () => {
    const result = getBookingReminderEmailContent(makeData())
    expect(result.html).toContain('10:00 AM')
  })

  it('excludes time row when time is null', () => {
    const result = getBookingReminderEmailContent(makeData({
      outing: { ...makeData().outing, time: null },
    }))
    expect(result.html).not.toContain('10:00 AM')
  })

  it('includes venue when provided', () => {
    const result = getBookingReminderEmailContent(makeData())
    expect(result.html).toContain('Royal Troon')
  })

  it('excludes venue row when venue is null', () => {
    const result = getBookingReminderEmailContent(makeData({
      outing: { ...makeData().outing, venue: null },
    }))
    expect(result.html).not.toContain('Royal Troon')
  })

  it('includes member price when provided', () => {
    const result = getBookingReminderEmailContent(makeData())
    expect(result.html).toContain('£45.00')
  })

  it('excludes member price when null', () => {
    const result = getBookingReminderEmailContent(makeData({
      outing: { ...makeData().outing, memberPrice: null },
    }))
    expect(result.html).not.toContain('Member Price')
  })

  it('includes guest price when guests enabled and price provided', () => {
    const result = getBookingReminderEmailContent(makeData())
    expect(result.html).toContain('£55.00')
  })

  it('excludes guest price when guests disabled', () => {
    const result = getBookingReminderEmailContent(makeData({
      outing: { ...makeData().outing, guestsEnabled: false },
    }))
    expect(result.html).not.toContain('Guest Price')
  })

  it('excludes guest price when guest price is null', () => {
    const result = getBookingReminderEmailContent(makeData({
      outing: { ...makeData().outing, guestPrice: null },
    }))
    expect(result.html).not.toContain('Guest Price')
  })

  it('includes booking deadline when registrationDeadline is provided', () => {
    const result = getBookingReminderEmailContent(makeData())
    expect(result.html).toContain('Booking Deadline')
    expect(result.html).toContain('10 May 2026')
  })

  it('excludes booking deadline section when registrationDeadline is null', () => {
    const result = getBookingReminderEmailContent(makeData({
      outing: { ...makeData().outing, registrationDeadline: null },
    }))
    expect(result.html).not.toContain('Booking Deadline')
  })

  it('includes the booking URL with outing ID', () => {
    const result = getBookingReminderEmailContent(makeData())
    expect(result.html).toContain('https://igss-portal.vercel.app/book/outing-123')
  })

  it('includes Book Your Place Now CTA', () => {
    const result = getBookingReminderEmailContent(makeData())
    expect(result.html).toContain('Book Your Place Now')
  })

  describe('event type variations', () => {
    it('handles christmas_dinner event type', () => {
      const result = getBookingReminderEmailContent(makeData({
        outing: { ...makeData().outing, eventType: 'christmas_dinner' },
      }))
      expect(result.subject).toContain('\ud83c\udf84')
      expect(result.html).toContain('christmas dinner')
    })

    it('handles agm event type', () => {
      const result = getBookingReminderEmailContent(makeData({
        outing: { ...makeData().outing, eventType: 'agm' },
      }))
      expect(result.subject).toContain('\ud83d\udccb')
      expect(result.html).toContain('agm')
    })

    it('defaults to golf_outing config for unknown event type', () => {
      const result = getBookingReminderEmailContent(makeData({
        outing: { ...makeData().outing, eventType: 'unknown_type' },
      }))
      expect(result.subject).toContain('\u26f3')
      expect(result.html).toContain('golf outing')
    })
  })

  it('includes the FRIENDLY REMINDER badge', () => {
    const result = getBookingReminderEmailContent(makeData())
    expect(result.html).toContain('FRIENDLY REMINDER')
  })

  it('includes Irish Golf Society Scotland branding', () => {
    const result = getBookingReminderEmailContent(makeData())
    expect(result.html).toContain('Irish Golf Society Scotland')
    expect(result.html).toContain('Est. 1994')
  })
})
