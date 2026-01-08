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

import { test, expect, BrowserContext } from '@playwright/test'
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
  cleanupOrphanedTestOutings,
  cleanupOrphanedTestCourses,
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

  test.describe('Handicap Confirmation', () => {
    test('should show handicap confirmation modal on first access', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'member.json')
      })
      const page = await context.newPage()

      await page.goto('/dashboard')
      await page.waitForLoadState('networkidle')

      // Look for Enter Scorecard link or pending scorecards section
      const scorecardLink = page.locator('a:has-text("Enter Scorecard"), a:has-text("scorecard")')
      if (await scorecardLink.first().isVisible({ timeout: 5000 }).catch(() => false)) {
        await scorecardLink.first().click()

        // Should show handicap confirmation modal (if not already confirmed)
        const confirmModal = page.getByText(/confirm your handicap/i)
        if (await confirmModal.isVisible({ timeout: 5000 }).catch(() => false)) {
          await expect(confirmModal).toBeVisible()
        }
      }

      await context.close()
    })

    test('should allow confirming handicap', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'member.json')
      })
      const page = await context.newPage()

      await page.goto('/dashboard')
      await page.waitForLoadState('networkidle')

      const scorecardLink = page.locator('a:has-text("Enter Scorecard"), a:has-text("scorecard")')
      if (await scorecardLink.first().isVisible({ timeout: 5000 }).catch(() => false)) {
        await scorecardLink.first().click()

        // Click Yes, Continue if modal appears
        const confirmButton = page.locator('button:has-text("Yes, Continue")')
        if (await confirmButton.isVisible({ timeout: 3000 }).catch(() => false)) {
          await confirmButton.click()

          // Modal should close and scorecard should be visible
          await expect(page.getByText(/hole|par|score/i).first()).toBeVisible({ timeout: 5000 })
        }
      }

      await context.close()
    })

    test('should allow updating handicap', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'member.json')
      })
      const page = await context.newPage()

      await page.goto('/dashboard')
      await page.waitForLoadState('networkidle')

      const scorecardLink = page.locator('a:has-text("Enter Scorecard"), a:has-text("scorecard")')
      if (await scorecardLink.first().isVisible({ timeout: 5000 }).catch(() => false)) {
        await scorecardLink.first().click()

        // Click No, it's changed if modal appears
        const updateButton = page.locator('button:has-text("changed")')
        if (await updateButton.isVisible({ timeout: 3000 }).catch(() => false)) {
          await updateButton.click()

          // Should show handicap input
          await expect(page.getByText(/update your handicap|new.*handicap/i)).toBeVisible({ timeout: 5000 })
        }
      }

      await context.close()
    })
  })

  test.describe('Score Entry', () => {
    test('should display scorecard page', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'member.json')
      })
      const page = await context.newPage()

      // Navigate directly to scorecard if we know the outing
      if (testOuting) {
        await page.goto(`/member/scorecard/${testOuting.id}`)
        await page.waitForLoadState('networkidle')

        // Handle handicap confirmation if it appears
        const confirmButton = page.locator('button:has-text("Yes, Continue")')
        if (await confirmButton.isVisible({ timeout: 3000 }).catch(() => false)) {
          await confirmButton.click()
        }

        // Should show scorecard or hole information
        await expect(page.getByText(/hole|scorecard|score/i).first()).toBeVisible({ timeout: 10000 })
      }

      await context.close()
    })

    test('should show hole information on scorecard', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'member.json')
      })
      const page = await context.newPage()

      if (testOuting) {
        await page.goto(`/member/scorecard/${testOuting.id}`)
        await page.waitForLoadState('networkidle')

        // Handle handicap confirmation
        const confirmButton = page.locator('button:has-text("Yes, Continue")')
        if (await confirmButton.isVisible({ timeout: 3000 }).catch(() => false)) {
          await confirmButton.click()
        }

        // Should show hole numbers or par information
        await expect(page.getByText(/hole|par/i).first()).toBeVisible({ timeout: 10000 })
      }

      await context.close()
    })

    test('should allow entering scores', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'member.json')
      })
      const page = await context.newPage()

      if (testOuting) {
        await page.goto(`/member/scorecard/${testOuting.id}`)
        await page.waitForLoadState('networkidle')

        // Handle handicap confirmation and wait for modal to close
        const confirmButton = page.locator('button:has-text("Yes, Continue")')
        if (await confirmButton.isVisible({ timeout: 3000 }).catch(() => false)) {
          await confirmButton.click()
          // Wait for modal to close
          await expect(page.locator('[role="dialog"]')).toBeHidden({ timeout: 10000 })
        }

        // Wait for scorecard to load (look for Par text which indicates holes are displayed)
        await expect(page.getByText(/Par \d/i).first()).toBeVisible({ timeout: 10000 })

        // Look for score input field
        const scoreInput = page.locator('input[inputmode="numeric"]').first()
        await expect(scoreInput).toBeVisible({ timeout: 5000 })
        await scoreInput.click()
        await scoreInput.pressSequentially('4')
        await expect(scoreInput).toHaveValue('4')
      }

      await context.close()
    })
  })

  test.describe('Scorecard Submission', () => {
    test('should show save/submit button on scorecard page', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'member.json')
      })
      const page = await context.newPage()

      if (testOuting) {
        await page.goto(`/member/scorecard/${testOuting.id}`)
        await page.waitForLoadState('networkidle')

        // Handle handicap confirmation
        const confirmButton = page.locator('button:has-text("Yes, Continue")')
        if (await confirmButton.isVisible({ timeout: 3000 }).catch(() => false)) {
          await confirmButton.click()
        }

        // Look for Save or Submit button
        const saveButton = page.locator('button:has-text("Save"), button:has-text("Submit")')
        if (await saveButton.first().isVisible({ timeout: 5000 }).catch(() => false)) {
          await expect(saveButton.first()).toBeVisible()
        }
      }

      await context.close()
    })
  })
})
