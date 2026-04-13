/**
 * Admin Dashboard Tests
 *
 * Tests cover:
 * - Dashboard header visibility
 * - Stats cards display
 * - Quick action buttons / navigation links
 * - Navigation to members page
 * - Navigation to create outing page
 */

import { test, expect } from '@playwright/test'
import path from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const authDir = path.join(__dirname, '../../.auth')

test.describe('Admin Dashboard', () => {
  test('should display admin dashboard header', async ({ browser }) => {
    const context = await browser.newContext({
      storageState: path.join(authDir, 'admin.json')
    })
    const page = await context.newPage()

    await page.goto('/admin/dashboard')

    await expect(page.locator('[data-testid="admin-dashboard-header"]')).toBeVisible({ timeout: 15000 })

    await context.close()
  })

  test('should display stats cards', async ({ browser }) => {
    const context = await browser.newContext({
      storageState: path.join(authDir, 'admin.json')
    })
    const page = await context.newPage()

    await page.goto('/admin/dashboard')
    await expect(page.locator('[data-testid="admin-dashboard-header"]')).toBeVisible({ timeout: 15000 })

    // Stats cards show labels like Open, Draft, Members, Matches, Owed, Subs, Approval, Scores
    await expect(page.locator('text=/Members/i').first()).toBeVisible()
    await expect(page.locator('text=/Open/i').first()).toBeVisible()
    await expect(page.locator('text=/Matches/i').first()).toBeVisible()

    await context.close()
  })

  test('should show quick action buttons', async ({ browser }) => {
    const context = await browser.newContext({
      storageState: path.join(authDir, 'admin.json'),
      viewport: { width: 1280, height: 720 } // Desktop to see header links
    })
    const page = await context.newPage()

    await page.goto('/admin/dashboard')
    await expect(page.locator('[data-testid="admin-dashboard-header"]')).toBeVisible({ timeout: 15000 })

    // Header navigation links (visible on desktop)
    await expect(page.locator('[data-testid="create-outing-link"]')).toBeVisible()
    await expect(page.locator('a[href="/admin/members"]').first()).toBeVisible()
    await expect(page.locator('a[href="/admin/competitions"]').first()).toBeVisible()
    await expect(page.locator('a[href="/admin/courses"]').first()).toBeVisible()

    await context.close()
  })

  test('should navigate to members page', async ({ browser }) => {
    const context = await browser.newContext({
      storageState: path.join(authDir, 'admin.json'),
      viewport: { width: 1280, height: 720 }
    })
    const page = await context.newPage()

    await page.goto('/admin/dashboard')
    await expect(page.locator('[data-testid="admin-dashboard-header"]')).toBeVisible({ timeout: 15000 })

    // Click Members link in header
    await page.locator('a[href="/admin/members"]').first().click()

    await page.waitForURL(/\/admin\/members/, { timeout: 15000 })

    // Expect members page heading
    await expect(
      page.locator('[data-testid="members-header"]')
        .or(page.locator('h1:has-text("Members")'))
        .first()
    ).toBeVisible({ timeout: 15000 })

    await context.close()
  })

  test('should navigate to create outing page', async ({ browser }) => {
    const context = await browser.newContext({
      storageState: path.join(authDir, 'admin.json'),
      viewport: { width: 1280, height: 720 }
    })
    const page = await context.newPage()

    await page.goto('/admin/dashboard')
    await expect(page.locator('[data-testid="admin-dashboard-header"]')).toBeVisible({ timeout: 15000 })

    // Click Create Outing / New Outing link
    await page.locator('[data-testid="create-outing-link"]').click()

    await page.waitForURL(/\/admin\/outings\/create/, { timeout: 15000 })

    await context.close()
  })
})
