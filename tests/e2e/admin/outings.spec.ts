/**
 * Phase 3: Admin Outing Management
 *
 * Tests cover:
 * - Create outings (golf, AGM, Christmas dinner)
 * - Edit outing details
 * - Delete outings
 * - Menu management
 * - Course setup
 */

import { test, expect } from '@playwright/test'
import { expectDashboardReady } from '../helpers/wait-utils'
import path from 'path'
import { fileURLToPath } from 'url'
import {
  createTestOuting,
  deleteTestOuting,
  uniqueName
} from '../helpers/api'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const authDir = path.join(__dirname, '../../.auth')

test.describe('Phase 3: Admin Outing Management', () => {

  // ============================================
  // CREATE OUTING - GOLF
  // ============================================
  test.describe('Create Golf Outing', () => {
    let createdOutingId: string | null = null

    test.afterEach(async ({ browser }) => {
      // Cleanup created outing
      if (createdOutingId) {
        const context = await browser.newContext({
          storageState: path.join(authDir, 'admin.json')
        })
        await deleteTestOuting(context, createdOutingId)
        await context.close()
        createdOutingId = null
      }
    })

    test('should navigate to create outing page', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })
      const page = await context.newPage()

      await page.goto('/admin/dashboard')
      await expectDashboardReady(page, 'admin')

      // Click create outing link
      await page.getByTestId('create-outing-link').filter({ visible: true }).click()

      // Wait for URL to change (Next.js client-side navigation)
      await expect(page).toHaveURL(/\/admin\/outings\/create/, { timeout: 15000 })

      await context.close()
    })

    test('should display outing creation form', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })
      const page = await context.newPage()

      await page.goto('/admin/outings/create')
      await expect(page.getByTestId('admin-bottom-nav')).toBeAttached()
      await expect(page.locator('input#name')).toHaveCount(1)

      // Verify form fields
      await expect(page.locator('input#name')).toBeVisible({ timeout: 15000 })
      await expect(page.locator('input#venue')).toBeVisible()
      await expect(page.locator('input#capacity')).toBeVisible()
      await expect(page.locator('input#memberPrice')).toBeVisible()
      await expect(page.locator('button[type="submit"]')).toBeVisible()

      await context.close()
    })

    test('should validate required fields', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })
      const page = await context.newPage()

      await page.goto('/admin/outings/create')
      await page.waitForLoadState('networkidle')

      // Try to submit empty form
      await page.click('button[type="submit"]')

      // Should show validation errors
      await expect(page.locator(':invalid').first()).toBeVisible({ timeout: 5000 })

      await context.close()
    })

    test('should create golf outing successfully', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })
      const page = await context.newPage()

      const outingName = uniqueName('E2E Create Test')
      const futureDate = new Date()
      futureDate.setDate(futureDate.getDate() + 30)

      await page.goto('/admin/outings/create')
      await page.waitForLoadState('networkidle')

      // Fill in form
      await page.fill('input#name', outingName)
      await page.fill('textarea#description', 'Test outing created by E2E test')
      await page.fill('input#venue', 'Test Golf Club')
      await page.fill('input#capacity', '40')
      await page.fill('input#date', futureDate.toISOString().split('T')[0])
      await page.fill('input#time', '09:00')
      await page.fill('input#memberPrice', '75')
      await page.fill('input#guestPrice', '85')

      // Submit form
      await page.click('button[type="submit"]')

      // Should redirect to dashboard (may include query params)
      await page.waitForURL(/\/admin\/dashboard/, { timeout: 30000 })

      // Verify outing appears on dashboard
      await expect(page.getByRole('heading', { name: outingName, exact: true })).toBeVisible({ timeout: 15000 })

      // Get the outing ID for cleanup
      const response = await page.request.get('/api/admin/outings')
      const outings = await response.json()
      const createdOuting = outings.find((o: any) => o.name === outingName)
      if (createdOuting) {
        createdOutingId = createdOuting.id
      }

      await context.close()
    })

    test('should create outing as draft', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })
      const page = await context.newPage()

      const outingName = uniqueName('E2E Draft Test')
      const futureDate = new Date()
      futureDate.setDate(futureDate.getDate() + 60)

      await page.goto('/admin/outings/create')
      await page.waitForLoadState('networkidle')

      // Select Draft status
      await page.click('button[role="combobox"]:has-text("Open"), button[role="combobox"]:has-text("Draft")')
      await page.click('[role="option"]:has-text("Draft")')

      // Fill minimal fields for draft (venue is still required)
      await page.fill('input#name', outingName)
      await page.fill('input#venue', 'TBC Golf Club')
      await page.fill('input#capacity', '40')
      await page.fill('input#date', futureDate.toISOString().split('T')[0])

      // Submit form
      await page.click('button[type="submit"]')

      // Should redirect to dashboard (may include query params)
      await page.waitForURL(/\/admin\/dashboard/, { timeout: 30000 })

      // Get the outing ID for cleanup
      const response = await page.request.get('/api/admin/outings')
      const outings = await response.json()
      const createdOuting = outings.find((o: any) => o.name === outingName)
      if (createdOuting) {
        createdOutingId = createdOuting.id
      }

      await context.close()
    })
  })

  // ============================================
  // CREATE OUTING - AGM
  // ============================================
  test.describe('Create AGM', () => {
    test('should create AGM event type', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })
      const page = await context.newPage()

      const outingName = uniqueName('E2E AGM Create')
      const futureDate = new Date()
      futureDate.setDate(futureDate.getDate() + 45)

      await page.goto('/admin/outings/create')
      await page.waitForLoadState('networkidle')

      // Select AGM event type
      const eventTypeSelect = page.locator('button[role="combobox"]').filter({ hasText: /golf.*outing|event.*type/i })
      if (await eventTypeSelect.isVisible()) {
        await eventTypeSelect.click()
        await page.click('[role="option"]:has-text("AGM")')
      }

      // Fill form
      await page.fill('input#name', outingName)
      await page.fill('input#venue', 'Members Bar')
      await page.fill('input#capacity', '50')
      await page.fill('input#date', futureDate.toISOString().split('T')[0])

      // AGM typically has no price
      await page.fill('input#memberPrice', '0')

      await page.click('button[type="submit"]')
      await page.waitForURL(/\/admin\/dashboard/, { timeout: 30000 })

      // Cleanup via API
      const response = await page.request.get('/api/admin/outings')
      const outings = await response.json()
      const createdOuting = outings.find((o: any) => o.name === outingName)
      if (createdOuting) {
        await deleteTestOuting(context, createdOuting.id)
      }

      await context.close()
    })
  })

  // ============================================
  // EDIT OUTING
  // ============================================
  test.describe('Edit Outing', () => {
    let adminContext: any
    let testOuting: any

    test.beforeAll(async ({ browser }) => {
      adminContext = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })

      testOuting = await createTestOuting(adminContext, {
        name: uniqueName('E2E Edit Test'),
        status: 'open'
      })
    })

    test.afterAll(async () => {
      if (testOuting) {
        await deleteTestOuting(adminContext, testOuting.id)
      }
      await adminContext.close()
    })

    test('should navigate to outing management page', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })
      const page = await context.newPage()

      await page.goto(`/admin/bookings/${testOuting.id}`)

      // Verify management page loads
      await expect(page.getByText(testOuting.name, { exact: true }).filter({ visible: true })).toBeVisible({ timeout: 15000 })
      await expect(page.locator('text=/manage.*bookings/i').first()).toBeVisible()

      await context.close()
    })

    test('should open edit modal', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })
      const page = await context.newPage()

      await page.goto(`/admin/bookings/${testOuting.id}`)
      await page.waitForLoadState('networkidle')

      // Click edit button
      await page.getByText('Outing tools', { exact: true }).click()
      const editButton = page.locator('[data-testid="edit-outing-button"]')
      await editButton.click()

      // Modal should open with form
      await expect(page.locator('[role="dialog"]')).toBeVisible({ timeout: 10000 })

      await context.close()
    })

    test('should update outing name', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })
      const page = await context.newPage()

      await page.goto(`/admin/bookings/${testOuting.id}`)
      await page.waitForLoadState('networkidle')

      await page.getByText('Outing tools', { exact: true }).click()
      const editButton = page.locator('[data-testid="edit-outing-button"]')
      await editButton.click()

      await expect(page.locator('[role="dialog"]')).toBeVisible({ timeout: 10000 })

      // Update name
      const newName = uniqueName('Updated Name')
      await page.fill('[role="dialog"] input#name, [role="dialog"] input[name="name"]', newName)

      // Save changes
      await page.click('[data-testid="save-outing-button"]')

      // Modal should close and page should update
      await expect(page.locator('[role="dialog"]')).not.toBeVisible({ timeout: 10000 })

      // Update testOuting name for later tests
      testOuting.name = newName

      await context.close()
    })

    test('should change outing status', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })
      const page = await context.newPage()

      await page.goto(`/admin/bookings/${testOuting.id}`)
      await page.waitForLoadState('networkidle')

      await page.getByText('Outing tools', { exact: true }).click()
      const editButton = page.locator('[data-testid="edit-outing-button"]')
      await editButton.click()

      await expect(page.locator('[role="dialog"]')).toBeVisible({ timeout: 10000 })

      // Change status to closed
      const statusSelect = page.locator('[role="dialog"] button[role="combobox"]').filter({ hasText: /open|closed|draft/i })
      if (await statusSelect.isVisible()) {
        await statusSelect.click()
        await page.click('[role="option"]:has-text("Closed")')
      }

      await page.click('[data-testid="save-outing-button"]')
      await expect(page.locator('[role="dialog"]')).not.toBeVisible({ timeout: 10000 })

      await context.close()
    })
  })

  // ============================================
  // DELETE OUTING
  // ============================================
  test.describe('Delete Outing', () => {
    test('should show delete confirmation', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })

      // Create outing to delete
      const testOuting = await createTestOuting(context, {
        name: uniqueName('E2E Delete Test')
      })

      const page = await context.newPage()

      await page.goto(`/admin/bookings/${testOuting.id}`)
      await page.waitForLoadState('networkidle')

      // Click delete button
      await page.getByText('Outing tools', { exact: true }).click()
      const deleteButton = page.locator('[data-testid="delete-outing-button"]')
      await deleteButton.click()

      // Confirmation dialog should appear
      await expect(page.locator('text=/are you sure|confirm|cannot.*undo/i').first()).toBeVisible({ timeout: 10000 })

      // Cancel to not actually delete
      await page.click('button:has-text("Cancel")')

      // Cleanup
      await deleteTestOuting(context, testOuting.id)
      await context.close()
    })

    test('should delete outing and redirect to dashboard', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })

      const testOuting = await createTestOuting(context, {
        name: uniqueName('E2E Delete Confirm Test')
      })

      const page = await context.newPage()

      await page.goto(`/admin/bookings/${testOuting.id}`)
      await page.waitForLoadState('networkidle')

      await page.getByText('Outing tools', { exact: true }).click()
      await page.click('[data-testid="delete-outing-button"]')

      // Wait for confirm dialog to appear
      const confirmButton = page.locator('[data-testid="confirm-delete-button"]')
      await expect(confirmButton).toBeVisible({ timeout: 5000 })

      // Click confirm and wait for redirect
      await Promise.all([
        page.waitForURL(/\/admin\/dashboard/, { timeout: 15000 }),
        confirmButton.click()
      ])

      // Outing should not appear on dashboard
      await expect(page.locator(`text=${testOuting.name}`)).not.toBeVisible()

      await context.close()
    })
  })

  // ============================================
  // MENU MANAGEMENT
  // ============================================
  test.describe('Menu Management', () => {
    let adminContext: any
    let testOuting: any

    test.beforeAll(async ({ browser }) => {
      adminContext = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })

      testOuting = await createTestOuting(adminContext, {
        name: uniqueName('E2E Menu Test'),
        mealOrderingEnabled: true
      })
    })

    test.afterAll(async () => {
      if (testOuting) {
        await deleteTestOuting(adminContext, testOuting.id)
      }
      await adminContext.close()
    })

    test('should open menu management modal', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })
      const page = await context.newPage()

      await page.goto(`/admin/bookings/${testOuting.id}`)
      await page.waitForLoadState('networkidle')

      // Click menu management button (specifically "Manage Menu", not nav "Menu")
      await page.getByText('Outing tools', { exact: true }).click()
      const menuButton = page.locator('[data-testid="manage-menu-button"]')
      await menuButton.click()

      // Modal should open
      await expect(page.locator('[role="dialog"]')).toBeVisible({ timeout: 10000 })
      await expect(page.locator('text=/menu|main.*course|dessert/i').first()).toBeVisible()

      await context.close()
    })

    test('should add menu items using quick add', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })
      const page = await context.newPage()

      await page.goto(`/admin/bookings/${testOuting.id}`)
      await page.waitForLoadState('networkidle')

      await page.getByText('Outing tools', { exact: true }).click()
      const menuButton = page.locator('[data-testid="manage-menu-button"]')
      await menuButton.click()

      await expect(page.locator('[role="dialog"]')).toBeVisible({ timeout: 10000 })

      // Look for quick add section
      const quickAddSection = page.locator('text=/quick.*add|common/i')
      if (await quickAddSection.isVisible()) {
        // Click on a quick add option
        const quickAddButton = page.locator('[role="dialog"] button').filter({ hasText: /chicken|beef|salmon/i }).first()
        if (await quickAddButton.isVisible()) {
          await quickAddButton.click()
        }
      }

      await context.close()
    })
  })

  // ============================================
  // COURSE SETUP (Golf Outings)
  // ============================================
  test.describe('Course Setup', () => {
    let adminContext: any
    let testOuting: any

    test.beforeAll(async ({ browser }) => {
      adminContext = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })

      testOuting = await createTestOuting(adminContext, {
        name: uniqueName('E2E Course Test'),
        eventType: 'golf_outing'
      })
    })

    test.afterAll(async () => {
      if (testOuting) {
        await deleteTestOuting(adminContext, testOuting.id)
      }
      await adminContext.close()
    })

    test('should show course setup option for golf outings', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })
      const page = await context.newPage()

      await page.goto(`/admin/bookings/${testOuting.id}`)
      await page.waitForLoadState('networkidle')

      // Course setup should be accessible for golf outings
      // This might be in a settings/scores tab
      const scoresTab = page.locator('[data-testid="scores-tab"]')
      if (await scoresTab.isVisible()) {
        await scoresTab.click()

        // Look for course setup
        await expect(page.locator('text=/course|tee|setup/i').first()).toBeVisible({ timeout: 10000 })
      }

      await context.close()
    })
  })
})
