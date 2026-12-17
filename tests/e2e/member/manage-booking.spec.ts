/**
 * E2E Test: Member Manage Booking Page
 *
 * Tests cover:
 * - Viewing the manage booking page with outing details
 * - Booking details display (guests, meals, payment reference)
 * - Payment reference visibility
 * - Cancel booking option presence
 */

import { test, expect, BrowserContext } from '@playwright/test'
import path from 'path'
import { fileURLToPath } from 'url'
import {
  createTestOuting,
  deleteTestOuting,
  createTestBooking,
  uniqueName,
  TestOuting,
  TestBooking,
} from '../helpers/api'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const authDir = path.join(__dirname, '../../.auth')

test.describe('Manage Booking', () => {
  test.describe.configure({ mode: 'serial' })

  let adminContext: BrowserContext
  let memberContext: BrowserContext
  let testOuting: TestOuting | null = null
  let testBooking: TestBooking | null = null

  test.beforeAll(async ({ browser }) => {
    test.setTimeout(60000)

    adminContext = await browser.newContext({
      storageState: path.join(authDir, 'admin.json'),
    })

    memberContext = await browser.newContext({
      storageState: path.join(authDir, 'member.json'),
    })

    testOuting = await createTestOuting(adminContext, {
      name: uniqueName('MB-Manage Test'),
      status: 'open',
      mealOrderingEnabled: false,
    })

    testBooking = await createTestBooking(memberContext, {
      outingId: testOuting.id,
    })
  })

  test.afterAll(async () => {
    if (testOuting) {
      await deleteTestOuting(adminContext, testOuting.id)
    }
    await adminContext.close()
    await memberContext.close()
  })

  test('should display manage booking page', async ({ browser }) => {
    const context = await browser.newContext({
      storageState: path.join(authDir, 'member.json'),
    })
    const page = await context.newPage()

    await page.goto(`/manage-booking/${testBooking!.id}`)

    await expect(page.locator(`text=${testOuting!.name}`)).toBeVisible({ timeout: 15000 })

    await context.close()
  })

  test('should show booking details', async ({ browser }) => {
    const context = await browser.newContext({
      storageState: path.join(authDir, 'member.json'),
    })
    const page = await context.newPage()

    await page.goto(`/manage-booking/${testBooking!.id}`)

    // Wait for page to load with outing name
    await expect(page.locator(`text=${testOuting!.name}`)).toBeVisible({ timeout: 15000 })

    // Booking details should be visible (venue, date, price info)
    await expect(page.locator('text=/booking|details|update|cancel/i').first()).toBeVisible({ timeout: 10000 })

    await context.close()
  })

  test('members see the booking transfer reference without a payment status', async ({ browser }) => {
    const context = await browser.newContext({
      storageState: path.join(authDir, 'member.json'),
    })
    const page = await context.newPage()

    await page.goto(`/manage-booking/${testBooking!.id}`)

    // Wait for page to load
    await expect(page.locator(`text=${testOuting!.name}`)).toBeVisible({ timeout: 15000 })

    const reference = testBooking!.paymentReference
    expect(reference).toBeTruthy()
    const copy = page.getByRole('button', { name: `Copy transfer reference ${reference}`, exact: true })
    await expect(copy).toContainText('Transfer reference')
    await expect(copy).toContainText(reference)
    await expect(page.getByText(/payment status|^paid$|^pending$|balance due/i)).toHaveCount(0)

    await context.close()
  })

  test('should show cancel option', async ({ browser }) => {
    const context = await browser.newContext({
      storageState: path.join(authDir, 'member.json'),
    })
    const page = await context.newPage()

    await page.goto(`/manage-booking/${testBooking!.id}`)

    // Wait for page to load
    await expect(page.locator(`text=${testOuting!.name}`)).toBeVisible({ timeout: 15000 })

    // Cancel booking button should be present
    const cancelButton = page.locator('button:has-text("Cancel Booking")')
    await expect(cancelButton).toBeVisible({ timeout: 10000 })

    // Do not click it - just verify it exists

    await context.close()
  })
})
