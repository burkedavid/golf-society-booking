/**
 * Full Round E2E Simulation Test
 *
 * Simulates a complete golf day: 6 members play a round, enter scores
 * progressively (front 9 then back 9), submit cards, check the leaderboard,
 * and admin verifies scores. All API-level tests against local Docker DB.
 */

import { test, expect, Browser, BrowserContext } from '@playwright/test'
import path from 'path'
import { fileURLToPath } from 'url'
import {
  createTestOuting,
  deleteTestOuting,
  createTestCourse,
  createTestTee,
  deleteTestCourse,
  setupOutingCourse,
  cleanupOrphanedTestOutings,
  cleanupOrphanedTestCourses,
  confirmHandicap,
  submitScorecard,
  getScorecard,
  verifyScorecard,
  TestOuting,
  TestCourse,
} from '../helpers/api'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const authDir = path.join(__dirname, '../../.auth')

// ============================================
// STABLEFORD CALCULATION FUNCTIONS (mirrors lib/stableford.ts)
// ============================================

function calculatePlayingHandicap(hi: number, cr: number, slope: number, par: number): number {
  const raw = (hi * slope / 113) + (cr - par)
  return Math.round(raw)
}

function calculateStrokesReceived(ph: number, si: number): number {
  if (ph >= 0) {
    const full = Math.floor(ph / 18)
    const extra = ph % 18
    return full + (si <= extra ? 1 : 0)
  }
  const abs = Math.abs(ph)
  const full = Math.floor(abs / 18)
  const extra = abs % 18
  return -(full + (si <= extra ? 1 : 0))
}

function calculateStablefordPoints(gross: number | null, par: number, strokes: number): number {
  if (gross === null || gross === 0) return 0
  const net = gross - strokes
  const diff = net - par
  if (diff >= 2) return 0
  if (diff === 1) return 1
  if (diff === 0) return 2
  if (diff === -1) return 3
  if (diff === -2) return 4
  return 5
}

// ============================================
// COURSE SETUP (matches createTestTee generateDefaultHoles)
// ============================================

// generateDefaultHoles() produces these stroke indexes:
// Front 9: (index * 2) + 1 -> 1,3,5,7,9,11,13,15,17
// Back 9:  ((index-9) * 2) + 2 -> 2,4,6,8,10,12,14,16,18
const HOLE_SETUP = [
  { hole: 1, par: 4, strokeIndex: 1 },
  { hole: 2, par: 4, strokeIndex: 3 },
  { hole: 3, par: 3, strokeIndex: 5 },
  { hole: 4, par: 4, strokeIndex: 7 },
  { hole: 5, par: 5, strokeIndex: 9 },
  { hole: 6, par: 4, strokeIndex: 11 },
  { hole: 7, par: 3, strokeIndex: 13 },
  { hole: 8, par: 4, strokeIndex: 15 },
  { hole: 9, par: 4, strokeIndex: 17 },
  { hole: 10, par: 4, strokeIndex: 2 },
  { hole: 11, par: 4, strokeIndex: 4 },
  { hole: 12, par: 5, strokeIndex: 6 },
  { hole: 13, par: 3, strokeIndex: 8 },
  { hole: 14, par: 4, strokeIndex: 10 },
  { hole: 15, par: 4, strokeIndex: 12 },
  { hole: 16, par: 3, strokeIndex: 14 },
  { hole: 17, par: 5, strokeIndex: 16 },
  { hole: 18, par: 4, strokeIndex: 18 },
]

const TEE_PAR = 72
const TEE_CR = 72.0
const TEE_SLOPE = 125

// ============================================
// MEMBER GROSS SCORES (static - independent of handicap)
// ============================================

// Each member's 18-hole gross scores. Points depend on their actual DB handicap.
const MEMBER_EMAILS = [
  'testmember1@test.com',
  'testmember2@test.com',
  'testmember3@test.com',
  'testmember4@test.com',
  'testmember5@test.com',
  'testmember6@test.com',
]

const MEMBER_GROSS_SCORES: number[][] = [
  [4, 4, 3, 4, 5, 4, 3, 4, 4, 4, 4, 5, 3, 4, 4, 3, 5, 4], // All pars
  [5, 4, 4, 5, 5, 5, 3, 5, 4, 5, 4, 6, 3, 5, 5, 3, 6, 4], // Mix pars/bogeys
  [5, 5, 4, 5, 6, 5, 4, 5, 5, 5, 5, 6, 4, 5, 5, 4, 6, 5], // Mostly bogeys
  [6, 5, 5, 6, 7, 5, 4, 6, 5, 6, 5, 7, 4, 6, 6, 4, 7, 5], // Some doubles
  [5, 5, 3, 5, 6, 4, 4, 5, 5, 5, 5, 6, 3, 5, 4, 4, 6, 5], // Decent round
  [6, 6, 5, 6, 7, 6, 5, 6, 6, 6, 6, 7, 5, 6, 6, 5, 7, 6], // Struggling
]

// ============================================
// DYNAMIC MEMBER DATA (computed in beforeAll from actual DB handicaps)
// ============================================

interface MemberTestData {
  email: string
  name: string
  userId: string
  actualHandicapIndex: number // from DB (may include cuts)
  playingHandicap: number     // from confirmHandicap API response
  grossScores: number[]
  expectedTotalPoints: number
  scoreId: string
}

/** Compute expected total points given a playing handicap and gross scores */
function computeExpectedPoints(playingHandicap: number, grossScores: number[]): number {
  let total = 0
  for (let i = 0; i < 18; i++) {
    const sr = calculateStrokesReceived(playingHandicap, HOLE_SETUP[i].strokeIndex)
    total += calculateStablefordPoints(grossScores[i], HOLE_SETUP[i].par, sr)
  }
  return total
}

// ============================================
// HELPER FUNCTIONS
// ============================================

const TEST_PASSWORD = process.env.E2E_TEST_PASSWORD || process.env.E2E_MEMBER_PASSWORD || ''

/**
 * Authenticate as a specific member via browser sign-in flow.
 * Returns a BrowserContext with valid session cookies.
 */
async function authenticateAsMember(
  browser: Browser, email: string, password: string
): Promise<BrowserContext> {
  const context = await browser.newContext()
  const page = await context.newPage()

  await page.goto('/auth/signin')
  await page.waitForLoadState('domcontentloaded')
  await page.fill('input#signin-email', email)
  await page.fill('input#signin-password', password)

  const authPromise = page.waitForResponse(
    resp => resp.url().includes('/api/auth/callback/credentials'),
    { timeout: 30000 }
  )
  await page.click('[data-testid="signin-button"]')
  await authPromise
  await page.waitForURL('/dashboard', { timeout: 30000 })
  await page.close()

  return context
}

/** Build 18-hole array with only front 9 scores (back 9 = null) */
function buildFront9Holes(scores: number[]): { holeNumber: number; grossScore: number | null }[] {
  return Array.from({ length: 18 }, (_, i) => ({
    holeNumber: i + 1,
    grossScore: i < 9 ? scores[i] : null,
  }))
}

/** Build full 18-hole array */
function buildFull18Holes(scores: number[]): { holeNumber: number; grossScore: number | null }[] {
  return scores.map((score, i) => ({
    holeNumber: i + 1,
    grossScore: score,
  }))
}

// ============================================
// TESTS
// ============================================

test.describe('Full Round E2E Simulation', () => {
  test.describe.configure({ mode: 'serial' })

  let adminContext: BrowserContext
  let memberContexts: Map<string, BrowserContext> = new Map()
  let testCourse: TestCourse | null = null
  let testOuting: TestOuting | null = null
  let testTeeId: string | null = null
  // Populated dynamically in beforeAll from actual DB data
  let members: MemberTestData[] = []

  test.beforeAll(async ({ browser }) => {
    test.setTimeout(300000) // 5 minutes for setup (6 member auth flows)
    console.log('=== Starting Full Round Simulation ===')

    // Admin context from stored auth
    adminContext = await browser.newContext({
      storageState: path.join(authDir, 'admin.json')
    })

    // Note: Do NOT run orphan cleanup here — it deletes other parallel workers' data.
    // Orphan cleanup is handled by global-teardown.ts after all tests complete.

    // Create course + tee
    const ts = Date.now()
    testCourse = await createTestCourse(adminContext, {
      name: `E2E Full Round ${ts}`,
      location: 'Scotland'
    })

    const tee = await createTestTee(adminContext, testCourse.id, {
      name: 'White',
      par: TEE_PAR,
      courseRating: TEE_CR,
      slopeRating: TEE_SLOPE,
    })
    testTeeId = tee.id

    // Create outing dated today with score entry enabled
    testOuting = await createTestOuting(adminContext, {
      name: `E2E Full Round ${ts}`,
      eventType: 'golf_outing',
      date: new Date(),
      venue: testCourse.name,
      status: 'open',
      allowMemberScoreEntry: true,
    })

    // Enable live leaderboard (partial update)
    const lbRes = await adminContext.request.put(`/api/admin/outings/${testOuting.id}`, {
      data: { showLiveLeaderboard: true }
    })
    if (!lbRes.ok()) {
      throw new Error(`Failed to enable live leaderboard: ${await lbRes.text()}`)
    }

    // Link course/tee to outing
    await setupOutingCourse(adminContext, testOuting.id, testTeeId)

    // Look up seeded member IDs, get actual handicaps, create bookings
    for (let idx = 0; idx < MEMBER_EMAILS.length; idx++) {
      const email = MEMBER_EMAILS[idx]
      const searchRes = await adminContext.request.get(
        `/api/admin/members/search?q=${encodeURIComponent(email)}`
      )
      const results = await searchRes.json()
      const found = results.find((r: any) => r.email === email)
      if (!found) throw new Error(`Seeded member not found: ${email}`)

      members.push({
        email,
        name: found.name,
        userId: found.id,
        actualHandicapIndex: found.handicap || 0,
        playingHandicap: 0, // set after confirmHandicap
        grossScores: MEMBER_GROSS_SCORES[idx],
        expectedTotalPoints: 0, // set after we know playing handicap
        scoreId: '', // set after confirmHandicap
      })

      // Admin creates booking for this member
      const bookingRes = await adminContext.request.post('/api/admin/bookings/create-for-member', {
        data: {
          userId: found.id,
          outingId: testOuting.id,
          guests: [],
          totalCost: 75,
          paymentStatus: 'paid',
        }
      })
      if (!bookingRes.ok()) {
        throw new Error(`Failed to create booking for ${email}: ${await bookingRes.text()}`)
      }
    }

    // Authenticate each member (page-based for reliability)
    for (const member of members) {
      const ctx = await authenticateAsMember(browser, member.email, TEST_PASSWORD)
      memberContexts.set(member.email, ctx)
    }

    // Each member confirms handicap -> creates Score record
    // The API returns the actual playing handicap (computed from DB handicap + cuts)
    for (const member of members) {
      const ctx = memberContexts.get(member.email)!
      const result = await confirmHandicap(ctx, testOuting.id)
      member.scoreId = result.score.id
      member.playingHandicap = result.member.playingHandicap

      // Now compute expected total points using the ACTUAL playing handicap
      member.expectedTotalPoints = computeExpectedPoints(
        member.playingHandicap, member.grossScores
      )

      console.log(
        `${member.name} (HI ${member.actualHandicapIndex}): ` +
        `PH ${member.playingHandicap} -> expected ${member.expectedTotalPoints} pts`
      )
    }

    console.log('=== Setup Complete ===')
  })

  test.afterAll(async () => {
    console.log('=== Cleaning up ===')

    for (const ctx of Array.from(memberContexts.values())) {
      await ctx.close()
    }

    if (testOuting) {
      await deleteTestOuting(adminContext, testOuting.id)
    }
    if (testCourse) {
      await deleteTestCourse(adminContext, testCourse.id)
    }

    await adminContext.close()
    console.log('=== Cleanup Complete ===')
  })

  // -------------------------------------------------------
  // 1. Members enter front 9 scores
  // -------------------------------------------------------
  test('members enter front 9 scores', async () => {
    for (const member of members) {
      const ctx = memberContexts.get(member.email)!
      const holes = buildFront9Holes(member.grossScores)

      const result = await submitScorecard(ctx, {
        outingId: testOuting!.id,
        holes,
        isComplete: false,
      })
      expect(result.score).toBeDefined()

      // Verify GET returns correct data
      const scorecard = await getScorecard(ctx, testOuting!.id)
      const front9 = scorecard.score.holeScores.filter(
        (h: any) => h.holeNumber <= 9
      )
      const back9 = scorecard.score.holeScores.filter(
        (h: any) => h.holeNumber >= 10
      )

      // Front 9 should have actual scores
      for (const h of front9) {
        expect(h.grossScore).not.toBeNull()
      }
      // Back 9 should be null
      for (const h of back9) {
        expect(h.grossScore).toBeNull()
      }
    }
  })

  // -------------------------------------------------------
  // 2. Leaderboard shows partial scores mid-round
  // -------------------------------------------------------
  test('leaderboard shows partial scores mid-round', async () => {
    const ctx = memberContexts.get(members[0].email)!

    const response = await ctx.request.get(
      `/api/outings/${testOuting!.id}/leaderboard`
    )
    expect(response.ok()).toBe(true)

    const data = await response.json()
    expect(data.leaderboard).toHaveLength(6)

    // All members should show 9 holes completed
    for (const entry of data.leaderboard) {
      expect(entry.holesCompleted).toBe(9)
    }

    // Positions should be assigned
    for (const entry of data.leaderboard) {
      expect(entry.position).toBeGreaterThanOrEqual(1)
    }
  })

  // -------------------------------------------------------
  // 3. Members complete back 9
  // -------------------------------------------------------
  test('members complete back 9 scores', async () => {
    for (const member of members) {
      const ctx = memberContexts.get(member.email)!
      const holes = buildFull18Holes(member.grossScores)

      const result = await submitScorecard(ctx, {
        outingId: testOuting!.id,
        holes,
        isComplete: true,
      })

      expect(result.score).toBeDefined()
      expect(result.score.totalPoints).toBe(member.expectedTotalPoints)

      // Verify all 18 holes filled
      const scorecard = await getScorecard(ctx, testOuting!.id)
      expect(scorecard.score.holeScores).toHaveLength(18)
      const filled = scorecard.score.holeScores.filter((h: any) => h.grossScore !== null)
      expect(filled).toHaveLength(18)
    }
  })

  // -------------------------------------------------------
  // 4. Cannot submit with missing holes
  // -------------------------------------------------------
  test('cannot submit with missing holes', async () => {
    const member = members[0]
    const ctx = memberContexts.get(member.email)!

    // Clear hole 5 by re-submitting with null
    const holesWithGap = buildFull18Holes(member.grossScores)
    holesWithGap[4].grossScore = null

    await submitScorecard(ctx, {
      outingId: testOuting!.id,
      holes: holesWithGap,
    })

    // Attempt PATCH submit -> should fail with missingHoles
    const patchRes = await ctx.request.patch(
      `/api/outings/${testOuting!.id}/scorecard`,
      { data: { action: 'submit' } }
    )

    expect(patchRes.status()).toBe(400)
    const error = await patchRes.json()
    expect(error.missingHoles).toContain(5)

    // Restore hole 5
    const restored = buildFull18Holes(member.grossScores)
    await submitScorecard(ctx, {
      outingId: testOuting!.id,
      holes: restored,
    })
  })

  // -------------------------------------------------------
  // 5. Members submit scorecards
  // -------------------------------------------------------
  test('members submit scorecards', async () => {
    for (const member of members) {
      const ctx = memberContexts.get(member.email)!

      const response = await ctx.request.patch(
        `/api/outings/${testOuting!.id}/scorecard`,
        { data: { action: 'submit' } }
      )

      expect(response.ok()).toBe(true)
      const result = await response.json()
      expect(result.score.isSubmitted).toBe(true)

      // GET should also show submitted
      const scorecard = await getScorecard(ctx, testOuting!.id)
      expect(scorecard.score.isSubmitted).toBe(true)
    }
  })

  // -------------------------------------------------------
  // 6. Cannot edit after submission
  // -------------------------------------------------------
  test('cannot edit after submission', async () => {
    const ctx = memberContexts.get(members[0].email)!
    const holes = buildFull18Holes(members[0].grossScores)

    const response = await ctx.request.put(
      `/api/outings/${testOuting!.id}/scorecard`,
      { data: { holes } }
    )

    expect(response.status()).toBe(400)
    const error = await response.json()
    expect(error.error.toLowerCase()).toContain('submitted')
  })

  // -------------------------------------------------------
  // 7. Withdraw and re-submit
  // -------------------------------------------------------
  test('withdraw and re-submit', async () => {
    const member = members[0]
    const ctx = memberContexts.get(member.email)!

    // Withdraw
    const withdrawRes = await ctx.request.patch(
      `/api/outings/${testOuting!.id}/scorecard`,
      { data: { action: 'withdraw' } }
    )
    expect(withdrawRes.ok()).toBe(true)
    expect((await withdrawRes.json()).score.isSubmitted).toBe(false)

    // Edit a hole score (add one stroke to hole 1)
    const modified = [...member.grossScores]
    modified[0] = modified[0] + 1
    const editRes = await ctx.request.put(
      `/api/outings/${testOuting!.id}/scorecard`,
      { data: { holes: buildFull18Holes(modified) } }
    )
    expect(editRes.ok()).toBe(true)

    // Re-submit
    const resubmitRes = await ctx.request.patch(
      `/api/outings/${testOuting!.id}/scorecard`,
      { data: { action: 'submit' } }
    )
    expect(resubmitRes.ok()).toBe(true)
    expect((await resubmitRes.json()).score.isSubmitted).toBe(true)

    // Restore original scores for final leaderboard check
    await ctx.request.patch(
      `/api/outings/${testOuting!.id}/scorecard`,
      { data: { action: 'withdraw' } }
    )
    await ctx.request.put(
      `/api/outings/${testOuting!.id}/scorecard`,
      { data: { holes: buildFull18Holes(member.grossScores) } }
    )
    await ctx.request.patch(
      `/api/outings/${testOuting!.id}/scorecard`,
      { data: { action: 'submit' } }
    )
  })

  // -------------------------------------------------------
  // 8. Final leaderboard is correct
  // -------------------------------------------------------
  test('final leaderboard is correct', async () => {
    const ctx = memberContexts.get(members[0].email)!

    const response = await ctx.request.get(
      `/api/outings/${testOuting!.id}/leaderboard`
    )
    expect(response.ok()).toBe(true)

    const data = await response.json()
    expect(data.leaderboard).toHaveLength(6)

    // All should have 18 holes completed
    for (const entry of data.leaderboard) {
      expect(entry.holesCompleted).toBe(18)
    }

    // Descending order by totalPoints
    for (let i = 1; i < data.leaderboard.length; i++) {
      expect(data.leaderboard[i - 1].totalPoints).toBeGreaterThanOrEqual(
        data.leaderboard[i].totalPoints
      )
    }

    // Each member's total matches expected value
    for (const member of members) {
      const entry = data.leaderboard.find(
        (e: any) => e.playerName === member.name
      )
      expect(entry).toBeDefined()
      expect(entry.totalPoints).toBe(member.expectedTotalPoints)
    }
  })

  // -------------------------------------------------------
  // 9. Admin verifies scores
  // -------------------------------------------------------
  test('admin verifies scores', async () => {
    for (const member of members) {
      const result = await verifyScorecard(
        adminContext,
        testOuting!.id,
        member.scoreId,
        true,
        'E2E full round verification'
      )
      expect(result.score.isVerified).toBe(true)
    }
  })

  // -------------------------------------------------------
  // 10. Cannot withdraw after admin verification
  // -------------------------------------------------------
  test('cannot withdraw after admin verification', async () => {
    const ctx = memberContexts.get(members[0].email)!

    const response = await ctx.request.patch(
      `/api/outings/${testOuting!.id}/scorecard`,
      { data: { action: 'withdraw' } }
    )

    expect(response.status()).toBe(400)
    const error = await response.json()
    expect(error.error.toLowerCase()).toContain('verified')
  })

  // -------------------------------------------------------
  // 11. Admin leaderboard has countback data
  // -------------------------------------------------------
  test('admin leaderboard has countback data', async () => {
    const response = await adminContext.request.get(
      `/api/admin/outings/${testOuting!.id}/leaderboard`
    )
    expect(response.ok()).toBe(true)

    const data = await response.json()
    expect(data.leaderboard.length).toBe(6)

    // Every entry should have countback in "B9 / B6 / B3 / L" format
    for (const entry of data.leaderboard) {
      expect(entry.countback).not.toBeNull()
      expect(entry.countback).toMatch(/\d+ \/ \d+ \/ \d+ \/ \d+/)

      // Parse and verify logical ordering: B9 >= B6 >= B3 >= lastHole
      const parts = entry.countback.split(' / ').map(Number)
      expect(parts[0]).toBeGreaterThanOrEqual(parts[1])
      expect(parts[1]).toBeGreaterThanOrEqual(parts[2])
      expect(parts[2]).toBeGreaterThanOrEqual(parts[3])
    }
  })

  // -------------------------------------------------------
  // 12. Leaderboard score status reflects verification
  // -------------------------------------------------------
  test('leaderboard score status reflects verification', async () => {
    // Check via admin scorecard endpoint that all scores are verified
    const response = await adminContext.request.get(
      `/api/admin/outings/${testOuting!.id}/scorecard`
    )
    expect(response.ok()).toBe(true)

    const data = await response.json()
    expect(data.scores.length).toBe(6)

    for (const score of data.scores) {
      expect(score.isVerified).toBe(true)
      expect(score.isSubmitted).toBe(true)
      expect(score.totalPoints).toBeGreaterThan(0)
      expect(score.holeScores).toHaveLength(18)
    }
  })
})
