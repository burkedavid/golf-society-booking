/**
 * Scoring Group Hub — Guest Score Isolation Test
 *
 * Validates that when a member uses the scoring group hub to enter scores
 * for themselves and their guests, each player's scorecard is completely
 * independent. Specifically tests the bug where guest scorecards were
 * loading the member's hole data because the GET endpoint defaulted to
 * the member's score when no scoreId was provided for a guest.
 *
 * Flow:
 * 1. Create outing with course/tee setup and member score entry enabled
 * 2. Create a member with a booking that has 3 guests
 * 3. Member confirms handicap (creates Score record)
 * 4. Member enters scores for themselves via PUT
 * 5. Fetch scoring-group API — verify guest scores are empty (no data leak)
 * 6. Fetch guest scorecard via GET with guestName param — verify no holes
 * 7. Member enters different scores for each guest via PUT
 * 8. Verify each guest's scorecard has their own unique scores
 * 9. Submit all cards and verify totalPoints differ
 */

import { test, expect, BrowserContext, Browser } from '@playwright/test'
import path from 'path'
import { fileURLToPath } from 'url'
import {
  createTestOuting,
  deleteTestOuting,
  createTestCourse,
  createTestTee,
  setupOutingCourse,
  createTestMember,
  deleteTestMember,
  deleteTestCourse,
  confirmHandicap,
  cleanupOrphanedTestOutings,
  cleanupOrphanedTestCourses,
  TestOuting,
  TestCourse,
  TestMember
} from '../helpers/api'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const authDir = path.join(__dirname, '../../.auth')

const TEST_PASSWORD = process.env.E2E_TEST_PASSWORD || process.env.E2E_MEMBER_PASSWORD || ''

// 3 guests with distinct names
const GUEST_NAMES = ['Alice TestGuest', 'Bob TestGuest', 'Charlie TestGuest']
const GUEST_HANDICAPS = [18, 24, 10]

// Distinct scores for member and each guest — all different so we can verify isolation
const MEMBER_SCORES =  [4, 5, 3, 4, 6, 5, 3, 4, 5, 4, 4, 5, 3, 4, 4, 3, 5, 4] // Par golf-ish
const GUEST_SCORES = [
  [6, 7, 5, 6, 8, 7, 5, 6, 7, 6, 6, 7, 5, 6, 6, 5, 7, 6], // Alice - high scores
  [5, 5, 4, 5, 7, 6, 4, 5, 6, 5, 5, 6, 4, 5, 5, 4, 6, 5], // Bob - medium scores
  [3, 4, 2, 3, 5, 4, 2, 3, 4, 3, 3, 4, 2, 3, 3, 2, 4, 3], // Charlie - low scores
]

function buildHoles(scores: number[]): { holeNumber: number; grossScore: number }[] {
  return scores.map((score, i) => ({ holeNumber: i + 1, grossScore: score }))
}

/**
 * Authenticate as a specific member via browser sign-in flow.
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

test.describe('Scoring Group — Guest Score Isolation', () => {
  test.describe.configure({ mode: 'serial' })

  let adminContext: BrowserContext
  let memberContext: BrowserContext
  let testCourse: TestCourse | null = null
  let testOuting: TestOuting | null = null
  let testTeeId: string | null = null
  let testMember: TestMember | null = null
  let memberScoreId: string = ''

  test.beforeAll(async ({ browser }) => {
    test.setTimeout(180000)
    console.log('=== Starting Scoring Group Isolation Test ===')

    adminContext = await browser.newContext({
      storageState: path.join(authDir, 'admin.json')
    })

    // Cleanup orphans
    await cleanupOrphanedTestOutings(adminContext)
    await cleanupOrphanedTestCourses(adminContext)

    // Create course + tee
    const ts = Date.now()
    testCourse = await createTestCourse(adminContext, {
      name: `E2E Scoring Group ${ts}`,
      location: 'Scotland'
    })

    const tee = await createTestTee(adminContext, testCourse.id, {
      name: 'White',
      par: 72,
      courseRating: 72.0,
      slopeRating: 125,
    })
    testTeeId = tee.id

    // Create outing with member score entry enabled
    testOuting = await createTestOuting(adminContext, {
      name: `E2E Scoring Group ${ts}`,
      eventType: 'golf_outing',
      date: new Date(),
      venue: testCourse.name,
      status: 'open',
      allowMemberScoreEntry: true,
      guestsEnabled: true,
      maxGuests: 5,
    })

    // Link course/tee
    await setupOutingCourse(adminContext, testOuting.id, testTeeId)

    // Create test member
    testMember = await createTestMember(adminContext, {
      name: `ScoringGroup Tester ${ts}`,
      email: `scoringgroup-${ts}@test.com`,
      handicap: 20,
    })
    console.log(`Created member: ${testMember.name} (${testMember.email})`)

    // Admin creates booking with 3 guests
    const bookingRes = await adminContext.request.post('/api/admin/bookings/create-for-member', {
      data: {
        userId: testMember.id,
        outingId: testOuting.id,
        guests: GUEST_NAMES.map((name, i) => ({ name, handicap: GUEST_HANDICAPS[i] })),
        totalCost: 75 + (85 * 3),
        paymentStatus: 'paid',
      }
    })
    if (!bookingRes.ok()) {
      throw new Error(`Failed to create booking: ${await bookingRes.text()}`)
    }
    console.log(`Created booking with ${GUEST_NAMES.length} guests`)

    // Authenticate as member
    memberContext = await authenticateAsMember(browser, testMember.email, TEST_PASSWORD)
    console.log('Authenticated as member')

    // Confirm handicap — creates Score record
    const handicapResult = await confirmHandicap(memberContext, testOuting.id)
    memberScoreId = handicapResult.score.id
    console.log(`Confirmed handicap, scoreId: ${memberScoreId}`)

    console.log('=== Setup Complete ===')
  })

  test.afterAll(async () => {
    console.log('=== Cleaning up ===')
    if (testOuting) await deleteTestOuting(adminContext, testOuting.id)
    if (testCourse) await deleteTestCourse(adminContext, testCourse.id)
    if (testMember) await deleteTestMember(adminContext, testMember.id)
    if (memberContext) await memberContext.close()
    await adminContext.close()
    console.log('=== Cleanup Complete ===')
  })

  // ============================================
  // TEST 1: Member enters their own scores
  // ============================================
  test('member enters their own scores', async () => {
    const api = memberContext.request

    const response = await api.put(`/api/outings/${testOuting!.id}/scorecard?scoreId=${memberScoreId}`, {
      data: {
        holes: buildHoles(MEMBER_SCORES),
        isComplete: true,
        version: 0,
      }
    })

    expect(response.ok()).toBe(true)
    const result = await response.json()
    expect(result.score.totalPoints).toBeGreaterThan(0)
    console.log(`Member scores saved: ${result.score.totalPoints} pts`)
  })

  // ============================================
  // TEST 2: Scoring group API shows guests with no scores
  // ============================================
  test('scoring-group API shows guests without member score data leaking', async () => {
    const api = memberContext.request

    const response = await api.get(`/api/outings/${testOuting!.id}/scoring-group`)
    expect(response.ok()).toBe(true)

    const data = await response.json()
    console.log('Scoring group data:', JSON.stringify(data, null, 2))

    // Member should have a score
    expect(data.member.scoreId).toBeTruthy()
    expect(data.member.totalPoints).toBeGreaterThan(0)

    // Guests should have NO scores yet (no data leak from member)
    for (const guest of data.guests) {
      expect(guest.totalPoints).toBeNull()
      console.log(`${guest.guestName}: totalPoints=${guest.totalPoints} (correctly null)`)
    }
  })

  // ============================================
  // TEST 3: GET scorecard with guestName returns empty (no member data)
  // ============================================
  test('GET scorecard with guestName does NOT return member hole data', async () => {
    const api = memberContext.request

    for (const guestName of GUEST_NAMES) {
      const response = await api.get(
        `/api/outings/${testOuting!.id}/scorecard?guestName=${encodeURIComponent(guestName)}&guestIndex=0`
      )
      expect(response.ok()).toBe(true)

      const data = await response.json()

      // Score should be null (no guest score record exists yet)
      // The critical assertion: it must NOT return the member's score
      if (data.score) {
        // If a score exists, it must be a guest score, not the member's
        expect(data.score.id).not.toBe(memberScoreId)
        console.log(`${guestName}: has existing score ${data.score.id} (guest score, not member's)`)
      } else {
        console.log(`${guestName}: score is null (correct — no guest score yet)`)
      }

      // Either way, there should be no hole scores from the member
      if (data.score?.holeScores?.length > 0) {
        // If somehow a score exists with holes, verify it's not the member's data
        const firstHole = data.score.holeScores.find((h: any) => h.holeNumber === 1)
        if (firstHole?.grossScore !== null) {
          expect(firstHole.grossScore).not.toBe(MEMBER_SCORES[0])
        }
      }
    }
  })

  // ============================================
  // TEST 4: Enter unique scores for each guest
  // ============================================
  test('enter unique scores for each guest', async () => {
    const api = memberContext.request

    for (let i = 0; i < GUEST_NAMES.length; i++) {
      const guestName = GUEST_NAMES[i]
      const guestScores = GUEST_SCORES[i]

      const response = await api.put(`/api/outings/${testOuting!.id}/scorecard`, {
        data: {
          holes: buildHoles(guestScores),
          isComplete: true,
          isGuest: true,
          guestName: guestName,
          guestIndex: i,
        }
      })

      expect(response.ok()).toBe(true)
      const result = await response.json()
      console.log(`${guestName}: ${result.score.totalPoints} pts`)
    }
  })

  // ============================================
  // TEST 5: Verify each guest has their own unique scores
  // ============================================
  test('each guest has their own unique scores — no cross-contamination', async () => {
    const api = memberContext.request

    // Fetch member's scorecard
    const memberRes = await api.get(
      `/api/outings/${testOuting!.id}/scorecard?scoreId=${memberScoreId}`
    )
    expect(memberRes.ok()).toBe(true)
    const memberData = await memberRes.json()
    const memberHoles = memberData.score.holeScores.map((h: any) => h.grossScore)
    console.log(`Member holes: ${memberHoles.join(',')}`)

    // Verify member holes match what we entered
    for (let h = 0; h < 18; h++) {
      expect(memberHoles[h]).toBe(MEMBER_SCORES[h])
    }

    // Fetch each guest's scorecard and verify uniqueness
    const allGuestHoles: number[][] = []

    for (let i = 0; i < GUEST_NAMES.length; i++) {
      const guestName = GUEST_NAMES[i]

      const guestRes = await api.get(
        `/api/outings/${testOuting!.id}/scorecard?guestName=${encodeURIComponent(guestName)}`
      )
      expect(guestRes.ok()).toBe(true)
      const guestData = await guestRes.json()

      expect(guestData.score).toBeTruthy()
      const guestHoles = guestData.score.holeScores.map((h: any) => h.grossScore)
      console.log(`${guestName} holes: ${guestHoles.join(',')}`)

      // Verify guest holes match what we entered for THIS guest
      for (let h = 0; h < 18; h++) {
        expect(guestHoles[h]).toBe(GUEST_SCORES[i][h])
      }

      // Verify guest holes do NOT match member holes
      const matchesMember = guestHoles.every((s: number, idx: number) => s === MEMBER_SCORES[idx])
      expect(matchesMember).toBe(false)

      allGuestHoles.push(guestHoles)
    }

    // Verify no two guests have identical scores
    for (let i = 0; i < allGuestHoles.length; i++) {
      for (let j = i + 1; j < allGuestHoles.length; j++) {
        const identical = allGuestHoles[i].every((s, idx) => s === allGuestHoles[j][idx])
        expect(identical).toBe(false)
        console.log(`${GUEST_NAMES[i]} vs ${GUEST_NAMES[j]}: scores are unique ✓`)
      }
    }
  })

  // ============================================
  // TEST 6: Submit all cards and verify different totalPoints
  // ============================================
  test('submit all cards — each has different totalPoints', async () => {
    const api = memberContext.request
    const points: { name: string; totalPoints: number }[] = []

    // Submit member card
    const memberSubmitRes = await api.patch(
      `/api/outings/${testOuting!.id}/scorecard?scoreId=${memberScoreId}`,
      { data: { action: 'submit' } }
    )
    expect(memberSubmitRes.ok()).toBe(true)
    const memberSubmit = await memberSubmitRes.json()
    points.push({ name: 'Member', totalPoints: memberSubmit.totalPoints })
    console.log(`Member submitted: ${memberSubmit.totalPoints} pts`)

    // Submit each guest card
    for (let i = 0; i < GUEST_NAMES.length; i++) {
      // First get the guest's scoreId
      const guestRes = await api.get(
        `/api/outings/${testOuting!.id}/scorecard?guestName=${encodeURIComponent(GUEST_NAMES[i])}`
      )
      expect(guestRes.ok()).toBe(true)
      const guestData = await guestRes.json()
      expect(guestData.score).toBeTruthy()

      const guestSubmitRes = await api.patch(
        `/api/outings/${testOuting!.id}/scorecard?scoreId=${guestData.score.id}`,
        { data: { action: 'submit' } }
      )
      expect(guestSubmitRes.ok()).toBe(true)
      const guestSubmit = await guestSubmitRes.json()
      points.push({ name: GUEST_NAMES[i], totalPoints: guestSubmit.totalPoints })
      console.log(`${GUEST_NAMES[i]} submitted: ${guestSubmit.totalPoints} pts`)
    }

    // Verify all totalPoints are different (proves no data leak)
    const uniquePoints = new Set(points.map(p => p.totalPoints))
    console.log(`Unique point totals: ${uniquePoints.size} out of ${points.length} players`)
    expect(uniquePoints.size).toBe(points.length)
  })
})
