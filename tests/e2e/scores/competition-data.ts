/**
 * Pre-calculated test data for the comprehensive scoring E2E test.
 *
 * Course: Test Championship Course
 * Tee: White, Par 72, SR 130, CR 72.2
 *
 * All expected points are pre-calculated using the same WHS formulas
 * as the application (lib/stableford.ts).
 */

import {
  calculatePlayingHandicap,
  calculateStrokesReceived,
  calculateStablefordPoints,
  calculateCountback,
} from '@/lib/stableford'

// Course setup
export const COURSE = {
  name: 'E2E Championship Course',
  location: 'Test Location',
}

export const TEE = {
  name: 'White',
  colour: 'white',
  gender: 'mens' as const,
  courseRating: 72.2,
  slopeRating: 130,
  par: 72,
  holes: [
    { hole: 1, par: 4, strokeIndex: 7 },
    { hole: 2, par: 4, strokeIndex: 3 },
    { hole: 3, par: 5, strokeIndex: 15 },
    { hole: 4, par: 3, strokeIndex: 11 },
    { hole: 5, par: 4, strokeIndex: 1 },
    { hole: 6, par: 3, strokeIndex: 9 },
    { hole: 7, par: 4, strokeIndex: 17 },
    { hole: 8, par: 4, strokeIndex: 5 },
    { hole: 9, par: 4, strokeIndex: 13 },
    { hole: 10, par: 4, strokeIndex: 8 },
    { hole: 11, par: 3, strokeIndex: 2 },
    { hole: 12, par: 5, strokeIndex: 16 },
    { hole: 13, par: 4, strokeIndex: 12 },
    { hole: 14, par: 5, strokeIndex: 4 },
    { hole: 15, par: 3, strokeIndex: 18 },
    { hole: 16, par: 4, strokeIndex: 10 },
    { hole: 17, par: 4, strokeIndex: 6 },
    { hole: 18, par: 5, strokeIndex: 14 },
  ],
}

// Menu options for meal ordering
export const MENU = {
  starters: [
    { name: 'Soup of the Day', description: 'Chef\'s seasonal soup' },
    { name: 'Prawn Cocktail', description: 'Classic prawn cocktail' },
  ],
  mains: [
    { name: 'Steak & Ale Pie', description: 'Slow-cooked beef in ale pastry' },
    { name: 'Grilled Salmon', description: 'Atlantic salmon with lemon butter' },
    { name: 'Chicken Supreme', description: 'Pan-fried chicken breast' },
    { name: 'Vegetable Risotto', description: 'Mushroom and pea risotto', allergens: ['dairy'] },
  ],
  desserts: [
    { name: 'Sticky Toffee Pudding', description: 'With custard' },
    { name: 'Cheesecake', description: 'New York style' },
    { name: 'Fresh Fruit Salad', description: 'Seasonal fruits' },
  ],
}

/**
 * Assign meals to each player deterministically based on member index.
 * This ensures we can verify exact meal choices at the end.
 */
export function getMealChoices(memberIndex: number): {
  memberMeals: { starter?: string; mainCourse: string; dessert: string; specialRequests?: string }
  guestMeals?: Array<{ starter?: string; mainCourse: string; dessert: string; specialRequests?: string }>
} {
  const starterIdx = memberIndex % MENU.starters.length
  const mainIdx = memberIndex % MENU.mains.length
  const dessertIdx = memberIndex % MENU.desserts.length

  const memberMeals = {
    starter: MENU.starters[starterIdx].name,
    mainCourse: MENU.mains[mainIdx].name,
    dessert: MENU.desserts[dessertIdx].name,
    ...(memberIndex % 7 === 0 ? { specialRequests: `No nuts please (Member ${memberIndex})` } : {}),
  }

  // Guests get different meals from their host
  const guestMeals = [{
    starter: MENU.starters[(starterIdx + 1) % MENU.starters.length].name,
    mainCourse: MENU.mains[(mainIdx + 1) % MENU.mains.length].name,
    dessert: MENU.desserts[(dessertIdx + 1) % MENU.desserts.length].name,
  }]

  return { memberMeals, guestMeals }
}

// Entry methods
export type EntryMethod =
  | 'member_submitted'     // Category A: member enters full card and submits
  | 'member_not_submitted' // Category B: member enters full card but doesn't submit
  | 'admin_full_card'      // Category C: admin enters full 18-hole card
  | 'admin_total_only'     // Category D: admin enters just total points
  | 'member_with_guest'    // Category E: member submits own, admin enters guest total
  | 'dns'                  // Category F: did not start
  | 'edge_case'            // Category G: various edge cases

export interface TestPlayer {
  memberIndex: number        // testmember{N}@test.com
  handicapIndex: number      // from DB
  entryMethod: EntryMethod
  grossScores: (number | null)[]  // 18 holes, 0=blob, null=not entered
  guestName?: string         // for guest entries
  guestHandicap?: number     // for guest entries
  expectedTotalPoints?: number  // pre-calculated (null for DNS)
  description: string
}

/**
 * Calculate expected results for a player given their gross scores.
 * Uses the EXACT same functions as the application.
 * handicapIndex should be the CUT-ADJUSTED value (HI - active cuts).
 */
export function calculateExpected(handicapIndex: number, grossScores: (number | null)[]) {
  const ph = calculatePlayingHandicap(handicapIndex, TEE.courseRating, TEE.slopeRating, TEE.par)

  const holePoints = grossScores.map((gross, i) => {
    if (gross === null) return 0
    if (gross === 0) return 0 // blob
    const sr = calculateStrokesReceived(ph, TEE.holes[i].strokeIndex)
    return calculateStablefordPoints(gross, TEE.holes[i].par, sr)
  })

  const totalPoints = holePoints.reduce((a, b) => a + b, 0)
  const countback = calculateCountback(holePoints)

  return {
    playingHandicap: ph,
    holePoints,
    totalPoints,
    countback,
    holesEntered: grossScores.filter(s => s !== null).length,
  }
}

// Generate gross scores for "all pars" at a given par layout
function allPars(): number[] {
  return TEE.holes.map(h => h.par)
}

// Generate gross scores: par + N for every hole
function allParPlus(n: number): number[] {
  return TEE.holes.map(h => h.par + n)
}

// Generate gross scores: par - 1 for every hole (all birdies)
function allBirdies(): number[] {
  return TEE.holes.map(h => h.par - 1)
}

// Generate scores around par with some variation
function mixedRound(adjustments: number[]): number[] {
  return TEE.holes.map((h, i) => h.par + (adjustments[i] || 0))
}

// All 18 blobs
function allBlobs(): number[] {
  return Array(18).fill(0)
}

/**
 * 50 test players covering all categories and edge cases.
 *
 * Member indexes 1-50 map to testmember1@test.com through testmember50@test.com
 */
export const TEST_PLAYERS: TestPlayer[] = [
  // ===== CATEGORY A: Member full card submitted (10 players) =====
  {
    memberIndex: 1, handicapIndex: 2, entryMethod: 'member_submitted',
    grossScores: mixedRound([0, 1, 0, 0, -1, 1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0]),
    description: 'Low handicap, mostly pars with a few bogeys and a birdie',
  },
  {
    memberIndex: 5, handicapIndex: 4, entryMethod: 'member_submitted',
    grossScores: mixedRound([0, 0, -1, 1, 0, 0, 1, 0, 0, -1, 0, 0, 1, 0, 0, 0, 0, -1]),
    description: 'Low handicap, 3 birdies and 3 bogeys',
  },
  {
    memberIndex: 10, handicapIndex: 7, entryMethod: 'member_submitted',
    grossScores: mixedRound([1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 1, 0, 0, 0, 1, 0, 1, 0]),
    description: 'Mid-low handicap, 6 bogeys',
  },
  {
    memberIndex: 15, handicapIndex: 10, entryMethod: 'member_submitted',
    grossScores: mixedRound([1, 1, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0, 1, 1, 0, 1, 0, 0]),
    description: 'Mid handicap, 8 bogeys',
  },
  {
    memberIndex: 20, handicapIndex: 13, entryMethod: 'member_submitted',
    grossScores: mixedRound([1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 1, 0, 1, 0]),
    description: 'Mid handicap, 10 bogeys',
  },
  {
    memberIndex: 25, handicapIndex: 16, entryMethod: 'member_submitted',
    grossScores: mixedRound([1, 1, 0, 2, 1, 0, 1, 1, 0, 1, 1, 0, 2, 1, 0, 1, 1, 0]),
    description: 'Mid-high handicap, 2 doubles and bogeys',
  },
  {
    memberIndex: 30, handicapIndex: 19, entryMethod: 'member_submitted',
    grossScores: mixedRound([1, 2, 1, 1, 2, 1, 0, 1, 1, 2, 1, 0, 1, 1, 2, 1, 0, 1]),
    description: 'Higher handicap, 4 doubles',
  },
  {
    memberIndex: 35, handicapIndex: 22, entryMethod: 'member_submitted',
    grossScores: mixedRound([2, 1, 1, 2, 1, 2, 1, 1, 2, 1, 2, 1, 1, 2, 1, 2, 1, 1]),
    description: 'High handicap, frequent doubles',
  },
  {
    memberIndex: 40, handicapIndex: 24, entryMethod: 'member_submitted',
    grossScores: mixedRound([2, 2, 1, 2, 2, 1, 2, 2, 1, 2, 2, 1, 2, 2, 1, 2, 2, 1]),
    description: 'High handicap, mostly doubles',
  },
  {
    memberIndex: 45, handicapIndex: 27, entryMethod: 'member_submitted',
    grossScores: mixedRound([2, 2, 2, 3, 2, 2, 2, 2, 3, 2, 2, 2, 3, 2, 2, 2, 2, 3]),
    description: 'High handicap, triples and doubles',
  },

  // ===== CATEGORY B: Member card NOT submitted (5 players) =====
  {
    memberIndex: 11, handicapIndex: 8, entryMethod: 'member_not_submitted',
    grossScores: mixedRound([0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1]),
    description: 'Entered but forgot to submit',
  },
  {
    memberIndex: 16, handicapIndex: 11, entryMethod: 'member_not_submitted',
    grossScores: mixedRound([1, 0, 1, 0, 1, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1]),
    description: 'In progress, not submitted',
  },
  {
    memberIndex: 21, handicapIndex: 14, entryMethod: 'member_not_submitted',
    grossScores: mixedRound([1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0]),
    description: 'In progress, not submitted',
  },
  {
    memberIndex: 26, handicapIndex: 16, entryMethod: 'member_not_submitted',
    grossScores: mixedRound([2, 1, 0, 1, 2, 0, 1, 1, 0, 2, 1, 0, 1, 2, 0, 1, 1, 0]),
    description: 'In progress, not submitted',
  },
  {
    memberIndex: 31, handicapIndex: 19, entryMethod: 'member_not_submitted',
    grossScores: mixedRound([1, 2, 1, 0, 1, 2, 1, 0, 1, 2, 1, 0, 1, 2, 1, 0, 1, 2]),
    description: 'In progress, not submitted',
  },

  // ===== CATEGORY C: Admin enters full card (8 players) =====
  {
    memberIndex: 2, handicapIndex: 3, entryMethod: 'admin_full_card',
    grossScores: mixedRound([0, -1, 0, 1, 0, 0, -1, 0, 0, 0, 0, -1, 1, 0, 0, 0, 0, 0]),
    description: 'Admin enters low handicapper full card',
  },
  {
    memberIndex: 7, handicapIndex: 5, entryMethod: 'admin_full_card',
    grossScores: mixedRound([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0]),
    description: 'Admin card, 5 bogeys',
  },
  {
    memberIndex: 12, handicapIndex: 8, entryMethod: 'admin_full_card',
    grossScores: mixedRound([0, 1, 1, 0, 0, 1, 1, 0, 0, 1, 1, 0, 0, 1, 1, 0, 0, 1]),
    description: 'Admin card, 8 bogeys',
  },
  {
    memberIndex: 17, handicapIndex: 11, entryMethod: 'admin_full_card',
    grossScores: mixedRound([1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0]),
    description: 'Admin card, 12 bogeys',
  },
  {
    memberIndex: 22, handicapIndex: 14, entryMethod: 'admin_full_card',
    grossScores: mixedRound([1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1]),
    description: 'Admin card, lots of bogeys',
  },
  {
    memberIndex: 27, handicapIndex: 17, entryMethod: 'admin_full_card',
    grossScores: mixedRound([2, 1, 1, 1, 2, 1, 1, 1, 2, 1, 1, 1, 2, 1, 1, 1, 2, 1]),
    description: 'Admin card, 5 doubles',
  },
  {
    memberIndex: 32, handicapIndex: 20, entryMethod: 'admin_full_card',
    grossScores: mixedRound([1, 2, 1, 1, 1, 2, 1, 1, 1, 2, 1, 1, 1, 2, 1, 1, 1, 2]),
    description: 'Admin card, 5 doubles',
  },
  {
    memberIndex: 37, handicapIndex: 23, entryMethod: 'admin_full_card',
    grossScores: mixedRound([2, 1, 2, 1, 2, 1, 2, 1, 2, 1, 2, 1, 2, 1, 2, 1, 2, 1]),
    description: 'Admin card, alternating doubles/bogeys',
  },

  // ===== CATEGORY D: Admin total only (8 players) =====
  {
    memberIndex: 3, handicapIndex: 3, entryMethod: 'admin_total_only',
    grossScores: [], // No hole data — admin just enters total
    expectedTotalPoints: 38,
    description: 'Admin total only: 38 pts',
  },
  {
    memberIndex: 8, handicapIndex: 6, entryMethod: 'admin_total_only',
    grossScores: [],
    expectedTotalPoints: 35,
    description: 'Admin total only: 35 pts',
  },
  {
    memberIndex: 13, handicapIndex: 9, entryMethod: 'admin_total_only',
    grossScores: [],
    expectedTotalPoints: 33,
    description: 'Admin total only: 33 pts',
  },
  {
    memberIndex: 18, handicapIndex: 12, entryMethod: 'admin_total_only',
    grossScores: [],
    expectedTotalPoints: 31,
    description: 'Admin total only: 31 pts',
  },
  {
    memberIndex: 23, handicapIndex: 15, entryMethod: 'admin_total_only',
    grossScores: [],
    expectedTotalPoints: 29,
    description: 'Admin total only: 29 pts',
  },
  {
    memberIndex: 28, handicapIndex: 18, entryMethod: 'admin_total_only',
    grossScores: [],
    expectedTotalPoints: 27,
    description: 'Admin total only: 27 pts',
  },
  {
    memberIndex: 33, handicapIndex: 20, entryMethod: 'admin_total_only',
    grossScores: [],
    expectedTotalPoints: 78, // High score — tests old max(54) bug
    description: 'Admin total only: 78 pts (tests no max limit)',
  },
  {
    memberIndex: 38, handicapIndex: 23, entryMethod: 'admin_total_only',
    grossScores: [],
    expectedTotalPoints: 22,
    description: 'Admin total only: 22 pts',
  },

  // ===== CATEGORY E: Member with guests (5 members + 5 guests) =====
  {
    memberIndex: 19, handicapIndex: 12, entryMethod: 'member_with_guest',
    grossScores: mixedRound([0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1]),
    guestName: 'Guest of Member 19',
    guestHandicap: 18,
    description: 'Member submits own card, guest gets total from admin',
  },
  {
    memberIndex: 24, handicapIndex: 15, entryMethod: 'member_with_guest',
    grossScores: mixedRound([1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0]),
    guestName: 'Guest of Member 24',
    guestHandicap: 22,
    description: 'Member submits own card, guest gets total',
  },
  {
    memberIndex: 29, handicapIndex: 18, entryMethod: 'member_with_guest',
    grossScores: mixedRound([1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0]),
    guestName: 'Guest of Member 29',
    guestHandicap: 25,
    description: 'Member submits own card, guest gets total',
  },
  {
    memberIndex: 34, handicapIndex: 21, entryMethod: 'member_with_guest',
    grossScores: mixedRound([2, 1, 0, 1, 2, 0, 1, 1, 0, 2, 1, 0, 1, 2, 0, 1, 1, 0]),
    guestName: 'Guest of Member 34',
    guestHandicap: 15,
    description: 'Member submits own card, guest gets total',
  },
  {
    memberIndex: 39, handicapIndex: 24, entryMethod: 'member_with_guest',
    grossScores: mixedRound([2, 2, 1, 1, 2, 1, 2, 1, 1, 2, 2, 1, 1, 2, 1, 2, 1, 1]),
    guestName: 'Guest of Member 39',
    guestHandicap: 20,
    description: 'Member submits own card, guest gets total',
  },

  // ===== CATEGORY F: DNS (4 players) =====
  {
    memberIndex: 41, handicapIndex: 25, entryMethod: 'dns',
    grossScores: [],
    description: 'Booked but did not start',
  },
  {
    memberIndex: 42, handicapIndex: 26, entryMethod: 'dns',
    grossScores: [],
    description: 'Booked but did not start',
  },
  {
    memberIndex: 43, handicapIndex: 26, entryMethod: 'dns',
    grossScores: [],
    description: 'Booked but did not start',
  },
  {
    memberIndex: 44, handicapIndex: 27, entryMethod: 'dns',
    grossScores: [],
    description: 'Booked but did not start',
  },

  // ===== CATEGORY G: Edge cases (6 more players) =====
  {
    memberIndex: 4, handicapIndex: 4, entryMethod: 'member_submitted',
    grossScores: allBlobs(), // All picked up = 0 points
    description: 'EDGE: All blobs — 0 points total',
  },
  {
    memberIndex: 6, handicapIndex: 5, entryMethod: 'member_submitted',
    grossScores: allPars(), // All pars — points depend on strokes received
    description: 'EDGE: All pars — points vary by handicap',
  },
  {
    memberIndex: 46, handicapIndex: 28, entryMethod: 'member_submitted',
    grossScores: allParPlus(3), // All triple bogeys
    description: 'EDGE: All triple bogeys',
  },
  // Three players with IDENTICAL scores to test tie handling
  {
    memberIndex: 47, handicapIndex: 29, entryMethod: 'admin_full_card',
    grossScores: mixedRound([1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0]),
    description: 'TIE GROUP: Player A — identical scores for tie test',
  },
  {
    memberIndex: 48, handicapIndex: 29, entryMethod: 'admin_full_card',
    grossScores: mixedRound([1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0]),
    description: 'TIE GROUP: Player B — identical scores for tie test',
  },
  {
    memberIndex: 49, handicapIndex: 30, entryMethod: 'admin_full_card',
    grossScores: mixedRound([1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0]),
    description: 'TIE GROUP: Player C — same adjustments, different HI → different PH → different points',
  },
]

// Guest totals (admin enters these for Category E guests)
export const GUEST_TOTALS: Record<string, number> = {
  'Guest of Member 19': 30,
  'Guest of Member 24': 28,
  'Guest of Member 29': 25,
  'Guest of Member 34': 32,
  'Guest of Member 39': 20,
}

/**
 * Pre-calculate ALL expected results.
 * Requires cutAdjustedHandicaps map (memberIndex → HI after cuts).
 * This runs the same stableford functions the app uses.
 */
export function buildExpectedLeaderboard(cutAdjustedHandicaps?: Map<number, number>): Array<{
  name: string
  totalPoints: number
  isGuest: boolean
  entryMethod: EntryMethod
  hasHoleData: boolean
}> {
  const results: Array<{
    name: string
    totalPoints: number
    isGuest: boolean
    entryMethod: EntryMethod
    hasHoleData: boolean
  }> = []

  for (const player of TEST_PLAYERS) {
    if (player.entryMethod === 'dns') continue

    const name = `Test Member ${player.memberIndex}`

    if (player.entryMethod === 'admin_total_only') {
      results.push({
        name,
        totalPoints: player.expectedTotalPoints!,
        isGuest: false,
        entryMethod: player.entryMethod,
        hasHoleData: false,
      })
    } else if (player.grossScores.length > 0) {
      // Use cut-adjusted handicap from actual DB data
      const cutAdj = cutAdjustedHandicaps?.get(player.memberIndex) ?? player.handicapIndex
      const expected = calculateExpected(cutAdj, player.grossScores)
      results.push({
        name,
        totalPoints: expected.totalPoints,
        isGuest: false,
        entryMethod: player.entryMethod,
        hasHoleData: true,
      })
    }

    if (player.guestName && GUEST_TOTALS[player.guestName] != null) {
      results.push({
        name: player.guestName,
        totalPoints: GUEST_TOTALS[player.guestName],
        isGuest: true,
        entryMethod: 'admin_total_only',
        hasHoleData: false,
      })
    }
  }

  results.sort((a, b) => b.totalPoints - a.totalPoints)
  return results
}

/**
 * Validate the expected leaderboard makes sense.
 * Call this to print expected results during development.
 */
export function printExpectedLeaderboard() {
  const lb = buildExpectedLeaderboard()
  console.log('\n=== EXPECTED LEADERBOARD ===')
  console.log(`Total players: ${lb.length} (excl. ${TEST_PLAYERS.filter(p => p.entryMethod === 'dns').length} DNS)`)
  lb.forEach((p, i) => {
    console.log(`${String(i + 1).padStart(3)}. ${p.name.padEnd(25)} ${String(p.totalPoints).padStart(3)} pts  ${p.isGuest ? '(G)' : '   '}  ${p.entryMethod}  ${p.hasHoleData ? '18h' : 'total'}`)
  })
  console.log('=========================\n')
}
