/**
 * Regression tests for the Critical findings in docs/ux-review-2026-09 (admin side).
 *
 *  #1  Subscription reset dialogs state the UNFILTERED member count
 *  #4  Switching admin tabs with unsaved scores asks before discarding
 *  #5  Member edit modal re-seeds from the member on every open
 *  #6  A generated temporary password cannot be dismissed by a backdrop tap or Escape
 *  #11 Cancelling an outing with bookings asks for confirmation and shows the count
 *  #12 Promote to Admin needs a typed confirmation; Demote exists with self/last-admin guards
 *  #13 Podium prize dropdowns exclude guests when guests are not podium-eligible
 */

import { test, expect, type BrowserContext } from '@playwright/test'
import path from 'path'
import { fileURLToPath } from 'url'
import {
  createTestOuting,
  deleteTestOuting,
  createTestMember,
  deleteTestMember,
  createTestBooking,
  createTestCourse,
  deleteTestCourse,
  createTestTee,
  setupOutingCourse,
  uniqueName,
} from '../helpers/api'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const authDir = path.join(__dirname, '../../.auth')

const adminState = { storageState: path.join(authDir, 'admin.json') }
const memberState = { storageState: path.join(authDir, 'member.json') }

test.describe('Critical fixes: admin flows', () => {

  test('#1 subscription reset dialog shows the full member count even when the list is filtered', async ({ browser }) => {
    const context = await browser.newContext(adminState)
    const page = await context.newPage()
    try {
      await page.goto('/admin/members?search=zzz-no-such-member-zzz')
      await expect(page.getByTestId('admin-bottom-nav')).toBeAttached()
      await expect(page.getByRole('heading', { name: /^Members \(0\)$/ })).toBeVisible({ timeout: 15000 })

      await page.locator('summary').filter({ hasText: 'Subscriptions' }).click()
      await page.getByTestId('reset-subscriptions').filter({ visible: true }).click()
      const dialog = page.getByRole('alertdialog').or(page.getByRole('dialog')).first()
      await expect(dialog).toBeVisible()
      await expect(dialog.getByText('Members affected:')).toBeVisible()
      const affected = dialog.getByText(/^All \d+$/)
      await expect(affected).toBeVisible()
      const count = parseInt((await affected.innerText()).replace(/\D/g, ''), 10)
      expect(count, 'dialog count must be the unfiltered member total, not the filtered 0').toBeGreaterThan(0)

      await page.keyboard.press('Escape')
      await expect(dialog).toBeHidden()
    } finally {
      await context.close()
    }
  })

  test.describe('member row actions', () => {
    let adminContext: BrowserContext
    let member: Awaited<ReturnType<typeof createTestMember>>

    test.beforeAll(async ({ browser }) => {
      adminContext = await browser.newContext(adminState)
      member = await createTestMember(adminContext, { name: uniqueName('E2E Reseed Rory'), handicap: 18 })
    })
    test.afterAll(async () => {
      if (member) await deleteTestMember(adminContext, member.id)
      await adminContext.close()
    })

    test('#5 abandoned edits are not replayed when the edit modal is reopened', async () => {
      const page = await adminContext.newPage()
      try {
        await page.goto(`/admin/members?search=${encodeURIComponent(member.name)}`)
        const row = page.getByRole('row').filter({ hasText: member.name })
        await expect(row).toBeVisible({ timeout: 15000 })

        // Start an edit, then abandon it
        await row.getByTestId('edit-member-button').click()
        const dialog = page.getByRole('dialog')
        await expect(dialog.locator('#handicap')).toHaveValue('18')
        await dialog.locator('#handicap').fill('5')
        await page.keyboard.press('Escape')
        await expect(dialog).toBeHidden()

        // Reopen: the abandoned value must be gone
        await row.getByTestId('edit-member-button').click()
        await expect(dialog.locator('#handicap')).toHaveValue('18')
        await page.keyboard.press('Escape')
      } finally {
        await page.close()
      }
    })

    test('#6 a generated temporary password survives a backdrop tap and Escape', async () => {
      test.setTimeout(120000) // password hashing + reset can be slow on the dev server
      const page = await adminContext.newPage()
      try {
        await page.goto(`/admin/members?search=${encodeURIComponent(member.name)}`)
        const row = page.getByRole('row').filter({ hasText: member.name })
        await expect(row).toBeVisible({ timeout: 15000 })

        await row.getByTestId('reset-password-button').click()
        const dialog = page.getByRole('dialog')
        await dialog.getByRole('button', { name: /^Reset Password$/ }).click()
        // The Done button only exists on the success panel (the phrase "Temporary Password" also
        // appears in the pre-generation copy, so it is not a safe signal). Hashing takes a moment.
        const done = dialog.getByRole('button', { name: 'Done' })
        await expect(done).toBeVisible({ timeout: 20000 })

        // Neither Escape nor clicking the backdrop may close it now. Radix keeps a closing
        // dialog mounted during its exit animation, so wait past that before asserting.
        await page.keyboard.press('Escape')
        await page.waitForTimeout(700)
        await expect(dialog).toHaveCount(1)
        await expect(dialog.getByText('Temporary Password').first()).toBeVisible()
        await page.mouse.click(5, 5)
        await page.waitForTimeout(700)
        await expect(dialog).toHaveCount(1)
        await expect(dialog.getByText('Temporary Password').first()).toBeVisible()

        // Only Done closes it
        await done.click()
        await expect(dialog).toBeHidden()
      } finally {
        await page.close()
      }
    })

    test('#12 Promote to Admin requires a typed confirmation', async () => {
      const page = await adminContext.newPage()
      try {
        await page.goto(`/admin/members?search=${encodeURIComponent(member.name)}`)
        const row = page.getByRole('row').filter({ hasText: member.name })
        await expect(row).toBeVisible({ timeout: 15000 })

        await row.getByTestId('promote-admin-button').click()
        const dialog = page.getByRole('dialog')
        const confirm = dialog.getByTestId('confirm-promote-button')
        await expect(confirm).toBeDisabled()
        const input = dialog.getByPlaceholder(/to confirm/i)
        await input.fill('wrong')
        await expect(confirm).toBeDisabled()
        await input.fill('PROMOTE')
        await expect(confirm).toBeEnabled()
        // Do not actually promote from the UI; close instead
        await page.keyboard.press('Escape')
      } finally {
        await page.close()
      }
    })

    test('#12 demote exists and refuses self-demotion; promote then demote round-trips via the API', async () => {
      const api = adminContext.request
      const me = await (await api.get('/api/profile')).json()
      const selfId = me.id ?? me.user?.id
      expect(selfId).toBeTruthy()

      const selfDemote = await api.post(`/api/admin/members/${selfId}`, { data: { action: 'demote-to-member' } })
      expect(selfDemote.status()).toBe(400)
      expect((await selfDemote.json()).error).toMatch(/cannot demote yourself/i)

      const promote = await api.post(`/api/admin/members/${member.id}`, { data: { action: 'promote-to-admin' } })
      expect(promote.ok()).toBeTruthy()

      // The row now offers Demote instead of Promote
      const page = await adminContext.newPage()
      try {
        await page.goto(`/admin/members?search=${encodeURIComponent(member.name)}`)
        const row = page.getByRole('row').filter({ hasText: member.name })
        await expect(row.getByTestId('demote-admin-button')).toBeVisible({ timeout: 15000 })
        await expect(row.getByTestId('promote-admin-button')).toHaveCount(0)
      } finally {
        await page.close()
      }

      const demote = await api.post(`/api/admin/members/${member.id}`, { data: { action: 'demote-to-member' } })
      expect(demote.ok()).toBeTruthy()
      const again = await api.post(`/api/admin/members/${member.id}`, { data: { action: 'demote-to-member' } })
      expect(again.status()).toBe(400)
    })
  })

  test('#11 cancelling an outing that has bookings asks for confirmation and names the count', async ({ browser }) => {
    const adminContext = await browser.newContext(adminState)
    const memberContext = await browser.newContext(memberState)
    const outing = await createTestOuting(adminContext, { name: uniqueName('E2E Cancel Confirm'), guestsEnabled: false })
    await createTestBooking(memberContext, { outingId: outing.id })
    const page = await adminContext.newPage()
    try {
      await page.goto(`/admin/bookings/${outing.id}`)
      await expect(page.getByTestId('admin-bottom-nav')).toBeAttached()
      await page.getByText('Outing tools', { exact: true }).click()
      await page.getByTestId('edit-outing-button').filter({ visible: true }).click()
      const dialog = page.getByRole('dialog')
      await expect(dialog).toBeVisible({ timeout: 15000 })

      await dialog.getByRole('combobox').filter({ hasText: /Open/ }).click()
      await page.getByRole('option', { name: /^Cancelled$/ }).click()
      await dialog.getByTestId('save-outing-button').click()

      const confirm = page.getByRole('alertdialog')
      await expect(confirm).toBeVisible()
      await expect(confirm.getByText(/Cancel this outing\?/)).toBeVisible()
      await expect(confirm.getByText(/1 member/)).toBeVisible()
      await expect(confirm.getByText(/No email is sent automatically/)).toBeVisible()

      // Keep as is: nothing changes on the server
      await confirm.getByRole('button', { name: /Keep as is/ }).click()
      await expect(confirm).toBeHidden()
      const check = await (await adminContext.request.get(`/api/outings/${outing.id}`)).json()
      expect((check.outing ?? check).status).toBe('open')
    } finally {
      await page.close()
      await deleteTestOuting(adminContext, outing.id)
      await memberContext.close()
      await adminContext.close()
    }
  })

  test.describe('scores tab', () => {
    let adminContext: BrowserContext
    let memberContext: BrowserContext
    let outingId: string
    let courseId: string
    let memberId: string

    test.beforeAll(async ({ browser }) => {
      test.setTimeout(90000)
      adminContext = await browser.newContext(adminState)
      memberContext = await browser.newContext(memberState)
      const course = await createTestCourse(adminContext, { name: uniqueName('E2E Podium Course') })
      courseId = course.id
      const tee = await createTestTee(adminContext, course.id, { name: 'White', par: 72, courseRating: 72, slopeRating: 125 })
      const outing = await createTestOuting(adminContext, {
        name: uniqueName('E2E Podium'),
        eventType: 'golf_outing',
        date: new Date(),
        guestsEnabled: true,
        maxGuests: 2,
      })
      outingId = outing.id
      await setupOutingCourse(adminContext, outing.id, tee.id)
      const booking = await createTestBooking(memberContext, {
        outingId: outing.id,
        guests: [{ name: 'Podium Guest', handicap: 10 }],
      })
      memberId = booking.userId
      // Bulk score save, as the admin Scores tab does (the createTestScore helper predates this shape)
      const saved = await adminContext.request.post(`/api/admin/outings/${outing.id}/scores`, {
        data: {
          scores: [
            { playerId: memberId, isGuest: false, bookingId: booking.id, totalPoints: 30 },
            { guestName: 'Podium Guest', isGuest: true, bookingId: booking.id, totalPoints: 40 },
          ],
        },
      })
      expect(saved.ok(), await saved.text()).toBeTruthy()
    })
    test.afterAll(async () => {
      if (outingId) await deleteTestOuting(adminContext, outingId)
      if (courseId) await deleteTestCourse(adminContext, courseId)
      await memberContext.close()
      await adminContext.close()
    })

    test('#4 leaving the Scores tab with unsaved edits asks first, and Stay keeps them', async () => {
      const page = await adminContext.newPage()
      try {
        await page.goto(`/admin/bookings/${outingId}`)
        await page.getByTestId('scores-tab').filter({ visible: true }).click()
        const card = page.locator('[data-testid^="player-score-card-"]').first()
        await expect(card).toBeVisible({ timeout: 20000 })
        const input = card.locator('input[type="number"]').first()
        await input.fill('27')

        await page.getByRole('button', { name: /^Groups$/ }).click()
        const dialog = page.getByRole('alertdialog')
        await expect(dialog.getByText('You have unsaved scores')).toBeVisible()
        await dialog.getByRole('button', { name: 'Stay' }).click()
        await expect(dialog).toBeHidden()
        await expect(input).toHaveValue('27')

        await page.getByRole('button', { name: /^Groups$/ }).click()
        await page.getByTestId('discard-tab-edits').click()
        await expect(page.locator('[data-testid^="player-score-card-"]')).toHaveCount(0)
      } finally {
        await page.close()
      }
    })

    test('#13 the 1st place dropdown does not offer a guest when guests are not podium-eligible', async () => {
      const page = await adminContext.newPage()
      try {
        await page.goto(`/admin/bookings/${outingId}`)
        await page.getByTestId('scores-tab').filter({ visible: true }).click()
        await page.getByRole('button', { name: /^Prizes$/ }).click()

        const firstPlaceLabel = page.locator('label').filter({ hasText: '1st Place' }).first()
        await expect(firstPlaceLabel).toBeVisible({ timeout: 20000 })
        // The Select trigger for 1st place is the combobox inside the same block as its label
        const trigger = firstPlaceLabel.locator('..').getByRole('combobox')
        await trigger.click()
        const options = page.getByRole('option')
        await expect(options.first()).toBeVisible()
        await expect(options.filter({ hasText: 'Podium Guest' })).toHaveCount(0)
        await page.keyboard.press('Escape')
      } finally {
        await page.close()
      }
    })
  })
})
