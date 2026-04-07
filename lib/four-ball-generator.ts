// 4-Ball Group Generator
// Groups players with similar handicaps (2-4 per group, never 5, never solo)
// Guests always stay with the member who brought them
// Random jitter (±4 strokes) ensures different groupings each outing
// Party handicap uses average of all players (member + guests) for better grouping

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
      // Use average handicap of all players in the party for better grouping
      const allHandicaps = [entry.member.handicap, ...entry.guests.map(g => g.handicap)]
      const avgHandicap = allHandicaps.reduce((a, b) => a + b, 0) / allHandicaps.length
      parties.push({
        member: entry.member,
        guests: entry.guests,
        size: 1 + entry.guests.length,
        handicap: avgHandicap,
      })
    } else if (entry.guests.length > 0) {
      const [lead, ...rest] = entry.guests
      const allHandicaps = [lead.handicap, ...rest.map(g => g.handicap)]
      const avgHandicap = allHandicaps.reduce((a, b) => a + b, 0) / allHandicaps.length
      parties.push({ member: lead, guests: rest, size: entry.guests.length, handicap: avgHandicap })
    }
  }

  return parties
}

// Sort by handicap with ±4 stroke jitter for variety between outings
// ±4 means very close handicaps (e.g. 12 vs 14) regularly swap order,
// but even moderate gaps (e.g. 10 vs 20) stay correctly ordered.
// With 4 outings/year this gives different groups while keeping them competitive.
function jitteredSort(parties: Party[], jitter: number = 4): Party[] {
  return [...parties]
    .map(p => ({ party: p, sortKey: p.handicap + (Math.random() * jitter * 2 - jitter) }))
    .sort((a, b) => a.sortKey - b.sortKey)
    .map(x => x.party)
}

// Calculate group target sizes
// Max 4, min 3 (except 5 players), no singles, no 5-balls
// Prefer 3-balls over 2-balls; 3-balls go out first (appear first in array)
function calculateGroupSizes(totalPlayers: number): number[] {
  if (totalPlayers <= 1) return [totalPlayers]
  if (totalPlayers <= 4) return [totalPlayers]

  const fullGroups = Math.floor(totalPlayers / 4)
  const remainder = totalPlayers % 4
  const sizes: number[] = []

  if (remainder === 0) {
    // All 4-balls
    for (let i = 0; i < fullGroups; i++) sizes.push(4)
  } else if (remainder === 1) {
    if (fullGroups >= 2) {
      // Two 4-groups + 1 leftover (9 players) → three 3-groups
      // e.g. 9 = [3,3,3], 13 = [3,3,3,4], 17 = [3,3,3,4,4]
      sizes.push(3, 3, 3)
      for (let i = 0; i < fullGroups - 2; i++) sizes.push(4)
    } else {
      // Only 5 players: [3, 2] unavoidable
      sizes.push(3, 2)
    }
  } else if (remainder === 2) {
    // One 4-group + 2 leftover (6 players) → two 3-groups
    // e.g. 6 = [3,3], 10 = [3,3,4], 14 = [3,3,4,4]
    sizes.push(3, 3)
    for (let i = 0; i < fullGroups - 1; i++) sizes.push(4)
  } else if (remainder === 3) {
    // 3-ball goes first, then 4-balls
    // e.g. 7 = [3,4], 11 = [3,4,4]
    sizes.push(3)
    for (let i = 0; i < fullGroups; i++) sizes.push(4)
  }

  return sizes
}

export function generateFourBallGroups(players: FourBallPlayer[], jitter: number = 4): FourBallGroup[] {
  if (players.length === 0) return []

  if (players.length <= 4) {
    return [{
      id: generateId(),
      teeTime: null,
      players: shuffle([...players]),
    }]
  }

  const parties = buildParties(players)
  const sorted = jitteredSort(parties, jitter)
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

  // Optimization pass: try swapping parties between groups to reduce
  // within-group handicap spread. We rebuild party lists per group,
  // then try all pairwise swaps of equal-sized parties.
  optimizeGroups(groups)

  return groups
    .filter(g => g.players.length > 0)
    .map(({ id, teeTime, players }) => ({ id, teeTime, players }))
}

// Calculate the handicap spread (max - min) for a group's players
function groupSpread(players: FourBallPlayer[]): number {
  if (players.length <= 1) return 0
  const handicaps = players.map(p => p.handicap)
  return Math.max(...handicaps) - Math.min(...handicaps)
}

// Identify parties within a group (players sharing a bookingId)
function identifyParties(players: FourBallPlayer[]): { bookingId: string; members: FourBallPlayer[] }[] {
  const map = new Map<string, FourBallPlayer[]>()
  for (const p of players) {
    if (!map.has(p.bookingId)) map.set(p.bookingId, [])
    map.get(p.bookingId)!.push(p)
  }
  return Array.from(map.entries()).map(([bookingId, members]) => ({ bookingId, members }))
}

// Try swapping same-sized parties between groups to reduce total spread
function optimizeGroups(groups: { players: FourBallPlayer[] }[]): void {
  let improved = true
  let passes = 0
  const maxPasses = 10

  while (improved && passes < maxPasses) {
    improved = false
    passes++

    for (let gi = 0; gi < groups.length && !improved; gi++) {
      for (let gj = gi + 1; gj < groups.length && !improved; gj++) {
        const partiesI = identifyParties(groups[gi].players)
        const partiesJ = identifyParties(groups[gj].players)

        for (const pi of partiesI) {
          if (improved) break
          for (const pj of partiesJ) {
            if (improved) break
            // Only swap parties of the same size to maintain group sizes
            if (pi.members.length !== pj.members.length) continue

            // Calculate current spread
            const currentTotal = groupSpread(groups[gi].players) + groupSpread(groups[gj].players)

            // Build hypothetical groups after swap
            const newPlayersI = groups[gi].players
              .filter(p => p.bookingId !== pi.bookingId)
              .concat(pj.members)
            const newPlayersJ = groups[gj].players
              .filter(p => p.bookingId !== pj.bookingId)
              .concat(pi.members)

            const newTotal = groupSpread(newPlayersI) + groupSpread(newPlayersJ)

            if (newTotal < currentTotal) {
              groups[gi].players = newPlayersI
              groups[gj].players = newPlayersJ
              improved = true // breaks all loops, restarts from top
            }
          }
        }
      }
    }
  }
}
