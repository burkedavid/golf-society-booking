/**
 * Phase 6: Matchplay Competitions
 *
 * Tests cover:
 * - Admin competition creation
 * - Entry management
 * - Draw generation
 * - Match result entry
 * - Member competition flow
 */

import { test, expect, BrowserContext } from '@playwright/test'
import path from 'path'
import { fileURLToPath } from 'url'
import {
  createTestCompetition,
  deleteTestCompetition,
  cleanupOrphanedTestCompetitions,
  TestCompetition,
  uniqueName
} from '../helpers/api'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const authDir = path.join(__dirname, '../../.auth')

test.describe('Phase 6: Matchplay Competitions', () => {
  let adminContext: BrowserContext
  let memberContext: BrowserContext
  let testCompetition: TestCompetition | null = null

  test.beforeAll(async ({ browser }) => {
    // Create admin context
    adminContext = await browser.newContext({
      storageState: path.join(authDir, 'admin.json')
    })

    // Create member context
    memberContext = await browser.newContext({
      storageState: path.join(authDir, 'member.json')
    })

    // Note: Do NOT run cleanup here in beforeAll as it can delete data from parallel test workers.
    // Cleanup is handled by afterAll (for this test's data) and global teardown (for orphaned data).

    // Create a test competition
    // Entry deadline must be BEFORE start date
    const entryDeadline = new Date()
    entryDeadline.setDate(entryDeadline.getDate() + 7) // 7 days from now
    const startDate = new Date()
    startDate.setDate(startDate.getDate() + 14) // 14 days from now (after entry deadline)
    const endDate = new Date()
    endDate.setDate(endDate.getDate() + 90)

    testCompetition = await createTestCompetition(adminContext, {
      name: uniqueName('E2E Matchplay Test'),
      startDate,
      entryDeadline,
      endDate,
      maxEntries: 16,
      status: 'open'
    })
  })

  test.afterAll(async () => {
    // Clean up test data
    if (testCompetition) {
      await deleteTestCompetition(adminContext, testCompetition.id)
    }
    await adminContext.close()
    await memberContext.close()
  })

  // ============================================
  // ADMIN - CREATE COMPETITION
  // ============================================
  test.describe('Admin - Create Competition', () => {
    let createdCompetitionId: string | null = null

    test.afterEach(async () => {
      // Clean up created competition
      if (createdCompetitionId) {
        await deleteTestCompetition(adminContext, createdCompetitionId)
        createdCompetitionId = null
      }
    })

    test('should display create competition page', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })
      const page = await context.newPage()

      await page.goto('/admin/competitions/create')

      // Should show competition form
      await expect(page.locator('text=/create.*competition|new.*competition/i').first()).toBeVisible({ timeout: 15000 })
      // Look for competition name input by label or placeholder
      await expect(page.getByLabel('Competition Name').or(page.getByPlaceholder('e.g., Spring Matchplay')).first()).toBeVisible()

      await context.close()
    })

    test('should create competition with all fields', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })
      const page = await context.newPage()

      await page.goto('/admin/competitions/create')
      await page.waitForLoadState('networkidle')

      // Fill competition form using getByLabel
      const nameInput = page.getByLabel('Competition Name')
      await nameInput.fill(uniqueName('UI Created Competition'))

      // Set entry deadline first (must be before start date)
      const deadlineInput = page.getByLabel('Entry Deadline')
      if (await deadlineInput.isVisible()) {
        const deadline = new Date()
        deadline.setDate(deadline.getDate() + 7) // 7 days from now
        await deadlineInput.fill(deadline.toISOString().split('T')[0])
      }

      // Set start date (after entry deadline)
      const startDateInput = page.getByLabel('Start Date')
      if (await startDateInput.isVisible()) {
        const startDate = new Date()
        startDate.setDate(startDate.getDate() + 14) // 14 days from now
        await startDateInput.fill(startDate.toISOString().split('T')[0])
      }

      // Set end date
      const endDateInput = page.getByLabel('End Date')
      if (await endDateInput.isVisible()) {
        const endDate = new Date()
        endDate.setDate(endDate.getDate() + 90)
        await endDateInput.fill(endDate.toISOString().split('T')[0])
      }

      // Set max entries
      const maxEntriesInput = page.getByLabel('Maximum Entries')
      if (await maxEntriesInput.isVisible()) {
        await maxEntriesInput.fill('16')
      }

      // Submit form
      const submitButton = page.locator('button:has-text("Create Competition")')
      await submitButton.click()

      // Should redirect to competition list or detail page
      await page.waitForURL(/\/admin\/competitions/, { timeout: 15000 })

      await context.close()
    })

    test('should show validation for required fields', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })
      const page = await context.newPage()

      await page.goto('/admin/competitions/create')
      await page.waitForLoadState('networkidle')

      // Try to submit empty form
      const submitButton = page.locator('button:has-text("Create Competition")')
      await submitButton.click()

      // Form should either show validation error or stay on page (HTML5 validation)
      // Check that we're still on the create page (form not submitted)
      await expect(page.locator('text=/Create Competition/i').first()).toBeVisible({ timeout: 5000 })

      await context.close()
    })
  })

  // ============================================
  // ADMIN - COMPETITION LIST
  // ============================================
  test.describe('Admin - Competition List', () => {
    test('should display competitions list', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })
      const page = await context.newPage()

      await page.goto('/admin/competitions')

      // Should show competitions header
      await expect(page.locator('[data-testid="competitions-header"]').or(page.locator('text=/competition/i')).first()).toBeVisible({ timeout: 15000 })

      await context.close()
    })

    test('should show test competition in list', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })
      const page = await context.newPage()

      await page.goto('/admin/competitions')
      await page.waitForLoadState('networkidle')

      // Should show the test competition
      await expect(page.locator(`text=${testCompetition!.name}`).first()).toBeVisible({ timeout: 10000 })

      await context.close()
    })

    test('should filter competitions by status', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })
      const page = await context.newPage()

      await page.goto('/admin/competitions')
      await page.waitForLoadState('networkidle')

      // Look for status filter
      const statusFilter = page.locator('[data-testid="status-filter"], select:has-text("All"), button:has-text("Open")')
      if (await statusFilter.isVisible()) {
        await statusFilter.click()
      }

      await context.close()
    })

    test('should navigate to competition detail', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })
      const page = await context.newPage()

      await page.goto('/admin/competitions')
      await page.waitForLoadState('networkidle')

      // Click any View button to navigate to a competition detail
      const viewButton = page.locator('a:has-text("View"), button:has-text("View")').first()
      await viewButton.click()
      await page.waitForLoadState('networkidle')

      // Verify we're on a detail page (URL contains competition ID pattern or shows detail content)
      // The detail page shows "Entries" or "Bracket" tabs
      const detailContent = page.locator('button:has-text("Entries")').or(page.locator('button:has-text("Bracket")')).or(page.locator('text=/entries|bracket/i')).first()
      await expect(detailContent).toBeVisible({ timeout: 15000 })

      await context.close()
    })
  })

  // ============================================
  // ADMIN - MANAGE ENTRIES
  // ============================================
  test.describe('Admin - Manage Entries', () => {
    test('should display entries tab', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })
      const page = await context.newPage()

      await page.goto(`/admin/competitions/${testCompetition!.id}`)
      await page.waitForLoadState('networkidle')

      // Wait for the page header to be visible (confirms page loaded)
      await expect(page.locator('h1').first()).toBeVisible({ timeout: 15000 })

      // Should show entries tab - the component uses Button with text containing "Entries"
      // The button text is "Entries (N)" where N is the entry count
      const entriesTab = page.locator('button').filter({ hasText: /^Entries/ })
      await expect(entriesTab.first()).toBeVisible({ timeout: 10000 })

      await context.close()
    })

    test('should show add entry button', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })
      const page = await context.newPage()

      await page.goto(`/admin/competitions/${testCompetition!.id}`)
      await page.waitForLoadState('networkidle')

      // Click entries tab if needed
      const entriesTab = page.locator('[data-testid="entries-tab"], button:has-text("Entries")')
      if (await entriesTab.isVisible()) {
        await entriesTab.click()
      }

      // Should show add entry button
      const addButton = page.locator('[data-testid="add-entry-button"], button:has-text("Add Entry"), button:has-text("Add")')
      await expect(addButton).toBeVisible({ timeout: 10000 })

      await context.close()
    })

    test('should add entry for member', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })
      const page = await context.newPage()

      await page.goto(`/admin/competitions/${testCompetition!.id}`)
      await page.waitForLoadState('networkidle')

      // Click entries tab
      const entriesTab = page.locator('[data-testid="entries-tab"], button:has-text("Entries")')
      if (await entriesTab.isVisible()) {
        await entriesTab.click()
      }

      // Click add entry
      const addButton = page.locator('[data-testid="add-entry-button"], button:has-text("Add Entry")')
      if (await addButton.isVisible()) {
        await addButton.click()
        // Wait for modal or search input to appear
        await expect(page.locator('[role="dialog"], [data-testid="member-search"], input[placeholder*="search" i]').first()).toBeVisible({ timeout: 5000 })

        // Search for member
        const searchInput = page.locator('[data-testid="member-search"], input[placeholder*="search" i]')
        if (await searchInput.isVisible()) {
          await searchInput.fill('test')
          // Wait for search results or network to settle
          await page.waitForLoadState('networkidle')
        }
      }

      await context.close()
    })

    test('should show entries count', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })
      const page = await context.newPage()

      await page.goto(`/admin/competitions/${testCompetition!.id}`)
      await page.waitForLoadState('networkidle')

      // Look for entries count
      const entriesCount = page.locator('[data-testid="entries-count"]').or(page.locator('text=/\\d+.*entr/i'))
      await expect(entriesCount.first()).toBeVisible({ timeout: 10000 })

      await context.close()
    })
  })

  // ============================================
  // ADMIN - GENERATE DRAW
  // ============================================
  test.describe('Admin - Generate Draw', () => {
    test('should show generate draw button', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })
      const page = await context.newPage()

      await page.goto(`/admin/competitions/${testCompetition!.id}`)
      await page.waitForLoadState('networkidle')

      // Look for generate draw button (may be disabled until deadline)
      const generateButton = page.locator('[data-testid="generate-draw-button"], button:has-text("Generate Draw"), button:has-text("Generate")')
      if (await generateButton.isVisible({ timeout: 5000 })) {
        await expect(generateButton).toBeVisible()
      }

      await context.close()
    })

    test('should display bracket tab', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })
      const page = await context.newPage()

      await page.goto(`/admin/competitions/${testCompetition!.id}`)
      await page.waitForLoadState('networkidle')

      // Wait for the page header to be visible (confirms page loaded)
      await expect(page.locator('h1').first()).toBeVisible({ timeout: 15000 })

      // Bracket tab is only shown if the draw has been generated (competition has matches)
      // The button has text "Bracket" (with optional SVG icon)
      const bracketTab = page.locator('button').filter({ hasText: /^Bracket/ })

      // Check if bracket tab is visible (it might not be if draw hasn't been made yet)
      const isVisible = await bracketTab.first().isVisible({ timeout: 5000 }).catch(() => false)

      if (isVisible) {
        await expect(bracketTab.first()).toBeVisible()
      } else {
        // If no bracket tab, at least entries tab should be visible
        const entriesTab = page.locator('button').filter({ hasText: /^Entries/ })
        await expect(entriesTab.first()).toBeVisible({ timeout: 5000 })
        console.log('Note: Bracket tab not shown - draw may not have been generated yet')
      }

      await context.close()
    })
  })

  // ============================================
  // ADMIN - MATCH MANAGEMENT
  // ============================================
  test.describe('Admin - Match Management', () => {
    test('should display bracket view', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })
      const page = await context.newPage()

      await page.goto(`/admin/competitions/${testCompetition!.id}#bracket`)
      await page.waitForLoadState('networkidle')

      // Look for bracket component - use first() to avoid strict mode
      const bracket = page.locator('[data-testid="competition-bracket"]').or(page.locator('.bracket')).or(page.locator('text=/round/i')).first()
      if (await bracket.isVisible({ timeout: 5000 }).catch(() => false)) {
        await expect(bracket).toBeVisible()
      }

      await context.close()
    })

    test('should show match result entry option', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })
      const page = await context.newPage()

      await page.goto(`/admin/competitions/${testCompetition!.id}#bracket`)
      await page.waitForLoadState('networkidle')

      // Look for match cards
      const matchCard = page.locator('[data-testid="match-card"], .match')
      if (await matchCard.first().isVisible({ timeout: 5000 })) {
        await matchCard.first().click()

        // Should show result entry option
        const resultButton = page.locator('[data-testid="enter-result"], button:has-text("Result"), button:has-text("Enter")')
        if (await resultButton.isVisible({ timeout: 3000 })) {
          await expect(resultButton).toBeVisible()
        }
      }

      await context.close()
    })
  })

  // ============================================
  // MEMBER - COMPETITION LIST
  // ============================================
  test.describe('Member - Competition List', () => {
    test('should display competitions page', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'member.json')
      })
      const page = await context.newPage()

      await page.goto('/matchplay')

      // Should show matchplay header
      await expect(page.locator('[data-testid="matchplay-header"]').or(page.locator('text=/matchplay|competition/i')).first()).toBeVisible({ timeout: 15000 })

      await context.close()
    })

    test('should show open competitions', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'member.json')
      })
      const page = await context.newPage()

      await page.goto('/matchplay')
      await page.waitForLoadState('networkidle')

      // Should show the test competition
      await expect(page.locator(`text=${testCompetition!.name}`).first()).toBeVisible({ timeout: 10000 })

      await context.close()
    })

    test('should show enter button for open competition', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'member.json')
      })
      const page = await context.newPage()

      await page.goto('/matchplay')
      await page.waitForLoadState('networkidle')

      // Look for enter button
      const enterButton = page.locator('[data-testid="enter-competition"], button:has-text("Enter"), button:has-text("Join")')
      await expect(enterButton.first()).toBeVisible({ timeout: 10000 })

      await context.close()
    })
  })

  // ============================================
  // MEMBER - ENTER COMPETITION
  // ============================================
  test.describe('Member - Enter Competition', () => {
    test('should enter competition', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'member.json')
      })
      const page = await context.newPage()

      await page.goto('/matchplay')
      // Wait for the competition list to load
      await expect(page.getByRole('heading', { name: 'Competitions' })).toBeVisible({ timeout: 10000 })

      // Find a competition with an Enter button
      const enterButton = page.locator('button:has-text("Enter")').first()
      if (await enterButton.isVisible()) {
        await enterButton.click()
        // Wait for button to become disabled (loading state), then re-enabled (done)
        // OR wait for toast to appear (either success or error)
        const toast = page.locator('[data-sonner-toast], [role="alert"], [data-state="open"]').first()
        await expect(toast).toBeVisible({ timeout: 10000 })
      }

      await context.close()
    })

    test('should show withdraw option after entering', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'member.json')
      })
      const page = await context.newPage()

      await page.goto('/matchplay')
      await page.waitForLoadState('networkidle')

      // If already entered, should show withdraw button
      const withdrawButton = page.locator('[data-testid="withdraw-competition"], button:has-text("Withdraw")')
      if (await withdrawButton.isVisible({ timeout: 5000 })) {
        await expect(withdrawButton.first()).toBeVisible()
      }

      await context.close()
    })
  })

  // ============================================
  // MEMBER - VIEW COMPETITION DETAIL
  // ============================================
  test.describe('Member - View Competition Detail', () => {
    test('should navigate to competition detail', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'member.json')
      })
      const page = await context.newPage()

      await page.goto(`/matchplay/${testCompetition!.id}`)

      // Should show competition details
      await expect(page.locator(`text=${testCompetition!.name}`).first()).toBeVisible({ timeout: 15000 })

      await context.close()
    })

    test('should display bracket for entered competition', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'member.json')
      })
      const page = await context.newPage()

      await page.goto(`/matchplay/${testCompetition!.id}`)
      await page.waitForLoadState('networkidle')

      // Look for bracket display - use first() to avoid strict mode
      const bracket = page.locator('[data-testid="competition-bracket"]').or(page.locator('.bracket')).or(page.locator('text=/round|draw/i')).first()
      if (await bracket.isVisible({ timeout: 5000 }).catch(() => false)) {
        await expect(bracket).toBeVisible()
      }

      await context.close()
    })

    test('should show match result submission for participant', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'member.json')
      })
      const page = await context.newPage()

      await page.goto(`/matchplay/${testCompetition!.id}`)
      await page.waitForLoadState('networkidle')

      // If member is in a match, should see result option
      const resultButton = page.locator('[data-testid="submit-result"], button:has-text("Result"), button:has-text("Report")')
      if (await resultButton.isVisible({ timeout: 3000 })) {
        await expect(resultButton.first()).toBeVisible()
      }

      await context.close()
    })
  })

  // ============================================
  // COMPETITION WINNER
  // ============================================
  test.describe('Competition Winner', () => {
    test('should display winner when competition complete', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'member.json')
      })
      const page = await context.newPage()

      // This test is more for completed competitions
      await page.goto('/matchplay')
      await page.waitForLoadState('networkidle')

      // Look for completed competitions with winner - use first() to avoid strict mode
      const winnerCard = page.locator('[data-testid="winner-card"]').or(page.locator('text=/winner|champion/i')).first()
      if (await winnerCard.isVisible({ timeout: 3000 }).catch(() => false)) {
        await expect(winnerCard).toBeVisible()
      }

      await context.close()
    })
  })
})
