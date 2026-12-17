/**
 * Admin Dashboard Tests
 *
 * Tests cover:
 * - Dashboard header visibility
 * - Statistics and financial actions
 * - Quick action buttons / navigation links
 * - Navigation to members page
 * - Navigation to create outing page
 */

import { test, expect } from '@playwright/test'
import { expectDashboardReady } from '../helpers/wait-utils'
import path from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const authDir = path.join(__dirname, '../../.auth')

test.describe('Admin Dashboard', () => {
  for (const width of [320, 375, 1024, 1366]) {
    test(`can switch between Admin and Member from the directory at ${width}px`, async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json'),
        viewport: { width, height: 812 },
      })
      try {
        const page = await context.newPage()
        await page.goto('/admin/dashboard')
        await expectDashboardReady(page, 'admin')
        const header = page.locator('.app-header:visible')
        const nav = width < 1024 ? page.getByTestId('admin-bottom-nav') : header
        if (width < 1024) {
          const links = nav.getByRole('link')
          await expect(links).toHaveCount(6)
          const rows = await links.evaluateAll(items => items.map(item => item.getBoundingClientRect().top))
          expect(new Set(rows).size).toBe(1)
        }
        await nav.getByRole('link', { name: 'Members', exact: true }).click()
        await expect(page).toHaveURL(/\/admin\/members$/)
        if (width < 1024) {
          const details = page.getByRole('button', { name: /^Details for / }).first()
          await expect(details).toHaveAttribute('aria-expanded', 'false')
          await details.click()
          await expect(details).toHaveAttribute('aria-expanded', 'true')
          await expect(page.getByTestId('edit-member-button').first()).toBeVisible()
        }
        const member = header.getByRole('link', { name: 'Member', exact: true })
        await expect(member).toBeInViewport({ ratio: 1 })
        await member.click()
        await expectDashboardReady(page, 'member')
        await header.getByRole('link', { name: 'Admin', exact: true }).click()
        await expectDashboardReady(page, 'admin')
      } finally {
        await context.close()
      }
    })
  }

  test('should display admin dashboard header', async ({ browser }) => {
    const context = await browser.newContext({
      storageState: path.join(authDir, 'admin.json')
    })
    const page = await context.newPage()

    await page.goto('/admin/dashboard')

    await expectDashboardReady(page, 'admin')

    await context.close()
  })

  test('shows financial actions and expandable statistics', async ({ browser }) => {
    const context = await browser.newContext({
      storageState: path.join(authDir, 'admin.json')
    })
    const page = await context.newPage()

    await page.goto('/admin/dashboard')
    await expectDashboardReady(page, 'admin')

    const main = page.getByRole('main')
    await main.getByRole('button', { name: /in outstanding bookings/ }).click()
    await expect(page.getByRole('dialog', { name: /Money owed/ })).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toBeHidden()

    await main.getByRole('button', { name: /Subscriptions paid/ }).click()
    await expect(page.getByRole('dialog', { name: /Subscriptions/ })).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toBeHidden()

    await main.getByText('All statistics', { exact: true }).click()
    for (const label of ['Members', 'Open outings', 'Pending matches', 'Draft outings', 'Approvals', 'Missing scores']) {
      await expect(page.getByRole('term').filter({ hasText: label })).toBeVisible()
    }

    await context.close()
  })

  test('should show quick action buttons', async ({ browser }) => {
    const context = await browser.newContext({
      storageState: path.join(authDir, 'admin.json'),
      viewport: { width: 1280, height: 720 } // Desktop to see header links
    })
    const page = await context.newPage()

    await page.goto('/admin/dashboard')
    await expectDashboardReady(page, 'admin')

    // Header navigation links (visible on desktop)
    await expect(page.getByRole('link', { name: 'New Outing' })).toBeVisible()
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
    await expectDashboardReady(page, 'admin')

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
    await expectDashboardReady(page, 'admin')

    // Click Create Outing / New Outing link
    await page.getByTestId('create-outing-link').filter({ visible: true }).click()

    await page.waitForURL(/\/admin\/outings\/create/, { timeout: 15000 })

    await context.close()
  })
})
