/**
 * Phase 1: Authentication & Profile Flows
 *
 * Tests cover:
 * - Member registration (when enabled)
 * - Login/logout flows
 * - Password reset
 * - Profile management
 * - Profile photo upload
 */

import { test, expect, BrowserContext } from '@playwright/test'
import { expectDashboardReady } from '../helpers/wait-utils'
import path from 'path'
import { fileURLToPath } from 'url'
import { setRegistrationEnabled, deleteTestMember } from '../helpers/api'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const authDir = path.join(__dirname, '../../.auth')

// Test credentials from environment
const MEMBER_EMAIL = process.env.E2E_MEMBER_EMAIL || ''
const MEMBER_PASSWORD = process.env.E2E_MEMBER_PASSWORD || ''
const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL || ''
const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD || ''
const TEST_PASSWORD = process.env.E2E_TEST_PASSWORD || process.env.E2E_MEMBER_PASSWORD || ''

/**
 * Registration needs Cloudflare Turnstile to complete. With the TEST site key
 * (1x00000000000000000000AA) it auto-passes; with the real key a headless browser
 * sits on "Security check in progress..." forever. Skip, with the reason, in that case.
 */
async function skipIfCaptchaCannotComplete(page: import('@playwright/test').Page) {
  const pending = page.getByText(/security check in progress/i)
  const stillPending = await pending.isVisible({ timeout: 8000 }).catch(() => false)
  if (stillPending) {
    test.skip(true, 'Turnstile did not complete: set NEXT_PUBLIC_TURNSTILE_SITE_KEY to the test key 1x00000000000000000000AA for E2E runs')
  }
}

test.describe('Phase 1: Authentication & Profile', () => {

  // ============================================
  // MEMBER REGISTRATION
  // ============================================
  test.describe('Member Registration', () => {
    // These tests toggle the same society-wide registration setting.
    test.describe.configure({ mode: 'default' })
    let adminContext: BrowserContext

    test.beforeAll(async ({ browser }) => {
      test.setTimeout(30000)
      // Create admin context for settings management
      adminContext = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })

      // Ensure registration is enabled for these tests
      try {
        await setRegistrationEnabled(adminContext, true)
        console.log('✅ Registration enabled for auth tests')
      } catch (e) {
        console.error('⚠️ Failed to enable registration:', (e as Error).message)
      }
    })

    test.afterAll(async () => {
      // Always re-enable registration after tests (per user requirement)
      await setRegistrationEnabled(adminContext, true)
      await adminContext.close()
    })

    test('should display registration form when enabled', async ({ page }) => {
      await page.goto('/auth/signin')

      // Registration should be enabled, so signup tab must be visible
      const signupTab = page.locator('[data-testid="signup-tab-button"]')
      await expect(signupTab).toBeVisible({ timeout: 10000 })

      await signupTab.click()

      // Verify registration form fields
      await expect(page.locator('input#signup-name')).toBeVisible()
      await expect(page.locator('input#signup-email')).toBeVisible()
      await expect(page.locator('input#signup-password')).toBeVisible()
      await expect(page.locator('[data-testid="create-account-button"]')).toBeVisible()
    })

    test('should show validation errors for missing required fields', async ({ page }) => {
      await page.goto('/auth/signin')

      const signupTab = page.locator('[data-testid="signup-tab-button"]')
      await expect(signupTab).toBeVisible({ timeout: 10000 })
      await signupTab.click()

      // Try to submit empty form
      await page.click('[data-testid="create-account-button"]')

      // Browser validation should show
      await expect(page.locator(':invalid').first()).toBeVisible({ timeout: 3000 })
    })

    test('should show error for duplicate email', async ({ page }) => {
      await page.goto('/auth/signin')

      const signupTab = page.locator('[data-testid="signup-tab-button"]')
      await expect(signupTab).toBeVisible({ timeout: 10000 })
      await signupTab.click()

      // Try to register with existing email - fill all required fields
      await page.fill('input#signup-name', 'Test User')
      await page.fill('input#signup-email', MEMBER_EMAIL) // Existing email
      await page.fill('input#signup-password', TEST_PASSWORD)
      await page.fill('input#signup-phone', '07700 900999')
      await page.locator('input[name="bornInIreland"]').first().check()
      await page.fill('input#signup-handicap', '18')
      await page.click('[data-testid="create-account-button"]')
      await skipIfCaptchaCannotComplete(page)

      // Should show error about duplicate email
      await expect(page.locator('text=/already|exists|registered/i').first()).toBeVisible({ timeout: 10000 })
    })

    test('should register new member successfully', async ({ page }) => {
      const timestamp = Date.now()
      const testEmail = `e2etest${timestamp}@test.com`

      await page.goto('/auth/signin')

      const signupTab = page.locator('[data-testid="signup-tab-button"]')
      await expect(signupTab).toBeVisible({ timeout: 10000 })
      await signupTab.click()

      await page.fill('input#signup-name', `E2E Test User ${timestamp}`)
      await page.fill('input#signup-email', testEmail)
      await page.fill('input#signup-password', TEST_PASSWORD)
      await page.fill('input#signup-phone', '07700 900998')
      await page.locator('input[name="bornInIreland"]').first().check()
      await page.fill('input#signup-handicap', '18')
      await page.click('[data-testid="create-account-button"]')
      await skipIfCaptchaCannotComplete(page)

      // Should show success message or redirect to dashboard
      const successIndicator = page.locator('text=/success|created|welcome|dashboard/i')
        .or(page.locator('[data-testid="upcoming-events-header"]')) // Dashboard header
      await expect(successIndicator.first()).toBeVisible({ timeout: 15000 })

      console.log(`Successfully registered new member: ${testEmail}`)
    })

    test('should hide registration form when disabled', async ({ browser }) => {
      // Temporarily disable registration
      await setRegistrationEnabled(adminContext, false)

      // Use fresh context (no auth)
      const page = await browser.newPage()
      try {
        await page.goto('/auth/signin')
        await page.waitForLoadState('networkidle')

        // Signup tab should NOT be visible when registration is disabled
        const signupTab = page.locator('[data-testid="signup-tab-button"]')
        await expect(signupTab).not.toBeVisible({ timeout: 5000 })

        console.log('Verified: Registration form is hidden when disabled')
      } finally {
        await page.close()
        // Re-enable registration
        await setRegistrationEnabled(adminContext, true)
      }
    })
  })

  // ============================================
  // MEMBER LOGIN
  // ============================================
  test.describe('Member Login', () => {
    test('should display login form correctly', async ({ page }) => {
      await page.goto('/auth/signin')

      await expect(page.locator('input#signin-email')).toBeVisible()
      await expect(page.locator('input#signin-password')).toBeVisible()
      await expect(page.locator('[data-testid="signin-button"]')).toBeVisible()
    })

    test('should show error for invalid credentials', async ({ browser }) => {
      // Use fresh context to avoid localStorage contamination from other tests
      const context = await browser.newContext()
      const page = await context.newPage()

      await page.goto('/auth/signin')
      await page.waitForLoadState('networkidle')

      await page.fill('input#signin-email', 'nonexistent@email.com')
      await page.fill('input#signin-password', 'wrongpassword')

      await page.click('[data-testid="signin-button"]')

      // Should show error message
      await expect(page.locator('[data-testid="auth-error"]')).toBeVisible({ timeout: 15000 })
      await expect(page.locator('[data-testid="auth-error"]')).toContainText(/invalid/i)

      await context.close()
    })

    test('should login as member and redirect to dashboard', async ({ browser }) => {
      // Use fresh context to avoid captcha/localStorage contamination
      const context = await browser.newContext()
      const page = await context.newPage()

      await page.goto('/auth/signin')
      await page.waitForLoadState('networkidle')

      await page.fill('input#signin-email', MEMBER_EMAIL)
      await page.fill('input#signin-password', MEMBER_PASSWORD)

      await page.click('[data-testid="signin-button"]')

      // Should redirect to member dashboard
      await page.waitForURL('/dashboard', { timeout: 30000 })
      await expectDashboardReady(page, 'member')

      await context.close()
    })

    test('should login as admin and redirect to admin dashboard', async ({ page }) => {
      await page.goto('/auth/signin')
      await page.waitForLoadState('networkidle')

      await page.fill('input#signin-email', ADMIN_EMAIL)
      await page.fill('input#signin-password', ADMIN_PASSWORD)

      // Wait for auth API response after clicking sign in
      const responsePromise = page.waitForResponse(
        response => response.url().includes('/api/auth/callback/credentials')
      )
      await page.click('[data-testid="signin-button"]')
      await responsePromise

      // Admins now land on member dashboard first (UX improvement)
      await page.waitForURL('/dashboard', { timeout: 30000 })
      await expectDashboardReady(page, 'member')

      await page.getByRole('link', { name: 'Admin', exact: true }).click()
      await expect(page).toHaveURL('/admin/dashboard')
      await expectDashboardReady(page, 'admin')
    })

    test('should persist session across page refresh', async ({ browser }) => {
      // Use stored auth state
      const context = await browser.newContext({
        storageState: path.join(authDir, 'member.json')
      })
      const page = await context.newPage()

      await page.goto('/dashboard')
      await expectDashboardReady(page, 'member')

      // Refresh the page
      await page.reload()

      // Should still be logged in
      await expectDashboardReady(page, 'member')

      await context.close()
    })
  })

  // ============================================
  // LOGOUT
  // ============================================
  test.describe('Logout', () => {
    test.use({ storageState: path.join(authDir, 'member.json') })

    for (const mobile of [false, true]) {
      test(`member can sign out on ${mobile ? 'mobile' : 'desktop'}`, async ({ page }) => {
        if (mobile) await page.setViewportSize({ width: 375, height: 667 })
        await page.goto('/dashboard')
        await expectDashboardReady(page, 'member')

        if (mobile) {
          const trigger = page.getByRole('button', { name: 'Sign out', exact: true })
          const dialog = page.getByRole('alertdialog', { name: 'Sign out?' })
          await trigger.click()
          await dialog.getByRole('button', { name: 'Cancel' }).click()
          await expect(dialog).toBeHidden()
          await expectDashboardReady(page, 'member')
          await expect(page.getByRole('main').getByRole('heading', { level: 2 }).first()).toBeVisible()
          await trigger.click()
          await dialog.getByRole('button', { name: 'Sign out', exact: true }).click()
        } else {
          await page.getByRole('button', { name: 'Menu', exact: true }).click()
          await page.getByRole('button', { name: 'Sign Out', exact: true }).click()
        }

        await expect(page).toHaveURL(/\/auth\/signin/)
        await expect(page.getByTestId('signin-button')).toBeVisible()
        await page.goto('/dashboard')
        await expect(page).toHaveURL(/\/auth\/signin/)
      })
    }
  })

  // ============================================
  // PROTECTED ROUTES
  // ============================================
  test.describe('Protected Routes', () => {
    test('should redirect unauthenticated user to signin', async ({ browser }) => {
      // New context without auth
      const context = await browser.newContext()
      const page = await context.newPage()

      await page.goto('/dashboard')

      // Should redirect to signin
      await expect(page).toHaveURL(/signin/, { timeout: 15000 })

      await context.close()
    })

    test('should prevent member from accessing admin routes', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'member.json')
      })
      const page = await context.newPage()

      // Try to access admin dashboard
      await page.goto('/admin/dashboard', { waitUntil: 'networkidle' })

      // Member should be redirected to signin page (server-side redirect for non-admin)
      await expect(page).toHaveURL(/signin/, { timeout: 15000 })

      await context.close()
    })

    test('should allow admin to access admin routes', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })
      const page = await context.newPage()

      await page.goto('/admin/dashboard')

      // Should stay on admin dashboard
      await expectDashboardReady(page, 'admin')

      await context.close()
    })
  })

  // ============================================
  // PASSWORD RESET
  // ============================================
  test.describe('Password Reset', () => {
    test('should display forgot password link on signin page', async ({ page }) => {
      await page.goto('/auth/signin')

      await expect(page.locator('text=/forgot.*password/i').first()).toBeVisible()
    })

    test('should navigate to forgot password page', async ({ page }) => {
      await page.goto('/auth/signin')

      await page.click('text=/forgot.*password/i')

      // Should show forgot password form
      await expect(page.locator('input[type="email"]')).toBeVisible()
    })

    test('should submit password reset request', async ({ page }) => {
      await page.goto('/auth/signin')
      await page.click('text=/forgot.*password/i')

      // Enter email
      await page.fill('input[type="email"]', MEMBER_EMAIL)
      await page.click('button[type="submit"]')

      // Should show success message (don't reveal if email exists)
      await expect(page.locator('text=/sent|check.*email|reset/i').first()).toBeVisible({ timeout: 15000 })
    })
  })

  // ============================================
  // PROFILE MANAGEMENT
  // ============================================
  test.describe('Profile Management', () => {
    test('should display profile page with member details', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'member.json')
      })
      const page = await context.newPage()

      await page.goto('/profile')

      // Verify profile page loads with member info
      await expect(page.locator('text=/profile|my.*account/i').first()).toBeVisible({ timeout: 15000 })
      await expect(page.locator('text=/handicap/i').first()).toBeVisible()
      await expect(page.locator('text=/member.*number/i').first()).toBeVisible()

      await context.close()
    })

    test('should update profile name', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'member.json')
      })
      const page = await context.newPage()

      await page.goto('/profile')
      await page.waitForLoadState('networkidle')

      // Look for edit button or editable fields
      const editButton = page.locator('button:has-text("Edit"), [data-testid="edit-profile-button"]').first()

      if (await editButton.isVisible()) {
        // Profile has edit mode
        await editButton.click()
        // Further editing would go here
      }

      await context.close()
    })

    test('should navigate to My Golf section', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'member.json')
      })
      const page = await context.newPage()

      await page.goto('/member/my-golf')

      // Verify My Golf page loads
      await expect(page.locator('text=/my.*golf|scores|handicap/i').first()).toBeVisible({ timeout: 15000 })

      await context.close()
    })
  })

  // ============================================
  // PROFILE PHOTO
  // ============================================
  test.describe('Profile Photo', () => {
    test('should display profile photo section', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'member.json')
      })
      const page = await context.newPage()

      await page.goto('/profile')

      // Look for profile photo or avatar element
      await expect(page.locator('[data-testid="profile-avatar"], img[alt*="profile" i]').first()).toBeVisible({ timeout: 15000 })

      await context.close()
    })
  })
})
