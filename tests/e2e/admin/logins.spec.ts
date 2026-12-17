/**
 * Admin Login Activity Page
 *
 * Tests cover:
 * - Page renders with heading
 * - Login events displayed from auth setup
 * - Stats cards shown
 * - Purge button visible
 * - Device and browser information displayed
 */

import { test, expect } from '@playwright/test'
import path from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const authDir = path.join(__dirname, '../../.auth')

test.describe('Admin Login Activity', () => {
  test('should display login activity page', async ({ browser }) => {
    const context = await browser.newContext({
      storageState: path.join(authDir, 'admin.json')
    })
    const page = await context.newPage()

    await page.goto('/admin/logins')

    // The page heading is "Login Activity"
    await expect(
      page.getByRole('heading', { name: 'Login Activity', exact: true })
    ).toBeVisible({ timeout: 15000 })

    await context.close()
  })

  test('should show login events from test setup', async ({ browser }) => {
    const context = await browser.newContext({
      storageState: path.join(authDir, 'admin.json')
    })
    const page = await context.newPage()

    await page.goto('/admin/logins')

    const email = process.env.E2E_ADMIN_EMAIL
    if (!email) throw new Error('E2E_ADMIN_EMAIL is required by the login setup')
    await expect(page.locator('td').filter({ hasText: email }).first()).toBeVisible({ timeout: 15000 })

    await context.close()
  })

  test('should show stats cards', async ({ browser }) => {
    const context = await browser.newContext({
      storageState: path.join(authDir, 'admin.json')
    })
    const page = await context.newPage()

    await page.goto('/admin/logins')
    await page.waitForLoadState('networkidle')

    // Stats cards show: Today, Week, Failed, Devices
    // Each card has a CardDescription with the label text
    await expect(page.locator('text=Today').first()).toBeVisible({ timeout: 15000 })
    await expect(page.locator('text=Week').first()).toBeVisible({ timeout: 5000 })
    await expect(page.locator('text=Failed').first()).toBeVisible({ timeout: 5000 })
    await expect(page.locator('text=Devices').first()).toBeVisible({ timeout: 5000 })

    await context.close()
  })

  test('should show purge button', async ({ browser }) => {
    const context = await browser.newContext({
      storageState: path.join(authDir, 'admin.json')
    })
    const page = await context.newPage()

    await page.goto('/admin/logins')
    await page.waitForLoadState('networkidle')

    await expect(page.getByRole('button', { name: 'Purge Old' })).toBeVisible({ timeout: 15000 })

    await context.close()
  })

  test('should show device and status columns in login events', async ({ browser }) => {
    const context = await browser.newContext({
      storageState: path.join(authDir, 'admin.json')
    })
    const page = await context.newPage()

    await page.goto('/admin/logins')
    const table = page.getByRole('table')
    for (const name of ['Device', 'Status']) {
      await expect(table.getByRole('columnheader', { name, exact: true })).toBeVisible({ timeout: 15000 })
    }

    await context.close()
  })
})
