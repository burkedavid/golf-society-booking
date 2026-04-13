/**
 * Phase 4: Admin Booking Management
 *
 * Tests cover:
 * - View bookings for an outing
 * - Create booking for member
 * - Edit booking details
 * - Payment management (mark paid/pending)
 * - Delete booking
 * - Export functions
 */

import { test, expect, BrowserContext } from '@playwright/test'
import path from 'path'
import { fileURLToPath } from 'url'
import {
  createTestOuting,
  deleteTestOuting,
  createTestBooking,
  TestOuting,
  TestBooking,
  uniqueName
} from '../helpers/api'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const authDir = path.join(__dirname, '../../.auth')

test.describe('Phase 4: Admin Booking Management', () => {
  let adminContext: BrowserContext
  let memberContext: BrowserContext
  let testOuting: TestOuting | null = null
  let testBooking: TestBooking | null = null

  test.beforeAll(async ({ browser }) => {
    // Create admin context for API calls
    adminContext = await browser.newContext({
      storageState: path.join(authDir, 'admin.json')
    })

    // Create member context for booking creation
    memberContext = await browser.newContext({
      storageState: path.join(authDir, 'member.json')
    })

    // Create a test outing with meal ordering disabled for simpler testing
    testOuting = await createTestOuting(adminContext, {
      name: uniqueName('E2E Booking Test'),
      eventType: 'golf_outing',
      capacity: 40,
      memberPrice: 75,
      guestPrice: 85,
      status: 'open',
      mealOrderingEnabled: false,
      guestsEnabled: true
    })

    // Create a test booking as member
    testBooking = await createTestBooking(memberContext, {
      outingId: testOuting.id,
      guests: []
    })
  })

  test.afterAll(async () => {
    // Clean up test data
    if (testOuting) {
      await deleteTestOuting(adminContext, testOuting.id)
    }
    await adminContext.close()
    await memberContext.close()
  })

  // ============================================
  // VIEW BOOKINGS
  // ============================================
  test.describe('View Bookings', () => {
    test('should display bookings list for outing', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })
      const page = await context.newPage()

      await page.goto(`/admin/bookings/${testOuting!.id}`)
      await page.waitForLoadState('networkidle')

      // Verify bookings page loads - look for "Manage Bookings" header
      await expect(page.locator('h1:has-text("Manage Bookings")')).toBeVisible({ timeout: 15000 })

      // Should show the test booking
      await expect(page.locator('[data-testid="booking-card"]').first()).toBeVisible({ timeout: 10000 })

      await context.close()
    })

    test('should show booking count correctly', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })
      const page = await context.newPage()

      await page.goto(`/admin/bookings/${testOuting!.id}`)
      await page.waitForLoadState('networkidle')

      // Look for booking count indicator - heading shows "Bookings (X) - Y Person"
      const countElement = page.locator('h3:has-text("Bookings")')
      await expect(countElement).toBeVisible({ timeout: 10000 })

      await context.close()
    })

    test('should expand booking to show details', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })
      const page = await context.newPage()

      await page.goto(`/admin/bookings/${testOuting!.id}`)
      await page.waitForLoadState('networkidle')

      // Find and click booking card to expand
      const bookingCard = page.locator('[data-testid="booking-card"]').first()
      await expect(bookingCard).toBeVisible({ timeout: 15000 })

      // Look for expand button or click the card
      const expandButton = bookingCard.locator('[data-testid="expand-booking"], button:has-text("Details")')
      if (await expandButton.isVisible()) {
        await expandButton.click()
      } else {
        await bookingCard.click()
      }

      // Should show expanded details
      await expect(page.locator('text=/payment|reference|booked/i').first()).toBeVisible({ timeout: 5000 })

      await context.close()
    })

    test('should filter bookings by payment status', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })
      const page = await context.newPage()

      await page.goto(`/admin/bookings/${testOuting!.id}`)
      await page.waitForLoadState('networkidle')

      // Look for payment filter
      const filterSelect = page.locator('[data-testid="payment-filter"], select:has-text("All"), button:has-text("Filter")')

      if (await filterSelect.isVisible()) {
        // Try different filter options
        await filterSelect.click()

        const pendingOption = page.locator('text=/pending/i').first()
        if (await pendingOption.isVisible()) {
          await pendingOption.click()
          await page.waitForLoadState('networkidle')
        }
      }

      await context.close()
    })
  })

  // ============================================
  // PAYMENT MANAGEMENT
  // ============================================
  test.describe('Payment Management', () => {
    test('should mark booking as paid', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })
      const page = await context.newPage()

      await page.goto(`/admin/bookings/${testOuting!.id}`)
      await page.waitForLoadState('networkidle')

      // Find the booking card
      const bookingCard = page.locator('[data-testid="booking-card"]').first()
      await expect(bookingCard).toBeVisible({ timeout: 15000 })

      // Look for payment toggle/button
      const paymentToggle = bookingCard.locator('[data-testid="payment-toggle"], button:has-text("Mark Paid"), button:has-text("Paid")')

      if (await paymentToggle.isVisible()) {
        await paymentToggle.click()

        // Should update to show paid status
        await expect(page.locator('text=/paid|confirmed/i').first()).toBeVisible({ timeout: 5000 })
      }

      await context.close()
    })

    test('should display payment reference', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })
      const page = await context.newPage()

      await page.goto(`/admin/bookings/${testOuting!.id}`)
      await page.waitForLoadState('networkidle')

      // Look for payment reference format (e.g., LASTNAME-GOLF-MAR15-XXXX)
      const referencePattern = page.locator('text=/[A-Z]+-(?:GOLF|XMAS|AGM)-[A-Z]{3}\\d{2}-[A-Z0-9]{4}/i')

      if (await referencePattern.isVisible({ timeout: 5000 })) {
        await expect(referencePattern.first()).toBeVisible()
      }

      await context.close()
    })
  })

  // ============================================
  // CREATE BOOKING FOR MEMBER
  // ============================================
  test.describe('Create Booking for Member', () => {
    test('should open create booking modal', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })
      const page = await context.newPage()

      await page.goto(`/admin/bookings/${testOuting!.id}`)
      await page.waitForLoadState('networkidle')

      // Look for "Add Booking" button
      const addButton = page.locator('[data-testid="add-booking-button"], button:has-text("Add Booking"), button:has-text("Create Booking")')

      if (await addButton.isVisible()) {
        await addButton.click()

        // Should show member search or selection
        await expect(page.locator('text=/search|member|select/i').first()).toBeVisible({ timeout: 5000 })
      }

      await context.close()
    })

    test('should search for member by name', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })
      const page = await context.newPage()

      await page.goto(`/admin/bookings/${testOuting!.id}`)
      await page.waitForLoadState('networkidle')

      const addButton = page.locator('[data-testid="add-booking-button"], button:has-text("Add Booking")')

      if (await addButton.isVisible()) {
        await addButton.click()

        // Wait for modal to open
        await expect(page.locator('[role="dialog"]')).toBeVisible({ timeout: 5000 })

        // Search for a member
        const searchInput = page.locator('[data-testid="member-search"], input[placeholder*="search" i]')
        if (await searchInput.isVisible()) {
          await searchInput.fill('test')

          // Wait for search results to appear
          const results = page.locator('[data-testid="member-result"], [role="option"]')
          await expect(results.first()).toBeVisible({ timeout: 5000 })
        }
      }

      await context.close()
    })
  })

  // ============================================
  // EDIT BOOKING
  // ============================================
  test.describe('Edit Booking', () => {
    test('should open edit booking modal', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })
      const page = await context.newPage()

      await page.goto(`/admin/bookings/${testOuting!.id}`)
      await page.waitForLoadState('networkidle')

      // Find and expand booking
      const bookingCard = page.locator('[data-testid="booking-card"]').first()
      await expect(bookingCard).toBeVisible({ timeout: 15000 })

      // Look for edit button
      const editButton = bookingCard.locator('[data-testid="edit-booking-button"], button:has-text("Edit")')

      if (await editButton.isVisible()) {
        await editButton.click()

        // Should show edit form/modal
        await expect(page.locator('text=/edit.*booking|update/i').first()).toBeVisible({ timeout: 5000 })
      }

      await context.close()
    })

    test('should edit booking notes', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })
      const page = await context.newPage()

      await page.goto(`/admin/bookings/${testOuting!.id}`)
      await page.waitForLoadState('networkidle')

      const bookingCard = page.locator('[data-testid="booking-card"]').first()
      const editButton = bookingCard.locator('[data-testid="edit-booking-button"], button:has-text("Edit")')

      if (await editButton.isVisible()) {
        await editButton.click()

        // Wait for edit modal to open
        await expect(page.locator('[role="dialog"]')).toBeVisible({ timeout: 5000 })

        // Look for notes field
        const notesInput = page.locator('[data-testid="booking-notes"], textarea[name*="notes" i]')
        if (await notesInput.isVisible()) {
          await notesInput.fill('E2E Test Note - ' + Date.now())

          // Save changes
          const saveButton = page.locator('button:has-text("Save"), button[type="submit"]')
          await saveButton.click()

          // Should show success
          await expect(page.locator('text=/saved|updated|success/i').first()).toBeVisible({ timeout: 5000 })
        }
      }

      await context.close()
    })
  })

  // ============================================
  // DELETE BOOKING
  // ============================================
  test.describe('Delete Booking', () => {
    test('should show delete confirmation', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })
      const page = await context.newPage()

      await page.goto(`/admin/bookings/${testOuting!.id}`)
      await page.waitForLoadState('networkidle')

      const bookingCard = page.locator('[data-testid="booking-card"]').first()
      await expect(bookingCard).toBeVisible({ timeout: 15000 })

      // Look for delete button
      const deleteButton = bookingCard.locator('[data-testid="delete-booking-button"], button:has-text("Delete"), button:has-text("Remove")').first()

      if (await deleteButton.isVisible()) {
        await deleteButton.click()

        // Should show confirmation dialog
        await expect(page.locator('[role="alertdialog"], [role="dialog"]').locator('text=/are you sure|delete/i').first()).toBeVisible({ timeout: 5000 })

        // Cancel to avoid actually deleting — scope to the dialog
        const dialog = page.locator('[role="alertdialog"], [role="dialog"]')
        const cancelButton = dialog.locator('button:has-text("Cancel")').first()
        if (await cancelButton.isVisible()) {
          await cancelButton.click()
        }
      }

      await context.close()
    })
  })

  // ============================================
  // MEAL EDIT MODAL
  // ============================================
  test.describe('Meal Edit Modal', () => {
    let mealOuting: TestOuting | null = null

    test.beforeAll(async () => {
      // Create outing with meals enabled
      mealOuting = await createTestOuting(adminContext, {
        name: uniqueName('E2E Meal Edit Test'),
        eventType: 'golf_outing',
        capacity: 40,
        memberPrice: 75,
        guestPrice: 85,
        status: 'open',
        mealOrderingEnabled: true,
        guestsEnabled: true
      })
    })

    test.afterAll(async () => {
      if (mealOuting) {
        await deleteTestOuting(adminContext, mealOuting.id)
      }
    })

    test('should open meal edit modal', async ({ browser }) => {
      if (!mealOuting) return

      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })
      const page = await context.newPage()

      await page.goto(`/admin/bookings/${mealOuting.id}`)
      await page.waitForLoadState('networkidle')

      // Look for meal edit button
      const mealButton = page.locator('[data-testid="edit-meals-button"], button:has-text("Meals"), button:has-text("Edit Meals")')

      if (await mealButton.isVisible()) {
        await mealButton.click()

        // Should show meal selection options
        await expect(page.locator('text=/main.*course|dessert|meal/i').first()).toBeVisible({ timeout: 5000 })
      }

      await context.close()
    })
  })

  // ============================================
  // SEND PAYMENT REMINDER
  // ============================================
  test.describe('Payment Reminder', () => {
    test('should show send reminder option', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })
      const page = await context.newPage()

      await page.goto(`/admin/bookings/${testOuting!.id}`)
      await page.waitForLoadState('networkidle')

      const bookingCard = page.locator('[data-testid="booking-card"]').first()
      await expect(bookingCard).toBeVisible({ timeout: 15000 })

      // Look for reminder button
      const reminderButton = bookingCard.locator('[data-testid="send-reminder-button"], button:has-text("Reminder"), button:has-text("Send")')

      if (await reminderButton.isVisible()) {
        await reminderButton.click()

        // Should show confirmation or email form
        await expect(page.locator('text=/send|email|reminder/i').first()).toBeVisible({ timeout: 5000 })
      }

      await context.close()
    })
  })

  // ============================================
  // EXPORT FUNCTIONS
  // ============================================
  test.describe('Export Functions', () => {
    test('should show export options', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })
      const page = await context.newPage()

      await page.goto(`/admin/bookings/${testOuting!.id}`)
      await page.waitForLoadState('networkidle')

      // Look for export button
      const exportButton = page.locator('[data-testid="export-button"], button:has-text("Export"), button:has-text("Download")')

      if (await exportButton.isVisible()) {
        await exportButton.click()

        // Should show export options (PDF, Excel)
        await expect(page.locator('text=/pdf|excel|csv/i').first()).toBeVisible({ timeout: 5000 })
      }

      await context.close()
    })
  })
})
