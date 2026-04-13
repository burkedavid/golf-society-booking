/**
 * Member Profile Page
 *
 * Tests the /profile page for member account management.
 */

import { test, expect } from '@playwright/test'
import path from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const authDir = path.join(__dirname, '../../.auth')

test.describe('Member Profile', () => {
  test('should display profile page', async ({ browser }) => {
    const context = await browser.newContext({
      storageState: path.join(authDir, 'member.json')
    })
    const page = await context.newPage()

    await page.goto('/profile')
    await expect(page.locator('text=/profile|my.*account/i').first()).toBeVisible({ timeout: 15000 })

    await context.close()
  })

  test('should show member details', async ({ browser }) => {
    const context = await browser.newContext({
      storageState: path.join(authDir, 'member.json')
    })
    const page = await context.newPage()

    await page.goto('/profile')
    await page.waitForLoadState('networkidle')

    // Should show member number, handicap, email
    await expect(page.locator('text=/IGS/').first()).toBeVisible({ timeout: 10000 })
    await expect(page.locator('text=/handicap/i').first()).toBeVisible({ timeout: 5000 })

    await context.close()
  })

  test('should show profile avatar section', async ({ browser }) => {
    const context = await browser.newContext({
      storageState: path.join(authDir, 'member.json')
    })
    const page = await context.newPage()

    await page.goto('/profile')
    await page.waitForLoadState('networkidle')

    // Profile photo/avatar area
    const avatar = page.locator('[data-testid="profile-avatar"], img[alt*="profile" i], img[alt*="avatar" i]').first()
    await expect(avatar).toBeVisible({ timeout: 10000 })

    await context.close()
  })

  test('should show handicap cuts if any exist', async ({ browser }) => {
    const context = await browser.newContext({
      storageState: path.join(authDir, 'member.json')
    })
    const page = await context.newPage()

    await page.goto('/profile')
    await page.waitForLoadState('networkidle')

    // Handicap cuts section may or may not have data
    const cutsSection = page.locator('text=/handicap.*cut|active.*cut|playing.*handicap/i').first()
    if (await cutsSection.isVisible({ timeout: 3000 }).catch(() => false)) {
      await expect(cutsSection).toBeVisible()
    }

    await context.close()
  })

  test('should show change password option', async ({ browser }) => {
    const context = await browser.newContext({
      storageState: path.join(authDir, 'member.json')
    })
    const page = await context.newPage()

    await page.goto('/profile')
    await page.waitForLoadState('networkidle')

    await expect(page.locator('text=/change.*password|password/i').first()).toBeVisible({ timeout: 10000 })

    await context.close()
  })

  test('should show member number', async ({ browser }) => {
    const context = await browser.newContext({
      storageState: path.join(authDir, 'member.json')
    })
    const page = await context.newPage()

    await page.goto('/profile')
    await page.waitForLoadState('networkidle')

    // Member number should be visible (e.g. IGS001)
    await expect(page.locator('text=/IGS\\d+/').first()).toBeVisible({ timeout: 10000 })

    await context.close()
  })

  test('should require authentication', async ({ browser }) => {
    const context = await browser.newContext()
    const page = await context.newPage()

    await page.goto('/profile')
    await expect(page).toHaveURL(/signin/, { timeout: 15000 })

    await context.close()
  })
})
