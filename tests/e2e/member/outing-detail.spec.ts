/**
 * Outing Leaderboard & Scoring Group (Member View)
 *
 * Tests the /outings/[id]/leaderboard and /outings/[id]/scoring-group pages.
 * Note: /outings/[id] has no standalone page — members view outings on the dashboard.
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

test.describe('Outing Leaderboard & Scoring', () => {
  let adminContext: BrowserContext
  let testOuting: TestOuting | null = null
  let testCourse: TestCourse | null = null

  test.beforeAll(async ({ browser }) => {
    test.setTimeout(60000)
    adminContext = await browser.newContext({
      storageState: path.join(authDir, 'admin.json')
    })

    testCourse = await createTestCourse(adminContext, {
      name: uniqueName('OD-Leaderboard Course'),
      location: 'Test Location',
    })

    const tee = await createTestTee(adminContext, testCourse.id, {
      name: 'White',
      par: 72,
      courseRating: 72.0,
      slopeRating: 125,
    })

    testOuting = await createTestOuting(adminContext, {
      name: uniqueName('OD-Leaderboard Test'),
      eventType: 'golf_outing',
      date: new Date(), // today
      status: 'open',
      allowMemberScoreEntry: true,
    })

    await setupOutingCourse(adminContext, testOuting.id, tee.id)

    // Enable live leaderboard
    await adminContext.request.put(`/api/admin/outings/${testOuting.id}`, {
      data: { showLiveLeaderboard: true }
    })
  })

  test.afterAll(async () => {
    if (testOuting) await deleteTestOuting(adminContext, testOuting.id)
    if (testCourse) await deleteTestCourse(adminContext, testCourse.id)
    await adminContext.close()
  })

  test('should display leaderboard page', async ({ browser }) => {
    const context = await browser.newContext({
      storageState: path.join(authDir, 'member.json')
    })
    const page = await context.newPage()

    await page.goto(`/outings/${testOuting!.id}/leaderboard`)
    await expect(page.locator('text=/leaderboard/i').first()).toBeVisible({ timeout: 15000 })

    await context.close()
  })

  test('should show outing name on leaderboard', async ({ browser }) => {
    const context = await browser.newContext({
      storageState: path.join(authDir, 'member.json')
    })
    const page = await context.newPage()

    await page.goto(`/outings/${testOuting!.id}/leaderboard`)
    await page.waitForLoadState('networkidle')

    await expect(page.locator(`text=${testOuting!.name}`).first()).toBeVisible({ timeout: 10000 })

    await context.close()
  })

  test('should show scoring group page', async ({ browser }) => {
    const context = await browser.newContext({
      storageState: path.join(authDir, 'member.json')
    })
    const page = await context.newPage()

    await page.goto(`/outings/${testOuting!.id}/scoring-group`)
    // Scoring group page shows member's scorecard hub
    await expect(page.locator('text=/score|scorecard|scoring/i').first()).toBeVisible({ timeout: 15000 })

    await context.close()
  })
})
