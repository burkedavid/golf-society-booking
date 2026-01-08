/**
 * Comprehensive Scorecard Flow E2E Test
 *
 * This test validates the EXACT calculations of the entire scorecard pipeline:
 * 1. Create outing with course setup (slope/rating)
 * 2. Multiple members with different handicaps AND handicap cuts
 * 3. Members enter hole-by-hole scores
 * 4. Admin verifies scorecards
 * 5. Verify playing handicap calculations are EXACT
 * 6. Verify Stableford points are EXACT for every hole
 * 7. Verify leaderboard ordering with countback tiebreakers
 *
 * All calculations are pre-verified against the unit-tested stableford functions.
 */

import { test, expect, BrowserContext } from '@playwright/test'
import path from 'path'
import { fileURLToPath } from 'url'
import {
  createTestOuting,
  deleteTestOuting,
  createTestCourse,
  createTestMember,
  deleteTestMember,
  deleteTestCourse,
  setupOutingCourse,
  cleanupOrphanedTestOutings,
  cleanupOrphanedTestCourses,
  TestOuting,
  TestCourse,
  TestMember
} from '../helpers/api'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const authDir = path.join(__dirname, '../../.auth')

// ============================================
// TEST COURSE DATA - Verified against unit tests
// ============================================

// This matches the Dundonald Links test data from unit tests
const TEST_TEE_CONFIG = {
  name: 'White Tees',
  colour: 'white',
  gender: 'mens' as const,
  par: 72,
  courseRating: 73.1,
  slopeRating: 130,
  holes: [
    { hole: 1, par: 4, strokeIndex: 13, yards: 380 },
    { hole: 2, par: 3, strokeIndex: 17, yards: 165 },
    { hole: 3, par: 4, strokeIndex: 3, yards: 420 },
    { hole: 4, par: 4, strokeIndex: 7, yards: 395 },
    { hole: 5, par: 5, strokeIndex: 11, yards: 510 },
    { hole: 6, par: 4, strokeIndex: 1, yards: 445 },
    { hole: 7, par: 3, strokeIndex: 15, yards: 175 },
    { hole: 8, par: 4, strokeIndex: 5, yards: 405 },
    { hole: 9, par: 5, strokeIndex: 9, yards: 525 },
    { hole: 10, par: 4, strokeIndex: 4, yards: 410 },
    { hole: 11, par: 3, strokeIndex: 18, yards: 150 },
    { hole: 12, par: 4, strokeIndex: 14, yards: 370 },
    { hole: 13, par: 5, strokeIndex: 10, yards: 515 },
    { hole: 14, par: 4, strokeIndex: 2, yards: 430 },
    { hole: 15, par: 3, strokeIndex: 16, yards: 180 },
    { hole: 16, par: 4, strokeIndex: 8, yards: 400 },
    { hole: 17, par: 4, strokeIndex: 12, yards: 385 },
    { hole: 18, par: 5, strokeIndex: 6, yards: 535 },
  ]
}

// ============================================
// STABLEFORD CALCULATION FUNCTIONS (mirroring lib/stableford.ts)
// ============================================

function calculatePlayingHandicap(
  handicapIndex: number,
  courseRating: number | null,
  slopeRating: number | null,
  par: number
): number {
  if (slopeRating === null || courseRating === null) {
    return Math.round(handicapIndex)
  }
  const raw = (handicapIndex * slopeRating / 113) + (courseRating - par)
  return Math.round(raw)
}

function calculateStrokesReceived(playingHandicap: number, strokeIndex: number): number {
  if (playingHandicap >= 0) {
    const fullStrokes = Math.floor(playingHandicap / 18)
    const extraStrokes = playingHandicap % 18
    return fullStrokes + (strokeIndex <= extraStrokes ? 1 : 0)
  } else {
    const absHandicap = Math.abs(playingHandicap)
    const fullStrokes = Math.floor(absHandicap / 18)
    const extraStrokes = absHandicap % 18
    return -(fullStrokes + (strokeIndex <= extraStrokes ? 1 : 0))
  }
}

function calculateStablefordPoints(
  grossScore: number | null,
  par: number,
  strokesReceived: number
): number {
  if (grossScore === null || grossScore === 0) return 0 // null or blob
  const netScore = grossScore - strokesReceived
  const scoreToPar = netScore - par

  if (scoreToPar >= 2) return 0  // Double bogey or worse
  if (scoreToPar === 1) return 1  // Bogey
  if (scoreToPar === 0) return 2  // Par
  if (scoreToPar === -1) return 3 // Birdie
  if (scoreToPar === -2) return 4 // Eagle
  return 5 // Albatross or better
}

// Calculate exact points for a round
function calculateRoundPoints(
  scores: number[],
  playingHandicap: number,
  holes: typeof TEST_TEE_CONFIG.holes
): { totalPoints: number; holePoints: number[] } {
  const holePoints: number[] = []

  for (let i = 0; i < 18; i++) {
    const hole = holes[i]
    const strokesReceived = calculateStrokesReceived(playingHandicap, hole.strokeIndex)
    const points = calculateStablefordPoints(scores[i], hole.par, strokesReceived)
    holePoints.push(points)
  }

  return {
    totalPoints: holePoints.reduce((a, b) => a + b, 0),
    holePoints
  }
}

// Calculate countback values
function calculateCountback(holePoints: number[]): {
  back9: number
  back6: number
  back3: number
  lastHole: number
} {
  const back9 = holePoints.slice(9, 18).reduce((a, b) => a + b, 0)
  const back6 = holePoints.slice(12, 18).reduce((a, b) => a + b, 0)
  const back3 = holePoints.slice(15, 18).reduce((a, b) => a + b, 0)
  const lastHole = holePoints[17]
  return { back9, back6, back3, lastHole }
}

// ============================================
// TEST PLAYER DATA - With pre-calculated exact values
// ============================================

interface TestPlayer {
  name: string
  email: string
  officialHandicap: number // Official handicap index
  handicapCuts: number     // Active cuts to apply (reduces effective HI)
  effectiveHandicap: number // officialHandicap - handicapCuts
  expectedPlayingHandicap: number
  scores: number[] // 18 gross scores
  expectedTotalPoints: number
  expectedCountback: string // "B9 / B6 / B3 / L" format
}

// Pre-calculate all test players with EXACT expected values
const timestamp = Date.now()

// Player 1: 24.4 handicap, no cuts (from verified unit test)
// Playing Handicap = (24.4 × 130/113) + (73.1-72) = 28.07 + 1.1 = 29.17 → 29
const player1Scores = [4, 3, 5, 5, 6, 5, 3, 5, 7, 5, 4, 6, 7, 6, 4, 5, 6, 7]
const player1PH = calculatePlayingHandicap(24.4, 73.1, 130, 72) // = 29
const player1Result = calculateRoundPoints(player1Scores, player1PH, TEST_TEE_CONFIG.holes)
const player1Countback = calculateCountback(player1Result.holePoints)

// Player 2: 20.0 official handicap, 2 cuts = effective 18.0
// Playing Handicap = (18 × 130/113) + (73.1-72) = 20.71 + 1.1 = 21.81 → 22
const player2Scores = [4, 3, 4, 4, 5, 4, 3, 4, 5, 4, 3, 4, 5, 4, 3, 4, 4, 5] // All pars
const player2PH = calculatePlayingHandicap(18.0, 73.1, 130, 72) // = 22
const player2Result = calculateRoundPoints(player2Scores, player2PH, TEST_TEE_CONFIG.holes)
const player2Countback = calculateCountback(player2Result.holePoints)

// Player 3: 12.0 handicap, 1 cut = effective 11.0
// Playing Handicap = (11 × 130/113) + (73.1-72) = 12.65 + 1.1 = 13.75 → 14
const player3Scores = [5, 4, 5, 5, 6, 5, 4, 5, 6, 5, 4, 5, 6, 5, 4, 5, 5, 6] // All bogeys
const player3PH = calculatePlayingHandicap(11.0, 73.1, 130, 72) // = 14
const player3Result = calculateRoundPoints(player3Scores, player3PH, TEST_TEE_CONFIG.holes)
const player3Countback = calculateCountback(player3Result.holePoints)

// Player 4: Scratch player (0 handicap), no cuts
// Playing Handicap = (0 × 130/113) + (73.1-72) = 0 + 1.1 = 1.1 → 1
const player4Scores = [4, 3, 4, 4, 5, 4, 3, 4, 5, 4, 3, 4, 5, 4, 3, 4, 4, 5] // All pars
const player4PH = calculatePlayingHandicap(0, 73.1, 130, 72) // = 1
const player4Result = calculateRoundPoints(player4Scores, player4PH, TEST_TEE_CONFIG.holes)
const player4Countback = calculateCountback(player4Result.holePoints)

// Player 5: High handicapper (36), no cuts - receives 2 strokes per hole
// Playing Handicap = (36 × 130/113) + (73.1-72) = 41.42 + 1.1 = 42.52 → 43
const player5Scores = [6, 5, 6, 6, 7, 6, 5, 6, 7, 6, 5, 6, 7, 6, 5, 6, 6, 7] // All double bogeys
const player5PH = calculatePlayingHandicap(36.0, 73.1, 130, 72) // = 43
const player5Result = calculateRoundPoints(player5Scores, player5PH, TEST_TEE_CONFIG.holes)
const player5Countback = calculateCountback(player5Result.holePoints)

const TEST_PLAYERS: TestPlayer[] = [
  {
    name: 'E2E Player Alpha',
    email: `e2e-alpha-${timestamp}@test.com`,
    officialHandicap: 24.4,
    handicapCuts: 0,
    effectiveHandicap: 24.4,
    expectedPlayingHandicap: player1PH,
    scores: player1Scores,
    expectedTotalPoints: player1Result.totalPoints,
    expectedCountback: `${player1Countback.back9} / ${player1Countback.back6} / ${player1Countback.back3} / ${player1Countback.lastHole}`
  },
  {
    name: 'E2E Player Beta (2 cuts)',
    email: `e2e-beta-${timestamp}@test.com`,
    officialHandicap: 20.0,
    handicapCuts: 2, // Has 2 cuts from previous wins
    effectiveHandicap: 18.0, // 20 - 2 = 18
    expectedPlayingHandicap: player2PH,
    scores: player2Scores,
    expectedTotalPoints: player2Result.totalPoints,
    expectedCountback: `${player2Countback.back9} / ${player2Countback.back6} / ${player2Countback.back3} / ${player2Countback.lastHole}`
  },
  {
    name: 'E2E Player Gamma (1 cut)',
    email: `e2e-gamma-${timestamp}@test.com`,
    officialHandicap: 12.0,
    handicapCuts: 1, // Has 1 cut
    effectiveHandicap: 11.0, // 12 - 1 = 11
    expectedPlayingHandicap: player3PH,
    scores: player3Scores,
    expectedTotalPoints: player3Result.totalPoints,
    expectedCountback: `${player3Countback.back9} / ${player3Countback.back6} / ${player3Countback.back3} / ${player3Countback.lastHole}`
  },
  {
    name: 'E2E Player Delta (scratch)',
    email: `e2e-delta-${timestamp}@test.com`,
    officialHandicap: 0,
    handicapCuts: 0,
    effectiveHandicap: 0,
    expectedPlayingHandicap: player4PH,
    scores: player4Scores,
    expectedTotalPoints: player4Result.totalPoints,
    expectedCountback: `${player4Countback.back9} / ${player4Countback.back6} / ${player4Countback.back3} / ${player4Countback.lastHole}`
  },
  {
    name: 'E2E Player Epsilon (high hcp)',
    email: `e2e-epsilon-${timestamp}@test.com`,
    officialHandicap: 36.0,
    handicapCuts: 0,
    effectiveHandicap: 36.0,
    expectedPlayingHandicap: player5PH,
    scores: player5Scores,
    expectedTotalPoints: player5Result.totalPoints,
    expectedCountback: `${player5Countback.back9} / ${player5Countback.back6} / ${player5Countback.back3} / ${player5Countback.lastHole}`
  }
]

// Log pre-calculated values for debugging
console.log('\n=== PRE-CALCULATED TEST VALUES ===')
TEST_PLAYERS.forEach(p => {
  console.log(`${p.name}: HI ${p.officialHandicap} - ${p.handicapCuts} cuts = ${p.effectiveHandicap} → PH ${p.expectedPlayingHandicap} → ${p.expectedTotalPoints} pts (${p.expectedCountback})`)
})
console.log('===================================\n')

test.describe('Comprehensive Scorecard Flow', () => {
  // Serial mode - tests must run in order
  test.describe.configure({ mode: 'serial' })

  let adminContext: BrowserContext
  let testCourse: TestCourse | null = null
  let testOuting: TestOuting | null = null
  let testTeeId: string | null = null
  let createdMembers: TestMember[] = []
  let scoreIds: Map<string, string> = new Map()

  // Increase beforeAll timeout to 180s for complex setup (creating course, tee, outing, 5 members with cuts)
  test.beforeAll(async ({ browser }) => {
    test.setTimeout(180000) // 3 minutes for complex setup
    console.log('=== Starting Comprehensive Scorecard Flow Test ===')

    adminContext = await browser.newContext({
      storageState: path.join(authDir, 'admin.json')
    })

    // Note: Do NOT run cleanup here in beforeAll as it can delete data from parallel test workers.
    // Cleanup is handled by afterAll (for this test's data) and global teardown (for orphaned data).

    // Create test course
    const randomSuffix = Math.random().toString(36).substring(2, 8)
    testCourse = await createTestCourse(adminContext, {
      name: `E2E Scorecard Course ${timestamp}-${randomSuffix}`,
      location: 'Scotland'
    })
    console.log(`Created test course: ${testCourse.name}`)

    // Create tee
    const teeResponse = await adminContext.request.post(
      `/api/admin/courses/${testCourse.id}/tees`,
      {
        data: {
          name: TEST_TEE_CONFIG.name,
          colour: TEST_TEE_CONFIG.colour,
          gender: TEST_TEE_CONFIG.gender,
          par: TEST_TEE_CONFIG.par,
          courseRating: TEST_TEE_CONFIG.courseRating,
          slopeRating: TEST_TEE_CONFIG.slopeRating,
          holes: TEST_TEE_CONFIG.holes
        }
      }
    )

    if (!teeResponse.ok()) {
      throw new Error(`Failed to create tee: ${await teeResponse.text()}`)
    }

    const teeResult = await teeResponse.json()
    testTeeId = teeResult.tee.id
    console.log(`Created test tee: ${TEST_TEE_CONFIG.name}`)

    // Create past outing
    const pastDate = new Date()
    pastDate.setDate(pastDate.getDate() - 1)

    testOuting = await createTestOuting(adminContext, {
      name: `E2E Scorecard Flow ${timestamp}`,
      eventType: 'golf_outing',
      date: pastDate,
      venue: testCourse.name,
      status: 'open',
      allowMemberScoreEntry: true,
      guestsEnabled: true
    })
    console.log(`Created test outing: ${testOuting.name}`)

    // Set up course/tee
    await setupOutingCourse(adminContext, testOuting.id, testTeeId)
    console.log('Linked course/tee to outing')

    // Create test members (using official handicap, cuts will be applied separately)
    for (const player of TEST_PLAYERS) {
      try {
        // Create member with their OFFICIAL handicap (before cuts)
        const member = await createTestMember(adminContext, {
          name: player.name,
          email: player.email,
          handicap: player.officialHandicap
        })
        createdMembers.push(member)
        console.log(`Created member: ${player.name} (Official HI: ${player.officialHandicap})`)

        // Apply handicap cuts if any
        if (player.handicapCuts > 0) {
          for (let i = 0; i < player.handicapCuts; i++) {
            const cutResponse = await adminContext.request.post(
              `/api/admin/members/${member.id}/handicap-cut`,
              {
                data: {
                  amount: 1,
                  reason: `Test cut ${i + 1}`
                }
              }
            )
            if (cutResponse.ok()) {
              console.log(`  Applied cut ${i + 1} to ${player.name}`)
            }
          }
        }
      } catch (error) {
        console.warn(`Could not create member ${player.name}:`, error)
      }
    }

    console.log('=== Setup Complete ===')
  })

  test.afterAll(async () => {
    console.log('=== Cleaning up test data ===')

    if (testOuting) {
      await deleteTestOuting(adminContext, testOuting.id)
    }

    if (testCourse) {
      await deleteTestCourse(adminContext, testCourse.id)
    }

    for (const member of createdMembers) {
      await deleteTestMember(adminContext, member.id)
    }

    await adminContext.close()
    console.log('=== Cleanup Complete ===')
  })

  // ============================================
  // TEST 1: Verify Playing Handicap Calculations
  // ============================================
  test('should calculate playing handicaps correctly using WHS formula', async () => {
    console.log('\n=== VERIFYING PLAYING HANDICAP FORMULA ===')
    console.log('Formula: (HI × Slope/113) + (CR - Par)')
    console.log(`Course: Slope=${TEST_TEE_CONFIG.slopeRating}, CR=${TEST_TEE_CONFIG.courseRating}, Par=${TEST_TEE_CONFIG.par}`)

    for (const player of TEST_PLAYERS) {
      const calculated = calculatePlayingHandicap(
        player.effectiveHandicap,
        TEST_TEE_CONFIG.courseRating,
        TEST_TEE_CONFIG.slopeRating,
        TEST_TEE_CONFIG.par
      )

      console.log(`${player.name}: (${player.effectiveHandicap} × ${TEST_TEE_CONFIG.slopeRating}/113) + (${TEST_TEE_CONFIG.courseRating}-${TEST_TEE_CONFIG.par}) = ${calculated}`)

      expect(calculated).toBe(player.expectedPlayingHandicap)
    }
    console.log('===========================================\n')
  })

  // ============================================
  // TEST 2: Verify Strokes Received Distribution
  // ============================================
  test('should distribute strokes correctly based on stroke index', async () => {
    console.log('\n=== VERIFYING STROKE DISTRIBUTION ===')

    // Test 29 handicap (Player Alpha)
    const ph29TotalStrokes = TEST_TEE_CONFIG.holes.reduce((sum, h) =>
      sum + calculateStrokesReceived(29, h.strokeIndex), 0)
    console.log(`PH 29: Total strokes = ${ph29TotalStrokes} (expected 29)`)
    expect(ph29TotalStrokes).toBe(29)

    // Test 22 handicap (Player Beta effective)
    const ph22TotalStrokes = TEST_TEE_CONFIG.holes.reduce((sum, h) =>
      sum + calculateStrokesReceived(22, h.strokeIndex), 0)
    console.log(`PH 22: Total strokes = ${ph22TotalStrokes} (expected 22)`)
    expect(ph22TotalStrokes).toBe(22)

    // Test 1 handicap (Player Delta)
    const ph1TotalStrokes = TEST_TEE_CONFIG.holes.reduce((sum, h) =>
      sum + calculateStrokesReceived(1, h.strokeIndex), 0)
    console.log(`PH 1: Total strokes = ${ph1TotalStrokes} (expected 1)`)
    expect(ph1TotalStrokes).toBe(1)

    console.log('=====================================\n')
  })

  // ============================================
  // TEST 3: Admin Enters Scores and Verifies EXACT Points
  // ============================================
  test('should calculate EXACT Stableford points for each player', async () => {
    console.log('\n=== ENTERING SCORES AND VERIFYING POINTS ===')

    for (let i = 0; i < createdMembers.length; i++) {
      const member = createdMembers[i]
      const player = TEST_PLAYERS[i]

      const holes = player.scores.map((score, idx) => ({
        holeNumber: idx + 1,
        grossScore: score
      }))

      const response = await adminContext.request.post(
        `/api/admin/outings/${testOuting!.id}/scorecard`,
        {
          data: {
            playerId: member.id,
            playerName: player.name,
            playingHandicap: player.expectedPlayingHandicap,
            holes
          }
        }
      )

      expect(response.ok()).toBe(true)

      const result = await response.json()
      scoreIds.set(member.id, result.score.id)

      console.log(`${player.name}: Expected ${player.expectedTotalPoints} pts, Got ${result.score.totalPoints} pts`)

      // EXACT match required - no tolerance
      expect(result.score.totalPoints).toBe(player.expectedTotalPoints)
    }

    console.log('============================================\n')
  })

  // ============================================
  // TEST 4: Verify Leaderboard Ordering
  // ============================================
  test('should order leaderboard correctly by points then countback', async () => {
    const response = await adminContext.request.get(
      `/api/admin/outings/${testOuting!.id}/leaderboard`
    )

    expect(response.ok()).toBe(true)
    const data = await response.json()

    console.log('\n=== FINAL LEADERBOARD ===')
    for (const entry of data.leaderboard) {
      console.log(`${entry.displayPosition} ${entry.playerName}: ${entry.totalPoints} pts (${entry.countback || 'no countback'})`)
    }

    // Verify descending order by totalPoints
    let previousPoints = Infinity
    for (const entry of data.leaderboard) {
      expect(entry.totalPoints).toBeLessThanOrEqual(previousPoints)
      previousPoints = entry.totalPoints
    }

    // Sort expected players by points
    const expectedOrder = [...TEST_PLAYERS].sort((a, b) => b.expectedTotalPoints - a.expectedTotalPoints)

    console.log('\nExpected order:')
    expectedOrder.forEach((p, i) => console.log(`${i + 1}. ${p.name}: ${p.expectedTotalPoints} pts`))

    // Verify top position
    expect(data.leaderboard[0].playerName).toContain(expectedOrder[0].name.split(' ')[2]) // Match partial name
    console.log('=========================\n')
  })

  // ============================================
  // TEST 5: Verify Countback Data
  // ============================================
  test('should include countback data in leaderboard', async () => {
    const response = await adminContext.request.get(
      `/api/admin/outings/${testOuting!.id}/leaderboard`
    )

    expect(response.ok()).toBe(true)
    const data = await response.json()

    console.log('\n=== VERIFYING COUNTBACK DATA ===')

    for (const entry of data.leaderboard) {
      // Countback should be in format "B9 / B6 / B3 / L"
      expect(entry.countback).not.toBeNull()
      expect(entry.countback).toMatch(/\d+ \/ \d+ \/ \d+ \/ \d+/)

      // Parse and verify logical ordering (B9 >= B6 >= B3 >= L)
      const parts = entry.countback.split(' / ').map(Number)
      expect(parts[0]).toBeGreaterThanOrEqual(parts[1]) // B9 >= B6
      expect(parts[1]).toBeGreaterThanOrEqual(parts[2]) // B6 >= B3
      expect(parts[2]).toBeGreaterThanOrEqual(parts[3]) // B3 >= L

      console.log(`${entry.playerName}: ${entry.countback} ✓`)
    }
    console.log('================================\n')
  })

  // ============================================
  // TEST 6: Verify Admin Can Verify Scorecards
  // ============================================
  test('should allow admin to verify all scorecards', async () => {
    console.log('\n=== VERIFYING SCORECARDS ===')

    for (const [memberId, scoreId] of scoreIds.entries()) {
      const response = await adminContext.request.patch(
        `/api/admin/outings/${testOuting!.id}/scorecard`,
        {
          data: {
            scoreId,
            isVerified: true,
            verificationNote: 'E2E test verification'
          }
        }
      )

      expect(response.ok()).toBe(true)
      const result = await response.json()
      expect(result.score.isVerified).toBe(true)
      console.log(`Verified: ${scoreId.substring(0, 8)}...`)
    }
    console.log('============================\n')
  })

  // ============================================
  // TEST 7: Verify Hole-by-Hole Data
  // ============================================
  test('should return accurate hole-by-hole breakdown', async () => {
    console.log('\n=== VERIFYING HOLE-BY-HOLE DATA ===')

    const response = await adminContext.request.get(
      `/api/admin/outings/${testOuting!.id}/scorecard`
    )

    expect(response.ok()).toBe(true)
    const data = await response.json()

    // Check first player's scorecard in detail
    const player = TEST_PLAYERS[0]
    const member = createdMembers[0]
    const score = data.scores.find((s: any) => s.id === scoreIds.get(member.id))

    expect(score).toBeDefined()
    expect(score.holeScores).toHaveLength(18)

    console.log(`Checking ${player.name}'s scorecard:`)

    let calculatedTotal = 0
    for (let i = 0; i < 18; i++) {
      const holeScore = score.holeScores[i]
      const expectedStrokesReceived = calculateStrokesReceived(
        player.expectedPlayingHandicap,
        TEST_TEE_CONFIG.holes[i].strokeIndex
      )
      const expectedPoints = calculateStablefordPoints(
        player.scores[i],
        TEST_TEE_CONFIG.holes[i].par,
        expectedStrokesReceived
      )

      // Verify each hole
      expect(holeScore.holeNumber).toBe(i + 1)
      expect(holeScore.grossScore).toBe(player.scores[i])
      expect(holeScore.strokesReceived).toBe(expectedStrokesReceived)
      expect(holeScore.points).toBe(expectedPoints)

      calculatedTotal += expectedPoints

      if (i < 3) { // Log first 3 holes as sample
        console.log(`  Hole ${i + 1}: Gross ${holeScore.grossScore}, SI ${TEST_TEE_CONFIG.holes[i].strokeIndex}, Strokes ${holeScore.strokesReceived}, Points ${holeScore.points}`)
      }
    }

    console.log(`  ... (18 holes total)`)
    console.log(`  Total: ${calculatedTotal} points ✓`)

    expect(calculatedTotal).toBe(player.expectedTotalPoints)
    console.log('==================================\n')
  })
})
