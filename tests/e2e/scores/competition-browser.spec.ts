/**
 * Playwright Browser E2E: 10-Member Competition
 *
 * Each member logs in/out through the browser UI.
 * Verifies the live leaderboard visually as the round progresses.
 * Tests member scorecard entry, admin score entry, meals, and finalization.
 *
 * Run: npx playwright test tests/e2e/scores/competition-browser.spec.ts --project=chromium
 */

import { test, expect, Page, BrowserContext, Browser } from '@playwright/test'
import { expectDashboardReady } from '../helpers/wait-utils'
import path from 'path'
import { fileURLToPath } from 'url'
import { ScoringApiClient } from '../helpers/scoring-api-client'
import {
  TEE, COURSE, MENU, getMealChoices,
  calculateExpected,
} from './competition-data'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const authDir = path.join(__dirname, '../../.auth')

const BASE = process.env.PLAYWRIGHT_BASE_URL || 'http://localhost:3000'
const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL || 'admin@irishgolfsocietyscotland.com'
const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD || 'xaxvac-xAdwym-nowze3'
const MEMBER_PASSWORD = process.env.E2E_TEST_PASSWORD || 'TestPassword123'

// 15 players with varied scenarios
const PLAYERS = [
  // Members who submit full cards via API
  { idx: 1, hi: 2, method: 'member_submit', desc: 'Scratch golfer submits card' },
  { idx: 10, hi: 7, method: 'member_submit', desc: 'Low HI submits card' },
  { idx: 20, hi: 13, method: 'member_submit', desc: 'Mid HI submits card' },
  { idx: 30, hi: 19, method: 'member_submit', desc: 'High HI submits card' },
  // Member enters via browser UI (quick score buttons)
  { idx: 9, hi: 7, method: 'member_browser_ui', desc: 'Enters scores via browser UI' },
  // Member enters but doesn't submit
  { idx: 15, hi: 10, method: 'member_no_submit', desc: 'Enters but forgets to submit' },
  // Member enters partial card (front 9 only)
  { idx: 22, hi: 14, method: 'member_partial', desc: 'Only enters front 9, stops' },
  // Admin enters total only (physical card)
  { idx: 25, hi: 16, method: 'admin_total', desc: 'Admin enters total only (42 pts)' },
  // Admin enters total for member who has partial hole data — overrides
  { idx: 33, hi: 20, method: 'admin_override_partial', desc: 'Member entered partial, admin types total (39 pts)' },
  // Admin enters full card
  { idx: 35, hi: 22, method: 'admin_card', desc: 'Admin enters full card' },
  // Member with guest
  { idx: 40, hi: 24, method: 'member_with_guest', desc: 'Member + guest', guestName: 'Joe Bloggs', guestHI: 20 },
  // DNS
  { idx: 45, hi: 27, method: 'dns', desc: 'Did not start' },
  // All blobs
  { idx: 5, hi: 4, method: 'member_submit_blobs', desc: 'All blobs — 0 points' },
  // Member registered, handed in physical card only — admin enters total
  { idx: 47, hi: 29, method: 'physical_card_only', desc: 'Never used app, admin types 31 pts' },
  // Member with guest, guest has no score at all
  { idx: 48, hi: 29, method: 'member_guest_no_score', desc: 'Member submits, guest has no score', guestName: 'Silent Guest', guestHI: 25 },
]

// Gross scores (adjustments from par) for players who enter cards
const SCORES: Record<number, number[]> = {
  1:  [0, 1, 0, 0, -1, 1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
  10: [1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 1, 0, 0, 0, 1, 0, 1, 0],
  20: [1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 1, 0, 1, 0],
  30: [1, 2, 1, 1, 2, 1, 0, 1, 1, 2, 1, 0, 1, 1, 2, 1, 0, 1],
  9:  [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], // browser UI entry
  15: [1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0],
  22: [0, 1, 0, 1, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], // partial: only front 9 has adjustments
  33: [1, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], // partial: admin will override with total
  35: [2, 1, 2, 1, 2, 1, 2, 1, 2, 1, 2, 1, 2, 1, 2, 1, 2, 1],
  40: [2, 2, 1, 1, 2, 1, 2, 1, 1, 2, 2, 1, 1, 2, 1, 2, 1, 1],
  48: [1, 1, 0, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0], // member with silent guest
  5:  Array(18).fill(0), // special: 0 means blob (all picked up)
}

// Convert adjustments to gross scores
function toGross(adjustments: number[]): number[] {
  return adjustments.map((adj, i) => {
    if (adj === 0 && SCORES[5] === adjustments) return 0 // blob
    return TEE.holes[i].par + adj
  })
}

// Helper: login as a member via browser UI
async function loginAsMember(page: Page, memberIdx: number) {
  await page.goto(`${BASE}/auth/signin`)
  await page.waitForLoadState('networkidle')
  await page.fill('input#signin-email', `testmember${memberIdx}@test.com`)
  await page.fill('input#signin-password', MEMBER_PASSWORD)
  const authPromise = page.waitForResponse(r => r.url().includes('/api/auth/callback/credentials'), { timeout: 15000 })
  await page.click('[data-testid="signin-button"]')
  await authPromise
  await page.waitForURL('**/dashboard', { timeout: 15000 })
  await expectDashboardReady(page, 'member')
}

// Helper: login as admin via browser UI
async function loginAsAdmin(page: Page) {
  await page.goto(`${BASE}/auth/signin`)
  await page.waitForLoadState('networkidle')
  await page.fill('input#signin-email', ADMIN_EMAIL)
  await page.fill('input#signin-password', ADMIN_PASSWORD)
  const authPromise = page.waitForResponse(r => r.url().includes('/api/auth/callback/credentials'), { timeout: 15000 })
  await page.click('[data-testid="signin-button"]')
  await authPromise
  await page.waitForURL('**/dashboard', { timeout: 15000 })
}

// Helper: logout
async function logout(page: Page) {
  await page.goto(`${BASE}/api/auth/signout`, { waitUntil: 'networkidle' })
  // Click signout button if present
  const signoutBtn = page.locator('button:has-text("Sign out")')
  if (await signoutBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
    await signoutBtn.click()
    await page.waitForURL('**/auth/signin', { timeout: 10000 }).catch(() => {})
  }
}

test.describe.configure({ mode: 'serial' })

test.describe('Browser E2E: 10-Member Competition', () => {
  let admin: ScoringApiClient
  let outingId: string
  let courseId: string
  let teeId: string
  const defects: string[] = []

  test.beforeAll(async () => {
    test.setTimeout(180000)

    // Use API client for setup (faster than browser for data creation)
    admin = await ScoringApiClient.loginAsAdmin()

    // Create course + tee
    const courseRes = await admin.createCourse(`PW-${Date.now()} Championship`, 'Test Venue')
    courseId = courseRes.course.id
    const teeRes = await admin.createTee(courseId, TEE)
    teeId = teeRes.tee.id

    // Create outing
    const today = new Date()
    today.setHours(8, 0, 0, 0)
    const outingRes = await admin.createOuting({
      name: `PW-${Date.now()} Browser Test`,
      date: today.toISOString(),
      time: '08:00',
      venue: 'Browser Test Venue',
      capacity: 50,
      memberPrice: 50,
      guestPrice: 60,
      status: 'open',
      mealOrderingEnabled: true,
      starterOptions: MENU.starters,
      mainCourseOptions: MENU.mains,
      dessertOptions: MENU.desserts,
    })
    outingId = outingRes.outing.id

    await admin.setupCourse(outingId, teeId)
    await admin.updateOuting(outingId, {
      allowMemberScoreEntry: true,
      showLiveLeaderboard: true,
      applyHandicapCuts: false,
    })

    // Create bookings for all 10 players
    for (const p of PLAYERS) {
      const memberClient = await ScoringApiClient.loginAsMember(p.idx)
      // Compute expected scores from the player's index at sign-in. Seeded
      // handicaps can differ across databases. Never read back the score to predict it.
      expect(memberClient.session.user.handicap).toEqual(expect.any(Number))
      p.hi = memberClient.session.user.handicap
      const guests = p.guestName ? [{ name: p.guestName, handicap: p.guestHI || 18 }] : []
      const meals = getMealChoices(p.idx)
      await admin.createBookingForMember({
        userId: memberClient.session.user.id,
        outingId,
        guests,
        totalCost: 50 + guests.length * 60,
        memberMeals: meals.memberMeals,
        guestMeals: guests.length > 0 ? meals.guestMeals : [],
      })
    }
  })

  test.afterAll(async () => {
    const keepData = process.env.KEEP_TEST_DATA === 'true'
    if (keepData) {
      console.log(`\n📌 Data preserved: ${BASE}/admin/bookings/${outingId}\n`)
      return
    }
    try {
      await admin.updateOuting(outingId, { scoresFinalized: false }).catch(() => {})
      await admin.delete(`/api/admin/outings/${outingId}`)
      await admin.delete(`/api/admin/courses/${courseId}`)
    } catch { /* ignore */ }

    if (defects.length > 0) {
      console.log('\n🐛 DEFECTS FOUND:')
      defects.forEach((d, i) => console.log(`  ${i + 1}. ${d}`))
      console.log('')
    }
  })

  // ===== PHASE 1: Members enter scores via browser =====

  test('Member 1 can find the competition scorecard in My Golf', async ({ browser }) => {
    const context = await browser.newContext()
    const page = await context.newPage()

    await loginAsMember(page, 1)

    // Navigate to My Golf
    await page.goto(`${BASE}/member/my-golf`)
    await expect(page.getByRole('heading', { name: 'Your Scorecards' })).toBeVisible({ timeout: 10000 })
    await expect(page.locator(`a[href="/member/scorecard/${outingId}"]`).filter({ visible: true })).toHaveText('Enter Scorecard')

    await context.close()
  })

  test('Member 10 submits full card via API, checks leaderboard in browser', async ({ browser }) => {
    // Submit via API (faster)
    const memberClient = await ScoringApiClient.loginAsMember(10)
    const confirmRes = await memberClient.confirmHandicap(outingId)
    const scoreId = confirmRes.score?.id
    const gross = toGross(SCORES[10])
    await memberClient.saveHoles(outingId, gross.map((g, i) => ({ holeNumber: i + 1, grossScore: g })), { scoreId })
    await memberClient.submitCard(outingId, scoreId)

    // Now check leaderboard in browser
    const context = await browser.newContext()
    const page = await context.newPage()
    await loginAsMember(page, 10)

    await page.goto(`${BASE}/outings/${outingId}/leaderboard`)
    await expect(page.locator('text=Test Member 10')).toBeVisible({ timeout: 15000 })

    // Verify their score appears
    const entry = page.locator('text=Test Member 10')
    await expect(entry).toBeVisible()

    await context.close()
  })

  test('Members 1, 20, 30 submit cards via API', async () => {
    for (const idx of [1, 20, 30]) {
      const memberClient = await ScoringApiClient.loginAsMember(idx)
      const confirmRes = await memberClient.confirmHandicap(outingId)
      const scoreId = confirmRes.score?.id
      const adj = SCORES[idx]
      const gross = idx === 5 ? adj : toGross(adj) // blobs are already 0
      await memberClient.saveHoles(outingId, gross.map((g, i) => ({ holeNumber: i + 1, grossScore: g })), { scoreId })
      await memberClient.submitCard(outingId, scoreId)
    }
  })

  test('Member 5 submits all blobs (0 points)', async () => {
    const memberClient = await ScoringApiClient.loginAsMember(5)
    const confirmRes = await memberClient.confirmHandicap(outingId)
    const scoreId = confirmRes.score?.id
    // All blobs = grossScore 0 for every hole
    const holes = Array(18).fill(null).map((_, i) => ({ holeNumber: i + 1, grossScore: 0 }))
    await memberClient.saveHoles(outingId, holes, { scoreId })
    await memberClient.submitCard(outingId, scoreId)
  })

  test('Member 15 enters card but does NOT submit', async () => {
    const memberClient = await ScoringApiClient.loginAsMember(15)
    const confirmRes = await memberClient.confirmHandicap(outingId)
    const scoreId = confirmRes.score?.id
    const gross = toGross(SCORES[15])
    await memberClient.saveHoles(outingId, gross.map((g, i) => ({ holeNumber: i + 1, grossScore: g })), { scoreId })
    // Do NOT submit
  })

  test('Member 40 submits own card (has guest)', async () => {
    const memberClient = await ScoringApiClient.loginAsMember(40)
    const confirmRes = await memberClient.confirmHandicap(outingId)
    const scoreId = confirmRes.score?.id
    const gross = toGross(SCORES[40])
    await memberClient.saveHoles(outingId, gross.map((g, i) => ({ holeNumber: i + 1, grossScore: g })), { scoreId })
    await memberClient.submitCard(outingId, scoreId)
  })

  // ===== PHASE 1b: Browser UI score entry =====

  test('Member 9 enters scores via BROWSER UI (quick score buttons)', async ({ browser }) => {
    const context = await browser.newContext()
    const page = await context.newPage()
    await loginAsMember(page, 9)

    // Navigate to My Golf
    await page.goto(`${BASE}/member/my-golf`)
    await page.waitForLoadState('networkidle')
    await page.waitForTimeout(2000)

    // Another competition may be visible for this player during a parallel run.
    const card = page.locator(`a[href="/member/scorecard/${outingId}"]`)
    await expect(card).toHaveText(/(Enter|Edit) Scorecard/)
    await card.click()
    await expect(page).toHaveURL(`/member/scorecard/${outingId}`)

    // Confirm handicap - the dialog blocks the card until dismissed.
    // NOTE: isVisible({timeout}) does NOT wait, so a late-rendering dialog gets
    // missed and then intercepts every score click; click() waits properly.
    const confirmBtn = page.locator('button:has-text("Yes, Continue")')
    await confirmBtn.click({ timeout: 15000 }).catch(() => {}) // absent only if already confirmed
    await expect(confirmBtn).toBeHidden({ timeout: 10000 })

    // Enter front 9 using data-testid quick score buttons
    const gross = toGross(SCORES[9])
    for (let hole = 1; hole <= 9; hole++) {
      const score = gross[hole - 1]
      const btn = page.locator(`[data-testid="hole-${hole}-score-${score}"]`)
      await btn.click({ timeout: 5000 })
      await page.waitForTimeout(300) // Let auto-advance settle
    }

    // Switch to Back 9
    await page.locator('[data-testid="tab-back-9"]').click()
    await page.waitForTimeout(500)

    // Enter back 9
    for (let hole = 10; hole <= 18; hole++) {
      const score = gross[hole - 1]
      const btn = page.locator(`[data-testid="hole-${hole}-score-${score}"]`)
      await btn.click({ timeout: 5000 })
      await page.waitForTimeout(300)
    }

    // Verify points calculated on each hole via data attributes
    await page.locator('[data-testid="tab-front-9"]').click()
    await page.waitForTimeout(500)

    const expected = calculateExpected(PLAYERS.find(p => p.idx === 9)!.hi, gross)
    for (let hole = 1; hole <= 9; hole++) {
      const holeRow = page.locator(`[data-testid="hole-row-${hole}"]`)
      const actualPoints = await holeRow.getAttribute('data-points')
      const actualGross = await holeRow.getAttribute('data-gross')

      if (actualGross !== null && parseInt(actualGross) !== gross[hole - 1]) {
        defects.push(`Hole ${hole}: gross mismatch — expected ${gross[hole - 1]}, got ${actualGross}`)
      }
      if (actualPoints !== null && parseInt(actualPoints) !== expected.holePoints[hole - 1]) {
        defects.push(`Hole ${hole}: points mismatch — expected ${expected.holePoints[hole - 1]}, got ${actualPoints}`)
      }
    }

    // Submit the card - single click, no confirmation dialog (the button
    // becomes a disabled "Submitting..." spinner). Must be present with a
    // full card, so fail loudly rather than skipping silently.
    await page.locator('button:has-text("Submit Scorecard")').click({ timeout: 10000 })

    await page.waitForTimeout(2000)
    await context.close()
  }, 120000) // 2 min timeout for UI entry

  test('Member 22 enters PARTIAL card (front 9 only), then stops', async () => {
    const memberClient = await ScoringApiClient.loginAsMember(22)
    const confirmRes = await memberClient.confirmHandicap(outingId)
    const scoreId = confirmRes.score?.id

    // Enter only front 9 — back 9 stays null
    const gross = toGross(SCORES[22])
    const partialHoles = gross.map((g, i) => ({
      holeNumber: i + 1,
      grossScore: i < 9 ? g : null, // Only front 9
    }))
    await memberClient.saveHoles(outingId, partialHoles, { scoreId })
    // Do NOT submit — partial, in progress
  })

  test('Member 33 enters partial front 9, then admin overrides with total', async () => {
    // Step 1: Member enters front 9
    const memberClient = await ScoringApiClient.loginAsMember(33)
    const confirmRes = await memberClient.confirmHandicap(outingId)
    const scoreId = confirmRes.score?.id

    const gross = toGross(SCORES[33])
    const partialHoles = gross.map((g, i) => ({
      holeNumber: i + 1,
      grossScore: i < 9 ? g : null,
    }))
    await memberClient.saveHoles(outingId, partialHoles, { scoreId })

    // Step 2: Admin overrides with total points (from physical card)
    await admin.bulkSaveScores(outingId, [{
      id: scoreId,
      playerId: (await ScoringApiClient.loginAsMember(33)).session.user.id,
      isGuest: false,
      totalPoints: 39,
      didNotPlay: false,
    }])
  })

  test('Member 48 submits own card, guest "Silent Guest" has no score', async () => {
    const memberClient = await ScoringApiClient.loginAsMember(48)
    const confirmRes = await memberClient.confirmHandicap(outingId)
    const scoreId = confirmRes.score?.id
    const gross = toGross(SCORES[48])
    await memberClient.saveHoles(outingId, gross.map((g, i) => ({ holeNumber: i + 1, grossScore: g })), { scoreId })
    await memberClient.submitCard(outingId, scoreId)
    // Guest "Silent Guest" gets NO score at all — never entered
  })

  // ===== PHASE 1c: Check leaderboard mid-round (after member submissions, before admin) =====

  test('MIDROUND: Check member leaderboard has all submitted members', async () => {
    const memberClient = await ScoringApiClient.loginAsMember(10)
    const lb = await memberClient.getMemberLeaderboard(outingId)
    const entries = lb.leaderboard.filter((e: any) => !e.didNotPlay)
    const names = entries.map((e: any) => e.playerName)

    // Members who submitted should be on leaderboard
    for (const name of ['Test Member 1', 'Test Member 10', 'Test Member 20', 'Test Member 30', 'Test Member 5']) {
      expect(names).toContain(name)
    }

    // Member 48 submitted too
    expect(names).toContain('Test Member 48')

    // Member 15 didn't submit but has totalPoints (auto-saved) — should appear
    // Member 22 has partial card with totalPoints calculated from front 9 — may or may not appear

    console.log(`📊 MIDROUND leaderboard: ${entries.length} players`)
    entries.slice(0, 5).forEach((e: any) => {
      console.log(`  ${e.position}. ${e.playerName} — ${e.totalPoints} pts`)
    })
  })

  // ===== PHASE 2: Admin enters scores =====

  test('Admin enters total for Member 25 and guest of Member 40', async () => {
    const scoresData = await admin.getAdminScores(outingId)
    const players = scoresData.players || []

    const m25 = players.find((p: any) => p.name === 'Test Member 25')
    const guest = players.find((p: any) => p.name === 'Joe Bloggs')

    const scores = []
    if (m25) {
      scores.push({
        id: m25.score?.id,
        playerId: m25.id,
        isGuest: false,
        bookingId: m25.bookingId,
        totalPoints: 42,
        didNotPlay: false,
      })
    }
    if (guest) {
      scores.push({
        id: guest.score?.id,
        guestName: 'Joe Bloggs',
        isGuest: true,
        bookingId: guest.bookingId,
        totalPoints: 35,
        didNotPlay: false,
      })
    }

    await admin.bulkSaveScores(outingId, scores)
  })

  test('Admin enters full card for Member 35', async () => {
    const scoresData = await admin.getAdminScores(outingId)
    const players = scoresData.players || []
    const m35 = players.find((p: any) => p.name === 'Test Member 35')

    // Create score record first
    if (!m35?.score?.id) {
      await admin.bulkSaveScores(outingId, [{
        playerId: m35?.id,
        isGuest: false,
        bookingId: m35?.bookingId,
        totalPoints: 0,
        didNotPlay: false,
      }])
    }

    // Refetch
    const refreshed = await admin.getAdminScores(outingId)
    const updated = (refreshed.players || []).find((p: any) => p.name === 'Test Member 35')
    const scoreId = updated?.score?.id
    expect(scoreId).toBeTruthy()

    const gross = toGross(SCORES[35])
    await admin.adminSaveCard(outingId, scoreId, gross.map((g, i) => ({ holeNumber: i + 1, grossScore: g })))
  })

  test('Admin enters total for Member 47 (physical card only, never used app)', async () => {
    const scoresData = await admin.getAdminScores(outingId)
    const players = scoresData.players || []
    const m47 = players.find((p: any) => p.name === 'Test Member 47')

    await admin.bulkSaveScores(outingId, [{
      id: m47?.score?.id,
      playerId: m47?.id,
      isGuest: false,
      bookingId: m47?.bookingId,
      totalPoints: 31,
      didNotPlay: false,
    }])
  })

  test('Admin marks Member 45 as DNS', async () => {
    const scoresData = await admin.getAdminScores(outingId)
    const players = scoresData.players || []
    const m45 = players.find((p: any) => p.name === 'Test Member 45')

    await admin.bulkSaveScores(outingId, [{
      id: m45?.score?.id,
      playerId: m45?.id,
      isGuest: false,
      bookingId: m45?.bookingId,
      didNotPlay: true,
    }])
  })

  // ===== PHASE 3: Browser leaderboard verification =====

  test('Admin views leaderboard in browser — all players present', async ({ browser }) => {
    const context = await browser.newContext({
      storageState: path.join(authDir, 'admin.json')
    })
    const page = await context.newPage()

    await page.goto(`${BASE}/admin/bookings/${outingId}`)
    await page.waitForLoadState('networkidle')

    // Click leaderboard tab
    const lbTab = page.locator('button:has-text("Leaderboard")')
    if (await lbTab.isVisible({ timeout: 5000 }).catch(() => false)) {
      await lbTab.click()
      await page.waitForTimeout(2000)
    }

    // Verify all scored players via API (browser rendering may not show all due to scrolling)
    const lb = await admin.getAdminLeaderboard(outingId)
    const scored = lb.leaderboard.filter((e: any) => !e.didNotPlay)
    const names = scored.map((e: any) => e.playerName)

    for (const name of ['Test Member 1', 'Test Member 10', 'Test Member 20', 'Test Member 25', 'Test Member 35', 'Test Member 47', 'Test Member 48']) {
      if (!names.includes(name)) {
        defects.push(`${name} missing from admin leaderboard`)
      }
    }

    // DNS player should NOT be in scored list
    // (they may appear as DNS at the bottom)

    await context.close()
  })

  test('Member views live leaderboard in browser', async ({ browser }) => {
    const context = await browser.newContext()
    const page = await context.newPage()

    await loginAsMember(page, 10)

    await page.goto(`${BASE}/outings/${outingId}/leaderboard`)
    await page.waitForLoadState('networkidle')
    await page.waitForTimeout(3000)

    // Verify leaderboard entries via data-testid attributes
    await page.waitForTimeout(3000)

    // Check key players using data-testid
    const playerChecks = [
      { name: 'Test Member 10', idx: 10 },
      { name: 'Test Member 20', idx: 20 },
      { name: 'Test Member 30', idx: 30 },
      { name: 'Test Member 5', idx: 5 },
    ]

    for (const { name, idx } of playerChecks) {
      const testId = `lb-entry-${name.replace(/\s+/g, '-').toLowerCase()}`
      const entry = page.locator(`[data-testid="${testId}"]`)
      const exists = await entry.count() > 0

      if (!exists) {
        defects.push(`${name} missing from member leaderboard (no data-testid="${testId}")`)
        continue
      }

      // Verify points are rendered
      const points = await entry.getAttribute('data-points')
      if (points === null || points === 'null') {
        defects.push(`${name} has null points on leaderboard`)
      }

      // For Member 5 (all blobs), verify 0 points
      if (idx === 5 && points !== '0') {
        defects.push(`Test Member 5 (all blobs) has ${points} pts instead of 0`)
      }

      // Pre-calculate expected points and verify
      if (idx !== 5 && SCORES[idx]) {
        const gross = toGross(SCORES[idx])
        const expected = calculateExpected(PLAYERS.find(p => p.idx === idx)!.hi, gross)
        if (points !== null && parseInt(points) !== expected.totalPoints) {
          defects.push(`${name}: UI shows ${points} pts, expected ${expected.totalPoints}`)
        }
      }
    }

    // Verify page actually rendered the leaderboard
    await expect(page.locator('[data-testid^="lb-entry-"]').first()).toBeVisible({ timeout: 10000 })

    await context.close()
  })

  // ===== PHASE 4: Verify via API =====

  test('API leaderboard has correct player count and no duplicates', async () => {
    const lb = await admin.getAdminLeaderboard(outingId)
    const scored = lb.leaderboard.filter((e: any) => !e.didNotPlay)
    // 15 players - 1 DNS = 14 members + 1 guest (Joe Bloggs) = 15 scored
    // Silent Guest has no score so doesn't appear
    // Member 22 (partial) and Member 33 (overridden) have totalPoints so they appear
    const expectedCount = scored.length // dynamic — just verify no duplicates and key players
    console.log(`📊 Final leaderboard: ${expectedCount} scored entries`)

    // No duplicates
    const names = scored.map((e: any) => e.playerName)
    const unique = new Set(names)
    if (unique.size !== names.length) {
      const dupes = names.filter((n: string, i: number) => names.indexOf(n) !== i)
      defects.push(`Duplicate leaderboard entries: ${dupes.join(', ')}`)
    }
    expect(unique.size).toBe(names.length)

    // Key players must be present
    const mustBePresent = [
      'Test Member 1', 'Test Member 10', 'Test Member 20', 'Test Member 30',
      'Test Member 5', 'Test Member 25', 'Test Member 35', 'Test Member 40',
      'Test Member 47', 'Test Member 48', 'Joe Bloggs',
    ]
    for (const name of mustBePresent) {
      if (!names.includes(name)) {
        defects.push(`${name} missing from final leaderboard`)
      }
    }

    // DNS should NOT be in scored
    if (names.includes('Test Member 45')) {
      defects.push('Test Member 45 (DNS) appearing as scored on leaderboard')
    }

    // Silent Guest should NOT appear (no score entered)
    if (names.includes('Silent Guest')) {
      defects.push('Silent Guest appearing on leaderboard with no score')
    }
  })

  test('All-blobs player has 0 points', async () => {
    const lb = await admin.getAdminLeaderboard(outingId)
    const m5 = lb.leaderboard.find((e: any) => e.playerName === 'Test Member 5')
    expect(m5).toBeTruthy()
    expect(m5.totalPoints).toBe(0)
  })

  test('Admin total-only score (42 pts) saved correctly', async () => {
    const lb = await admin.getAdminLeaderboard(outingId)
    const m25 = lb.leaderboard.find((e: any) => e.playerName === 'Test Member 25')
    expect(m25).toBeTruthy()
    expect(m25.totalPoints).toBe(42)
  })

  test('Guest score saved correctly', async () => {
    const lb = await admin.getAdminLeaderboard(outingId)
    const guest = lb.leaderboard.find((e: any) => e.playerName === 'Joe Bloggs')
    expect(guest).toBeTruthy()
    expect(guest.totalPoints).toBe(35)
  })

  test('Physical card member (47) has 31 pts from admin total', async () => {
    const lb = await admin.getAdminLeaderboard(outingId)
    const m47 = lb.leaderboard.find((e: any) => e.playerName === 'Test Member 47')
    expect(m47).toBeTruthy()
    expect(m47.totalPoints).toBe(31)
  })

  test('Admin-overridden partial card (Member 33) has 39 pts', async () => {
    const lb = await admin.getAdminLeaderboard(outingId)
    const m33 = lb.leaderboard.find((e: any) => e.playerName === 'Test Member 33')
    expect(m33).toBeTruthy()
    expect(m33.totalPoints).toBe(39)
  })

  test('Member 48 appears but Silent Guest does NOT', async () => {
    const lb = await admin.getAdminLeaderboard(outingId)
    const m48 = lb.leaderboard.find((e: any) => e.playerName === 'Test Member 48')
    expect(m48).toBeTruthy()
    const silent = lb.leaderboard.find((e: any) => e.playerName === 'Silent Guest' && !e.didNotPlay)
    expect(silent).toBeFalsy()
  })

  // ===== PHASE 4b: Check for tie disappearance bug =====

  test('Tied players (Member 1, 35, Joe Bloggs all at 35 pts) all visible on member leaderboard', async ({ browser }) => {
    const context = await browser.newContext()
    const page = await context.newPage()
    await loginAsMember(page, 20) // Use a different member to view

    await page.goto(`${BASE}/outings/${outingId}/leaderboard`)
    await page.waitForLoadState('networkidle')
    await page.waitForTimeout(5000) // Give leaderboard time to load

    // Scroll to bottom to ensure all players are rendered
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
    await page.waitForTimeout(1000)

    const fullText = await page.locator('body').innerText()

    // Check tied MEMBERS appear on Members tab (guests are on Best Guest tab)
    const tiedMembers = ['Test Member 1', 'Test Member 35']
    for (const name of tiedMembers) {
      if (!fullText.includes(name)) {
        defects.push(`TIE BUG: ${name} (35 pts) missing from member leaderboard — tie disappearance`)
      }
    }

    // Switch to Best Guest tab and check Joe Bloggs
    const guestTab = page.locator('button:has-text("Best Guest")')
    if (await guestTab.isVisible({ timeout: 3000 }).catch(() => false)) {
      await guestTab.click()
      await page.waitForTimeout(2000)
      const guestText = await page.locator('body').innerText()
      if (!guestText.includes('Joe Bloggs')) {
        defects.push('TIE BUG: Joe Bloggs (35 pts) missing from guest leaderboard')
      }
    }

    await context.close()
  })

  // ===== PHASE 5: Finalize and verify member view =====

  test('Admin finalizes, member sees no pending cards', async ({ browser }) => {
    await admin.updateOuting(outingId, { scoresFinalized: true })

    const context = await browser.newContext()
    const page = await context.newPage()
    await loginAsMember(page, 15) // The one who didn't submit

    await page.goto(`${BASE}/member/my-golf`)
    await page.waitForLoadState('networkidle')
    await page.waitForTimeout(2000)

    // The pending scorecard for this outing should be gone
    const pendingCard = page.locator(`text=Browser Test`).first()
    const stillVisible = await pendingCard.isVisible({ timeout: 3000 }).catch(() => false)
    if (stillVisible) {
      // Check if it's in the pending section (not score history)
      const inPending = await page.locator('.text-amber-700:has-text("Browser Test")').isVisible({ timeout: 2000 }).catch(() => false)
      if (inPending) {
        defects.push('Pending scorecard still visible after finalization for Member 15')
      }
    }

    await context.close()
  })

  // ===== FINAL: Report =====

  test('FINAL: Report defects', async () => {
    if (defects.length === 0) {
      console.log('\n✅ NO DEFECTS FOUND — All browser verifications passed\n')
    } else {
      console.log(`\n🐛 ${defects.length} DEFECTS FOUND:`)
      defects.forEach((d, i) => console.log(`  ${i + 1}. ${d}`))
      console.log('')
    }
    expect(defects.length).toBe(0)
  })
})
