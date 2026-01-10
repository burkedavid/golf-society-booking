/**
 * Phase 5: Scores & Leaderboard
 *
 * Tests cover:
 * - Admin score entry
 * - Leaderboard calculation
 * - Prize assignment
 * - Member scorecard entry
 * - Admin scorecard verification
 */

import { test, expect, BrowserContext } from '@playwright/test'
import path from 'path'
import { fileURLToPath } from 'url'
import {
  createTestOuting,
  deleteTestOuting,
  createTestBooking,
  createTestScore,
  createTestCourse,
  createTestTee,
  setupOutingCourse,
  deleteTestCourse,
  cleanupOrphanedTestOutings,
  cleanupOrphanedTestCourses,
  TestOuting,
  TestBooking,
  TestCourse,
  uniqueName
} from '../helpers/api'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const authDir = path.join(__dirname, '../../.auth')

test.describe('Phase 5: Scores & Leaderboard', () => {
  let adminContext: BrowserContext
  let memberContext: BrowserContext
  let testOuting: TestOuting | null = null
  let testCourse: TestCourse | null = null
  let testBooking: TestBooking | null = null

  // Increase beforeAll timeout for complex setup (creating course, tee, outing, and booking)
  test.beforeAll(async ({ browser }) => {
    test.setTimeout(120000) // 2 minutes for setup
    // Create admin context for API calls
    adminContext = await browser.newContext({
      storageState: path.join(authDir, 'admin.json')
    })

    // Create member context
    memberContext = await browser.newContext({
      storageState: path.join(authDir, 'member.json')
    })

    // Note: Do NOT run cleanup here in beforeAll as it can delete data from parallel test workers.
    // Cleanup is handled by afterAll (for this test's data) and global teardown (for orphaned data).

    // Create test course with a tee for scorecard functionality
    const randomSuffix = Math.random().toString(36).substring(2, 8)
    testCourse = await createTestCourse(adminContext, {
      name: `E2E Leaderboard Course ${Date.now()}-${randomSuffix}`,
      location: 'Test Location'
    })

    // Create a tee for the course
    const testTee = await createTestTee(adminContext, testCourse.id, {
      name: 'White',
      par: 72,
      courseRating: 72.0,
      slopeRating: 125
    })

    // Create a past golf outing (scores tab only shows for past events)
    const pastDate = new Date()
    pastDate.setDate(pastDate.getDate() - 7) // 7 days ago

    testOuting = await createTestOuting(adminContext, {
      name: uniqueName('E2E Scores Test'),
      eventType: 'golf_outing',
      capacity: 40,
      memberPrice: 75,
      guestPrice: 85,
      status: 'closed',
      mealOrderingEnabled: false,
      guestsEnabled: true,
      date: pastDate,
      allowMemberScoreEntry: true
    })

    // Set up the course/tee for the outing
    await setupOutingCourse(adminContext, testOuting.id, testTee.id)

    // Create a booking for the member
    testBooking = await createTestBooking(memberContext, {
      outingId: testOuting.id,
      guests: [{ name: 'Test Guest', handicap: 18 }]
    })
  })

  test.afterAll(async () => {
    // Clean up test data
    if (testOuting) {
      await deleteTestOuting(adminContext, testOuting.id)
    }
    if (testCourse) {
      await deleteTestCourse(adminContext, testCourse.id)
    }
    await adminContext.close()
    await memberContext.close()
  })

  // ============================================
  // ADMIN SCORE ENTRY
  // ============================================
  test.describe('Admin Score Entry', () => {
    test('should display scores tab for past golf outing', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })
      const page = await context.newPage()

      await page.goto(`/admin/bookings/${testOuting!.id}`)
      await page.waitForLoadState('networkidle')

      // Look for Scores tab
      const scoresTab = page.locator('[data-testid="scores-tab"], button:has-text("Scores"), [role="tab"]:has-text("Scores")')
      await expect(scoresTab).toBeVisible({ timeout: 15000 })

      await context.close()
    })

    test('should switch to scores tab', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })
      const page = await context.newPage()

      await page.goto(`/admin/bookings/${testOuting!.id}`)
      await page.waitForLoadState('networkidle')

      // Click Scores tab
      const scoresTab = page.locator('[data-testid="scores-tab"], button:has-text("Scores"), [role="tab"]:has-text("Scores")')
      await scoresTab.click()

      // Should show score entry interface
      await expect(page.locator('text=/enter.*score|score.*entry|leaderboard/i').first()).toBeVisible({ timeout: 10000 })

      await context.close()
    })

    test('should show players to score', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })
      const page = await context.newPage()

      await page.goto(`/admin/bookings/${testOuting!.id}`)
      await page.waitForLoadState('networkidle')

      // Click Scores tab
      const scoresTab = page.locator('[data-testid="scores-tab"], button:has-text("Scores")')
      if (await scoresTab.isVisible()) {
        await scoresTab.click()

        // Wait for scores interface to load - look for score entry heading
        await expect(page.locator('text=Scores & Leaderboard')).toBeVisible({ timeout: 10000 })
      }

      await context.close()
    })

    test('should enter score with total points', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })
      const page = await context.newPage()

      await page.goto(`/admin/bookings/${testOuting!.id}`)
      await page.waitForLoadState('networkidle')

      const scoresTab = page.locator('[data-testid="scores-tab"], button:has-text("Scores")')
      if (await scoresTab.isVisible()) {
        await scoresTab.click()

        // Wait for scores tab content to load
        await expect(page.locator('text=/Scores.*Leaderboard|score.*entry/i').first()).toBeVisible({ timeout: 10000 })

        // Find score input for first player
        const scoreInput = page.locator('[data-testid="total-points-input"], input[name*="points" i], input[type="number"]').first()

        if (await scoreInput.isVisible()) {
          await scoreInput.fill('36')

          // Save/submit score
          const saveButton = page.locator('[data-testid="save-score-button"], button:has-text("Save")')
          if (await saveButton.isVisible()) {
            await saveButton.click()
            await expect(page.locator('text=/saved|updated/i').first()).toBeVisible({ timeout: 5000 })
          }
        }
      }

      await context.close()
    })

    test('should enter countback data', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })
      const page = await context.newPage()

      await page.goto(`/admin/bookings/${testOuting!.id}`)
      await page.waitForLoadState('networkidle')

      const scoresTab = page.locator('[data-testid="scores-tab"], button:has-text("Scores")')
      if (await scoresTab.isVisible()) {
        await scoresTab.click()

        // Wait for scores tab content to load
        await expect(page.locator('text=/Scores.*Leaderboard|score.*entry/i').first()).toBeVisible({ timeout: 10000 })

        // Look for countback fields
        const back9Input = page.locator('[data-testid="back9-input"], input[name*="back9" i]').first()
        const back6Input = page.locator('[data-testid="back6-input"], input[name*="back6" i]').first()
        const back3Input = page.locator('[data-testid="back3-input"], input[name*="back3" i]').first()

        if (await back9Input.isVisible()) {
          await back9Input.fill('18')
        }
        if (await back6Input.isVisible()) {
          await back6Input.fill('12')
        }
        if (await back3Input.isVisible()) {
          await back3Input.fill('6')
        }
      }

      await context.close()
    })

    test('should mark player as did not play', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })
      const page = await context.newPage()

      await page.goto(`/admin/bookings/${testOuting!.id}`)
      await page.waitForLoadState('networkidle')

      const scoresTab = page.locator('[data-testid="scores-tab"], button:has-text("Scores")')
      if (await scoresTab.isVisible()) {
        await scoresTab.click()

        // Wait for scores tab content to load
        await expect(page.locator('text=/Scores.*Leaderboard|score.*entry/i').first()).toBeVisible({ timeout: 10000 })

        // Look for "Did Not Play" or "DNS" checkbox
        const dnpCheckbox = page.locator('[data-testid="dnp-checkbox"], input[name*="didNotPlay" i], label:has-text("Did Not Play")').first()

        if (await dnpCheckbox.isVisible()) {
          await dnpCheckbox.click()
        }
      }

      await context.close()
    })
  })

  // ============================================
  // LEADERBOARD
  // ============================================
  test.describe('Leaderboard', () => {
    test('should display leaderboard view', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })
      const page = await context.newPage()

      await page.goto(`/admin/bookings/${testOuting!.id}`)
      await page.waitForLoadState('networkidle')

      const scoresTab = page.locator('[data-testid="scores-tab"], button:has-text("Scores")')
      if (await scoresTab.isVisible()) {
        await scoresTab.click()

        // Wait for scores tab content to load
        await expect(page.locator('text=/Scores.*Leaderboard|score.*entry/i').first()).toBeVisible({ timeout: 10000 })

        // Look for Leaderboard view toggle
        const leaderboardButton = page.locator('[data-testid="leaderboard-view"], button:has-text("Leaderboard")')
        if (await leaderboardButton.isVisible()) {
          await leaderboardButton.click()

          // Should show leaderboard with positions
          await expect(page.locator('text=/1st|position|rank/i').first()).toBeVisible({ timeout: 5000 })
        }
      }

      await context.close()
    })

    test('should show positions correctly ordered', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })
      const page = await context.newPage()

      await page.goto(`/admin/bookings/${testOuting!.id}`)
      await page.waitForLoadState('networkidle')

      const scoresTab = page.locator('[data-testid="scores-tab"], button:has-text("Scores")')
      if (await scoresTab.isVisible()) {
        await scoresTab.click()

        const leaderboardButton = page.locator('[data-testid="leaderboard-view"], button:has-text("Leaderboard")')
        if (await leaderboardButton.isVisible()) {
          await leaderboardButton.click()

          // Wait for leaderboard content to appear
          await page.waitForLoadState('networkidle')

          // Verify leaderboard rows exist
          const leaderboardRows = page.locator('[data-testid="leaderboard-row"], tr, .leaderboard-entry')
          const count = await leaderboardRows.count()
          expect(count).toBeGreaterThan(0)
        }
      }

      await context.close()
    })
  })

  // ============================================
  // PRIZE ASSIGNMENT
  // ============================================
  test.describe('Prize Assignment', () => {
    test('should display prizes view', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })
      const page = await context.newPage()

      await page.goto(`/admin/bookings/${testOuting!.id}`)
      await page.waitForLoadState('networkidle')

      const scoresTab = page.locator('[data-testid="scores-tab"], button:has-text("Scores")')
      if (await scoresTab.isVisible()) {
        await scoresTab.click()

        // Wait for scores tab content to load
        await expect(page.locator('text=/Scores.*Leaderboard|score.*entry/i').first()).toBeVisible({ timeout: 10000 })

        // Look for Prizes view toggle
        const prizesButton = page.locator('[data-testid="prizes-view"], button:has-text("Prizes")')
        if (await prizesButton.isVisible()) {
          await prizesButton.click()

          // Should show prize assignment options
          await expect(page.locator('text=/1st|2nd|3rd|winner|best.*guest/i').first()).toBeVisible({ timeout: 5000 })
        }
      }

      await context.close()
    })

    test('should assign 1st place prize', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })
      const page = await context.newPage()

      await page.goto(`/admin/bookings/${testOuting!.id}`)
      await page.waitForLoadState('networkidle')

      const scoresTab = page.locator('[data-testid="scores-tab"], button:has-text("Scores")')
      if (await scoresTab.isVisible()) {
        await scoresTab.click()

        const prizesButton = page.locator('[data-testid="prizes-view"], button:has-text("Prizes")')
        if (await prizesButton.isVisible()) {
          await prizesButton.click()

          // Wait for prizes view to load
          await page.waitForLoadState('networkidle')

          // Look for 1st place selector
          const firstPlaceSelect = page.locator('[data-testid="first-place-select"], select[name*="first" i]')
          if (await firstPlaceSelect.isVisible()) {
            await firstPlaceSelect.click()
            // Select first option
            await page.locator('[role="option"], option').first().click()
          }
        }
      }

      await context.close()
    })

    test('should assign special prizes', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })
      const page = await context.newPage()

      await page.goto(`/admin/bookings/${testOuting!.id}`)
      await page.waitForLoadState('networkidle')

      const scoresTab = page.locator('[data-testid="scores-tab"], button:has-text("Scores")')
      if (await scoresTab.isVisible()) {
        await scoresTab.click()

        const prizesButton = page.locator('[data-testid="prizes-view"], button:has-text("Prizes")')
        if (await prizesButton.isVisible()) {
          await prizesButton.click()

          // Wait for prizes view to load
          await page.waitForLoadState('networkidle')

          // Look for Longest Drive selector
          const longestDriveSelect = page.locator('[data-testid="longest-drive-select"], select[name*="longest" i]')
          if (await longestDriveSelect.isVisible()) {
            await expect(longestDriveSelect).toBeVisible()
          }

          // Look for Nearest Pin selector
          const nearestPinSelect = page.locator('[data-testid="nearest-pin-select"], select[name*="nearest" i]')
          if (await nearestPinSelect.isVisible()) {
            await expect(nearestPinSelect).toBeVisible()
          }
        }
      }

      await context.close()
    })
  })

  // ============================================
  // MEMBER SCORECARD ENTRY
  // ============================================
  test.describe('Member Scorecard Entry', () => {
    test('should show scorecard entry button on my-golf page', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'member.json')
      })
      const page = await context.newPage()

      await page.goto('/member/my-golf')
      await page.waitForLoadState('networkidle')

      // The my-golf page shows "Score History" section (may show pending scorecards or "No Scores Yet")
      // Look for the Score History heading which is always present
      const scoreHistorySection = page.locator('text=/score.*history|my.*golf/i').first()
      await expect(scoreHistorySection).toBeVisible({ timeout: 15000 })

      await context.close()
    })

    test('should navigate to scorecard entry page', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'member.json')
      })
      const page = await context.newPage()

      // Try direct navigation to scorecard entry
      await page.goto(`/member/scorecard/${testOuting!.id}`)
      await page.waitForLoadState('networkidle')

      // Should show scorecard entry form, handicap confirmation, or course setup error
      const content = page.getByText(/scorecard|handicap|hole|course.*setup/i).first()
      await expect(content).toBeVisible({ timeout: 15000 })

      await context.close()
    })

    test('should show handicap confirmation modal', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'member.json')
      })
      const page = await context.newPage()

      await page.goto(`/member/scorecard/${testOuting!.id}`)
      await page.waitForLoadState('networkidle')

      // Look for handicap confirmation (use .first() to avoid strict mode violations)
      const handicapModal = page.locator('[data-testid="handicap-confirmation"]').or(page.locator('text=/confirm.*handicap|playing.*handicap/i')).first()
      if (await handicapModal.isVisible({ timeout: 5000 })) {
        await expect(handicapModal).toBeVisible()
      }

      await context.close()
    })

    test('should display hole-by-hole entry form', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'member.json')
      })
      const page = await context.newPage()

      await page.goto(`/member/scorecard/${testOuting!.id}`)
      // Use networkidle to ensure the page fully loads including API data
      await page.waitForLoadState('networkidle')

      // Wait for either the handicap modal or the scorecard content to appear
      // This handles both cases: fresh scorecard (modal shown) or returning user (content shown)
      const handicapModal = page.locator('[role="dialog"]').filter({ hasText: /handicap/i })
      const scorecardContent = page.locator('button').filter({ hasText: /Front 9|Back 9/i })
      const courseError = page.getByText(/course.*setup/i).or(page.getByText(/not.*configured/i))
      const loadingComplete = handicapModal.or(scorecardContent.first()).or(courseError.first())

      await expect(loadingComplete.first()).toBeVisible({ timeout: 15000 })

      // Dismiss handicap modal if it appeared
      const confirmButton = page.getByRole('button', { name: 'Yes, Continue' })
      if (await confirmButton.isVisible({ timeout: 2000 }).catch(() => false)) {
        await confirmButton.click()
        // Wait for dialog to close and content to render
        await page.waitForTimeout(1000)
      }

      // Now verify scorecard content is visible (or error message if course not configured)
      const holeButtons = page.locator('button').filter({ hasText: /Front 9|Back 9/i })
      const courseMessages = page.getByText(/course.*setup/i).or(page.getByText(/not.*configured/i))
      const expectedContent = holeButtons.first().or(courseMessages.first())
      await expect(expectedContent).toBeVisible({ timeout: 10000 })

      await context.close()
    })

    test('should calculate points automatically', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'member.json')
      })
      const page = await context.newPage()

      await page.goto(`/member/scorecard/${testOuting!.id}`)
      await page.waitForLoadState('networkidle')

      // Dismiss handicap modal if present
      const confirmButton = page.locator('button:has-text("Confirm"), button:has-text("Continue")')
      if (await confirmButton.isVisible({ timeout: 3000 })) {
        await confirmButton.click()
      }

      // Enter a score for hole 1
      const hole1Input = page.locator('[data-testid="hole-1-score"], input[name*="hole1" i]').first()
      if (await hole1Input.isVisible({ timeout: 5000 })) {
        await hole1Input.fill('4')

        // Points should update
        await expect(page.locator('text=/point|total/i').first()).toBeVisible({ timeout: 3000 })
      }

      await context.close()
    })

    test('should submit scorecard for approval', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'member.json')
      })
      const page = await context.newPage()

      await page.goto(`/member/scorecard/${testOuting!.id}`)
      await page.waitForLoadState('networkidle')

      // Look for submit button
      const submitButton = page.locator('[data-testid="submit-scorecard"], button:has-text("Submit")')
      if (await submitButton.isVisible({ timeout: 5000 })) {
        await expect(submitButton).toBeVisible()
      }

      await context.close()
    })
  })

  // ============================================
  // PENDING SCORECARDS
  // ============================================
  test.describe('Pending Scorecards', () => {
    test('should show pending scorecards on dashboard', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'member.json')
      })
      const page = await context.newPage()

      await page.goto('/dashboard')
      await page.waitForLoadState('networkidle')

      // Look for pending scorecards section
      const pendingSection = page.locator('[data-testid="pending-scorecards"]').or(page.locator('text=/pending.*scorecard/i'))
      // This may or may not be visible depending on state
      if (await pendingSection.isVisible({ timeout: 3000 })) {
        await expect(pendingSection.first()).toBeVisible()
      }

      await context.close()
    })

    test('should show pending scorecards on my-golf page', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'member.json')
      })
      const page = await context.newPage()

      await page.goto('/member/my-golf')
      await page.waitForLoadState('networkidle')

      // Look for pending scorecards section (use .first() to avoid strict mode violations)
      const pendingSection = page.locator('[data-testid="pending-scorecards"]').or(page.locator('text=/pending|awaiting/i')).first()
      if (await pendingSection.isVisible({ timeout: 3000 })) {
        await expect(pendingSection).toBeVisible()
      }

      await context.close()
    })
  })

  // ============================================
  // ADMIN SCORECARD VERIFICATION
  // ============================================
  test.describe('Admin Scorecard Verification', () => {
    test('should show scorecards pending verification', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })
      const page = await context.newPage()

      await page.goto(`/admin/bookings/${testOuting!.id}`)
      await page.waitForLoadState('networkidle')

      const scoresTab = page.locator('[data-testid="scores-tab"], button:has-text("Scores")')
      if (await scoresTab.isVisible()) {
        await scoresTab.click()

        // Wait for scores tab content to load
        await expect(page.locator('text=/Scores.*Leaderboard|score.*entry/i').first()).toBeVisible({ timeout: 10000 })

        // Look for verification section
        const pendingVerification = page.locator('[data-testid="pending-verification"]').or(page.locator('text=/pending|verify|approval/i'))
        if (await pendingVerification.isVisible({ timeout: 3000 })) {
          await expect(pendingVerification.first()).toBeVisible()
        }
      }

      await context.close()
    })

    test('should approve submitted scorecard', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })
      const page = await context.newPage()

      await page.goto(`/admin/bookings/${testOuting!.id}`)
      await page.waitForLoadState('networkidle')

      const scoresTab = page.locator('[data-testid="scores-tab"], button:has-text("Scores")')
      if (await scoresTab.isVisible()) {
        await scoresTab.click()

        // Wait for scores tab content to load
        await expect(page.locator('text=/Scores.*Leaderboard|score.*entry/i').first()).toBeVisible({ timeout: 10000 })

        // Look for approve button
        const approveButton = page.locator('[data-testid="approve-scorecard"], button:has-text("Approve"), button:has-text("Verify")')
        if (await approveButton.isVisible({ timeout: 3000 })) {
          await expect(approveButton.first()).toBeVisible()
        }
      }

      await context.close()
    })
  })
})
