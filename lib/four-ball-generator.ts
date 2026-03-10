// 4-Ball Group Generator
// Groups players with similar handicaps (2-4 per group, never 5, never solo)
// Guests always stay with the member who brought them
// Random jitter (±3 strokes) ensures different groupings each outing

export interface FourBallPlayer {
  id: string                    // userId or "guest-{bookingId}-{guestIndex}"
  name: string
  handicap: number
  isGuest: boolean
  bookingId: string
  memberNumber: string | null   // e.g. "IGS042"
  profileImageUrl: string | null // Vercel Blob URL
}

export interface FourBallGroup {
  id: string                    // unique id for React keys
  teeTime: string | null        // e.g. "08:30"
  players: FourBallPlayer[]
}

// A "party" is a member + their guests — always placed together
interface Party {
  member: FourBallPlayer
  guests: FourBallPlayer[]
  size: number
  handicap: number
}

function generateId(): string {
  return Math.random().toString(36).substring(2, 10) + Date.now().toString(36)
}

function shuffle<T>(array: T[]): T[] {
  for (let i = array.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]]
  }
  return array
}

function buildParties(players: FourBallPlayer[]): Party[] {
  const byBooking = new Map<string, { member: FourBallPlayer | null; guests: FourBallPlayer[] }>()

  for (const player of players) {
    if (!byBooking.has(player.bookingId)) {
      byBooking.set(player.bookingId, { member: null, guests: [] })
    }
    const entry = byBooking.get(player.bookingId)!
    if (player.isGuest) {
      entry.guests.push(player)
    } else {
      entry.member = player
    }
  }

  const parties: Party[] = []
  for (const [, entry] of Array.from(byBooking)) {
    if (entry.member) {
      parties.push({
        member: entry.member,
        guests: entry.guests,
        size: 1 + entry.guests.length,
        handicap: entry.member.handicap,
      })
    } else if (entry.guests.length > 0) {
      const [lead, ...rest] = entry.guests
      parties.push({ member: lead, guests: rest, size: entry.guests.length, handicap: lead.handicap })
    }
  }

  return parties
}

// Sort by handicap with ±8 stroke jitter for variety between outings
// ±8 means nearby handicaps (e.g. 10 vs 15) regularly swap order,
// but distant ones (e.g. 5 vs 30) never do. With 4 outings/year
// this gives genuinely different groups while keeping them competitive.
function jitteredSort(parties: Party[], jitter: number = 8): Party[] {
  return [...parties]
    .map(p => ({ party: p, sortKey: p.handicap + (Math.random() * jitter * 2 - jitter) }))
    .sort((a, b) => a.sortKey - b.sortKey)
    .map(x => x.party)
}

// Calculate group target sizes
// Max 4, min 2, no singles, no 5-balls
function calculateGroupSizes(totalPlayers: number): number[] {
  if (totalPlayers <= 1) return [totalPlayers]
  if (totalPlayers <= 4) return [totalPlayers]

  const fullGroups = Math.floor(totalPlayers / 4)
  const remainder = totalPlayers % 4
  const sizes: number[] = []

  if (remainder === 0) {
    for (let i = 0; i < fullGroups; i++) sizes.push(4)
  } else if (remainder === 1) {
    for (let i = 0; i < fullGroups - 1; i++) sizes.push(4)
    sizes.push(3, 2)
  } else if (remainder === 2) {
    for (let i = 0; i < fullGroups; i++) sizes.push(4)
    sizes.push(2)
  } else if (remainder === 3) {
    for (let i = 0; i < fullGroups; i++) sizes.push(4)
    sizes.push(3)
  }

  return sizes
}

export function generateFourBallGroups(players: FourBallPlayer[]): FourBallGroup[] {
  if (players.length === 0) return []

  if (players.length <= 4) {
    return [{
      id: generateId(),
      teeTime: null,
      players: shuffle([...players]),
    }]
  }

  const parties = buildParties(players)
  const sorted = jitteredSort(parties)
  const sizes = calculateGroupSizes(players.length)

  // Build a flat queue of "slots" — each party occupies N consecutive slots
  // but we treat the party as one unit. We'll greedily fill groups from this queue.
  //
  // Algorithm:
  // 1. Take parties from the sorted queue one by one
  // 2. Try to place each party into the current group being filled
  // 3. If the party doesn't fit (would exceed target), try the next group
  // 4. This keeps similar-handicap players together since the queue is sorted

  const groups: { id: string; teeTime: null; players: FourBallPlayer[]; targetSize: number }[] =
    sizes.map(size => ({ id: generateId(), teeTime: null, players: [], targetSize: size }))

  // Greedy fill: walk through sorted parties, place each into the
  // first group that has room for the whole party
  for (const party of sorted) {
    const allPlayers = [party.member, ...party.guests]

    // Find first group with enough remaining space
    let placed = false
    for (const group of groups) {
      const remaining = group.targetSize - group.players.length
      if (remaining >= party.size) {
        group.players.push(...allPlayers)
        placed = true
        break
      }
    }

    if (!placed) {
      // Fallback: find group with most remaining space
      const best = groups.reduce((bi, g, i) =>
        (g.targetSize - g.players.length) > (groups[bi].targetSize - groups[bi].players.length) ? i : bi, 0)
      groups[best].players.push(...allPlayers)
    }
  }

  return groups
    .filter(g => g.players.length > 0)
    .map(({ id, teeTime, players }) => ({ id, teeTime, players }))
}
