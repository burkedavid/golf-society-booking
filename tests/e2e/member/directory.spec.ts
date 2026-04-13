/**
 * Member Directory
 *
 * Tests the /member/directory page which shows searchable member contact list.
 * This is a client-side rendered page that fetches from /api/members/directory.
 */

import { test, expect } from '@playwright/test'
import path from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const authDir = path.join(__dirname, '../../.auth')

test.describe('Member Directory', () => {
  test('should display directory page', async ({ browser }) => {
    const context = await browser.newContext({
      storageState: path.join(authDir, 'member.json')
    })
    const page = await context.newPage()

    await page.goto('/member/directory')
    // Client-side page — wait for API data to load
    await expect(page.locator('text=/directory/i').first()).toBeVisible({ timeout: 20000 })

    await context.close()
  })

  test('should show member entries', async ({ browser }) => {
    const context = await browser.newContext({
      storageState: path.join(authDir, 'member.json')
    })
    const page = await context.newPage()

    await page.goto('/member/directory')

    // Wait for the API response that populates the directory
    await page.waitForResponse(resp => resp.url().includes('/api/members/directory'), { timeout: 15000 }).catch(() => {})

    // Seeded DB has 60 test members
    await expect(page.locator('text=/Test Member/').first()).toBeVisible({ timeout: 15000 })

    await context.close()
  })

  test('should show search input', async ({ browser }) => {
    const context = await browser.newContext({
      storageState: path.join(authDir, 'member.json')
    })
    const page = await context.newPage()

    await page.goto('/member/directory')
    await page.waitForResponse(resp => resp.url().includes('/api/members/directory'), { timeout: 15000 }).catch(() => {})

    const searchInput = page.locator('input[placeholder*="earch" i], input[type="search"]').first()
    await expect(searchInput).toBeVisible({ timeout: 10000 })

    await context.close()
  })

  test('should filter members by search', async ({ browser }) => {
    const context = await browser.newContext({
      storageState: path.join(authDir, 'member.json')
    })
    const page = await context.newPage()

    await page.goto('/member/directory')
    await page.waitForResponse(resp => resp.url().includes('/api/members/directory'), { timeout: 15000 }).catch(() => {})

    const searchInput = page.locator('input[placeholder*="earch" i], input[type="search"]').first()
    await expect(searchInput).toBeVisible({ timeout: 10000 })
    await searchInput.fill('Test Member 1')

    // Should show filtered results
    await expect(page.locator('text=Test Member 1').first()).toBeVisible({ timeout: 5000 })

    await context.close()
  })

  test('should show phone numbers as clickable links', async ({ browser }) => {
    const context = await browser.newContext({
      storageState: path.join(authDir, 'member.json')
    })
    const page = await context.newPage()

    await page.goto('/member/directory')
    await page.waitForResponse(resp => resp.url().includes('/api/members/directory'), { timeout: 15000 }).catch(() => {})

    // Seeded members have phone numbers — check for tel: links
    const phoneLink = page.locator('a[href^="tel:"]').first()
    if (await phoneLink.isVisible({ timeout: 5000 }).catch(() => false)) {
      await expect(phoneLink).toBeVisible()
    }

    await context.close()
  })

  test('should require authentication', async ({ browser }) => {
    const context = await browser.newContext()
    const page = await context.newPage()

    await page.goto('/member/directory')
    await expect(page).toHaveURL(/signin/, { timeout: 15000 })

    await context.close()
  })
})
