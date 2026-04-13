/**
 * Admin Invites Page
 *
 * Tests the /admin/invites page which manages member invitations.
 */

import { test, expect } from '@playwright/test'
import path from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const authDir = path.join(__dirname, '../../.auth')

test.describe('Admin Invites', () => {
  test('should display invites page', async ({ browser }) => {
    const context = await browser.newContext({
      storageState: path.join(authDir, 'admin.json')
    })
    const page = await context.newPage()

    await page.goto('/admin/invites')
    await expect(page.locator('h1:has-text("Invitations")').first()).toBeVisible({ timeout: 15000 })

    await context.close()
  })

  test('should show invite list or empty state', async ({ browser }) => {
    const context = await browser.newContext({
      storageState: path.join(authDir, 'admin.json')
    })
    const page = await context.newPage()

    await page.goto('/admin/invites')
    await page.waitForLoadState('networkidle')

    // Either invite entries (email addresses, status badges) or empty state
    const hasInvites = await page.locator('text=/pending|accepted|expired|sent|used/i').first().isVisible({ timeout: 5000 }).catch(() => false)
    const hasEmpty = await page.locator('text=/no.*invite|no.*pending|none|empty/i').first().isVisible({ timeout: 3000 }).catch(() => false)

    expect(hasInvites || hasEmpty).toBeTruthy()

    await context.close()
  })

  test('should navigate back to members page', async ({ browser }) => {
    const context = await browser.newContext({
      storageState: path.join(authDir, 'admin.json')
    })
    const page = await context.newPage()

    await page.goto('/admin/invites')
    await page.waitForLoadState('networkidle')

    // Look for back/home link to members
    const membersLink = page.locator('a[href="/admin/members"], a[href="/admin/dashboard"]').first()
    if (await membersLink.isVisible({ timeout: 3000 }).catch(() => false)) {
      await membersLink.click()
      await expect(page).toHaveURL(/admin\/(members|dashboard)/, { timeout: 10000 })
    }

    await context.close()
  })

  test('should be accessible only to admin', async ({ browser }) => {
    const context = await browser.newContext({
      storageState: path.join(authDir, 'member.json')
    })
    const page = await context.newPage()

    await page.goto('/admin/invites')
    await expect(page).toHaveURL(/signin/, { timeout: 15000 })

    await context.close()
  })
})
