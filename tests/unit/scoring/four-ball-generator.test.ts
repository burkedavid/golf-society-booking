import { generateFourBallGroups, FourBallPlayer } from '@/lib/four-ball-generator'

// Create solo members (each on their own booking)
function makeSoloPlayers(count: number): FourBallPlayer[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `player-${i}`,
    name: `Player ${i}`,
    handicap: i * 2,
    isGuest: false,
    bookingId: `booking-${i}`,
    memberNumber: `IGS${String(i).padStart(3, '0')}`,
    profileImageUrl: null,
  }))
}

// Create a member with guests on the same booking
function makeMemberWithGuests(
  memberIndex: number,
  guestCount: number,
  memberHandicap: number = memberIndex * 3,
): FourBallPlayer[] {
  const bookingId = `booking-${memberIndex}`
  const member: FourBallPlayer = {
    id: `player-${memberIndex}`,
    name: `Member ${memberIndex}`,
    handicap: memberHandicap,
    isGuest: false,
    bookingId,
    memberNumber: `IGS${String(memberIndex).padStart(3, '0')}`,
    profileImageUrl: null,
  }
  const guests: FourBallPlayer[] = Array.from({ length: guestCount }, (_, gi) => ({
    id: `guest-${bookingId}-${gi}`,
    name: `Guest ${gi} of Member ${memberIndex}`,
    handicap: 20 + gi * 5,
    isGuest: true,
    bookingId,
    memberNumber: null,
    profileImageUrl: null,
  }))
  return [member, ...guests]
}

// Check if a member and their guests are in the same group
function guestsWithMember(groups: ReturnType<typeof generateFourBallGroups>, bookingId: string): boolean {
  for (const group of groups) {
    const inGroup = group.players.filter(p => p.bookingId === bookingId)
    if (inGroup.length > 0) {
      const totalForBooking = groups.flatMap(g => g.players).filter(p => p.bookingId === bookingId).length
      return inGroup.length === totalForBooking
    }
  }
  return true
}

describe('generateFourBallGroups', () => {
  // ============================================
  // BASIC CASES
  // ============================================

  it('returns empty array for no players', () => {
    expect(generateFourBallGroups([])).toEqual([])
  })

  it('returns single group for 2 players', () => {
    const players = makeSoloPlayers(2)
    const groups = generateFourBallGroups(players)
    expect(groups).toHaveLength(1)
    expect(groups[0].players).toHaveLength(2)
  })

  it('returns single group for 3 players', () => {
    const players = makeSoloPlayers(3)
    const groups = generateFourBallGroups(players)
    expect(groups).toHaveLength(1)
    expect(groups[0].players).toHaveLength(3)
    expect(groups[0].teeTime).toBeNull()
  })

  it('returns single group for 4 players', () => {
    const players = makeSoloPlayers(4)
    const groups = generateFourBallGroups(players)
    expect(groups).toHaveLength(1)
    expect(groups[0].players).toHaveLength(4)
  })

  // ============================================
  // GROUP SIZE RULES: max 4, min 2, no 5-balls
  // ============================================

  it('8 players = two 4-balls', () => {
    const groups = generateFourBallGroups(makeSoloPlayers(8))
    expect(groups).toHaveLength(2)
    groups.forEach(g => expect(g.players).toHaveLength(4))
  })

  it('12 players = three 4-balls', () => {
    const groups = generateFourBallGroups(makeSoloPlayers(12))
    expect(groups).toHaveLength(3)
    groups.forEach(g => expect(g.players).toHaveLength(4))
  })

  it('9 players (rem 1) = three 3-balls', () => {
    const groups = generateFourBallGroups(makeSoloPlayers(9))
    expect(groups).toHaveLength(3)
    const sizes = groups.map(g => g.players.length).sort((a, b) => a - b)
    expect(sizes).toEqual([3, 3, 3])
  })

  it('5 players (rem 1) = one 3-ball + one 2-ball', () => {
    const groups = generateFourBallGroups(makeSoloPlayers(5))
    const sizes = groups.map(g => g.players.length).sort((a, b) => a - b)
    expect(sizes).toEqual([2, 3])
  })

  it('10 players (rem 2) = two 3-balls + one 4-ball', () => {
    const groups = generateFourBallGroups(makeSoloPlayers(10))
    expect(groups).toHaveLength(3)
    const sizes = groups.map(g => g.players.length).sort((a, b) => a - b)
    expect(sizes).toEqual([3, 3, 4])
  })

  it('6 players (rem 2) = two 3-balls', () => {
    const groups = generateFourBallGroups(makeSoloPlayers(6))
    expect(groups).toHaveLength(2)
    const sizes = groups.map(g => g.players.length).sort((a, b) => a - b)
    expect(sizes).toEqual([3, 3])
  })

  it('11 players (rem 3) = one 3-ball + two 4-balls', () => {
    const groups = generateFourBallGroups(makeSoloPlayers(11))
    expect(groups).toHaveLength(3)
    const sizes = groups.map(g => g.players.length).sort((a, b) => a - b)
    expect(sizes).toEqual([3, 4, 4])
  })

  it('7 players (rem 3) = one 3-ball + one 4-ball', () => {
    const groups = generateFourBallGroups(makeSoloPlayers(7))
    expect(groups).toHaveLength(2)
    const sizes = groups.map(g => g.players.length).sort((a, b) => a - b)
    expect(sizes).toEqual([3, 4])
  })

  it('13 players = three 3-balls + one 4-ball', () => {
    const groups = generateFourBallGroups(makeSoloPlayers(13))
    expect(groups).toHaveLength(4)
    const sizes = groups.map(g => g.players.length).sort((a, b) => a - b)
    expect(sizes).toEqual([3, 3, 3, 4])
  })

  it('14 players = two 3-balls + two 4-balls', () => {
    const groups = generateFourBallGroups(makeSoloPlayers(14))
    expect(groups).toHaveLength(4)
    const sizes = groups.map(g => g.players.length).sort((a, b) => a - b)
    expect(sizes).toEqual([3, 3, 4, 4])
  })

  it('no 2-balls when 6+ players', () => {
    for (const count of [6, 7, 9, 10, 11, 13, 14, 17, 18, 21, 25, 33, 50, 60]) {
      const groups = generateFourBallGroups(makeSoloPlayers(count))
      for (const g of groups) {
        expect(g.players.length).toBeGreaterThanOrEqual(3)
      }
    }
  })

  it('3-balls appear before 4-balls in group order', () => {
    // Test with 10 players: should be [3, 3, 4] in order
    for (let run = 0; run < 5; run++) {
      const groups = generateFourBallGroups(makeSoloPlayers(10))
      const sizes = groups.map(g => g.players.length)
      const firstFourIndex = sizes.indexOf(4)
      const lastThreeIndex = sizes.lastIndexOf(3)
      if (firstFourIndex !== -1 && lastThreeIndex !== -1) {
        expect(lastThreeIndex).toBeLessThan(firstFourIndex)
      }
    }
  })

  it('no group ever has more than 4 players', () => {
    // Test a range of player counts
    for (const count of [5, 6, 7, 9, 10, 11, 13, 17, 21, 25, 33, 50, 60]) {
      const groups = generateFourBallGroups(makeSoloPlayers(count))
      for (const g of groups) {
        expect(g.players.length).toBeLessThanOrEqual(4)
      }
    }
  })

  it('no group ever has fewer than 2 players (for 2+ total)', () => {
    for (const count of [2, 3, 5, 6, 7, 9, 10, 11, 13, 17, 21, 25, 33, 50, 60]) {
      const groups = generateFourBallGroups(makeSoloPlayers(count))
      for (const g of groups) {
        expect(g.players.length).toBeGreaterThanOrEqual(2)
      }
    }
  })

  it('24 players = six 4-balls', () => {
    const groups = generateFourBallGroups(makeSoloPlayers(24))
    expect(groups).toHaveLength(6)
    groups.forEach(g => expect(g.players).toHaveLength(4))
  })

  // ============================================
  // INTEGRITY & RANDOMNESS
  // ============================================

  it('preserves all players (no duplicates, no missing)', () => {
    const players = makeSoloPlayers(17)
    const groups = generateFourBallGroups(players)
    const allPlayerIds = groups.flatMap(g => g.players.map(p => p.id))
    const uniqueIds = new Set(allPlayerIds)
    expect(uniqueIds.size).toBe(17)
    expect(allPlayerIds.length).toBe(17)
  })

  it('generates unique group IDs', () => {
    const groups = generateFourBallGroups(makeSoloPlayers(16))
    const ids = groups.map(g => g.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('produces different orderings on multiple calls (randomness)', () => {
    const players = makeSoloPlayers(20)
    const results = Array.from({ length: 10 }, () => {
      const groups = generateFourBallGroups(players)
      return groups.map(g => g.players.map(p => p.id).join(',')).join('|')
    })
    const unique = new Set(results)
    expect(unique.size).toBeGreaterThan(1)
  })

  it('groups players with similar handicaps (not random)', () => {
    // 20 solo players with handicaps 0, 2, 4, 6, ... 38
    const players = makeSoloPlayers(20)

    // Run 10 times and check average spread is much less than fully random
    const allSpreads: number[] = []
    for (let run = 0; run < 10; run++) {
      const groups = generateFourBallGroups(players)
      for (const g of groups) {
        const handicaps = g.players.map(p => p.handicap)
        allSpreads.push(Math.max(...handicaps) - Math.min(...handicaps))
      }
    }
    const avgSpread = allSpreads.reduce((a, b) => a + b, 0) / allSpreads.length
    // Fully random would give ~25+ average spread across 0-38 range
    // With ±4 jitter + optimization pass, average spread should be tight
    expect(avgSpread).toBeLessThan(15)
  })

  // ============================================
  // GUEST-WITH-MEMBER TESTS
  // ============================================

  it('keeps guest in same group as their member', () => {
    const players = [
      ...makeSoloPlayers(3),
      ...makeMemberWithGuests(10, 1),
    ]
    const groups = generateFourBallGroups(players)
    expect(guestsWithMember(groups, 'booking-10')).toBe(true)
  })

  it('keeps multiple guests with their member', () => {
    const players = [
      ...makeSoloPlayers(6),
      ...makeMemberWithGuests(20, 2),
    ]
    const groups = generateFourBallGroups(players)
    expect(guestsWithMember(groups, 'booking-20')).toBe(true)
    const total = groups.reduce((sum, g) => sum + g.players.length, 0)
    expect(total).toBe(9)
  })

  it('keeps all parties together with multiple members bringing guests', () => {
    const players = [
      ...makeSoloPlayers(8),
      ...makeMemberWithGuests(100, 1, 5),
      ...makeMemberWithGuests(101, 1, 15),
      ...makeMemberWithGuests(102, 1, 25),
      ...makeMemberWithGuests(103, 1, 35),
    ]
    const groups = generateFourBallGroups(players)

    expect(guestsWithMember(groups, 'booking-100')).toBe(true)
    expect(guestsWithMember(groups, 'booking-101')).toBe(true)
    expect(guestsWithMember(groups, 'booking-102')).toBe(true)
    expect(guestsWithMember(groups, 'booking-103')).toBe(true)

    const total = groups.reduce((sum, g) => sum + g.players.length, 0)
    expect(total).toBe(16)
  })

  it('handles member with 3 guests (fills a whole 4-ball)', () => {
    const players = [
      ...makeSoloPlayers(4),
      ...makeMemberWithGuests(50, 3),
    ]
    const groups = generateFourBallGroups(players)
    expect(guestsWithMember(groups, 'booking-50')).toBe(true)

    const partyGroup = groups.find(g => g.players.some(p => p.bookingId === 'booking-50'))!
    const partyInGroup = partyGroup.players.filter(p => p.bookingId === 'booking-50')
    expect(partyInGroup).toHaveLength(4)
  })

  it('handles realistic mix: 50 members, 10 with guests = 60 players', () => {
    const players: FourBallPlayer[] = []
    for (let i = 0; i < 40; i++) {
      players.push({
        id: `member-${i}`,
        name: `Member ${i}`,
        handicap: Math.round((i * 0.9 + 2) * 10) / 10,
        isGuest: false,
        bookingId: `booking-${i}`,
        memberNumber: `IGS${String(i).padStart(3, '0')}`,
        profileImageUrl: null,
      })
    }
    for (let i = 40; i < 50; i++) {
      const bookingId = `booking-${i}`
      players.push({
        id: `member-${i}`,
        name: `Member ${i}`,
        handicap: Math.round((i * 0.9 + 2) * 10) / 10,
        isGuest: false,
        bookingId,
        memberNumber: `IGS${String(i).padStart(3, '0')}`,
        profileImageUrl: null,
      })
      players.push({
        id: `guest-${bookingId}-0`,
        name: `Guest of Member ${i}`,
        handicap: 20,
        isGuest: true,
        bookingId,
        memberNumber: null,
        profileImageUrl: null,
      })
    }

    expect(players).toHaveLength(60)
    const groups = generateFourBallGroups(players)

    // All 60 players placed
    const total = groups.reduce((sum, g) => sum + g.players.length, 0)
    expect(total).toBe(60)

    // 60 / 4 = 15 groups, all 4-balls (no remainder)
    expect(groups).toHaveLength(15)
    groups.forEach(g => expect(g.players).toHaveLength(4))

    // All guests with their member
    for (let i = 40; i < 50; i++) {
      expect(guestsWithMember(groups, `booking-${i}`)).toBe(true)
    }

    // No group exceeds 4
    for (const g of groups) {
      expect(g.players.length).toBeLessThanOrEqual(4)
    }
  })

  it('single player returns single group of 1', () => {
    const players = makeSoloPlayers(1)
    const groups = generateFourBallGroups(players)
    expect(groups).toHaveLength(1)
    expect(groups[0].players).toHaveLength(1)
  })
})
