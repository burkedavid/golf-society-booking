import { test as setup, expect } from '@playwright/test'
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

  await page.fill('input#signin-email', MEMBER_EMAIL)
  await page.fill('input#signin-password', MEMBER_PASSWORD)
  await page.click('button:has-text("Sign In")')

  await page.waitForURL('/dashboard')
  // Just verify we're on the dashboard - the page loaded successfully
  await expect(page.locator('h3:has-text("Upcoming Society Events")')).toBeVisible({ timeout: 30000 })

  await page.context().storageState({ path: path.join(authDir, 'member.json') })
})

setup('authenticate as admin', async ({ page }) => {
  await page.goto('/auth/signin')

  await page.fill('input#signin-email', ADMIN_EMAIL)
  await page.fill('input#signin-password', ADMIN_PASSWORD)
  await page.click('button:has-text("Sign In")')

  await page.waitForURL('/admin/dashboard')
  // Just verify we're on the admin dashboard (text is in a <p> tag)
  await expect(page.locator('p:has-text("Admin Dashboard")')).toBeVisible({ timeout: 30000 })

  await page.context().storageState({ path: path.join(authDir, 'admin.json') })
})
