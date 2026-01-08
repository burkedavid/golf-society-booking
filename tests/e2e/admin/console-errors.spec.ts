/**
 * Console Error Detection Test
 *
 * This test specifically checks for console errors on admin pages
 * to catch React warnings and other issues that might be hidden.
 */

import { test, expect, BrowserContext } from '@playwright/test'
import path from 'path'
import { fileURLToPath } from 'url'
import {
  createTestOuting,
  deleteTestOuting,
  createTestBooking,
  uniqueName,
  TestOuting
} from '../helpers/api'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const authDir = path.join(__dirname, '../../.auth')

test.describe('Console Error Detection', () => {
  let adminContext: BrowserContext
  let memberContext: BrowserContext
  let testOuting: TestOuting | null = null

  test.beforeAll(async ({ browser }) => {
    adminContext = await browser.newContext({
      storageState: path.join(authDir, 'admin.json')
    })
    memberContext = await browser.newContext({
      storageState: path.join(authDir, 'member.json')
    })

    // Create a test outing with a booking (meals disabled for simpler test)
    testOuting = await createTestOuting(adminContext, {
      name: uniqueName('E2E Console Test'),
      eventType: 'golf_outing',
      capacity: 40,
      memberPrice: 75,
      guestPrice: 85,
      status: 'open',
      mealOrderingEnabled: false,
      guestsEnabled: true
    })

    // Create a booking for the test member
    await createTestBooking(memberContext, {
      outingId: testOuting.id,
      guests: [{ name: 'Test Guest', handicap: 18 }]
    })
  })

  test.afterAll(async () => {
    if (testOuting) {
      await deleteTestOuting(adminContext, testOuting.id)
    }
    await adminContext.close()
    await memberContext.close()
  })

  test('admin booking page without meals should have no console errors', async ({ browser }) => {
    const context = await browser.newContext({
      storageState: path.join(authDir, 'admin.json')
    })
    const page = await context.newPage()

    const consoleErrors: string[] = []
    const consoleWarnings: string[] = []

    // Capture console messages
    page.on('console', msg => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text())
      } else if (msg.type() === 'warning') {
        // Filter out known non-critical warnings
        const text = msg.text()
        if (!text.includes('DevTools') && !text.includes('Download the React DevTools')) {
          consoleWarnings.push(text)
        }
      }
    })

    // Capture page errors
    page.on('pageerror', err => {
      consoleErrors.push(`PAGE ERROR: ${err.message}`)
    })

    // Navigate to the booking page
    await page.goto(`/admin/bookings/${testOuting!.id}`)
    await page.waitForLoadState('networkidle')
    // Wait for page to be fully hydrated by checking for main content
    await expect(page.locator('h1').or(page.locator('[data-testid="booking-card"]')).or(page.getByText(/booking/i)).first()).toBeVisible({ timeout: 10000 })

    // Log any errors found for debugging
    if (consoleErrors.length > 0) {
      console.log('\n=== CONSOLE ERRORS ===')
      consoleErrors.forEach((err, i) => console.log(`${i + 1}. ${err}`))
    }

    if (consoleWarnings.length > 0) {
      console.log('\n=== CONSOLE WARNINGS ===')
      consoleWarnings.forEach((warn, i) => console.log(`${i + 1}. ${warn}`))
    }

    // Assert no errors
    expect(consoleErrors, `Found ${consoleErrors.length} console errors`).toHaveLength(0)

    await context.close()
  })

  test('admin pages should have no console errors across navigation', async ({ browser }) => {
    const context = await browser.newContext({
      storageState: path.join(authDir, 'admin.json')
    })
    const page = await context.newPage()

    const allErrors: { page: string; error: string }[] = []
    const allWarnings: { page: string; warning: string }[] = []
    const failedRequests: { page: string; url: string; status: number }[] = []

    // Capture console messages
    page.on('console', msg => {
      const url = page.url()
      if (msg.type() === 'error') {
        allErrors.push({ page: url, error: msg.text() })
      } else if (msg.type() === 'warning') {
        const text = msg.text()
        if (!text.includes('DevTools') && !text.includes('Download the React DevTools')) {
          allWarnings.push({ page: url, warning: text })
        }
      }
    })

    page.on('pageerror', err => {
      allErrors.push({ page: page.url(), error: `PAGE ERROR: ${err.message}` })
    })

    // Capture failed network requests
    page.on('response', response => {
      if (response.status() >= 400) {
        failedRequests.push({
          page: page.url(),
          url: response.url(),
          status: response.status()
        })
      }
    })

    // Test multiple admin pages (only pages that exist)
    const pagesToTest = [
      '/admin/dashboard',
      '/admin/outings/create',
      '/admin/members',
      '/admin/courses',
      `/admin/bookings/${testOuting!.id}`
    ]

    for (const testPath of pagesToTest) {
      await page.goto(testPath)
      await page.waitForLoadState('networkidle')
      // Wait for any content to render to ensure React hydration is complete
      await expect(page.locator('h1, main, [role="main"], [data-testid]').first()).toBeVisible({ timeout: 10000 })
    }

    // Log results
    if (failedRequests.length > 0) {
      console.log('\n=== FAILED NETWORK REQUESTS ===')
      failedRequests.forEach((r, i) => console.log(`${i + 1}. [${r.status}] ${r.url} (on ${r.page})`))
    }

    if (allErrors.length > 0) {
      console.log('\n=== ALL CONSOLE ERRORS ===')
      allErrors.forEach((e, i) => console.log(`${i + 1}. [${e.page}] ${e.error.substring(0, 200)}`))
    }

    if (allWarnings.length > 0) {
      console.log('\n=== ALL CONSOLE WARNINGS ===')
      allWarnings.forEach((w, i) => console.log(`${i + 1}. [${w.page}] ${w.warning.substring(0, 200)}`))
    }

    // Filter out expected 404s (like favicon.ico which is common)
    const significantErrors = allErrors.filter(e => !e.error.includes('favicon'))

    expect(significantErrors, `Found ${significantErrors.length} console errors across admin pages`).toHaveLength(0)

    await context.close()
  })
})
