import { describe, it, expect } from 'vitest'
import {
  getCompetitionAnnouncementEmailContent,
  getCompetitionReminderEmailContent,
  getCompetitionDrawEmailContent,
  getChampionAnnouncementEmailContent,
  getMatchReadyEmailContent,
  CompetitionEmailData,
  DrawEmailData,
  ChampionEmailData,
  MatchReadyEmailData,
} from '@/lib/competition-announcement-email'

function makeCompetitionData(overrides: Partial<CompetitionEmailData> = {}): CompetitionEmailData {
  return {
    memberName: 'Patrick Murphy',
    memberEmail: 'patrick@email.com',
    competition: {
      name: 'Summer Matchplay 2026',
      description: 'Annual knockout competition',
      startDate: new Date('2026-06-01'),
      entryDeadline: new Date('2026-05-20'),
      maxEntries: 32,
      currentEntries: 18,
    },
    ...overrides,
  }
}

function makeDrawData(overrides: Partial<DrawEmailData> = {}): DrawEmailData {
  return {
    memberName: 'Patrick Murphy',
    memberEmail: 'patrick@email.com',
    competition: {
      id: 'comp-456',
      name: 'Summer Matchplay 2026',
      startDate: new Date('2026-06-01'),
    },
    opponent: {
      name: 'John Smith',
      handicap: 12,
      profileImageUrl: null,
      phone: '+44 7700 900123',
      email: 'john@email.com',
    },
    isHome: true,
    roundDeadline: new Date('2026-06-15'),
    ...overrides,
  }
}

function makeChampionData(overrides: Partial<ChampionEmailData> = {}): ChampionEmailData {
  return {
    memberName: 'Patrick Murphy',
    competition: { id: 'comp-456', name: 'Summer Matchplay 2026' },
    winnerName: 'Seamus O\'Sullivan',
    runnerUpName: 'John Smith',
    ...overrides,
  }
}

describe('getCompetitionAnnouncementEmailContent', () => {
  it('returns an object with subject and html properties', () => {
    const result = getCompetitionAnnouncementEmailContent(makeCompetitionData())
    expect(result).toHaveProperty('subject')
    expect(result).toHaveProperty('html')
  })

  it('includes competition name in the subject', () => {
    const result = getCompetitionAnnouncementEmailContent(makeCompetitionData())
    expect(result.subject).toContain('Summer Matchplay 2026')
    expect(result.subject).toContain('Entries Now Open')
  })

  it('includes the trophy emoji in the subject', () => {
    const result = getCompetitionAnnouncementEmailContent(makeCompetitionData())
    expect(result.subject).toContain('\ud83c\udfc6')
  })

  it('includes member first name in the HTML', () => {
    const result = getCompetitionAnnouncementEmailContent(makeCompetitionData())
    expect(result.html).toContain('Hi Patrick')
  })

  it('includes competition name in the HTML', () => {
    const result = getCompetitionAnnouncementEmailContent(makeCompetitionData())
    expect(result.html).toContain('Summer Matchplay 2026')
  })

  it('includes formatted start date', () => {
    const result = getCompetitionAnnouncementEmailContent(makeCompetitionData())
    expect(result.html).toContain('June 2026')
  })

  it('includes formatted entry deadline', () => {
    const result = getCompetitionAnnouncementEmailContent(makeCompetitionData())
    expect(result.html).toContain('20 May 2026')
  })

  it('includes max entries when provided', () => {
    const result = getCompetitionAnnouncementEmailContent(makeCompetitionData())
    expect(result.html).toContain('32 places')
  })

  it('excludes max entries row when maxEntries is null', () => {
    const result = getCompetitionAnnouncementEmailContent(makeCompetitionData({
      competition: { ...makeCompetitionData().competition, maxEntries: null },
    }))
    expect(result.html).not.toContain('places')
  })

  it('includes description when provided', () => {
    const result = getCompetitionAnnouncementEmailContent(makeCompetitionData())
    expect(result.html).toContain('Annual knockout competition')
  })

  it('excludes description when null', () => {
    const result = getCompetitionAnnouncementEmailContent(makeCompetitionData({
      competition: { ...makeCompetitionData().competition, description: null },
    }))
    expect(result.html).not.toContain('Annual knockout competition')
  })

  it('includes the Enter Now CTA', () => {
    const result = getCompetitionAnnouncementEmailContent(makeCompetitionData())
    expect(result.html).toContain('Enter Now')
  })

  it('includes the matchplay portal URL', () => {
    const result = getCompetitionAnnouncementEmailContent(makeCompetitionData())
    expect(result.html).toContain('https://igss-portal.vercel.app/matchplay')
  })

  it('includes NEW MATCHPLAY COMPETITION badge', () => {
    const result = getCompetitionAnnouncementEmailContent(makeCompetitionData())
    expect(result.html).toContain('NEW MATCHPLAY COMPETITION')
  })
})

describe('getCompetitionReminderEmailContent', () => {
  it('returns an object with subject and html properties', () => {
    const result = getCompetitionReminderEmailContent(makeCompetitionData())
    expect(result).toHaveProperty('subject')
    expect(result).toHaveProperty('html')
  })

  it('includes competition name and deadline date in subject', () => {
    const result = getCompetitionReminderEmailContent(makeCompetitionData())
    expect(result.subject).toContain('Summer Matchplay 2026')
    expect(result.subject).toContain('Entry Closing')
  })

  it('includes the alarm clock emoji in the subject', () => {
    const result = getCompetitionReminderEmailContent(makeCompetitionData())
    expect(result.subject).toContain('\u23f0')
  })

  it('includes member first name', () => {
    const result = getCompetitionReminderEmailContent(makeCompetitionData())
    expect(result.html).toContain('Hi Patrick')
  })

  it('includes entries text with maxEntries', () => {
    const result = getCompetitionReminderEmailContent(makeCompetitionData())
    expect(result.html).toContain('18 / 32 places taken')
  })

  it('includes entries text without maxEntries', () => {
    const result = getCompetitionReminderEmailContent(makeCompetitionData({
      competition: { ...makeCompetitionData().competition, maxEntries: null },
    }))
    expect(result.html).toContain('18 entries so far')
  })

  it('includes ENTRY CLOSING SOON badge', () => {
    const result = getCompetitionReminderEmailContent(makeCompetitionData())
    expect(result.html).toContain('ENTRY CLOSING SOON')
  })

  it('includes Enter Before It\'s Too Late CTA', () => {
    const result = getCompetitionReminderEmailContent(makeCompetitionData())
    expect(result.html).toContain("Enter Before It's Too Late")
  })
})

describe('getCompetitionDrawEmailContent', () => {
  it('returns an object with subject and html properties', () => {
    const result = getCompetitionDrawEmailContent(makeDrawData())
    expect(result).toHaveProperty('subject')
    expect(result).toHaveProperty('html')
  })

  it('includes competition name and opponent name in subject', () => {
    const result = getCompetitionDrawEmailContent(makeDrawData())
    expect(result.subject).toContain('Summer Matchplay 2026')
    expect(result.subject).toContain('You vs John Smith')
  })

  it('includes member first name', () => {
    const result = getCompetitionDrawEmailContent(makeDrawData())
    expect(result.html).toContain('Hi Patrick')
  })

  it('includes opponent name in the HTML', () => {
    const result = getCompetitionDrawEmailContent(makeDrawData())
    expect(result.html).toContain('John Smith')
  })

  it('includes opponent handicap', () => {
    const result = getCompetitionDrawEmailContent(makeDrawData())
    expect(result.html).toContain('Handicap: 12')
  })

  it('shows N/A when opponent handicap is null', () => {
    const result = getCompetitionDrawEmailContent(makeDrawData({
      opponent: { ...makeDrawData().opponent!, handicap: null },
    }))
    expect(result.html).toContain('Handicap: N/A')
  })

  it('includes Home Tie badge when isHome is true', () => {
    const result = getCompetitionDrawEmailContent(makeDrawData({ isHome: true }))
    expect(result.html).toContain('Home Tie')
  })

  it('includes Away badge when isHome is false', () => {
    const result = getCompetitionDrawEmailContent(makeDrawData({ isHome: false }))
    expect(result.html).toContain('Away')
  })

  it('includes opponent phone when provided', () => {
    const result = getCompetitionDrawEmailContent(makeDrawData())
    expect(result.html).toContain('+44 7700 900123')
  })

  it('excludes phone row when opponent phone is null', () => {
    const result = getCompetitionDrawEmailContent(makeDrawData({
      opponent: { ...makeDrawData().opponent!, phone: null },
    }))
    expect(result.html).not.toContain('tel:')
  })

  it('includes opponent email when provided', () => {
    const result = getCompetitionDrawEmailContent(makeDrawData())
    expect(result.html).toContain('john@email.com')
  })

  it('excludes email row when opponent email is null', () => {
    const result = getCompetitionDrawEmailContent(makeDrawData({
      opponent: { ...makeDrawData().opponent!, email: null },
    }))
    expect(result.html).not.toContain('mailto:')
  })

  it('includes round deadline when provided', () => {
    const result = getCompetitionDrawEmailContent(makeDrawData())
    expect(result.html).toContain('Round Deadline')
    expect(result.html).toContain('15 June 2026')
  })

  it('excludes round deadline when null', () => {
    const result = getCompetitionDrawEmailContent(makeDrawData({ roundDeadline: null }))
    expect(result.html).not.toContain('Round Deadline')
  })

  it('uses initials when profileImageUrl is null', () => {
    const result = getCompetitionDrawEmailContent(makeDrawData({
      opponent: { ...makeDrawData().opponent!, profileImageUrl: null },
    }))
    expect(result.html).toContain('JS')
  })

  it('uses profile image when profileImageUrl is provided', () => {
    const result = getCompetitionDrawEmailContent(makeDrawData({
      opponent: { ...makeDrawData().opponent!, profileImageUrl: 'https://example.com/photo.jpg' },
    }))
    expect(result.html).toContain('https://example.com/photo.jpg')
  })

  it('includes the portal URL with competition ID', () => {
    const result = getCompetitionDrawEmailContent(makeDrawData())
    expect(result.html).toContain('https://igss-portal.vercel.app/matchplay/comp-456')
  })

  it('includes DRAW MADE badge', () => {
    const result = getCompetitionDrawEmailContent(makeDrawData())
    expect(result.html).toContain('DRAW MADE')
  })

  describe('BYE scenario (opponent is null)', () => {
    it('returns BYE subject', () => {
      const result = getCompetitionDrawEmailContent(makeDrawData({ opponent: null }))
      expect(result.subject).toContain('BYE in Round 1')
      expect(result.subject).toContain('Summer Matchplay 2026')
    })

    it('includes BYE message in the HTML', () => {
      const result = getCompetitionDrawEmailContent(makeDrawData({ opponent: null }))
      expect(result.html).toContain('BYE')
      expect(result.html).toContain('advance automatically to Round 2')
    })

    it('includes View Bracket CTA', () => {
      const result = getCompetitionDrawEmailContent(makeDrawData({ opponent: null }))
      expect(result.html).toContain('View Bracket')
    })

    it('includes member first name', () => {
      const result = getCompetitionDrawEmailContent(makeDrawData({ opponent: null }))
      expect(result.html).toContain('Hi Patrick')
    })
  })
})

describe('getChampionAnnouncementEmailContent', () => {
  it('returns an object with subject and html properties', () => {
    const result = getChampionAnnouncementEmailContent(makeChampionData())
    expect(result).toHaveProperty('subject')
    expect(result).toHaveProperty('html')
  })

  it('includes competition name and winner name in subject', () => {
    const result = getChampionAnnouncementEmailContent(makeChampionData())
    expect(result.subject).toContain('Summer Matchplay 2026')
    expect(result.subject).toContain("Seamus O'Sullivan")
    expect(result.subject).toContain('Champion')
  })

  it('includes the trophy emoji in the subject', () => {
    const result = getChampionAnnouncementEmailContent(makeChampionData())
    expect(result.subject).toContain('\ud83c\udfc6')
  })

  it('includes member first name', () => {
    const result = getChampionAnnouncementEmailContent(makeChampionData())
    expect(result.html).toContain('Hi Patrick')
  })

  it('includes winner name in the HTML (HTML-escaped)', () => {
    const result = getChampionAnnouncementEmailContent(makeChampionData())
    expect(result.html).toContain('Seamus O&#39;Sullivan')
    expect(result.html).not.toContain("Seamus O'Sullivan")
  })

  it('includes runner-up name in the HTML', () => {
    const result = getChampionAnnouncementEmailContent(makeChampionData())
    expect(result.html).toContain('John Smith')
  })

  it('includes Winner and Runner-Up labels', () => {
    const result = getChampionAnnouncementEmailContent(makeChampionData())
    expect(result.html).toContain('Winner')
    expect(result.html).toContain('Runner-Up')
  })

  it('includes View Full Results CTA', () => {
    const result = getChampionAnnouncementEmailContent(makeChampionData())
    expect(result.html).toContain('View Full Results')
  })

  it('includes the portal URL with competition ID', () => {
    const result = getChampionAnnouncementEmailContent(makeChampionData())
    expect(result.html).toContain('https://igss-portal.vercel.app/matchplay/comp-456')
  })

  it('includes CHAMPION badge with current year', () => {
    const result = getChampionAnnouncementEmailContent(makeChampionData())
    expect(result.html).toContain(`CHAMPION ${new Date().getFullYear()}`)
  })

  it('includes congratulations message', () => {
    const result = getChampionAnnouncementEmailContent(makeChampionData())
    expect(result.html).toContain('Congratulations to both players')
  })
})

function makeMatchReadyData(overrides: Partial<MatchReadyEmailData> = {}): MatchReadyEmailData {
  return {
    memberName: 'Patrick Murphy',
    memberEmail: 'patrick@email.com',
    competition: { id: 'comp-456', name: 'Summer Matchplay 2026' },
    roundNumber: 2,
    opponent: {
      name: 'John Smith',
      handicap: 12,
      profileImageUrl: null,
      phone: '+44 7700 900123',
      email: 'john@email.com',
    },
    roundDeadline: new Date('2026-07-01'),
    ...overrides,
  }
}

describe('getMatchReadyEmailContent', () => {
  it('returns an object with subject and html properties', () => {
    const result = getMatchReadyEmailContent(makeMatchReadyData())
    expect(result).toHaveProperty('subject')
    expect(result).toHaveProperty('html')
  })

  it('includes competition name and opponent in subject', () => {
    const result = getMatchReadyEmailContent(makeMatchReadyData())
    expect(result.subject).toContain('Summer Matchplay 2026')
    expect(result.subject).toContain('You vs John Smith')
    expect(result.subject).toContain('Round 2')
  })

  it('includes member first name', () => {
    const result = getMatchReadyEmailContent(makeMatchReadyData())
    expect(result.html).toContain('Hi Patrick')
  })

  it('includes MATCH READY badge', () => {
    const result = getMatchReadyEmailContent(makeMatchReadyData())
    expect(result.html).toContain('MATCH READY')
  })

  it('includes round number in the content', () => {
    const result = getMatchReadyEmailContent(makeMatchReadyData())
    expect(result.html).toContain('Round 2')
  })

  it('includes opponent name', () => {
    const result = getMatchReadyEmailContent(makeMatchReadyData())
    expect(result.html).toContain('John Smith')
  })

  it('includes opponent handicap', () => {
    const result = getMatchReadyEmailContent(makeMatchReadyData())
    expect(result.html).toContain('Handicap: 12')
  })

  it('shows N/A when opponent handicap is null', () => {
    const result = getMatchReadyEmailContent(makeMatchReadyData({
      opponent: { ...makeMatchReadyData().opponent, handicap: null },
    }))
    expect(result.html).toContain('Handicap: N/A')
  })

  it('includes opponent phone', () => {
    const result = getMatchReadyEmailContent(makeMatchReadyData())
    expect(result.html).toContain('+44 7700 900123')
  })

  it('includes opponent email', () => {
    const result = getMatchReadyEmailContent(makeMatchReadyData())
    expect(result.html).toContain('john@email.com')
  })

  it('excludes phone row when null', () => {
    const result = getMatchReadyEmailContent(makeMatchReadyData({
      opponent: { ...makeMatchReadyData().opponent, phone: null },
    }))
    expect(result.html).not.toContain('tel:')
  })

  it('excludes email row when null', () => {
    const result = getMatchReadyEmailContent(makeMatchReadyData({
      opponent: { ...makeMatchReadyData().opponent, email: null },
    }))
    expect(result.html).not.toContain('mailto:')
  })

  it('includes round deadline when provided', () => {
    const result = getMatchReadyEmailContent(makeMatchReadyData())
    expect(result.html).toContain('Round Deadline')
    expect(result.html).toContain('1 July 2026')
  })

  it('excludes round deadline when null', () => {
    const result = getMatchReadyEmailContent(makeMatchReadyData({ roundDeadline: null }))
    expect(result.html).not.toContain('Round Deadline')
  })

  it('uses initials when no profile image', () => {
    const result = getMatchReadyEmailContent(makeMatchReadyData())
    expect(result.html).toContain('JS')
  })

  it('uses profile image when provided', () => {
    const result = getMatchReadyEmailContent(makeMatchReadyData({
      opponent: { ...makeMatchReadyData().opponent, profileImageUrl: 'https://example.com/photo.jpg' },
    }))
    expect(result.html).toContain('https://example.com/photo.jpg')
  })

  it('includes portal URL with competition ID', () => {
    const result = getMatchReadyEmailContent(makeMatchReadyData())
    expect(result.html).toContain('https://igss-portal.vercel.app/matchplay/comp-456')
  })

  it('includes message about contacting opponent', () => {
    const result = getMatchReadyEmailContent(makeMatchReadyData())
    expect(result.html).toContain('get in touch with your opponent')
  })
})
