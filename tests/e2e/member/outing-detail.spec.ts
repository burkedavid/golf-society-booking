/**
 * Outing Leaderboard & Scoring Group (Member View)
 *
 * Tests the /outings/[id]/leaderboard and /outings/[id]/scoring-group pages.
 * Note: /outings/[id] has no standalone page — members view outings on the dashboard.
 */

import { test, expect, BrowserContext } from '@playwright/test'
import path from 'path'
import { expectDashboardReady } from '../helpers/wait-utils'
import { fileURLToPath } from 'url'
import {
  createTestOuting,
  createTestBooking,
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
    const response = await adminContext.request.put(`/api/admin/outings/${testOuting.id}`, {
      data: { showLiveLeaderboard: true }
    })
    expect(response.ok()).toBe(true)
  })

  test.afterAll(async () => {
    if (testOuting) await deleteTestOuting(adminContext, testOuting.id)
    if (testCourse) await deleteTestCourse(adminContext, testCourse.id)
    await adminContext.close()
  })

  test('the featured outing keeps its tartan edge and uses less space on a phone', async ({ browser }) => {
    const context = await browser.newContext({
      storageState: path.join(authDir, 'member.json'),
      viewport: { width: 375, height: 667 },
    })
    try {
      const page = await context.newPage()
      await page.goto('/dashboard')
      await expectDashboardReady(page, 'member')
      const outing = page.getByRole('region', { name: 'Featured outing' })
      const banner = outing.locator('.outing-banner')
      await expect(outing.getByRole('heading')).toBeInViewport({ ratio: 1 })
      await expect(outing.getByRole('heading')).toHaveCSS('font-family', /Inter/)
      await expect(outing.getByRole('heading')).toHaveCSS('font-weight', '600')
      // The minimum height controls the empty space. Long venue names can wrap.
      await expect(banner).toHaveCSS('min-height', '116px')
      for (const width of [375, 1366]) {
        await page.setViewportSize({ width, height: 768 })
        const edge = await banner.evaluate(el => {
          const style = getComputedStyle(el, '::after')
          return { width: parseFloat(style.width), pattern: style.backgroundImage }
        })
        expect(edge.width).toBeGreaterThan(0)
        expect(edge.pattern).toContain('repeating-linear-gradient')
      }
      expect(await banner.evaluate(el => parseFloat(getComputedStyle(el).minHeight))).toBeGreaterThanOrEqual(166)
    } finally {
      await context.close()
    }
  })

  test('the event-day live leaderboard only appears on Home', async ({ browser }) => {
    const context = await browser.newContext({
      storageState: path.join(authDir, 'member.json'),
      viewport: { width: 390, height: 844 },
    })
    const reserved = await createTestOuting(adminContext, { name: uniqueName('OD-Reserved') })
    try {
      await createTestBooking(context, { outingId: reserved.id })
      const page = await context.newPage()
      const card = page.getByRole('heading', { name: 'Live Leaderboard', exact: true })
      const nav = page.getByRole('navigation', { name: 'Member navigation' })
      const findOuting = page.getByRole('tab', { name: 'Find an outing' })
      const mine = page.getByRole('tab', { name: /My bookings/i })
      await page.goto('/dashboard')
      await expectDashboardReady(page, 'member')
      await expect(card).toBeVisible()
      await nav.getByRole('link', { name: 'Bookings' }).click()
      await expect(findOuting).toHaveAttribute('aria-selected', 'true')
      await expect(page.getByRole('tabpanel').getByRole('heading', { name: testOuting!.name })).toBeVisible()
      await expect(card).toHaveCount(0)
      await mine.click()
      await expect(mine).toHaveAttribute('aria-selected', 'true')
      await expect(page.getByRole('tabpanel').getByRole('heading', { name: reserved.name })).toBeVisible()
      await expect(card).toHaveCount(0)
      await page.goBack()
      await expect(findOuting).toHaveAttribute('aria-selected', 'true')
      await expect(card).toHaveCount(0)
      await nav.getByRole('link', { name: 'Home' }).click()
      await expect(card).toBeVisible()
      await page.getByRole('link', { name: 'View Full' }).click()
      await expect(page).toHaveURL(/\/outings\/[^/]+\/leaderboard$/)
    } finally {
      await deleteTestOuting(adminContext, reserved.id)
      await context.close()
    }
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
