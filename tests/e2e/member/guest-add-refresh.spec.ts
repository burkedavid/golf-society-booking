/**
 * Adding/removing guests on an existing booking (report of 2026-11-16: a member added
 * a guest after paying, but their screen and the organiser's still showed "No guests").
 *
 * Covers the member's real path on a phone, the organiser's already-open page
 * refreshing when the app comes back to the foreground, balance due after paying,
 * server-side pricing, the deadline/guest-limit rules, and the unsaved-draft restore.
 */

import { test, expect, type BrowserContext, type Page } from '@playwright/test'
import path from 'path'
import { fileURLToPath } from 'url'
import { createTestOuting, deleteTestOuting, createTestBooking, uniqueName, type TestOuting, type TestBooking } from '../helpers/api'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const authDir = path.join(__dirname, '../../.auth')
const phone = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }

/** What iOS does when the installed app comes back after a switch to WhatsApp: hidden, then visible 20s later. */
async function returnToApp(page: Page) {
  await page.evaluate(() => {
    let state = 'hidden'
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state })
    document.dispatchEvent(new Event('visibilitychange'))
    const realNow = Date.now
    Date.now = () => realNow() + 20000
    state = 'visible'
    document.dispatchEvent(new Event('visibilitychange'))
    Date.now = realNow
  })
}

function bookingCard(page: Page, outingName: string) {
  return page.getByTestId('my-event-bookings').locator('div.rounded-xl', { hasText: outingName }).first()
}

test.describe.serial('Adding a guest to an existing booking', () => {
  test.setTimeout(300000)
  let admin: BrowserContext
  let member: BrowserContext
  let outing: TestOuting
  let booking: TestBooking
  const extraOutings: string[] = []

  async function checkOrganiserStatus(status: 'paid' | 'pending') {
    const page = await admin.newPage()
    try {
      await page.goto(`/admin/bookings/${outing.id}`, { waitUntil: 'networkidle' })
      await expect(page.getByTestId('bookings-updated-at')).toBeVisible({ timeout: 90000 })
      await expect(page.locator('span').filter({ hasText: new RegExp('^' + status, 'i') }).first()).toBeVisible()
    } finally {
      await page.close()
    }
  }

  test.beforeAll(async ({ browser }) => {
    admin = await browser.newContext({ storageState: path.join(authDir, 'admin.json'), ...phone })
    member = await browser.newContext({ storageState: path.join(authDir, 'member.json'), ...phone })
    outing = await createTestOuting(admin, {
      name: uniqueName('E2E Xmas Guest Add'),
      eventType: 'christmas_dinner',
      mealOrderingEnabled: false,
      guestsEnabled: true,
      maxGuests: 5,
      memberPrice: 50,
      guestPrice: 60,
    })
    booking = await createTestBooking(member, { outingId: outing.id })
    // The member pays for themselves before adding a guest (as George did)
    const paid = await admin.request.put(`/api/admin/bookings/${booking.id}`, { data: { paymentStatus: 'paid' } })
    expect(paid.status(), await paid.text()).toBe(200)
  })

  test.afterAll(async () => {
    if (outing) await deleteTestOuting(admin, outing.id)
    for (const id of extraOutings) await deleteTestOuting(admin, id)
    await admin.close()
    await member.close()
  })

  test('a member can retrieve the transfer reference without reconciliation details', async () => {
    for (const url of [
      `/api/bookings/${booking.id}`,
      `/api/bookings/check?outingId=${outing.id}`,
      `/api/outings/${outing.id}`,
      '/dashboard',
    ]) {
      const response = await member.request.get(url)
      expect(response.ok()).toBe(true)
      const body = await response.text()
      expect(body).not.toMatch(/paymentStatus|paymentReceivedAt|amountPaid|adminNotes|bookedByAdminId/)
      if (url.startsWith('/api/bookings/')) expect(body).toContain('paymentReference')
    }
    const page = await member.newPage()
    await page.goto(`/book/${outing.id}`)
    await expect(page.getByText('Transfer reference', { exact: true })).toBeVisible()
    await expect(page.getByText(/payment status|^paid$|balance due/i)).toHaveCount(0)
    await page.close()
    await checkOrganiserStatus('paid')
  })

  test('member adds a guest after paying; both screens show it and the balance is due', async () => {
    // Organiser already has the bookings page open (as Matt did)
    const adminPage = await admin.newPage()
    await adminPage.goto(`/admin/bookings/${outing.id}`, { waitUntil: 'networkidle' })
    await expect(adminPage.getByTestId('bookings-updated-at')).toBeVisible({ timeout: 90000 })
    await expect(adminPage.getByText('1/40')).toBeVisible()

    // Member: My Bookings shows Solo
    const page = await member.newPage()
    await page.goto('/dashboard', { waitUntil: 'networkidle' })
    await page.getByTestId('tab-bookings').click()
    await expect(bookingCard(page, outing.name)).toContainText('Solo', { timeout: 60000 })

    // Manage Booking -> Add Guest takes them straight to the new guest's name
    await bookingCard(page, outing.name).getByRole('button', { name: 'Manage Booking' }).click()
    await expect(page.getByText('Update Your Booking')).toBeVisible({ timeout: 90000 })
    await page.getByRole('button', { name: 'Add Guest' }).click()
    await expect(page.locator('#guestName0')).toBeFocused()
    await page.locator('#guestName0').fill('Tommy Test')
    await page.getByRole('button', { name: 'Save Changes' }).click()

    await expect(page.getByText('Additional payment required: £60.00')).toBeVisible({ timeout: 30000 })
    await page.getByRole('button', { name: 'Got it, thanks!' }).click()
    await page.waitForURL(/\/dashboard\?booking=updated/, { waitUntil: 'networkidle' })

    // Member screen after the save
    await page.getByTestId('tab-bookings').click()
    await expect(bookingCard(page, outing.name)).toContainText('+1 guest', { timeout: 30000 })
    await expect(bookingCard(page, outing.name)).toContainText('£110.00')

    // The member receives the new price. Only organisers see the balance.
    const saved = await (await member.request.get(`/api/bookings/${booking.id}`)).json()
    expect(saved.guests.map((g: { name: string }) => g.name)).toEqual(['Tommy Test'])
    expect(saved.totalCost).toBe(110)
    expect(saved).not.toHaveProperty('paymentStatus')
    expect(saved).not.toHaveProperty('amountPaid')

    // Organiser's open page is still the old copy (1 person) until they come back to the app...
    await expect(adminPage.getByText('1/40')).toBeVisible()
    await returnToApp(adminPage)
    // ...then it refreshes by itself: 2 people, and the £60 still owed is flagged
    await expect(adminPage.getByText('2/40')).toBeVisible({ timeout: 30000 })
    await expect(adminPage.getByTestId('balance-due').first()).toHaveText('£60.00 due')
  })

  test('member dashboard refreshes when they come back to the app', async () => {
    const page = await member.newPage()
    await page.goto('/dashboard', { waitUntil: 'networkidle' })
    await page.getByTestId('tab-bookings').click()
    await expect(bookingCard(page, outing.name)).toContainText('+1 guest', { timeout: 60000 })

    // Organiser removes the guest while the member's app is in the background
    const res = await admin.request.put(`/api/admin/bookings/${booking.id}`, { data: { guests: [], guestMeals: [] } })
    expect(res.status()).toBe(200)

    await returnToApp(page)
    await expect(bookingCard(page, outing.name)).toContainText('Solo', { timeout: 30000 })
  })

  test('the price is worked out on the server, whatever the phone sends', async () => {
    const res = await member.request.put(`/api/bookings/${booking.id}`, {
      data: {
        guestCount: 1, guestNames: ['Cheap Guest'], guestHandicaps: [0],
        memberMeals: {}, guestMeals: [{}], expectedGuests: 0, totalCost: 0,
      },
    })
    expect(res.status(), await res.text()).toBe(200)
    const saved = await (await member.request.get(`/api/bookings/${booking.id}`)).json()
    expect(saved.totalCost).toBe(110)
  })

  test('a meal-only edit never changes the price (protects hand-set totals on live outings)', async () => {
    // Organiser has set a special total on this booking, e.g. an older price
    const current = await (await member.request.get(`/api/bookings/${booking.id}`)).json()
    const names = current.guests.map((g: { name: string }) => g.name)
    const res = await member.request.put(`/api/bookings/${booking.id}`, {
      data: {
        guestCount: names.length, guestNames: names, guestHandicaps: names.map(() => 0),
        memberMeals: { specialRequests: 'No nuts' }, guestMeals: names.map(() => ({})), expectedGuests: 0, totalCost: 1,
      },
    })
    expect(res.status(), await res.text()).toBe(200)
    const saved = await (await member.request.get(`/api/bookings/${booking.id}`)).json()
    expect(saved.totalCost).toBe(current.totalCost)
    expect(saved).not.toHaveProperty('paymentStatus')
    await checkOrganiserStatus('pending')
  })

  test('removing the guest again settles a part-paid booking back to paid', async () => {
    const res = await member.request.put(`/api/bookings/${booking.id}`, {
      data: { guestCount: 0, guestNames: [], guestHandicaps: [], memberMeals: {}, guestMeals: [], expectedGuests: 0, totalCost: 50 },
    })
    expect(res.status(), await res.text()).toBe(200)
    const saved = await (await member.request.get(`/api/bookings/${booking.id}`)).json()
    expect(saved.totalCost).toBe(50)
    expect(saved).not.toHaveProperty('paymentStatus')
    await checkOrganiserStatus('paid')
  })

  test('guests cannot be added past the guest limit or after the deadline', async () => {
    const tooMany = await member.request.put(`/api/bookings/${booking.id}`, {
      data: {
        guestCount: 6, guestNames: ['a', 'b', 'c', 'd', 'e', 'f'], guestHandicaps: [0, 0, 0, 0, 0, 0],
        memberMeals: {}, guestMeals: [{}, {}, {}, {}, {}, {}], expectedGuests: 0, totalCost: 0,
      },
    })
    expect(tooMany.status()).toBe(400)
    expect((await tooMany.json()).error).toContain('up to 5 guests')

    // A dinner whose booking deadline has passed (event still in the future)
    const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000)
    const closed = await createTestOuting(admin, {
      name: uniqueName('E2E Xmas Deadline Passed'), eventType: 'christmas_dinner', guestsEnabled: true,
      maxGuests: 5, memberPrice: 50, guestPrice: 60, registrationDeadline: yesterday,
    })
    extraOutings.push(closed.id)
    const me = await (await member.request.get('/api/profile')).json()
    const created = await admin.request.post('/api/admin/bookings/create-for-member', {
      data: { userId: me.user.id, outingId: closed.id, guests: [], totalCost: 50, paymentStatus: 'pending' },
    })
    expect(created.status(), await created.text()).toBe(201)
    const body = await created.json()
    const lateId = body.booking?.id ?? body.id

    const res = await member.request.put(`/api/bookings/${lateId}`, {
      data: { guestCount: 1, guestNames: ['Late Guest'], guestHandicaps: [0], memberMeals: {}, guestMeals: [{}], expectedGuests: 0, totalCost: 110 },
    })
    expect(res.status()).toBe(400)
    expect((await res.json()).error).toContain('deadline has passed')
  })

  test('a half-entered guest survives the app being closed and reopened', async () => {
    const page = await member.newPage()
    await page.goto(`/manage-booking/${booking.id}`)
    await expect(page.getByText('Update Your Booking')).toBeVisible({ timeout: 90000 })
    await page.getByRole('button', { name: 'Add Guest' }).click()
    await page.locator('#guestName0').fill('Draft Guest')

    // iOS reloads the evicted app when it is reopened
    await page.reload()
    await expect(page.getByText('Unsaved changes restored').first()).toBeVisible({ timeout: 90000 })
    await expect(page.locator('#guestName0')).toHaveValue('Draft Guest')

    // Removing the guest again (back to what is saved) clears the draft
    await page.getByRole('button', { name: 'Remove Draft Guest' }).click()
    await page.reload()
    await expect(page.getByText('Update Your Booking')).toBeVisible({ timeout: 90000 })
    await expect(page.locator('#guestName0')).toHaveCount(0)
  })
})
