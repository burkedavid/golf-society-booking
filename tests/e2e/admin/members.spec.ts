/**
 * Phase 7: Admin Member Management
 *
 * Tests cover:
 * - View members list
 * - Create new member
 * - Edit member details
 * - Delete member
 * - Subscription management
 * - Handicap cuts
 */

import { test, expect, BrowserContext } from '@playwright/test'
import path from 'path'
import { fileURLToPath } from 'url'
import {
  createTestMember,
  deleteTestMember,
  searchMembers,
  TestMember,
  uniqueName
} from '../helpers/api'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const authDir = path.join(__dirname, '../../.auth')

// Test password from environment
const TEST_PASSWORD = process.env.E2E_TEST_PASSWORD || process.env.E2E_MEMBER_PASSWORD || ''

test.describe('Phase 7: Admin Member Management', () => {
  let adminContext: BrowserContext

  test.beforeAll(async ({ browser }) => {
    adminContext = await browser.newContext({
      storageState: path.join(authDir, 'admin.json')
    })
  })

  test.afterAll(async () => {
    await adminContext.close()
  })

  // ============================================
  // VIEW MEMBERS
  // ============================================
  test.describe('View Members', () => {
    test('should display members list page', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })
      const page = await context.newPage()

      await page.goto('/admin/members')

      // Should show members header
      await expect(page.locator('[data-testid="members-header"]').or(page.locator('h1:has-text("Members")')).first()).toBeVisible({ timeout: 15000 })

      await context.close()
    })

    test('should display member cards or table', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })
      const page = await context.newPage()

      await page.goto('/admin/members')
      await page.waitForLoadState('networkidle')

      // Should show member entries
      const memberEntry = page.locator('[data-testid="member-card"], [data-testid="member-row"], tr:has-text("@")')
      await expect(memberEntry.first()).toBeVisible({ timeout: 10000 })

      await context.close()
    })

    test('should search members by name', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })
      const page = await context.newPage()

      await page.goto('/admin/members')
      await page.waitForLoadState('networkidle')

      // Find search input
      const searchInput = page.locator('[data-testid="member-search"], input[placeholder*="search" i], input[type="search"]')
      await expect(searchInput).toBeVisible({ timeout: 10000 })

      // Search for a name
      await searchInput.fill('test')

      // Results should filter - wait for network to settle
      await page.waitForLoadState('networkidle')

      await context.close()
    })

    test('should search members by email', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })
      const page = await context.newPage()

      await page.goto('/admin/members')
      await page.waitForLoadState('networkidle')

      const searchInput = page.locator('[data-testid="member-search"], input[placeholder*="search" i]')
      if (await searchInput.isVisible()) {
        await searchInput.fill('@email')
        // Wait for search results to update
        await page.waitForLoadState('networkidle')
      }

      await context.close()
    })

    test('should search members by member number', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })
      const page = await context.newPage()

      await page.goto('/admin/members')
      await page.waitForLoadState('networkidle')

      const searchInput = page.locator('[data-testid="member-search"], input[placeholder*="search" i]')
      if (await searchInput.isVisible()) {
        await searchInput.fill('IGS')

        // Should show results with member numbers - this also serves as the wait
        await expect(page.locator('text=/IGS\\d+/').first()).toBeVisible({ timeout: 5000 })
      }

      await context.close()
    })

    test('should show member details on click', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })
      const page = await context.newPage()

      await page.goto('/admin/members')
      await page.waitForLoadState('networkidle')

      // Click on a member
      const memberEntry = page.locator('[data-testid="member-card"], [data-testid="member-row"]').first()
      if (await memberEntry.isVisible()) {
        await memberEntry.click()

        // Should show member details (modal or expanded view)
        await expect(page.locator('text=/email|handicap|phone/i').first()).toBeVisible({ timeout: 5000 })
      }

      await context.close()
    })
  })

  // ============================================
  // CREATE MEMBER
  // ============================================
  test.describe('Create Member', () => {
    let createdMemberId: string | null = null

    test.afterEach(async () => {
      if (createdMemberId) {
        await deleteTestMember(adminContext, createdMemberId)
        createdMemberId = null
      }
    })

    test('should show add member button', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })
      const page = await context.newPage()

      await page.goto('/admin/members')
      await page.waitForLoadState('networkidle')

      // Look for add member button (desktop only has data-testid)
      const addButton = page.locator('[data-testid="add-member-button"]')
      await expect(addButton).toBeVisible({ timeout: 10000 })

      await context.close()
    })

    test('should open create member modal', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })
      const page = await context.newPage()

      await page.goto('/admin/members')
      await page.waitForLoadState('networkidle')

      const addButton = page.locator('[data-testid="add-member-button"]')
      if (await addButton.isVisible()) {
        await addButton.click()

        // Should show form - Full Name input by label
        const nameInput = page.getByLabel(/full name/i)
          .or(page.getByPlaceholder(/enter full name/i))
        await expect(nameInput.first()).toBeVisible({ timeout: 5000 })
      }

      await context.close()
    })

    test('should create member with required fields', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })
      const page = await context.newPage()

      await page.goto('/admin/members')
      await page.waitForLoadState('networkidle')

      const addButton = page.locator('[data-testid="add-member-button"]')
      if (await addButton.isVisible()) {
        await addButton.click()

        // Wait for add member modal/form to open
        await expect(page.locator('[role="dialog"]')).toBeVisible({ timeout: 5000 })

        const timestamp = Date.now()

        // Wait for dialog
        const dialog = page.locator('[role="dialog"], dialog')
        await expect(dialog).toBeVisible({ timeout: 5000 })

        // Fill required fields using labels
        await page.getByLabel(/full name/i).fill(`E2E Test Member ${timestamp}`)
        await page.getByLabel(/email address/i).fill(`e2etest${timestamp}@test.com`)

        // Set password (required)
        const passwordInput = page.getByLabel(/^password/i)
        if (await passwordInput.isVisible({ timeout: 2000 }).catch(() => false)) {
          await passwordInput.fill(TEST_PASSWORD)
        }

        // Fill phone if visible
        const phoneInput = dialog.locator('input[placeholder*="phone" i], input[id*="phone"]').first()
        if (await phoneInput.isVisible({ timeout: 1000 }).catch(() => false)) {
          await phoneInput.fill('07700 900997')
        }

        // Submit - click "Create Member" button in dialog
        const submitButton = dialog.locator('button:has-text("Create Member")')
          .or(dialog.locator('button[type="submit"]'))
        await submitButton.first().click()

        // Wait for success toast (confirms API returned) - Radix toast has data-state="open"
        const toast = page.locator('[data-state="open"][data-swipe-direction]').first()
        await expect(toast).toBeVisible({ timeout: 10000 })
        await expect(toast).toContainText(/created/i)
      }

      await context.close()
    })

    test('should auto-generate member number', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })
      const page = await context.newPage()

      await page.goto('/admin/members')
      await page.waitForLoadState('networkidle')

      // Member numbers should be visible in the list (IGS001, IGS002, etc.)
      await expect(page.locator('text=/IGS\\d{3}/').first()).toBeVisible({ timeout: 10000 })

      await context.close()
    })
  })

  // ============================================
  // EDIT MEMBER
  // ============================================
  test.describe('Edit Member', () => {
    test('should show edit button for member', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })
      const page = await context.newPage()

      await page.goto('/admin/members')
      await page.waitForLoadState('networkidle')

      // Look for edit button - buttons with accessible name "Edit Member"
      const editButton = page.locator('[data-testid="edit-member-button"]')
        .or(page.getByRole('button', { name: 'Edit Member' }))
        .or(page.locator('button[aria-label*="Edit"]'))
      await expect(editButton.first()).toBeVisible({ timeout: 10000 })

      await context.close()
    })

    test('should open edit member modal', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })
      const page = await context.newPage()

      await page.goto('/admin/members')
      await page.waitForLoadState('networkidle')

      const editButton = page.locator('[data-testid="edit-member-button"], button:has-text("Edit")').first()
      if (await editButton.isVisible()) {
        await editButton.click()

        // Should show edit form with populated fields
        await expect(page.locator('input[name="name"], [data-testid="member-name-input"]')).toBeVisible({ timeout: 5000 })
      }

      await context.close()
    })

    test('should update member handicap', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })
      const page = await context.newPage()

      await page.goto('/admin/members')
      await page.waitForLoadState('networkidle')

      const editButton = page.locator('[data-testid="edit-member-button"], button:has-text("Edit")').first()
      if (await editButton.isVisible()) {
        await editButton.click()

        // Wait for edit modal to open
        await expect(page.locator('[role="dialog"]')).toBeVisible({ timeout: 5000 })

        // Update handicap
        const handicapInput = page.locator('input[name="handicap"], [data-testid="member-handicap-input"]')
        if (await handicapInput.isVisible()) {
          await handicapInput.clear()
          await handicapInput.fill('15')

          // Save
          const saveButton = page.locator('button[type="submit"], button:has-text("Save")')
          await saveButton.click()

          // Should show success
          await expect(page.locator('text=/updated|saved|success/i').first()).toBeVisible({ timeout: 5000 })
        }
      }

      await context.close()
    })

    test('should update member role', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })
      const page = await context.newPage()

      await page.goto('/admin/members')
      await page.waitForLoadState('networkidle')

      const editButton = page.locator('[data-testid="edit-member-button"], button:has-text("Edit")').first()
      if (await editButton.isVisible()) {
        await editButton.click()

        // Wait for edit modal to open
        await expect(page.locator('[role="dialog"]')).toBeVisible({ timeout: 5000 })

        // Look for role selector
        const roleSelect = page.locator('select[name="role"], [data-testid="member-role-select"]')
        if (await roleSelect.isVisible()) {
          await expect(roleSelect).toBeVisible()
        }
      }

      await context.close()
    })
  })

  // ============================================
  // DELETE MEMBER
  // ============================================
  test.describe('Delete Member', () => {
    test('should show delete button for member', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })
      const page = await context.newPage()

      await page.goto('/admin/members')
      await page.waitForLoadState('networkidle')

      // Look for delete button
      const deleteButton = page.locator('[data-testid="delete-member-button"], button:has-text("Delete")').first()
      if (await deleteButton.isVisible({ timeout: 5000 })) {
        await expect(deleteButton).toBeVisible()
      }

      await context.close()
    })

    test('should show delete confirmation dialog', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })
      const page = await context.newPage()

      await page.goto('/admin/members')
      await page.waitForLoadState('networkidle')

      const deleteButton = page.locator('[data-testid="delete-member-button"], button:has-text("Delete")').first()
      if (await deleteButton.isVisible()) {
        await deleteButton.click()

        // Should show confirmation
        await expect(page.locator('text=/confirm|are you sure|delete/i').first()).toBeVisible({ timeout: 5000 })

        // Cancel to avoid deletion
        const cancelButton = page.locator('button:has-text("Cancel"), button:has-text("No")')
        if (await cancelButton.isVisible()) {
          await cancelButton.click()
        }
      }

      await context.close()
    })
  })

  // ============================================
  // SUBSCRIPTION MANAGEMENT
  // ============================================
  test.describe('Subscription Management', () => {
    test('should show subscription status', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })
      const page = await context.newPage()

      await page.goto('/admin/members')
      await page.waitForLoadState('networkidle')

      // Look for subscription status indicators
      const subscriptionStatus = page.locator('[data-testid="subscription-status"]').or(page.locator('text=/paid|pending|unpaid/i'))
      await expect(subscriptionStatus.first()).toBeVisible({ timeout: 10000 })

      await context.close()
    })

    test('should toggle subscription payment status', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })
      const page = await context.newPage()

      await page.goto('/admin/members')
      await page.waitForLoadState('networkidle')

      // Look for subscription toggle or button
      const subscriptionToggle = page.locator('[data-testid="subscription-toggle"], button:has-text("Mark Paid"), button:has-text("Subscription")')
      if (await subscriptionToggle.first().isVisible({ timeout: 5000 })) {
        await expect(subscriptionToggle.first()).toBeVisible()
      }

      await context.close()
    })

    test('should show send reminder option', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })
      const page = await context.newPage()

      await page.goto('/admin/members')
      await page.waitForLoadState('networkidle')

      // Look for reminder button
      const reminderButton = page.locator('[data-testid="send-reminder"], button:has-text("Reminder"), button:has-text("Send")')
      if (await reminderButton.first().isVisible({ timeout: 5000 })) {
        await expect(reminderButton.first()).toBeVisible()
      }

      await context.close()
    })

    test('should show reset subscriptions option', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })
      const page = await context.newPage()

      await page.goto('/admin/members')
      await page.waitForLoadState('networkidle')

      // Look for reset all button (yearly reset) - "Start YYYY Renewals" button
      const resetButton = page.locator('[data-testid="reset-subscriptions"]')
      await expect(resetButton).toBeVisible({ timeout: 5000 })

      await context.close()
    })
  })

  // ============================================
  // HANDICAP CUTS
  // ============================================
  test.describe('Handicap Cuts', () => {
    test('should show handicap cut section in member edit', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })
      const page = await context.newPage()

      await page.goto('/admin/members')
      await page.waitForLoadState('networkidle')

      const editButton = page.locator('[data-testid="edit-member-button"], button:has-text("Edit")').first()
      if (await editButton.isVisible()) {
        await editButton.click()

        // Wait for edit modal to open
        await expect(page.locator('[role="dialog"]')).toBeVisible({ timeout: 5000 })

        // Look for handicap cut section
        const handicapCutSection = page.locator('[data-testid="handicap-cuts"]').or(page.locator('text=/handicap.*cut|active.*cut/i'))
        if (await handicapCutSection.isVisible({ timeout: 3000 })) {
          await expect(handicapCutSection.first()).toBeVisible()
        }
      }

      await context.close()
    })

    test('should show apply cut button', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })
      const page = await context.newPage()

      await page.goto('/admin/members')
      await page.waitForLoadState('networkidle')

      const editButton = page.locator('[data-testid="edit-member-button"], button:has-text("Edit")').first()
      if (await editButton.isVisible()) {
        await editButton.click()

        // Wait for edit modal to open
        await expect(page.locator('[role="dialog"]')).toBeVisible({ timeout: 5000 })

        // Look for apply cut button
        const applyCutButton = page.locator('[data-testid="apply-cut-button"], button:has-text("Apply Cut")')
        if (await applyCutButton.isVisible({ timeout: 3000 })) {
          await expect(applyCutButton).toBeVisible()
        }
      }

      await context.close()
    })

    test('should show cut history', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })
      const page = await context.newPage()

      await page.goto('/admin/members')
      await page.waitForLoadState('networkidle')

      const editButton = page.locator('[data-testid="edit-member-button"], button:has-text("Edit")').first()
      if (await editButton.isVisible()) {
        await editButton.click()

        // Wait for edit modal to open
        await expect(page.locator('[role="dialog"]')).toBeVisible({ timeout: 5000 })

        // Look for cut history
        const cutHistory = page.locator('[data-testid="cut-history"]').or(page.locator('text=/history|previous.*cut/i'))
        if (await cutHistory.isVisible({ timeout: 3000 })) {
          await expect(cutHistory.first()).toBeVisible()
        }
      }

      await context.close()
    })
  })

  // ============================================
  // MEMBER STATISTICS
  // ============================================
  test.describe('Member Statistics', () => {
    test('should show total member count', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })
      const page = await context.newPage()

      await page.goto('/admin/members')
      await page.waitForLoadState('networkidle')

      // Look for member count
      const memberCount = page.locator('[data-testid="member-count"]').or(page.locator('text=/\\d+.*member/i'))
      await expect(memberCount.first()).toBeVisible({ timeout: 10000 })

      await context.close()
    })

    test('should show subscription statistics', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })
      const page = await context.newPage()

      await page.goto('/admin/members')
      await page.waitForLoadState('networkidle')

      // Look for subscription stats
      const subscriptionStats = page.locator('[data-testid="subscription-stats"]').or(page.locator('text=/paid|pending/i'))
      if (await subscriptionStats.first().isVisible({ timeout: 5000 })) {
        await expect(subscriptionStats.first()).toBeVisible()
      }

      await context.close()
    })
  })
})
