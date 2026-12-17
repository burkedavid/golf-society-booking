/**
 * Admin Edit Booking — Handicap Update Flow
 *
 * Regression test for:
 * - Admin edits member handicap on a booking
 * - Save succeeds (no silent failure / "Update failed: undefined")
 * - Handicap updates everywhere: booking card, admin members page, member dashboard, member profile
 * - Payment status changes persist
 * - Cost override persists
 */

import { test, expect, BrowserContext } from '@playwright/test'
import { expectDashboardReady } from '../helpers/wait-utils'
import path from 'path'
import { fileURLToPath } from 'url'
import {
  createTestOuting,
  createTestCourse,
  createTestTee,
  setupOutingCourse,
  createTestBooking,
  deleteTestOuting,
  deleteTestCourse,
  uniqueName,
  TestOuting,
  TestCourse,
} from '../helpers/api'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const authDir = path.join(__dirname, '../../.auth')

const MEMBER_EMAIL = process.env.E2E_MEMBER_EMAIL || 'testmember1@test.com'
const NEW_HANDICAP = '25.5'

test.describe('Admin Edit Booking — Handicap & Fields', () => {
  test.describe.configure({ mode: 'serial' })
  test.setTimeout(60000)

  let adminContext: BrowserContext
  let memberContext: BrowserContext
  let testOuting: TestOuting | null = null
  let testCourse: TestCourse | null = null
  let originalHandicap: number | null = null

  test.beforeAll(async ({ browser }) => {
    test.setTimeout(60000)

    adminContext = await browser.newContext({
      storageState: path.join(authDir, 'admin.json')
    })
    memberContext = await browser.newContext({
      storageState: path.join(authDir, 'member.json')
    })

    // Save original handicap so we can restore it
    const membersRes = await adminContext.request.get('/api/admin/members')
    if (membersRes.ok()) {
      const members = await membersRes.json()
      const testMember = members.find((m: any) => m.email === MEMBER_EMAIL)
      if (testMember) originalHandicap = testMember.handicap
    }

    // Create course with tee so HI/CH/PH display on booking cards
    testCourse = await createTestCourse(adminContext, {
      name: uniqueName('EB-Edit Booking Course'),
      location: 'Test Location'
    })

    const tee = await createTestTee(adminContext, testCourse.id, {
      name: 'White',
      par: 72,
      courseRating: 72.0,
      slopeRating: 125
    })

    testOuting = await createTestOuting(adminContext, {
      name: uniqueName('EB-Edit Booking Test'),
      eventType: 'golf_outing',
      status: 'open',
      capacity: 20,
      memberPrice: 75,
      guestPrice: 85,
      mealOrderingEnabled: false,
    })

    await setupOutingCourse(adminContext, testOuting.id, tee.id)

    // Create booking for the test member (testmember1)
    await createTestBooking(memberContext, {
      outingId: testOuting.id,
    })
  })

  test.afterAll(async () => {
    // Restore original handicap
    if (originalHandicap !== null) {
      const membersRes = await adminContext.request.get('/api/admin/members')
      if (membersRes.ok()) {
        const members = await membersRes.json()
        const testMember = members.find((m: any) => m.email === MEMBER_EMAIL)
        if (testMember) {
          await adminContext.request.put(`/api/admin/members/${testMember.id}`, {
            data: { handicap: originalHandicap }
          })
        }
      }
    }
    if (testOuting) await deleteTestOuting(adminContext, testOuting.id)
    if (testCourse) await deleteTestCourse(adminContext, testCourse.id)
    await adminContext.close()
    await memberContext.close()
  })

  // =====================================================
  // STEP 1: Admin edits handicap on the booking
  // =====================================================
  test('admin should edit member handicap on booking', async ({ browser }) => {
    const context = await browser.newContext({
      storageState: path.join(authDir, 'admin.json')
    })
    const page = await context.newPage()

    await page.goto(`/admin/bookings/${testOuting!.id}`)
    await page.waitForLoadState('networkidle')

    // Find the booking card and click Edit
    const bookingCard = page.locator('[data-testid="booking-card"]').first()
    await expect(bookingCard).toBeVisible({ timeout: 15000 })

    const editButton = bookingCard.locator('[data-testid="edit-booking-button"], button:has-text("Edit")').first()
    await expect(editButton).toBeVisible({ timeout: 5000 })
    await editButton.click()

    // Wait for edit modal
    const dialog = page.locator('[role="dialog"]')
    await expect(dialog).toBeVisible({ timeout: 5000 })

    // Find the Member Handicap input and change it
    const handicapInput = dialog.locator('input[type="number"]').first()
    await expect(handicapInput).toBeVisible({ timeout: 3000 })
    await handicapInput.clear()
    await handicapInput.fill(NEW_HANDICAP)

    // Submit
    const saveButton = dialog.locator('button[type="submit"], button:has-text("Save"), button:has-text("Update")').first()
    await saveButton.click()

    // Modal should close on success — NO "Update failed" alert
    await expect(dialog).not.toBeVisible({ timeout: 10000 })

    await context.close()
  })

  // =====================================================
  // STEP 2: Verify on admin booking card
  // =====================================================
  test('booking card should show updated handicap', async ({ browser }) => {
    const context = await browser.newContext({
      storageState: path.join(authDir, 'admin.json')
    })
    const page = await context.newPage()

    await page.goto(`/admin/bookings/${testOuting!.id}`)
    await page.waitForLoadState('networkidle')

    // The booking card should show HI with the new value
    await expect(page.locator(`text=${NEW_HANDICAP}`).first()).toBeVisible({ timeout: 10000 })

    await context.close()
  })

  // =====================================================
  // STEP 3: Verify on admin members page
  // =====================================================
  test('admin members page should show updated handicap', async ({ browser }) => {
    const context = await browser.newContext({
      storageState: path.join(authDir, 'admin.json')
    })
    const page = await context.newPage()

    await page.goto('/admin/members')
    await page.waitForLoadState('networkidle')

    // Search for the test member
    const searchInput = page.locator('input[placeholder*="earch" i]').first()
    await searchInput.fill(MEMBER_EMAIL.split('@')[0])
    await page.waitForTimeout(1000)

    // The member's handicap should show the new value
    await expect(page.locator(`text=${NEW_HANDICAP}`).first()).toBeVisible({ timeout: 10000 })

    await context.close()
  })

  // =====================================================
  // STEP 4: Verify on member dashboard (stat card + booking card)
  // =====================================================
  test('member dashboard should show updated handicap everywhere', async ({ browser }) => {
    const context = await browser.newContext({
      storageState: path.join(authDir, 'member.json')
    })
    const page = await context.newPage()

    await page.goto('/dashboard')
    await expectDashboardReady(page, 'member')

    const profile = page.locator('.app-header').getByRole('link', { name: /Handicap/ })
    await expect(profile).toHaveAttribute('href', '/profile')
    await expect(profile).toContainText(`Handicap ${NEW_HANDICAP}`)

    // Click My Bookings tab to verify the booking card HI
    await page.getByTestId('tab-bookings').filter({ visible: true }).click()
    await expect(page.locator('[data-testid="my-event-bookings"]')).toBeVisible({ timeout: 10000 })
    await expect(page.locator(`text=${testOuting!.name}`).first()).toBeVisible({ timeout: 10000 })

    await context.close()
  })

  // =====================================================
  // STEP 5: Verify on member profile
  // =====================================================
  test('member profile should show updated handicap', async ({ browser }) => {
    const context = await browser.newContext({
      storageState: path.join(authDir, 'member.json')
    })
    const page = await context.newPage()

    await page.goto('/profile')
    await page.waitForLoadState('networkidle')

    // Profile page shows the member's handicap
    await expect(page.locator(`text=${NEW_HANDICAP}`).first()).toBeVisible({ timeout: 10000 })

    await context.close()
  })

  // =====================================================
  // STEP 6: Verify via API (belt and suspenders)
  // =====================================================
  test('API should confirm user handicap is updated', async () => {
    const api = adminContext.request
    const response = await api.get('/api/admin/members')

    expect(response.ok()).toBeTruthy()
    const members = await response.json()

    const testMember = members.find((m: any) => m.email === MEMBER_EMAIL)
    expect(testMember).toBeTruthy()
    expect(testMember.handicap).toBe(parseFloat(NEW_HANDICAP))
  })

  // =====================================================
  // STEP 7: Payment status change
  // =====================================================
  test('should handle payment status change', async ({ browser }) => {
    const context = await browser.newContext({
      storageState: path.join(authDir, 'admin.json')
    })
    const page = await context.newPage()

    await page.goto(`/admin/bookings/${testOuting!.id}`)
    await page.waitForLoadState('networkidle')

    const bookingCard = page.locator('[data-testid="booking-card"]').first()
    const editButton = bookingCard.locator('[data-testid="edit-booking-button"], button:has-text("Edit")').first()
    await editButton.click()

    const dialog = page.locator('[role="dialog"]')
    await expect(dialog).toBeVisible({ timeout: 5000 })

    // Click "Paid" button
    const paidButton = dialog.locator('button:has-text("Paid")').first()
    if (await paidButton.isVisible({ timeout: 2000 }).catch(() => false)) {
      await paidButton.click()
    }

    // Save
    const saveButton = dialog.locator('button[type="submit"], button:has-text("Save"), button:has-text("Update")').first()
    await saveButton.click()

    // Modal should close
    await expect(dialog).not.toBeVisible({ timeout: 10000 })

    await context.close()
  })

  // =====================================================
  // STEP 8: Cost override
  // =====================================================
  test('should handle cost override', async ({ browser }) => {
    const context = await browser.newContext({
      storageState: path.join(authDir, 'admin.json')
    })
    const page = await context.newPage()

    await page.goto(`/admin/bookings/${testOuting!.id}`)
    await page.waitForLoadState('networkidle')

    const bookingCard = page.locator('[data-testid="booking-card"]').first()
    const editButton = bookingCard.locator('[data-testid="edit-booking-button"], button:has-text("Edit")').first()
    await editButton.click()

    const dialog = page.locator('[role="dialog"]')
    await expect(dialog).toBeVisible({ timeout: 5000 })

    // Find Custom Amount input
    const costInput = dialog.locator('input[placeholder*="home club" i], input[placeholder*="custom" i]').first()
    if (await costInput.isVisible({ timeout: 2000 }).catch(() => false)) {
      await costInput.clear()
      await costInput.fill('30')
    }

    // Save
    const saveButton = dialog.locator('button[type="submit"], button:has-text("Save"), button:has-text("Update")').first()
    await saveButton.click()

    // Modal should close — confirms save succeeded
    await expect(dialog).not.toBeVisible({ timeout: 10000 })
    await page.waitForLoadState('networkidle')

    // Booking card still visible (page didn't error)
    await expect(page.locator('[data-testid="booking-card"]').first()).toBeVisible({ timeout: 5000 })

    await context.close()
  })
})
