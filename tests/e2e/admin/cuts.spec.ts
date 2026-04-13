/**
 * Admin Handicap Cuts Page
 *
 * Tests the /admin/cuts page which shows all active handicap cuts across members.
 */

import { test, expect } from '@playwright/test'
import path from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const authDir = path.join(__dirname, '../../.auth')

test.describe('Admin Handicap Cuts', () => {
  test('should display handicap cuts page', async ({ browser }) => {
    const context = await browser.newContext({
      storageState: path.join(authDir, 'admin.json')
    })
    const page = await context.newPage()

    await page.goto('/admin/cuts')
    await expect(page.locator('h1, h2').filter({ hasText: /handicap|cuts/i }).first()).toBeVisible({ timeout: 15000 })

    await context.close()
  })

  test('should show cuts table or empty state', async ({ browser }) => {
    const context = await browser.newContext({
      storageState: path.join(authDir, 'admin.json')
    })
    const page = await context.newPage()

    await page.goto('/admin/cuts')
    await page.waitForLoadState('networkidle')

    // Either a table/list of cuts or an empty state message
    const hasCuts = await page.locator('text=/expires|expiry|amount|active/i').first().isVisible({ timeout: 5000 }).catch(() => false)
    const hasEmpty = await page.locator('text=/no.*cuts|no.*active|none/i').first().isVisible({ timeout: 3000 }).catch(() => false)

    // Page should show one or the other
    expect(hasCuts || hasEmpty).toBeTruthy()

    await context.close()
  })

  test('should be accessible only to admin', async ({ browser }) => {
    const context = await browser.newContext({
      storageState: path.join(authDir, 'member.json')
    })
    const page = await context.newPage()

    await page.goto('/admin/cuts')

    // Member should be redirected to signin
    await expect(page).toHaveURL(/signin/, { timeout: 15000 })

    await context.close()
  })
})
