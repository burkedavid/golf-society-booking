/**
 * Admin API Documentation Page
 *
 * Tests the /admin/api-docs page.
 */

import { test, expect } from '@playwright/test'
import path from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const authDir = path.join(__dirname, '../../.auth')

test.describe('Admin API Docs', () => {
  test('should display API documentation page', async ({ browser }) => {
    const context = await browser.newContext({
      storageState: path.join(authDir, 'admin.json')
    })
    const page = await context.newPage()

    await page.goto('/admin/api-docs')
    await expect(page.locator('text=/api.*doc|documentation/i').first()).toBeVisible({ timeout: 15000 })

    await context.close()
  })

  test('should show API endpoint sections', async ({ browser }) => {
    const context = await browser.newContext({
      storageState: path.join(authDir, 'admin.json')
    })
    const page = await context.newPage()

    await page.goto('/admin/api-docs')
    await page.waitForLoadState('networkidle')

    // Should show endpoint methods
    await expect(page.locator('text=/GET|POST|PUT|DELETE/').first()).toBeVisible({ timeout: 10000 })

    await context.close()
  })

  test('should show authentication information', async ({ browser }) => {
    const context = await browser.newContext({
      storageState: path.join(authDir, 'admin.json')
    })
    const page = await context.newPage()

    await page.goto('/admin/api-docs')
    await page.waitForLoadState('networkidle')

    await expect(page.locator('text=/auth|admin|authenticated/i').first()).toBeVisible({ timeout: 10000 })

    await context.close()
  })

  test('should be accessible only to admin', async ({ browser }) => {
    const context = await browser.newContext({
      storageState: path.join(authDir, 'member.json')
    })
    const page = await context.newPage()

    await page.goto('/admin/api-docs')
    await expect(page).toHaveURL(/signin/, { timeout: 15000 })

    await context.close()
  })
})
