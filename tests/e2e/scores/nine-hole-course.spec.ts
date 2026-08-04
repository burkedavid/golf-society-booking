/**
 * 9-hole course support — end to end via the real APIs
 *
 * Covers:
 *  - Creating a 9-hole tee (validation: 9-hole par range, SI 1-9)
 *  - Rejecting invalid 9-hole tees (18-hole par, wrong hole counts)
 *  - WHS 9-hole playing handicap computed server-side (half HI x slope/113 + CR - par)
 *  - Member scorecard entry over 9 holes with correct Stableford points
 *  - Countback stored as back 6 / back 3 / last hole with back9Points null
 *  - Card-length mismatch guard (18 holes submitted to a 9-hole course -> 400)
 *
 * Uses a fresh member (known handicap) so the expected maths are deterministic.
 */

import { test, expect, type Browser, type BrowserContext, type Page } from '@playwright/test'
import path from 'path'
import { fileURLToPath } from 'url'
import {
  createTestCourse,
  createTestTee,
  deleteTestCourse,
  createTestOuting,
  deleteTestOuting,
  setupOutingCourse,
  createTestMember,
  deleteTestMember,
  type TestOuting,
  type TestCourse,
  type TestTee,
  type TestMember
} from '../helpers/api'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const adminAuthFile = path.join(__dirname, '../../.auth/admin.json')

const MEMBER_PASSWORD = process.env.E2E_TEST_PASSWORD || process.env.E2E_MEMBER_PASSWORD || 'TestPassword123!'
const RUN_ID = Date.now()

// Tee ratings chosen so the expected WHS 9-hole PH is unambiguous:
// HI 20 -> (20/2) x (120/113) + (34.5 - 35) = 10.619 - 0.5 = 10.119 -> PH 10
const NINE = { courseRating: 34.5, slopeRating: 120, par: 35 }
const EXPECTED_PH = 10

let adminContext: BrowserContext
let memberContext: BrowserContext
let memberPage: Page
let course: TestCourse
let tee: TestTee
let outing: TestOuting
let member: TestMember

test.describe.serial('9-hole course support', () => {
  test.setTimeout(120000)

  test.beforeAll(async ({ browser }: { browser: Browser }) => {
    adminContext = await browser.newContext({ storageState: adminAuthFile })

    member = await createTestMember(adminContext, {
      name: `NineHole Tester ${RUN_ID}`,
      email: `delivered+ninehole-${RUN_ID}@resend.dev`,
      password: MEMBER_PASSWORD,
      handicap: 20
    })

    memberContext = await browser.newContext()
    memberPage = await memberContext.newPage()
    await memberPage.goto('/auth/signin')
    await memberPage.fill('input#signin-email', member.email)
    await memberPage.fill('input#signin-password', MEMBER_PASSWORD)
    const authResponse = memberPage.waitForResponse(r => r.url().includes('/api/auth/callback/credentials'), { timeout: 30000 })
    await memberPage.click('[data-testid="signin-button"]')
    expect((await authResponse).status()).toBeLessThan(400)
    await memberPage.waitForURL('/dashboard', { timeout: 30000 })
  })

  test.afterAll(async () => {
    if (outing?.id) await deleteTestOuting(adminContext, outing.id)
    if (course?.id) await deleteTestCourse(adminContext, course.id)
    if (member?.id) await deleteTestMember(adminContext, member.id)
    await memberContext?.close()
    await adminContext?.close()
  })

  test('admin can create a 9-hole tee; invalid setups are rejected', async () => {
    course = await createTestCourse(adminContext, { name: `E2E Nine Hole Course ${RUN_ID}` })
    tee = await createTestTee(adminContext, course.id, { holeCount: 9, ...NINE })
    expect(tee.id).toBeTruthy()
    expect(tee.par).toBe(35)

    // 9 holes with an 18-hole par is rejected
    const badPar = await adminContext.request.post(`/api/admin/courses/${course.id}/tees`, {
      data: {
        name: 'Bad Par', gender: 'mens', courseRating: 34.5, slopeRating: 120, par: 72,
        holes: Array.from({ length: 9 }, (_, i) => ({ hole: i + 1, par: 4, strokeIndex: i + 1 }))
      }
    })
    expect(badPar.status()).toBe(400)

    // 12 holes is rejected outright
    const badCount = await adminContext.request.post(`/api/admin/courses/${course.id}/tees`, {
      data: {
        name: 'Bad Count', gender: 'mens', courseRating: 34.5, slopeRating: 120, par: 35,
        holes: Array.from({ length: 12 }, (_, i) => ({ hole: i + 1, par: 4, strokeIndex: i + 1 }))
      }
    })
    expect(badCount.status()).toBe(400)

    // 9 holes with SIs drawn from 1-18 (not 1-9) is rejected
    const badSI = await adminContext.request.post(`/api/admin/courses/${course.id}/tees`, {
      data: {
        name: 'Bad SI', gender: 'mens', courseRating: 34.5, slopeRating: 120, par: 35,
        holes: Array.from({ length: 9 }, (_, i) => ({ hole: i + 1, par: 4, strokeIndex: (i * 2) + 1 }))
      }
    })
    expect(badSI.status()).toBe(400)
  })

  test('outing on the 9-hole course with member booking', async () => {
    outing = await createTestOuting(adminContext, {
      name: `E2E Nine Hole Outing ${RUN_ID}`,
      eventType: 'golf_outing',
      capacity: 10,
      allowMemberScoreEntry: true
    })
    await setupOutingCourse(adminContext, outing.id, tee.id)

    const booking = await memberContext.request.post('/api/bookings', {
      data: { outingId: outing.id, guestCount: 0, totalCost: 75 }
    })
    expect(booking.status()).toBe(201)
  })

  test('server computes the WHS 9-hole playing handicap (half the index)', async () => {
    // Member confirms handicap -> server calculates and stores PH
    const confirm = await memberContext.request.post(`/api/outings/${outing.id}/scorecard`, {
      data: { confirmed: true }
    })
    expect(confirm.ok()).toBeTruthy()
    const result = await confirm.json()
    expect(result.member.playingHandicap).toBe(EXPECTED_PH)

    // GET scorecard shows a 9-hole setup
    const card = await memberContext.request.get(`/api/outings/${outing.id}/scorecard`)
    const data = await card.json()
    expect(data.holes).toHaveLength(9)
  })

  test('9-hole round scores with correct points and 9-hole countback', async () => {
    // All gross = par. PH 10 over 9 holes: SI 1 gets 2 strokes (net eagle, 4pts),
    // SI 2-9 get 1 stroke (net birdie, 3pts) -> total 4 + 8x3 = 28
    const card = await memberContext.request.get(`/api/outings/${outing.id}/scorecard`)
    const { holes } = await card.json()

    const put = await memberContext.request.put(`/api/outings/${outing.id}/scorecard`, {
      data: {
        holes: holes.map((h: { hole: number; par: number }) => ({ holeNumber: h.hole, grossScore: h.par })),
        isComplete: true,
        version: 0
      }
    })
    expect(put.ok()).toBeTruthy()
    const saved = await put.json()

    expect(saved.score.totalPoints).toBe(28)
    // 9-hole countback: back9 must be null; back 6 / back 3 / last hole populated
    expect(saved.score.back9Points ?? null).toBeNull()

    // Verify persisted values through the admin view
    const adminView = await adminContext.request.get(`/api/admin/outings/${outing.id}/scorecard`)
    const adminData = await adminView.json()
    const score = adminData.scores.find((s: any) => s.playerId === member.id)
    expect(score.totalPoints).toBe(28)
    expect(score.back9Points).toBeNull()
    expect(score.back6Points).toBeGreaterThan(0)
    expect(score.back3Points).toBeGreaterThan(0)
    expect(score.lastHolePoints).toBeGreaterThan(0)
    expect(score.playingHandicap).toBe(EXPECTED_PH)
    expect(score.holeScores).toHaveLength(9)
  })

  test('an 18-hole card is rejected on a 9-hole course', async () => {
    const put = await memberContext.request.put(`/api/outings/${outing.id}/scorecard`, {
      data: {
        holes: Array.from({ length: 18 }, (_, i) => ({ holeNumber: i + 1, grossScore: 4 })),
        isComplete: true,
        version: 1
      }
    })
    expect(put.status()).toBe(400)
    expect((await put.json()).error).toContain('9 holes')
  })

  test('member leaderboard reports the 9-hole round correctly', async () => {
    const res = await memberContext.request.get(`/api/outings/${outing.id}/leaderboard`)
    expect(res.ok()).toBeTruthy()
    const data = await res.json()
    expect(data.outing.holeCount).toBe(9)
    const entry = data.leaderboard.find((e: any) => e.playerName === member.name)
    expect(entry.totalPoints).toBe(28)
    expect(entry.holesCompleted).toBe(9)
  })

  test('second member plays a complete 9-hole round through the BROWSER UI', async ({ browser }) => {
    // Generous budget: dev-mode compiles + nine click/autosave/assert cycles are slow
    test.setTimeout(360000)

    // Fresh member, HI 20 -> same expected PH 10 and 28-point all-par round
    const uiMember = await createTestMember(adminContext, {
      name: `NineHole UI Tester ${RUN_ID}`,
      email: `delivered+ninehole-ui-${RUN_ID}@resend.dev`,
      password: MEMBER_PASSWORD,
      handicap: 20
    })

    const context = await browser.newContext()
    const page = await context.newPage()
    try {
      // Login + book
      await page.goto('/auth/signin')
      await page.fill('input#signin-email', uiMember.email)
      await page.fill('input#signin-password', MEMBER_PASSWORD)
      const authResponse = page.waitForResponse(r => r.url().includes('/api/auth/callback/credentials'), { timeout: 30000 })
      await page.click('[data-testid="signin-button"]')
      expect((await authResponse).status()).toBeLessThan(400)
      await page.waitForURL('/dashboard', { timeout: 30000 })

      const booking = await context.request.post('/api/bookings', {
        data: { outingId: outing.id, guestCount: 0, totalCost: 75 }
      })
      expect(booking.status()).toBe(201)

      // Open the scorecard entry page
      await page.goto(`/member/scorecard/${outing.id}`)

      // A fresh member always gets the handicap confirmation dialog - click()
      // auto-waits for it to mount (isVisible() does not wait)
      await page.locator('button:has-text("Yes, Continue")').click({ timeout: 20000 })
      await expect(page.locator('button:has-text("Yes, Continue")')).toBeHidden({ timeout: 10000 })

      // 9-hole UI: no Front/Back tabs
      await expect(page.locator('[data-testid="tab-back-9"]')).toHaveCount(0)
      await expect(page.locator('[data-testid="tab-front-9"]')).toHaveCount(0)

      // Get the hole setup so we click gross = par on every hole
      const cardData = await (await context.request.get(`/api/outings/${outing.id}/scorecard`)).json()
      const holes: Array<{ hole: number; par: number; strokeIndex: number }> = cardData.holes
      expect(holes).toHaveLength(9)

      console.log('PHASE: entering scores')
      for (const h of holes) {
        await page.locator(`[data-testid="hole-${h.hole}-score-${h.par}"]`).click({ timeout: 10000 })
        await page.waitForTimeout(300) // let auto-advance + autosave settle
      }
      console.log('PHASE: scores entered')

      // Per-hole Stableford points shown in the UI:
      // PH 10 over 9 holes -> 2 strokes on SI 1 (net eagle, 4 pts), 1 stroke elsewhere (net birdie, 3 pts)
      for (const h of holes) {
        const row = page.locator(`[data-testid="hole-row-${h.hole}"]`)
        const expectedPoints = h.strokeIndex === 1 ? 4 : 3
        await expect(row).toHaveAttribute('data-points', String(expectedPoints), { timeout: 10000 })
        await expect(row).toHaveAttribute('data-gross', String(h.par))
      }

      console.log('PHASE: per-hole points verified')

      // Completion badge shows 9/9 and the total is 28
      await expect(page.getByText('9/9').first()).toBeVisible({ timeout: 10000 })
      await expect(page.getByText('28', { exact: true }).first()).toBeVisible({ timeout: 10000 })
      console.log('PHASE: totals verified')

      // Submit the card from the UI (single click - no confirmation dialog;
      // the button becomes a disabled "Submitting..." spinner)
      await page.getByRole('button', { name: /Submit/ }).first().click({ timeout: 15000 })
      console.log('PHASE: submit clicked')

      // Server agrees: submitted with 28 points
      await expect
        .poll(async () => {
          const res = await context.request.get(`/api/outings/${outing.id}/scorecard`)
          const data = await res.json()
          return data.score?.isSubmitted ? data.score.totalPoints : null
        }, { timeout: 15000 })
        .toBe(28)
    } finally {
      await context.close()
      await deleteTestMember(adminContext, uiMember.id)
    }
  })
})
