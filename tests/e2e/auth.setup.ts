import { test as setup, expect } from '@playwright/test'
import path from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const authDir = path.join(__dirname, '../.auth')

// Test credentials - these should match your seeded test data
const MEMBER_EMAIL = 'seamus@email.com'
const MEMBER_PASSWORD = 'member123'
const ADMIN_EMAIL = 'admin@irishgolfsocietyscotland.com'
const ADMIN_PASSWORD = 'admin123'

setup('authenticate as member', async ({ page }) => {
  // Go to login page
  await page.goto('/auth/signin')

  // Fill in credentials
  await page.getByLabel('Email').fill(MEMBER_EMAIL)
  await page.getByLabel('Password').fill(MEMBER_PASSWORD)

  // Click sign in
  await page.getByRole('button', { name: /sign in/i }).click()

  // Wait for navigation to dashboard
  await page.waitForURL('/dashboard')

  // Verify we're logged in
  await expect(page.getByText(/welcome/i)).toBeVisible({ timeout: 10000 })

  // Save authentication state
  await page.context().storageState({ path: path.join(authDir, 'member.json') })
})

setup('authenticate as admin', async ({ page }) => {
  // Go to login page
  await page.goto('/auth/signin')

  // Fill in credentials
  await page.getByLabel('Email').fill(ADMIN_EMAIL)
  await page.getByLabel('Password').fill(ADMIN_PASSWORD)

  // Click sign in
  await page.getByRole('button', { name: /sign in/i }).click()

  // Wait for navigation to admin dashboard
  await page.waitForURL('/admin/dashboard')

  // Verify we're logged in as admin
  await expect(page.locator('text=Admin Dashboard')).toBeVisible({ timeout: 10000 })

  // Save authentication state
  await page.context().storageState({ path: path.join(authDir, 'admin.json') })
})
