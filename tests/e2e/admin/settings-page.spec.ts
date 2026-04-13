/**
 * Admin Settings Page
 *
 * Tests the /admin/settings page which shows:
 * - Change Email Address section
 * - Change Password section
 */

import { test, expect } from '@playwright/test'
import path from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const authDir = path.join(__dirname, '../../.auth')

test.describe('Admin Settings Page', () => {
  test('should display settings page', async ({ browser }) => {
    const context = await browser.newContext({
      storageState: path.join(authDir, 'admin.json')
    })
    const page = await context.newPage()

    await page.goto('/admin/settings')
    await expect(page.locator('text=/settings/i').first()).toBeVisible({ timeout: 15000 })

    await context.close()
  })

  test('should show change email section', async ({ browser }) => {
    const context = await browser.newContext({
      storageState: path.join(authDir, 'admin.json')
    })
    const page = await context.newPage()

    await page.goto('/admin/settings')
    await page.waitForLoadState('networkidle')

    await expect(page.locator('text=/change.*email/i').first()).toBeVisible({ timeout: 10000 })

    await context.close()
  })

  test('should show change password section', async ({ browser }) => {
    const context = await browser.newContext({
      storageState: path.join(authDir, 'admin.json')
    })
    const page = await context.newPage()

    await page.goto('/admin/settings')
    await page.waitForLoadState('networkidle')

    await expect(page.locator('text=/change.*password/i').first()).toBeVisible({ timeout: 10000 })

    await context.close()
  })

  test('should show email input field', async ({ browser }) => {
    const context = await browser.newContext({
      storageState: path.join(authDir, 'admin.json')
    })
    const page = await context.newPage()

    await page.goto('/admin/settings')
    await page.waitForLoadState('networkidle')

    const emailInput = page.locator('input[placeholder*="email" i], input[type="email"]').first()
    await expect(emailInput).toBeVisible({ timeout: 10000 })

    await context.close()
  })

  test('should be accessible only to admin', async ({ browser }) => {
    const context = await browser.newContext({
      storageState: path.join(authDir, 'member.json')
    })
    const page = await context.newPage()

    await page.goto('/admin/settings')
    await expect(page).toHaveURL(/signin/, { timeout: 15000 })

    await context.close()
  })
})
