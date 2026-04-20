/**
 * Leaderboard Tied Position Rendering — Regression Test (Playwright UI)
 *
 * Reproduces bug where Niall (tied T1 with Ciaran) was rendered BELOW
 * Aidan (pos 3) on the live leaderboard page. The server data was correct —
 * the podium slot-based rendering separated tied players visually.
 *
 * Run: npx playwright test scores/leaderboard-tied-order.spec.ts
 */

import { test, expect, BrowserContext } from '@playwright/test'
import path from 'path'
import { fileURLToPath } from 'url'
import {
  createTestOuting,
  createTestCourse,
  createTestTee,
  setupOutingCourse,
  deleteTestOuting,
  deleteTestCourse,
  uniqueName,
  TestOuting,
  TestCourse,
} from '../helpers/api'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const authDir = path.join(__dirname, '../../.auth')

test.describe('Leaderboard tied positions — DOM order', () => {
  test.describe.configure({ mode: 'serial' })
  test.setTimeout(120000)

  let adminContext: BrowserContext
  let testOuting: TestOuting | null = null
  let testCourse: TestCourse | null = null

  test.beforeAll(async ({ browser }) => {
    test.setTimeout(60000)
    adminContext = await browser.newContext({
      storageState: path.join(authDir, 'admin.json')
    })

    testCourse = await createTestCourse(adminContext, {
      name: uniqueName('LTO-Tied Order Course'),
      location: 'Test Location'
    })

    const tee = await createTestTee(adminContext, testCourse.id, {
      name: 'White',
      par: 72,
      courseRating: 72.0,
      slopeRating: 125
    })

    // Create outing dated TODAY so it shows as live
    const today = new Date()
    testOuting = await createTestOuting(adminContext, {
      name: uniqueName('LTO-Tied Order Test'),
      eventType: 'golf_outing',
      date: today,
      status: 'open',
      allowMemberScoreEntry: true,
    })

    await setupOutingCourse(adminContext, testOuting.id, tee.id)

    // Enable live leaderboard
    await adminContext.request.put(`/api/admin/outings/${testOuting.id}`, {
      data: { showLiveLeaderboard: true }
    })

    // Get 3 test members and book them
    const membersRes = await adminContext.request.get('/api/admin/members')
    const allMembers = await membersRes.json()
    const testMembers = allMembers
      .filter((m: any) => m.email?.startsWith('testmember'))
      .sort((a: any, b: any) => a.email.localeCompare(b.email))
      .slice(0, 3)

    // Book each member
    for (const member of testMembers) {
      await adminContext.request.post('/api/admin/bookings/create-for-member', {
        data: {
          userId: member.id,
          outingId: testOuting.id,
          guests: [],
          totalCost: 0,
          paymentStatus: 'paid',
        }
      })
    }

    // Get bookings and set up scores: 2 tied at 5 pts, 1 at 4 pts
    const scoresData = await adminContext.request.get(`/api/admin/outings/${testOuting.id}/scores`)
    const scoresJson = await scoresData.json()
    const players = scoresJson.players || []

    const scoresToSave = testMembers.map((m: any, idx: number) => {
      const existing = players.find((p: any) => p.name === m.name)
      return {
        id: existing?.score?.id,
        playerId: m.id,
        isGuest: false,
        bookingId: existing?.bookingId,
        totalPoints: idx === 2 ? 4 : 5, // First 2 tied at 5, last one at 4
        didNotPlay: false,
      }
    })

    await adminContext.request.post(`/api/admin/outings/${testOuting.id}/scores`, {
      data: { scores: scoresToSave }
    })
  })

  test.afterAll(async () => {
    if (testOuting) {
      // Un-finalize and delete
      try {
        await adminContext.request.put(`/api/admin/outings/${testOuting.id}`, {
          data: { scoresFinalized: false }
        }).catch(() => {})
        await deleteTestOuting(adminContext, testOuting.id)
      } catch { /* ignore */ }
    }
    if (testCourse) await deleteTestCourse(adminContext, testCourse.id)
    await adminContext.close()
  })

  test('API returns correct positions (T1, T1, 3)', async () => {
    const res = await adminContext.request.get(`/api/outings/${testOuting!.id}/leaderboard`)
    expect(res.ok()).toBeTruthy()
    const data = await res.json()
    const entries = data.leaderboard.filter((e: any) => !e.didNotPlay)

    // First 3 players should have positions [1, 1, 3]
    expect(entries[0].position).toBe(1)
    expect(entries[0].isTied).toBe(true)
    expect(entries[1].position).toBe(1)
    expect(entries[1].isTied).toBe(true)
    expect(entries[2].position).toBe(3)
    expect(entries[2].isTied).toBe(false)
  })

  test('leaderboard page renders tied players adjacent in DOM', async ({ browser }) => {
    const context = await browser.newContext({
      storageState: path.join(authDir, 'member.json')
    })
    const page = await context.newPage()

    await page.goto(`/outings/${testOuting!.id}/leaderboard`)
    await page.waitForLoadState('networkidle')

    // Wait for the leaderboard to load
    await expect(page.locator('text=/leaderboard/i').first()).toBeVisible({ timeout: 15000 })

    // Wait for leaderboard entries to render
    await expect(page.locator('[data-testid^="lb-entry-"]').first()).toBeVisible({ timeout: 10000 })

    // Get the DOM order of all leaderboard entries via data-player attribute
    const domPlayerOrder = await page.locator('[data-testid^="lb-entry-"]').evaluateAll(
      els => els.map(el => el.getAttribute('data-player')).filter(Boolean) as string[]
    )

    // Fetch the API data to know the expected order
    const res = await adminContext.request.get(`/api/outings/${testOuting!.id}/leaderboard`)
    const data = await res.json()
    const apiOrder = data.leaderboard
      .filter((e: any) => !e.didNotPlay)
      .map((e: any) => e.playerName)

    // First 3 in DOM should match first 3 in API (tied T1 players must be adjacent)
    expect(domPlayerOrder.slice(0, 3)).toEqual(apiOrder.slice(0, 3))

    await context.close()
  })
})
