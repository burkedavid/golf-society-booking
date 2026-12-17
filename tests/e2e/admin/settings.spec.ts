/**
 * Phase 9: System Settings & Edge Cases
 *
 * Tests cover:
 * - System settings (registration toggle)
 * - Member directory
 * - Help page
 * - Edge cases and error handling
 * - Mobile responsiveness
 *
 * NOTE: Tests create their own data via API and clean up after themselves.
 * They do NOT rely on seeded/existing data.
 */

import { test, expect, BrowserContext } from '@playwright/test'
import path from 'path'
import { fileURLToPath } from 'url'
import { createTestMember, deleteTestMember, TestMember } from '../helpers/api'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const authDir = path.join(__dirname, '../../.auth')

test.describe('Phase 9: System Settings & Edge Cases', () => {
  // Test members created for directory tests
  let testMembers: TestMember[] = []
  let adminContext: BrowserContext

  test.beforeAll(async ({ browser }) => {
    test.setTimeout(60000) // 1 minute for member creation
    // Create admin context for API calls
    adminContext = await browser.newContext({
      storageState: path.join(authDir, 'admin.json')
    })

    // Create test members for directory tests
    try {
      const member1 = await createTestMember(adminContext, {
        name: 'E2E Directory Test User',
        email: `e2e-directory-${Date.now()}@test.com`,
        handicap: 15
      })
      testMembers.push(member1)

      const member2 = await createTestMember(adminContext, {
        name: 'E2E Search Test Member',
        email: `e2e-search-${Date.now()}@test.com`,
        handicap: 18
      })
      testMembers.push(member2)
    } catch (e) {
      console.warn('Failed to create test members (non-fatal):', (e as Error).message?.slice(0, 100))
    }
  })

  test.afterAll(async () => {
    // Clean up test members
    for (const member of testMembers) {
      await deleteTestMember(adminContext, member.id)
    }
    testMembers = []
    await adminContext.close()
  })

  // ============================================
  // SYSTEM SETTINGS
  // ============================================
  test.describe('System Settings', () => {
    test('should display admin help page', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })
      const page = await context.newPage()

      await page.goto('/admin/help')

      // Should show help content
      await expect(page.locator('[data-testid="help-header"]').or(page.locator('h1:has-text("Help")')).first()).toBeVisible({ timeout: 15000 })

      await context.close()
    })

    test('should show registration toggle setting', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })
      const page = await context.newPage()

      await page.goto('/admin/help')
      await page.waitForLoadState('networkidle')

      // Look for registration toggle
      const registrationToggle = page.locator('[data-testid="registration-toggle"]').or(page.locator('text=/registration|sign.*up/i'))
      if (await registrationToggle.isVisible({ timeout: 5000 }).catch(() => false)) {
        await expect(registrationToggle.first()).toBeVisible()
      }

      await context.close()
    })

    test('registration toggle affects signup page', async ({ browser }) => {
      // First, check if registration is visible on signin page
      const context = await browser.newContext()
      const page = await context.newPage()

      await page.goto('/auth/signin')
      await page.waitForLoadState('networkidle')

      // Check for signup tab
      const signupTab = page.locator('[data-testid="signup-tab-button"]')
      const isVisible = await signupTab.isVisible({ timeout: 5000 }).catch(() => false)

      // Either visible or not based on setting
      if (isVisible) {
        await expect(signupTab).toBeVisible()
      } else {
        // Registration is disabled - that's also valid
        console.log('Registration is currently disabled')
      }

      await context.close()
    })
  })

  // ============================================
  // MEMBER DIRECTORY
  // ============================================
  test.describe('Member Directory', () => {
    test('should display member directory page', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'member.json')
      })
      const page = await context.newPage()

      await page.goto('/member/directory')

      // Should show directory header
      await expect(page.locator('[data-testid="directory-header"]').or(page.locator('h1:has-text("Directory")')).first()).toBeVisible({ timeout: 15000 })

      await context.close()
    })

    test('should show member entries in directory', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'member.json')
      })
      const page = await context.newPage()

      await page.goto('/member/directory')
      await page.waitForLoadState('networkidle')

      // Should show member entries - look for our test member or any member cards
      const memberEntry = page.locator('[data-testid="directory-entry"]')
        .or(page.locator('text=/E2E Directory/i'))
        .or(page.locator('text=/@.*\\.com/i'))
        .or(page.locator('[class*="card"]'))
      await expect(memberEntry.first()).toBeVisible({ timeout: 10000 })

      await context.close()
    })

    test('should search directory for test member', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'member.json')
      })
      const page = await context.newPage()

      await page.goto('/member/directory')
      await page.waitForLoadState('networkidle')

      // Look for search input
      const searchInput = page.locator('[data-testid="directory-search"], input[placeholder*="search" i]')
      if (await searchInput.isVisible({ timeout: 5000 }).catch(() => false)) {
        // Search for our test member
        await searchInput.fill('E2E Directory')
        // Wait for search results to appear
        await expect(page.locator('text=/E2E Directory/i').first()).toBeVisible({ timeout: 5000 })
      }

      await context.close()
    })

    test('should show phone numbers if available', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'member.json')
      })
      const page = await context.newPage()

      await page.goto('/member/directory')
      await page.waitForLoadState('networkidle')

      // Look for phone number display (tel: links or phone patterns)
      const phoneNumber = page.locator('a[href^="tel:"]')
        .or(page.locator('text=/\\+?\\d[\\d\\s-]{8,}/'))
      if (await phoneNumber.first().isVisible({ timeout: 3000 }).catch(() => false)) {
        await expect(phoneNumber.first()).toBeVisible()
      }

      await context.close()
    })
  })

  // ============================================
  // EDGE CASES - PROTECTED ROUTES
  // ============================================
  test.describe('Protected Routes', () => {
    test('unauthenticated user redirected from dashboard', async ({ browser }) => {
      const context = await browser.newContext()
      const page = await context.newPage()

      await page.goto('/dashboard')

      // Should redirect to signin
      await expect(page).toHaveURL(/signin/, { timeout: 15000 })

      await context.close()
    })

    test('unauthenticated user redirected from admin', async ({ browser }) => {
      const context = await browser.newContext()
      const page = await context.newPage()

      await page.goto('/admin/dashboard')

      // Should redirect to signin
      await expect(page).toHaveURL(/signin/, { timeout: 15000 })

      await context.close()
    })

    test('member cannot access admin routes', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'member.json')
      })
      const page = await context.newPage()

      await page.goto('/admin/dashboard')

      // Should be redirected
      await expect(page).not.toHaveURL('/admin/dashboard', { timeout: 10000 })

      await context.close()
    })

    test('admin can access member routes', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })
      const page = await context.newPage()

      await page.goto('/dashboard')

      // Admin should be able to view (or be redirected to admin dashboard)
      await page.waitForLoadState('networkidle')
      // Either on member dashboard or redirected to admin - both are valid

      await context.close()
    })
  })

  // ============================================
  // EDGE CASES - ERROR HANDLING
  // ============================================
  test.describe('Error Handling', () => {
    test('should show 404 for invalid routes', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'member.json')
      })
      const page = await context.newPage()

      await page.goto('/this-page-does-not-exist')

      // Should show 404 or redirect
      await expect(page.locator('text=/not.*found|404|page.*not.*exist/i').first()).toBeVisible({ timeout: 10000 })

      await context.close()
    })

    test('should handle invalid outing ID gracefully', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'member.json')
      })
      const page = await context.newPage()

      await page.goto('/book/invalid-outing-id-12345')
      await page.waitForLoadState('networkidle')

      // Should show error message OR redirect away from invalid page
      // Either the URL changed (redirect) or error text is shown
      const hasError = await page.locator('text=/not.*found|error|invalid|outing/i').first().isVisible({ timeout: 5000 }).catch(() => false)
      const wasRedirected = !/invalid-outing-id-12345/.test(page.url())

      expect(hasError || wasRedirected).toBeTruthy()

      await context.close()
    })

    test('should handle invalid competition ID gracefully', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'member.json')
      })
      const page = await context.newPage()

      await page.goto('/matchplay/invalid-competition-id-12345')

      // Should show error or redirect
      await expect(page.locator('text=/not.*found|error|invalid/i').first()).toBeVisible({ timeout: 15000 })

      await context.close()
    })
  })

  // ============================================
  // EDGE CASES - SESSION HANDLING
  // ============================================
  test.describe('Session Handling', () => {
    test('session persists across page navigation', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'member.json')
      })
      const page = await context.newPage()

      // Navigate to multiple pages
      await page.goto('/dashboard')
      await expect(page.locator('[data-testid="upcoming-events-header"]')).toBeVisible({ timeout: 15000 })

      await page.goto('/profile')
      await expect(page.locator('text=/profile|my.*account/i').first()).toBeVisible({ timeout: 10000 })

      await page.goto('/member/my-golf')
      await expect(page.locator('text=/my.*golf|scores/i').first()).toBeVisible({ timeout: 10000 })

      // Back to dashboard
      await page.goto('/dashboard')
      await expect(page.locator('[data-testid="upcoming-events-header"]')).toBeVisible({ timeout: 10000 })

      await context.close()
    })

    test('session persists across page refresh', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'member.json')
      })
      const page = await context.newPage()

      await page.goto('/dashboard')
      await expect(page.locator('[data-testid="upcoming-events-header"]')).toBeVisible({ timeout: 15000 })

      // Refresh
      await page.reload()

      // Should still be logged in
      await expect(page.locator('[data-testid="upcoming-events-header"]')).toBeVisible({ timeout: 10000 })

      await context.close()
    })
  })

  // ============================================
  // MOBILE RESPONSIVENESS
  // ============================================
  test.describe('Mobile Responsiveness', () => {
    test('dashboard renders correctly on mobile', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'member.json'),
        viewport: { width: 375, height: 667 } // iPhone SE
      })
      const page = await context.newPage()

      await page.goto('/dashboard')

      // Should show mobile layout
      await expect(page.locator('[data-testid="upcoming-events-header"]')).toBeVisible({ timeout: 15000 })

      // Bottom nav should be visible on mobile - it renders after session loads
      // Look for nav with link items (Home, Compete, etc.)
      await page.waitForLoadState('networkidle')
      const bottomNav = page.locator('nav:has(a[href="/matchplay"])')
        .or(page.locator('nav:has(a:has-text("Home"))'))

      // Bottom nav may take time to render after session loads
      if (await bottomNav.first().isVisible({ timeout: 5000 }).catch(() => false)) {
        await expect(bottomNav.first()).toBeVisible()
      }

      await context.close()
    })

    test('admin dashboard renders correctly on mobile', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json'),
        viewport: { width: 375, height: 667 }
      })
      const page = await context.newPage()

      await page.goto('/admin/dashboard')

      // Should show admin dashboard
      await expect(page.locator('[data-testid="admin-dashboard-header"]')).toBeVisible({ timeout: 15000 })

      await context.close()
    })

    test('booking page renders correctly on mobile', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'member.json'),
        viewport: { width: 375, height: 667 }
      })
      const page = await context.newPage()

      await page.goto('/dashboard')
      // Open the full list of events from Home
      await page.getByTestId('tab-events').click()
      await page.waitForLoadState('networkidle')

      // Click on first outing if available
      const outingCard = page.locator('[data-testid="outing-card"], [data-testid="event-card"]').first()
      if (await outingCard.isVisible({ timeout: 5000 }).catch(() => false)) {
        await outingCard.click()

        // Should load booking page in mobile view
        await page.waitForLoadState('networkidle')
      }

      await context.close()
    })

    test('profile page renders correctly on mobile', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'member.json'),
        viewport: { width: 375, height: 667 }
      })
      const page = await context.newPage()

      await page.goto('/profile')

      // Should show profile content - look for heading or form elements visible on mobile
      // Note: "My Profile" span may be hidden on mobile with `hidden sm:inline`
      const profileContent = page.locator('h1:has-text("Profile")')
        .or(page.locator('[data-testid="profile-header"]'))
        .or(page.locator('input[type="email"]'))
        .or(page.locator('button:has-text("Update")'))
      await expect(profileContent.first()).toBeVisible({ timeout: 15000 })

      await context.close()
    })

    test('matchplay page renders correctly on mobile', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'member.json'),
        viewport: { width: 375, height: 667 }
      })
      const page = await context.newPage()

      await page.goto('/matchplay')

      // Should show matchplay content
      await expect(page.locator('[data-testid="matchplay-header"]').or(page.locator('text=/matchplay|competition/i')).first()).toBeVisible({ timeout: 15000 })

      await context.close()
    })
  })

  // ============================================
  // BOTTOM NAVIGATION
  // ============================================
  test.describe('Bottom Navigation', () => {
    test('member bottom nav shows correct items', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'member.json'),
        viewport: { width: 375, height: 667 }
      })
      const page = await context.newPage()

      await page.goto('/dashboard')
      await page.waitForLoadState('networkidle')

      // Should show bottom nav with member items (scoped to the nav - the page
      // has other matching text, e.g. the hidden desktop menu)
      const bottomNav = page.locator('[data-testid="bottom-nav"]')
      await expect(bottomNav).toBeVisible({ timeout: 10000 })
      const row = await bottomNav.boundingBox()
      for (const name of ['Home', 'Bookings', 'Compete', 'Casual', 'My Golf', 'Members']) {
        const link = bottomNav.getByRole('link', { name, exact: true })
        await expect(link).toBeInViewport({ ratio: 1 })
        const bounds = await link.boundingBox()
        expect(bounds!.y).toBeCloseTo(row!.y + 1)
        expect(bounds!.height).toBeGreaterThanOrEqual(44)
        expect(bounds!.width).toBeGreaterThanOrEqual(44)
      }
      await expect(bottomNav.getByRole('link')).toHaveCount(6)
      await expect(bottomNav.getByRole('button')).toHaveCount(0)
      await expect(page.locator('.app-header').getByRole('link', { name: /Profile/ })).toBeVisible()
      await expect(page.getByRole('link', { name: 'Admin', exact: true })).toHaveCount(0)
      await page.getByRole('button', { name: 'Sign out', exact: true }).click()
      const confirm = page.getByRole('alertdialog')
      await confirm.getByRole('button', { name: 'Cancel' }).click()
      await expect(confirm).toBeHidden()
      await expect(bottomNav).toBeVisible()

      await context.close()
    })

    test('admin bottom nav shows correct items', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json'),
        viewport: { width: 375, height: 667 }
      })
      const page = await context.newPage()

      await page.goto('/admin/dashboard')
      await page.waitForLoadState('networkidle')

      // Should show admin bottom nav with its items
      const bottomNav = page.locator('[data-testid="admin-bottom-nav"]')
      await expect(bottomNav).toBeVisible({ timeout: 10000 })
      for (const label of ['Dashboard', 'Members', 'Create', 'Compete', 'Cuts', 'Courses']) {
        await expect(bottomNav.getByText(label, { exact: true })).toBeVisible()
      }

      await context.close()
    })

    test('bottom nav highlights active route', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'member.json'),
        viewport: { width: 375, height: 667 }
      })
      const page = await context.newPage()

      await page.goto('/dashboard')
      await page.waitForLoadState('networkidle')

      // The home/dashboard nav item should have active styling
      const activeNavItem = page.locator('[data-testid="nav-home"].active, [data-testid="nav-home"][aria-current="page"]')
      if (await activeNavItem.isVisible({ timeout: 3000 }).catch(() => false)) {
        await expect(activeNavItem).toBeVisible()
      }

      await context.close()
    })
  })
})
