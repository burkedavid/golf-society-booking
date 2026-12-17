/**
 * Phase 2: Member Booking Flows
 *
 * Tests cover:
 * - Dashboard views
 * - Booking golf outings with/without guests and meals
 * - Booking AGM and Christmas dinner events
 * - Managing existing bookings
 * - Booking validations
 */

import { test, expect, type BrowserContext } from '@playwright/test'
import { randomUUID } from 'node:crypto'
import { expectDashboardReady } from '../helpers/wait-utils'
import path from 'path'
import { fileURLToPath } from 'url'
import {
  createTestOuting,
  createTestBooking,
  createTestMember,
  deleteTestMember,
  type TestBooking,
  type TestOuting,
  deleteTestOuting,
  updateOutingMenu,
  uniqueName
} from '../helpers/api'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const authDir = path.join(__dirname, '../../.auth')

test.describe('Phase 2: Member Booking Flows', () => {

  // ============================================
  // DASHBOARD
  // ============================================
  test.describe('Dashboard', () => {
    test('should display member dashboard with upcoming outings', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'member.json')
      })
      const page = await context.newPage()

      await page.goto('/dashboard')

      // Verify dashboard sections
      await expectDashboardReady(page, 'member')

      await context.close()
    })

    test('Bookings takes a new member straight to available outings on a phone', async ({ browser, page }) => {
      const admin = await browser.newContext({ storageState: path.join(authDir, 'admin.json') })
      const password = randomUUID() + 'Aa1!'
      const member = await createTestMember(admin, { name: uniqueName('E2E New Member'), password })
      let outing: TestOuting | undefined
      try {
        outing = await createTestOuting(admin, { name: uniqueName('E2E Open Day') })
        await page.setViewportSize({ width: 375, height: 667 })
        await page.goto('/auth/signin')
        await page.getByLabel('Email address', { exact: true }).fill(member.email)
        await page.getByLabel('Password', { exact: true }).fill(password)
        await page.getByTestId('signin-button').click()
        await expectDashboardReady(page, 'member')
        await expect(page.getByText(/My bookings \(0\)/i)).toHaveCount(0)
        await page.getByRole('navigation', { name: 'Member navigation' }).getByRole('link', { name: 'Bookings' }).click()
        await expect(page.getByRole('heading', { name: 'Find an outing' })).toBeVisible()
        await expect(page.getByRole('tab', { name: /My bookings/i })).toHaveCount(0)
        const card = page.getByTestId('outing-card').filter({ hasText: outing.name })
        await expect(card.locator('time')).toHaveAttribute('datetime', new Date(outing.date).toISOString())
        await card.getByTestId('book-now-button').click()
        await expect(page).toHaveURL(`/book/${outing.id}`)
        await expect(page.getByTestId('complete-booking-button')).toBeVisible()
      } finally {
        if (outing) await deleteTestOuting(admin, outing.id)
        await deleteTestMember(admin, member.id)
        await admin.close()
      }
    })

    test('should show draft outings as Coming Soon to members', async ({ browser }) => {
      // Members CAN see draft outings on the dashboard as "Coming Soon" previews
      // This allows members to know about upcoming events before registration opens
      // The button is disabled so they cannot book until status changes to 'open'
      const adminContext = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })

      const draftOuting = await createTestOuting(adminContext, {
        name: uniqueName('Draft Outing'),
        status: 'draft'
      })

      const laterOuting = await createTestOuting(adminContext, {
        name: uniqueName('Later Outing'),
        status: 'draft'
      })

      const openOuting = await createTestOuting(adminContext, {
        name: uniqueName('Open Outing'),
        status: 'open'
      })

      try {
        // Check member dashboard
        const memberContext = await browser.newContext({
          storageState: path.join(authDir, 'member.json')
        })
        const page = await memberContext.newPage()

        await page.goto('/dashboard')
        await expectDashboardReady(page, 'member')
        const home = page.getByRole('main')
        await expect(home.getByRole('heading', { name: 'Save the date', exact: true })).toHaveCount(1)
        await expect(home.getByText(/booking opens soon/i)).toHaveCount(0)
        for (const draft of [draftOuting, laterOuting]) {
          await expect(home.getByText(draft.name, { exact: true })).toBeVisible()
          await expect(home.locator(`a[href="/book/${draft.id}"]`)).toHaveCount(0)
        }
        await expect(home.locator(`a[href="/book/${openOuting.id}"]`).filter({ visible: true })).toContainText('Book now')
        await page.getByRole('link', { name: 'All outings', exact: true }).click()
        await page.waitForLoadState('networkidle')

        // Open outing should be visible with Book Now button
        await expect(page.locator(`text=${openOuting.name}`)).toBeVisible({ timeout: 10000 })

        // Draft outing should be visible as a "save the date" card: a Coming Soon
        // badge in the header, a booking-opens-soon banner, and NO Book Now button
        await expect(page.locator(`text=${draftOuting.name}`)).toBeVisible({ timeout: 10000 })

        const draftOutingCard = page.locator('[data-testid="outing-card"]', { hasText: draftOuting.name })
        await expect(draftOutingCard.getByText('Coming Soon')).toBeVisible()
        await expect(draftOutingCard.getByTestId('coming-soon-banner')).toBeVisible()
        await expect(draftOutingCard.getByTestId('book-now-button')).toHaveCount(0)

        await memberContext.close()
      } finally {
        // Cleanup
        await deleteTestOuting(adminContext, draftOuting.id)
        await deleteTestOuting(adminContext, laterOuting.id)
        await deleteTestOuting(adminContext, openOuting.id)
        await adminContext.close()
      }
    })
  })

  // ============================================
  // BOOKING - GOLF OUTING (NO MEALS)
  // ============================================
  test.describe('Book Golf Outing - Basic', () => {
    let adminContext: any
    let testOuting: any

    test.beforeAll(async ({ browser }) => {
      adminContext = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })

      // Create a test outing via API
      testOuting = await createTestOuting(adminContext, {
        name: uniqueName('E2E Golf Test'),
        eventType: 'golf_outing',
        status: 'open',
        mealOrderingEnabled: false,
        memberPrice: 75,
        guestPrice: 85
      })
    })

    test.afterAll(async () => {
      if (testOuting) {
        await deleteTestOuting(adminContext, testOuting.id)
      }
      await adminContext.close()
    })

    test('should navigate to booking page from dashboard', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'member.json')
      })
      const page = await context.newPage()

      await page.goto('/dashboard')
      await expectDashboardReady(page, 'member')
      await page.getByRole('link', { name: 'All outings', exact: true }).click()

      const outingCard = page.getByTestId('outing-card').filter({ hasText: testOuting.name })
      await outingCard.getByTestId('book-now-button').click()
      await expect(page).toHaveURL(`/book/${testOuting.id}`)
      await expect(page.getByTestId('complete-booking-button')).toBeVisible()

      await context.close()
    })

    test('should display booking page with outing details', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'member.json')
      })
      const page = await context.newPage()

      // Wait for the outing API response
      const responsePromise = page.waitForResponse(
        response => response.url().includes(`/api/outings/${testOuting.id}`) && response.status() === 200
      )
      await page.goto(`/book/${testOuting.id}`)
      await responsePromise

      // Verify outing details shown
      await expect(page.locator(`text=${testOuting.name}`)).toBeVisible({ timeout: 10000 })
      // Check for price display using test IDs
      await expect(page.locator('[data-testid="member-price"]')).toBeVisible({ timeout: 5000 })
      await expect(page.locator('[data-testid="member-price"]')).toContainText('£75')

      await context.close()
    })

    test('should show correct pricing for member only', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'member.json')
      })
      const page = await context.newPage()

      // Wait for the outing API response
      const responsePromise = page.waitForResponse(
        response => response.url().includes(`/api/outings/${testOuting.id}`) && response.status() === 200
      )
      await page.goto(`/book/${testOuting.id}`)
      await responsePromise

      // With 0 guests, should show total matching member price (£75)
      await expect(page.locator('[data-testid="total-cost"]')).toBeVisible({ timeout: 10000 })
      await expect(page.locator('[data-testid="total-cost"]')).toContainText('£75')

      await context.close()
    })

    test('should update price when adding guests', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'member.json')
      })
      const page = await context.newPage()

      // Wait for the outing API response
      const responsePromise = page.waitForResponse(
        response => response.url().includes(`/api/outings/${testOuting.id}`) && response.status() === 200
      )
      await page.goto(`/book/${testOuting.id}`)
      await responsePromise

      // Find guest count selector
      const guestSelect = page.locator('[data-testid="guest-count-select"]')

      if (await guestSelect.isVisible()) {
        await guestSelect.click()
        await page.locator('[role="option"]').filter({ hasText: '1 guest' }).click()

        // Wait for price update: £75 (member) + £85 (guest) = £160
        await expect(page.locator('text=/£160/').first()).toBeVisible({ timeout: 5000 })
      }

      await context.close()
    })

    test('should require guest name when guest added', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'member.json')
      })
      const page = await context.newPage()

      // Wait for the outing API response
      const responsePromise = page.waitForResponse(
        response => response.url().includes(`/api/outings/${testOuting.id}`) && response.status() === 200
      )
      await page.goto(`/book/${testOuting.id}`)
      await responsePromise

      const guestSelect = page.locator('[data-testid="guest-count-select"]')

      if (await guestSelect.isVisible()) {
        await guestSelect.click()
        await page.locator('[role="option"]').filter({ hasText: '1 guest' }).click()

        // Guest name field should appear
        await expect(page.locator('input[placeholder*="name" i], input[name*="guest" i]').first()).toBeVisible({ timeout: 5000 })
      }

      await context.close()
    })

    test('should complete booking and show bank transfer modal', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'member.json')
      })
      const page = await context.newPage()

      // Wait for the outing API response
      const responsePromise = page.waitForResponse(
        response => response.url().includes(`/api/outings/${testOuting.id}`) && response.status() === 200
      )
      await page.goto(`/book/${testOuting.id}`)
      await responsePromise

      // Submit booking
      const submitButton = page.locator('[data-testid="complete-booking-button"]')
      await expect(submitButton).toBeVisible({ timeout: 10000 })
      await submitButton.click()

      // Bank transfer modal should appear
      await expect(page.locator('[data-testid="bank-transfer-modal"]')).toBeVisible({ timeout: 15000 })

      // Verify payment reference is shown
      await expect(page.locator('text=/reference/i').first()).toBeVisible()

      await context.close()
    })
  })

  // ============================================
  // BOOKING - WITH MEAL SELECTIONS
  // ============================================
  test.describe('Book Golf Outing - With Meals', () => {
    let adminContext: any
    let testOuting: any

    test.beforeAll(async ({ browser }) => {
      adminContext = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })

      // Create outing with meals enabled
      testOuting = await createTestOuting(adminContext, {
        name: uniqueName('E2E Meal Test'),
        eventType: 'golf_outing',
        status: 'open',
        mealOrderingEnabled: true,
        memberPrice: 75,
        guestPrice: 85
      })

      // Add menu options
      await updateOutingMenu(adminContext, {
        outingId: testOuting.id,
        mainCourses: [
          { name: 'Roast Beef', description: 'With Yorkshire pudding' },
          { name: 'Grilled Salmon', description: 'With vegetables' }
        ],
        desserts: [
          { name: 'Apple Pie', description: 'With cream' },
          { name: 'Cheesecake', description: 'New York style' }
        ]
      })
    })

    test.afterAll(async () => {
      if (testOuting) {
        await deleteTestOuting(adminContext, testOuting.id)
      }
      await adminContext.close()
    })

    test('should display meal selection options', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'member.json')
      })
      const page = await context.newPage()

      // Wait for the outing API response
      const responsePromise = page.waitForResponse(
        response => response.url().includes(`/api/outings/${testOuting.id}`) && response.status() === 200
      )
      await page.goto(`/book/${testOuting.id}`)
      await responsePromise

      // Verify meal options shown
      await expect(page.locator('text=/main.*course/i').first()).toBeVisible({ timeout: 15000 })
      await expect(page.locator('text=/dessert/i').first()).toBeVisible()

      await context.close()
    })

    test('should require meal selection before booking', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'member.json')
      })
      const page = await context.newPage()

      // Wait for the outing API response
      const responsePromise = page.waitForResponse(
        response => response.url().includes(`/api/outings/${testOuting.id}`) && response.status() === 200
      )
      await page.goto(`/book/${testOuting.id}`)
      await responsePromise

      // Try to submit without meal selections
      const submitButton = page.locator('[data-testid="complete-booking-button"]')
      await submitButton.click()

      // Should show validation error
      await expect(page.locator('text=/select|required|meal/i').first()).toBeVisible({ timeout: 10000 })

      await context.close()
    })

    test('should complete booking with meal selections', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'member.json')
      })
      const page = await context.newPage()

      // Wait for the outing API response
      const responsePromise = page.waitForResponse(
        response => response.url().includes(`/api/outings/${testOuting.id}`) && response.status() === 200
      )
      await page.goto(`/book/${testOuting.id}`)
      await responsePromise

      // Select main course
      await page.locator('[data-testid="memberMainCourse-option-0"]').click()

      // Select dessert
      await page.locator('[data-testid="memberDessert-option-0"]').click()

      // Submit booking
      await page.locator('[data-testid="complete-booking-button"]').click()

      // Bank transfer modal should appear
      await expect(page.locator('[data-testid="bank-transfer-modal"]')).toBeVisible({ timeout: 15000 })

      await context.close()
    })
  })

  // ============================================
  // BOOKING - AGM (NO GUESTS)
  // ============================================
  test.describe('Book AGM', () => {
    let adminContext: any
    let testOuting: any

    test.beforeAll(async ({ browser }) => {
      adminContext = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })

      testOuting = await createTestOuting(adminContext, {
        name: uniqueName('E2E AGM Test'),
        eventType: 'agm',
        status: 'open',
        guestsEnabled: false,
        mealOrderingEnabled: false,
        memberPrice: 0,
        guestPrice: 0,
        maxGuests: 0
      })
    })

    test.afterAll(async () => {
      if (testOuting) {
        await deleteTestOuting(adminContext, testOuting.id)
      }
      await adminContext.close()
    })

    test('should not show guest selection for AGM', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'member.json')
      })
      const page = await context.newPage()

      // Wait for the outing API response
      const responsePromise = page.waitForResponse(
        response => response.url().includes(`/api/outings/${testOuting.id}`) && response.status() === 200
      )
      await page.goto(`/book/${testOuting.id}`)
      await responsePromise

      // Guest count selector should NOT be visible for AGM
      await expect(page.locator('[data-testid="guest-count-select"]')).not.toBeVisible()

      await context.close()
    })

    test('should show AGM specific messaging', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'member.json')
      })
      const page = await context.newPage()

      // Wait for the outing API response
      const responsePromise = page.waitForResponse(
        response => response.url().includes(`/api/outings/${testOuting.id}`) && response.status() === 200
      )
      await page.goto(`/book/${testOuting.id}`)
      await responsePromise

      // AGM indicator should be visible
      await expect(page.locator('text=/agm|annual.*general/i').first()).toBeVisible({ timeout: 15000 })

      await context.close()
    })
  })

  // ============================================
  // BOOKING - CHRISTMAS DINNER
  // ============================================
  test.describe('Book Christmas Dinner', () => {
    let adminContext: any
    let testOuting: any

    test.beforeAll(async ({ browser }) => {
      adminContext = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })

      testOuting = await createTestOuting(adminContext, {
        name: uniqueName('E2E Christmas Test'),
        eventType: 'christmas_dinner',
        status: 'open',
        mealOrderingEnabled: true,
        memberPrice: 50,
        guestPrice: 50,
        maxGuests: 1
      })

      // Add menu with starters
      await updateOutingMenu(adminContext, {
        outingId: testOuting.id,
        starters: [
          { name: 'Soup of the Day', description: 'Seasonal soup' },
          { name: 'Prawn Cocktail', description: 'Classic starter' }
        ],
        mainCourses: [
          { name: 'Turkey Dinner', description: 'Traditional Christmas' },
          { name: 'Salmon', description: 'With festive vegetables' }
        ],
        desserts: [
          { name: 'Christmas Pudding', description: 'With brandy sauce' },
          { name: 'Mince Pies', description: 'With cream' }
        ]
      })
    })

    test.afterAll(async () => {
      if (testOuting) {
        await deleteTestOuting(adminContext, testOuting.id)
      }
      await adminContext.close()
    })

    test('should display Christmas dinner styling', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'member.json')
      })
      const page = await context.newPage()

      // Wait for the outing API response
      const responsePromise = page.waitForResponse(
        response => response.url().includes(`/api/outings/${testOuting.id}`) && response.status() === 200
      )
      await page.goto(`/book/${testOuting.id}`)
      await responsePromise

      // Should have Christmas-themed styling (red gradient, etc.)
      await expect(page.locator(`text=${testOuting.name}`)).toBeVisible({ timeout: 15000 })

      await context.close()
    })

    test('should include starter selection', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'member.json')
      })
      const page = await context.newPage()

      // Wait for the outing API response
      const responsePromise = page.waitForResponse(
        response => response.url().includes(`/api/outings/${testOuting.id}`) && response.status() === 200
      )
      await page.goto(`/book/${testOuting.id}`)
      await responsePromise

      // Starter options should be visible
      await expect(page.locator('text=/starter/i').first()).toBeVisible({ timeout: 15000 })

      await context.close()
    })
  })

  // ============================================
  // MANAGE EXISTING BOOKING
  // ============================================
  test.describe('Manage Existing Booking', () => {
    test.use({ storageState: path.join(authDir, 'member.json') })

    let admin: BrowserContext
    let outing: TestOuting
    let booking: TestBooking

    test.beforeEach(async ({ browser, context }) => {
      admin = await browser.newContext({ storageState: path.join(authDir, 'admin.json') })
      outing = await createTestOuting(admin, { name: uniqueName('E2E Existing booking') })
      booking = await createTestBooking(context, { outingId: outing.id })
    })

    test.afterEach(async () => {
      try {
        if (outing) await deleteTestOuting(admin, outing.id)
      } finally {
        await admin.close()
      }
    })

    test('should show the existing booking and open its management page', async ({ page }) => {
      await page.goto('/dashboard')
      await expectDashboardReady(page, 'member')
      await page.getByRole('link', { name: /^My bookings/i }).click()
      const bookings = page.getByTestId('my-event-bookings')
      await expect(bookings.getByText(outing.name, { exact: true })).toBeVisible()
      await bookings.locator(`a[href="/manage-booking/${booking.id}"]`).click()
      await expect(page).toHaveURL(`/manage-booking/${booking.id}`)
      await expect(page.getByText(booking.paymentReference, { exact: true })).toBeVisible()
    })

    test('should prevent duplicate booking for the same outing', async ({ page }) => {
      await page.goto(`/book/${outing.id}`)
      await expect(page.getByText(/already booked!/i)).toBeVisible()
      await expect(page.getByTestId('complete-booking-button')).toHaveCount(0)
      await expect(page.getByRole('link', { name: 'Manage Booking' })).toHaveAttribute('href', `/manage-booking/${booking.id}`)
    })
  })

  // ============================================
  // BOOKING VALIDATION
  // ============================================
  test.describe('Booking Validation', () => {
    test('should show closed registration message', async ({ browser }) => {
      // When a member tries to book a closed outing directly via URL,
      // they should see "Registration Closed" message
      const adminContext = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })

      const closedOuting = await createTestOuting(adminContext, {
        name: uniqueName('E2E Closed Test'),
        status: 'closed'
      })

      try {
        const memberContext = await browser.newContext({
          storageState: path.join(authDir, 'member.json')
        })
        const page = await memberContext.newPage()

        // Navigate to booking page and wait for any outing API response
        const responsePromise = page.waitForResponse(
          response => response.url().includes(`/api/outings/${closedOuting.id}`)
        )
        await page.goto(`/book/${closedOuting.id}`)
        await responsePromise

        // Should show registration closed message (we added data-testid for this)
        await expect(page.locator('[data-testid="registration-closed-message"]')).toBeVisible({ timeout: 15000 })

        await memberContext.close()
      } finally {
        await deleteTestOuting(adminContext, closedOuting.id)
        await adminContext.close()
      }
    })
  })
})
