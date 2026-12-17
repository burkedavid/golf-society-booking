import { test as setup, expect } from '@playwright/test'
import { expectDashboardReady } from '../helpers/wait-utils'
import path from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const authDir = path.join(__dirname, '../../.auth')

// Test credentials from environment variables
const MEMBER_EMAIL = process.env.E2E_MEMBER_EMAIL || ''
const MEMBER_PASSWORD = process.env.E2E_MEMBER_PASSWORD || ''
const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL || ''
const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD || ''

setup('authenticate as member', async ({ page }) => {
  await page.goto('/auth/signin')
  await page.waitForLoadState('networkidle')

  await page.fill('input#signin-email', MEMBER_EMAIL)
  await page.fill('input#signin-password', MEMBER_PASSWORD)

  // Set up response listener BEFORE triggering the click
  const authResponsePromise = page.waitForResponse(
    resp => resp.url().includes('/api/auth/callback/credentials'),
    { timeout: 30000 }
  )

  // Use data-testid to click the correct submit button (not the tab button)
  await page.click('[data-testid="signin-button"]')

  // Wait for auth callback to complete
  const authResponse = await authResponsePromise
  expect(authResponse.status()).toBeLessThan(400)

  await page.waitForURL('/dashboard', { timeout: 30000 })
  // Wait for dashboard to render (avoid networkidle - polling keeps it busy)
  await expectDashboardReady(page, 'member')
  await expect(page.getByRole('main').getByRole('heading', { level: 2 }).first()).toBeVisible()

  await page.context().storageState({ path: path.join(authDir, 'member.json') })
})

setup('authenticate as admin', async ({ page }) => {
  await page.goto('/auth/signin')
  await page.waitForLoadState('networkidle')

  await page.fill('input#signin-email', ADMIN_EMAIL)
  await page.fill('input#signin-password', ADMIN_PASSWORD)

  // Set up response listener BEFORE triggering the click
  const authResponsePromise = page.waitForResponse(
    resp => resp.url().includes('/api/auth/callback/credentials'),
    { timeout: 30000 }
  )

  // Use data-testid to click the correct submit button (not the tab button)
  await page.click('[data-testid="signin-button"]')

  // Wait for auth callback to complete
  const authResponse = await authResponsePromise
  expect(authResponse.status()).toBeLessThan(400)

  // Admins now land on member dashboard first, then can navigate to admin
  await page.waitForURL('/dashboard', { timeout: 30000 })

  // Navigate to admin dashboard to verify admin access works
  await page.goto('/admin/dashboard')
  // Wait for dashboard to render (avoid networkidle - polling keeps it busy)
  await expectDashboardReady(page, 'admin')

  await page.context().storageState({ path: path.join(authDir, 'admin.json') })
})
