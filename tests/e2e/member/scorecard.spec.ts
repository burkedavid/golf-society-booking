/**
 * Member Scorecard Entry Tests
 *
 * Tests cover:
 * - Handicap confirmation modal
 * - Score entry
 * - Scorecard submission
 *
 * NOTE: Tests create their own data via API and clean up after themselves.
 * They do NOT rely on seeded/existing data.
 */

import { test, expect, type BrowserContext, type Page } from '@playwright/test'
import path from 'path'
import { fileURLToPath } from 'url'
import {
  createTestOuting,
  deleteTestOuting,
  createTestBooking,
  createTestCourse,
  createTestTee,
  setupOutingCourse,
  deleteTestCourse,
  TestOuting,
  TestCourse
} from '../helpers/api'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const authDir = path.join(__dirname, '../../.auth')

test.describe('Scorecard Entry', () => {
  // Tests share state (testOuting, testCourse) and must run serially
  test.describe.configure({ mode: 'serial' })

  let memberContext: BrowserContext
  let adminContext: BrowserContext
  let testOuting: TestOuting | null = null
  let testCourse: TestCourse | null = null

  // Increase beforeAll timeout for complex setup (creating course, tee, outing, and booking)
  test.beforeAll(async ({ browser }) => {
    test.setTimeout(120000) // 2 minutes for setup
    // Create admin context for setting up data
    adminContext = await browser.newContext({
      storageState: path.join(authDir, 'admin.json')
    })

    // Create member context for tests
    memberContext = await browser.newContext({
      storageState: path.join(authDir, 'member.json')
    })

    // Note: Do NOT run cleanup here in beforeAll as it can delete data from parallel test workers.
    // Cleanup is handled by afterAll (for this test's data) and global teardown (for orphaned data).

    // Create a test course with a tee for the scorecard to use
    // Use random suffix to avoid conflicts with parallel test workers
    const randomSuffix = Math.random().toString(36).substring(2, 8)
    testCourse = await createTestCourse(adminContext, {
      name: `E2E Scorecard Course ${Date.now()}-${randomSuffix}`,
      location: 'Test Location'
    })

    // Create a tee for the course
    const testTee = await createTestTee(adminContext, testCourse.id, {
      name: 'White',
      par: 72,
      courseRating: 72.0,
      slopeRating: 125
    })

    // Create a past outing with member scorecard entry enabled
    const pastDate = new Date()
    pastDate.setDate(pastDate.getDate() - 1) // Yesterday

    testOuting = await createTestOuting(adminContext, {
      name: `E2E Scorecard Test ${Date.now()}`,
      eventType: 'golf_outing',
      date: pastDate,
      venue: 'Test Golf Course',
      status: 'open',
      allowMemberScoreEntry: true
    })

    // Set up the course/tee for the outing
    await setupOutingCourse(adminContext, testOuting.id, testTee.id)

    // Create a booking for the test member
    await createTestBooking(memberContext, {
      outingId: testOuting.id
    })
  })

  test.afterAll(async () => {
    // Clean up test outing (cascades to bookings)
    if (testOuting) {
      await deleteTestOuting(adminContext, testOuting.id)
    }
    // Clean up test course
    if (testCourse) {
      await deleteTestCourse(adminContext, testCourse.id)
    }
    await memberContext.close()
    await adminContext.close()
  })

  test.use({ storageState: path.join(authDir, 'member.json'), viewport: { width: 390, height: 844 } })

  // This outing was yesterday. Unfinished cards are under My Golf, while
  // the Home scoring shortcut is reserved for today's round.
  async function openScorecard(page: Page) {
    await page.goto('/dashboard')
    await page.getByTestId('bottom-nav').getByRole('link', { name: 'My Golf' }).click()
    await expect(page.getByRole('heading', { name: 'Your Scorecards' })).toBeVisible()
    const href = `/member/scorecard/${testOuting!.id}`
    const card = page.locator(`a[href="${href}"]`)
    await expect(card).toHaveText(/(Enter|Edit) Scorecard/)
    await card.click()
    await expect(page).toHaveURL(href)
  }

  test('first visit asks the member to check their handicap', async ({ page }) => {
    await openScorecard(page)
    await expect(page.getByRole('dialog', { name: 'Is This Your Handicap?' })).toBeVisible()
  })

  test('member can open the handicap correction form', async ({ page }) => {
    await openScorecard(page)
    await page.getByRole('button', { name: 'My Handicap Has Changed' }).click()
    const dialog = page.getByRole('dialog', { name: 'Update Your Handicap' })
    await expect(dialog.getByRole('textbox')).toBeEditable()
    await expect(dialog.getByText('New Official Handicap Index')).toBeVisible()
  })

  test('confirming the handicap opens the first hole', async ({ page }) => {
    await openScorecard(page)
    const dialog = page.getByRole('dialog', { name: 'Is This Your Handicap?' })
    await dialog.getByRole('button', { name: 'Yes, Continue' }).click()
    await expect(dialog).toBeHidden()
    await expect(page.getByTestId('hole-row-1')).toBeVisible()
  })

  test('returning to the card keeps the confirmed handicap', async ({ page }) => {
    await openScorecard(page)
    await expect(page.getByTestId('hole-1-score-4')).toBeVisible()
    await expect(page.getByRole('dialog')).toHaveCount(0)
  })

  test('front and back nine show the correct holes', async ({ page }) => {
    await openScorecard(page)
    await expect(page.getByTestId('hole-row-1')).toContainText(/Par \d/i)
    await expect(page.getByTestId('hole-row-9')).toBeVisible()
    await page.getByTestId('tab-back-9').click()
    await expect(page.getByTestId('hole-row-10')).toBeVisible()
    await expect(page.getByTestId('hole-row-18')).toBeVisible()
    await expect(page.getByTestId('hole-row-1')).toHaveCount(0)
  })

  test('member can type a score for a hole', async ({ page }) => {
    await openScorecard(page)
    const input = page.getByTestId('hole-row-1').locator('input[inputmode="numeric"]')
    await input.click()
    await input.pressSequentially('4')
    await expect(input).toHaveValue('4')
  })

  test('submit is available only after completing both nines', async ({ page }) => {
    await openScorecard(page)
    const submit = page.getByRole('button', { name: 'Submit Scorecard' })
    for (let hole = 1; hole <= 18; hole++) {
      if (hole === 10) await page.getByTestId('tab-back-9').click()
      if (hole === 18) await expect(submit).toBeHidden()
      await page.getByTestId(`hole-${hole}-score-4`).click()
    }
    await expect(submit).toBeEnabled()
  })
})
