/**
 * Regression tests for the Critical findings in docs/ux-review-2026-09 (member side).
 *
 *  #3  Reducing the guest count must not wipe guest details already typed
 *  #10 Profile handicap: out-of-range or empty is rejected with a visible message,
 *      never silently saved as the old value or coerced to 0
 *  #9  Turnstile failure path: if the Cloudflare script cannot load, the sign-up
 *      form shows a message with Retry instead of spinning forever
 */

import { test, expect } from '@playwright/test'
import path from 'path'
import { fileURLToPath } from 'url'
import { createTestOuting, deleteTestOuting, uniqueName } from '../helpers/api'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const authDir = path.join(__dirname, '../../.auth')

test.describe('Critical fixes: member flows', () => {

  test('#3 reducing then increasing the guest count keeps guest details', async ({ browser }) => {
    const adminContext = await browser.newContext({ storageState: path.join(authDir, 'admin.json') })
    const outing = await createTestOuting(adminContext, {
      name: uniqueName('E2E Guest Resize'),
      guestsEnabled: true,
      maxGuests: 3,
      mealOrderingEnabled: false,
    })

    const memberContext = await browser.newContext({ storageState: path.join(authDir, 'member.json') })
    const page = await memberContext.newPage()
    try {
      await page.goto(`/book/${outing.id}`)
      const guestSelect = page.getByTestId('guest-count-select')
      await expect(guestSelect).toBeVisible({ timeout: 15000 })

      // Two guests, fill both names and handicaps
      await guestSelect.click()
      await page.locator('[role="option"]').filter({ hasText: /^2 guests$/ }).click()
      await page.locator('#guestName0').fill('Alpha Guest')
      await page.locator('#guestHandicap0').fill('12')
      await page.locator('#guestName1').fill('Beta Guest')

      // Down to one guest: guest 1 must survive untouched
      await guestSelect.click()
      await page.locator('[role="option"]').filter({ hasText: /^1 guest$/ }).click()
      await expect(page.locator('#guestName0')).toHaveValue('Alpha Guest')
      await expect(page.locator('#guestHandicap0')).toHaveValue('12')
      await expect(page.locator('#guestName1')).toHaveCount(0)

      // Back up to two: guest 1 still intact, guest 2 slot is fresh
      await guestSelect.click()
      await page.locator('[role="option"]').filter({ hasText: /^2 guests$/ }).click()
      await expect(page.locator('#guestName0')).toHaveValue('Alpha Guest')
      await expect(page.locator('#guestName1')).toHaveValue('')
    } finally {
      await memberContext.close()
      await deleteTestOuting(adminContext, outing.id)
      await adminContext.close()
    }
  })

  test('#10 profile rejects an empty or out-of-range handicap with a visible message', async ({ browser }) => {
    const context = await browser.newContext({ storageState: path.join(authDir, 'member.json') })
    const page = await context.newPage()
    try {
      await page.goto('/profile')
      await expect(page.getByTestId('bottom-nav')).toBeAttached()
      const handicap = page.locator('#handicap').filter({ visible: true })
      await expect(handicap).toBeVisible({ timeout: 15000 })
      const original = await handicap.inputValue()
      const saveButton = page.locator('form button[type="submit"]').first()
      const fieldError = page.getByRole('alert').filter({ hasText: 'Handicap must be between 0 and 54' })

      // Empty must not be coerced to 0
      await handicap.fill('')
      await saveButton.click()
      await expect(fieldError).toBeVisible()

      // Out of range must be rejected, not silently dropped
      await handicap.fill('60')
      await saveButton.click()
      await expect(fieldError).toBeVisible()

      // Valid value saves and the message clears; restore the original so other specs are unaffected
      await handicap.fill(original)
      await saveButton.click()
      await expect(fieldError).toHaveCount(0)
      await expect(page.getByText(/profile updated/i).first()).toBeVisible({ timeout: 10000 })
      await expect(handicap).toHaveValue(original)
    } finally {
      await context.close()
    }
  })

  test('#9 sign-up shows a retryable message when the security check cannot load', async ({ browser }) => {
    const context = await browser.newContext()
    const page = await context.newPage()
    try {
      // Simulate an ad blocker / DNS filter: the Cloudflare script never arrives
      await page.route('**/challenges.cloudflare.com/**', route => route.abort())

      await page.goto('/auth/signin')
      await page.getByTestId('signup-tab-button').click()
      await page.fill('input#signup-name', 'Turnstile Failure Test')
      await page.fill('input#signup-email', `turnstile-fail-${Date.now()}@example.com`)
      await page.fill('input#signup-password', 'TestPassword123!')
      await page.fill('input#signup-phone', '07700 900997')
      await page.locator('input[name="bornInIreland"]').first().check()
      await page.fill('input#signup-handicap', '18')
      await page.getByTestId('create-account-button').click()

      // The captcha panel only renders when a Turnstile site key is configured
      const errorPanel = page.getByRole('alert').filter({ hasText: /security check couldn.t load/i })
      const pendingPanel = page.getByText(/security check/i).first()
      await expect(pendingPanel.or(errorPanel).first()).toBeVisible({ timeout: 10000 }).catch(() => {})
      if (!(await pendingPanel.isVisible().catch(() => false)) && !(await errorPanel.isVisible().catch(() => false))) {
        test.skip(true, 'Turnstile is not configured on this environment')
      }

      // Script failure or the 15 s timeout must surface a message, not an endless spinner
      await expect(errorPanel).toBeVisible({ timeout: 25000 })
      const retry = errorPanel.getByRole('button', { name: 'Retry' })
      await expect(retry).toBeVisible()
      const box = await retry.boundingBox()
      expect(box!.height).toBeGreaterThanOrEqual(44)

      // Retry re-mounts the widget. With the script still blocked it will either show the
      // pending state or fail again with the same Retry offer; either way the form is
      // never left as a dead spinner with no way forward.
      await retry.click()
      await expect(
        page.getByText(/security check in progress|security check couldn.t load/i).first()
      ).toBeVisible({ timeout: 20000 })
      await expect(page.getByTestId('create-account-button')).toBeVisible()
    } finally {
      await context.close()
    }
  })
})
