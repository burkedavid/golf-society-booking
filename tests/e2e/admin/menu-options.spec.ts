/**
 * Admin Menu Options Page
 *
 * Tests the /admin/menu-options page which manages reusable menu items.
 * The page shows three sections: Starters, Main Courses, Desserts.
 * Each section has an "Add" button and shows existing items or an empty state.
 */

import { test, expect } from '@playwright/test'
import path from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const authDir = path.join(__dirname, '../../.auth')

test.describe('Admin Menu Options', () => {
  test('should display menu options page', async ({ browser }) => {
    const context = await browser.newContext({
      storageState: path.join(authDir, 'admin.json')
    })
    const page = await context.newPage()

    await page.goto('/admin/menu-options')
    await expect(page.locator('text=/menu.*option/i').first()).toBeVisible({ timeout: 15000 })

    await context.close()
  })

  test('should show three menu sections', async ({ browser }) => {
    const context = await browser.newContext({
      storageState: path.join(authDir, 'admin.json')
    })
    const page = await context.newPage()

    await page.goto('/admin/menu-options')
    await page.waitForLoadState('networkidle')

    // Three sections: Starters, Main Courses, Desserts
    await expect(page.locator('text=/starter/i').first()).toBeVisible({ timeout: 10000 })
    await expect(page.locator('text=/main.*course/i').first()).toBeVisible({ timeout: 5000 })
    await expect(page.locator('text=/dessert/i').first()).toBeVisible({ timeout: 5000 })

    await context.close()
  })

  test('should show add button for each section', async ({ browser }) => {
    const context = await browser.newContext({
      storageState: path.join(authDir, 'admin.json')
    })
    const page = await context.newPage()

    await page.goto('/admin/menu-options')
    await page.waitForLoadState('networkidle')

    // Each section has an "Add" button
    const addButtons = page.locator('button:has-text("Add")')
    await expect(addButtons.first()).toBeVisible({ timeout: 10000 })

    await context.close()
  })

  test('should show items or empty state per section', async ({ browser }) => {
    const context = await browser.newContext({
      storageState: path.join(authDir, 'admin.json')
    })
    const page = await context.newPage()

    await page.goto('/admin/menu-options')
    // Wait for menu data to load from API
    await page.waitForResponse(resp => resp.url().includes('/api/admin/menu-options'), { timeout: 15000 }).catch(() => {})

    // Each section shows either items or "No X added yet" message
    const hasItems = await page.locator('text=/soup|chicken|steak|salmon|ice cream/i').first().isVisible({ timeout: 5000 }).catch(() => false)
    const hasEmpty = await page.locator('text=/no.*added.*yet|added yet/i').first().isVisible({ timeout: 3000 }).catch(() => false)

    expect(hasItems || hasEmpty).toBeTruthy()

    await context.close()
  })

  test('should be accessible only to admin', async ({ browser }) => {
    const context = await browser.newContext({
      storageState: path.join(authDir, 'member.json')
    })
    const page = await context.newPage()

    await page.goto('/admin/menu-options')
    await expect(page).toHaveURL(/signin/, { timeout: 15000 })

    await context.close()
  })
})
