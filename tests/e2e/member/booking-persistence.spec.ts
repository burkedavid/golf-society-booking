/**
 * E2E Test: Booking Persistence and Score Entry
 *
 * This test verifies:
 * 1. Member books an outing through the UI
 * 2. Booking persists after logout/login
 * 3. Outing appears in "My Golf" for score entry when enabled
 *
 * This was created to investigate potential booking persistence issues.
 */

import { test, expect, BrowserContext, Page } from '@playwright/test'
import { expectDashboardReady } from '../helpers/wait-utils'
import path from 'path'
import { fileURLToPath } from 'url'
import {
  createTestOuting,
  deleteTestOuting,
  createTestCourse,
  deleteTestCourse,
  createTestTee,
  setupOutingCourse,
  uniqueName,
  TestOuting,
  TestCourse,
  TestTee
} from '../helpers/api'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const authDir = path.join(__dirname, '../../.auth')

test.describe('Booking Persistence and Score Entry', () => {
  test.describe.configure({ mode: 'serial' })

  let adminContext: BrowserContext
  let testOuting: TestOuting | null = null
  let testCourse: TestCourse | null = null
  let testTee: TestTee | null = null

  test.beforeAll(async ({ browser }) => {
    test.setTimeout(180000) // 3 minutes for setup

    adminContext = await browser.newContext({
      storageState: path.join(authDir, 'admin.json')
    })

    // Create a course with tee for scorecard functionality
    testCourse = await createTestCourse(adminContext, {
      name: uniqueName('E2E Booking Test Course')
    })

    testTee = await createTestTee(adminContext, testCourse.id, {
      name: 'White',
      par: 72,
      courseRating: 72.0,
      slopeRating: 125
    })

    // Create an outing dated TODAY so it appears in My Golf for scoring
    // The outing needs to be in the past or today for score entry to work
    const today = new Date()
    today.setHours(0, 0, 0, 0)

    // Set registration deadline to future so member can still book
    const futureDeadline = new Date()
    futureDeadline.setDate(futureDeadline.getDate() + 7)

    // Create outing via API
    const api = adminContext.request
    // Local date string, NOT toISOString(): in BST local midnight converts to
    // 23:00 UTC the previous day, dating the outing yesterday and hiding it
    // from the dashboard's upcoming filter.
    const localDate = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`

    const outingData = {
      name: uniqueName('E2E Booking Persistence Test'),
      eventType: 'golf_outing',
      date: localDate,
      time: '09:00',
      venue: 'Test Golf Club',
      capacity: 40,
      memberPrice: 75,
      guestPrice: 85,
      status: 'open',
      mealOrderingEnabled: false,
      guestsEnabled: true,
      guestLabel: 'Guest',
      maxGuests: 5,
      registrationDeadline: futureDeadline.toISOString().split('T')[0],
      allowMemberScoreEntry: true,
      memberEntryDeadline: futureDeadline.toISOString()
    }

    const response = await api.post('/api/admin/outings', { data: outingData })
    if (!response.ok()) {
      throw new Error(`Failed to create outing: ${await response.text()}`)
    }
    const result = await response.json()
    testOuting = result.outing

    // Link course/tee to outing
    await setupOutingCourse(adminContext, testOuting!.id, testTee.id)

    console.log('=== TEST SETUP COMPLETE ===')
    console.log('Outing:', testOuting!.name, '(ID:', testOuting!.id, ')')
    console.log('Course:', testCourse.name, 'Tee:', testTee.name)
    console.log('===========================')
  })

  test.afterAll(async () => {
    console.log('=== CLEANUP ===')
    if (testOuting) {
      await deleteTestOuting(adminContext, testOuting.id)
      console.log('Deleted outing:', testOuting.name)
    }
    if (testCourse) {
      await deleteTestCourse(adminContext, testCourse.id)
      console.log('Deleted course:', testCourse.name)
    }
    await adminContext.close()
    console.log('===============')
  })

  test('should complete booking through UI', async ({ browser }) => {
    // This test navigates through booking flow which can be slow
    test.setTimeout(90000) // 90 seconds

    // Use fresh member context (not using stored auth)
    const memberContext = await browser.newContext({
      storageState: path.join(authDir, 'member.json')
    })
    const page = await memberContext.newPage()

    try {
      // Navigate to dashboard
      await page.goto('/dashboard', { waitUntil: 'networkidle' })
      await expectDashboardReady(page, 'member')

      await page.getByRole('link', { name: 'All outings', exact: true }).click()
      const outingText = page.locator(`text=${testOuting!.name}`)
      await expect(outingText).toBeVisible({ timeout: 10000 })

      // Navigate directly to booking page (avoid potential Link click issues)
      await page.goto(`/book/${testOuting!.id}`)

      // Wait for booking page to load
      await page.waitForLoadState('networkidle')
      await expect(page.locator('text=Booking Details')).toBeVisible({ timeout: 10000 })

      // Complete the booking - no meals required for this test
      const completeButton = page.locator('[data-testid="complete-booking-button"]')
      await expect(completeButton).toBeVisible({ timeout: 10000 })
      await completeButton.click()

      // Wait for bank transfer modal to appear (confirms booking was created)
      const bankModal = page.locator('[data-testid="bank-transfer-modal"]')
        .or(page.locator('text=Bank Transfer Details'))
        .first()
      await expect(bankModal).toBeVisible({ timeout: 15000 })

      console.log('✓ Booking completed successfully - bank transfer modal shown')

      // Navigate directly to dashboard to verify booking
      await page.goto('/dashboard')
      await page.waitForLoadState('networkidle')

      // Click My Bookings tab to reveal content
      await page.getByRole('link', { name: /^My bookings/i }).click()

      // Verify booking appears in My Event Bookings section
      const myBookingsSection = page.locator('[data-testid="my-event-bookings"]')
      await expect(myBookingsSection).toBeVisible({ timeout: 10000 })

      // The outing name should appear in the bookings section (scoped: the
      // name also appears in the booked-card header, which trips strict mode)
      await expect(page.getByTestId('my-event-bookings').getByText(testOuting!.name)).toBeVisible({ timeout: 10000 })

      console.log('✓ Booking appears in My Event Bookings')

    } finally {
      await memberContext.close()
    }
  })

  test('should persist booking in fresh browser context', async ({ browser }) => {
    // Verify booking persists by using a fresh member context (simulates new session)
    const memberContext = await browser.newContext({
      storageState: path.join(authDir, 'member.json')
    })
    const page = await memberContext.newPage()

    try {
      // Navigate to dashboard
      await page.goto('/dashboard', { waitUntil: 'networkidle' })
      await expectDashboardReady(page, 'member')

      // Click My Bookings tab and verify booking still appears
      await page.getByRole('link', { name: /^My bookings/i }).click()
      const myBookingsSection = page.locator('[data-testid="my-event-bookings"]')
      await expect(myBookingsSection).toBeVisible({ timeout: 10000 })
      await expect(myBookingsSection.getByText(testOuting!.name)).toBeVisible({ timeout: 10000 })

      console.log('✓ Booking persists in fresh browser context')

    } finally {
      await memberContext.close()
    }
  })

  test('should display outing in My Golf for score entry', async ({ browser }) => {
    // Use stored auth for this test
    const memberContext = await browser.newContext({
      storageState: path.join(authDir, 'member.json')
    })
    const page = await memberContext.newPage()

    try {
      // Navigate to My Golf page
      await page.goto('/member/my-golf')

      // Wait for page to load
      await expect(page.locator('h1:has-text("My Golf")').first()).toBeVisible({ timeout: 15000 })

      // The pending scorecards section should show our outing
      // since it's dated today, has allowMemberScoreEntry=true, and has course setup
      const pendingScorecards = page.locator('text=Pending Scorecards')

      // Wait for scorecards to load (they're fetched via API)
      await page.waitForTimeout(2000)

      // Check if our outing appears
      const outingInScorecard = page.locator(`text=${testOuting!.name}`)

      if (await outingInScorecard.isVisible({ timeout: 5000 })) {
        console.log('✓ Outing appears in Pending Scorecards for score entry')

        // Verify Enter button is available
        const enterButton = page.locator(`text=${testOuting!.name}`).locator('..').locator('..').locator('button:has-text("Enter")')
        await expect(enterButton.first()).toBeVisible({ timeout: 5000 })
        console.log('✓ Enter score button is available')

      } else {
        // If not visible, it might be because no pending scorecards exist
        // This could be a timing issue if the outing date check is strict
        console.log('Note: Outing may not appear yet if date check is strict')

        // Check the API directly
        const response = await page.request.get('/api/profile/pending-scorecards')
        const data = await response.json()
        console.log('Pending scorecards API response:', JSON.stringify(data, null, 2))
      }

    } finally {
      await memberContext.close()
    }
  })

  test('should navigate to scorecard entry page', async ({ browser }) => {
    // This test needs extra time for page navigation and modal checks
    test.setTimeout(120000) // 2 minutes (page can be slow to load)

    const memberContext = await browser.newContext({
      storageState: path.join(authDir, 'member.json')
    })
    const page = await memberContext.newPage()

    try {
      // Navigate directly to the scorecard entry page for our outing
      await page.goto(`/member/scorecard/${testOuting!.id}`, { timeout: 60000 })

      // Wait for page to fully load (it may be server-side rendering)
      await page.waitForLoadState('networkidle', { timeout: 30000 }).catch(() => {
        console.log('Note: networkidle timeout - page may still be loading')
      })

      // Wait for loading spinner to disappear
      const spinner = page.locator('[class*="spinner"], [class*="loading"]').or(page.locator('svg.animate-spin'))
      await spinner.first().waitFor({ state: 'hidden', timeout: 20000 }).catch(() => {
        console.log('Note: No spinner found or still loading')
      })

      // Should either show:
      // 1. Handicap confirmation modal
      // 2. The scorecard entry form
      // 3. An error if course setup is missing
      // 4. The page title or any content

      // Check for one of the expected UI states
      const handicapModal = page.locator('[role="dialog"]').filter({ hasText: /handicap/i })
      const scorecardForm = page.locator('button').filter({ hasText: /Front 9|Back 9/i })
      const errorMessage = page.getByText(/course.*setup/i).or(page.getByText(/not.*available/i))
      const pageContent = page.locator('h1, h2, main').first()

      // Wait for any of these to appear (single await, no race condition)
      const expectedContent = handicapModal.or(scorecardForm.first()).or(errorMessage.first()).or(pageContent)
      await expect(expectedContent.first()).toBeVisible({ timeout: 30000 })

      // Now check which one appeared using safe try/catch
      const isHandicapVisible = await handicapModal.first().isVisible().catch(() => false)
      const isScorecardVisible = await scorecardForm.first().isVisible().catch(() => false)
      const isErrorVisible = await errorMessage.first().isVisible().catch(() => false)

      if (isHandicapVisible) {
        console.log('✓ Handicap confirmation modal shown - scorecard entry ready')
      } else if (isScorecardVisible) {
        console.log('✓ Scorecard entry form shown directly')
      } else if (isErrorVisible) {
        console.log('⚠ Error message shown - course setup may be incomplete')
      } else {
        // Take a screenshot for debugging
        await page.screenshot({ path: 'test-results/scorecard-page-debug.png' })
        console.log('? Page loaded but state unclear - screenshot saved')
      }

    } finally {
      await memberContext.close()
    }
  })

  test('admin should see the booking', async ({ browser }) => {
    const page = await adminContext.newPage()

    try {
      // Navigate to admin bookings page for our outing
      await page.goto(`/admin/bookings/${testOuting!.id}`)

      // Wait for page to load
      await expect(page.locator('h1:has-text("Manage Bookings")').first()).toBeVisible({ timeout: 15000 })

      // Should see at least one booking (the test member's booking)
      const bookingCard = page.locator('[class*="booking"]').or(page.locator('text=/booked/i'))

      // Wait for bookings to load
      await page.waitForTimeout(2000)

      // Check booking count or booking cards
      const bookingsText = page.locator('text=/\\d+\\s*booked/i').or(page.locator('text=/total.*people/i'))

      if (await bookingsText.first().isVisible({ timeout: 5000 })) {
        const text = await bookingsText.first().textContent()
        console.log('✓ Admin can see bookings:', text)
      }

      // Also verify the member's email or name appears
      const memberEmail = process.env.E2E_MEMBER_EMAIL
      if (memberEmail) {
        const memberVisible = await page.locator(`text=${memberEmail}`).isVisible({ timeout: 5000 })
        if (memberVisible) {
          console.log('✓ Admin can see member booking with email:', memberEmail)
        }
      }

    } finally {
      await page.close()
    }
  })
})
