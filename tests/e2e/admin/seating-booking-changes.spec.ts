/**
 * Seating plan vs. bookings changing underneath it: a member adds a guest when their
 * table is already full, removes a (pinned) guest, and another member backs out.
 * Admin works at phone width with the plan open the whole time.
 */

import { test, expect, type BrowserContext, type Page } from '@playwright/test'
import path from 'path'
import { fileURLToPath } from 'url'
import { createTestOuting, deleteTestOuting, createTestBooking, createTestMember, deleteTestMember, uniqueName, type TestMember } from '../helpers/api'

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

test.describe.serial('Seating plan when bookings change', () => {
  test.setTimeout(300000)
  let admin: BrowserContext
  let member: BrowserContext
  let page: Page
  let outingId = ''
  let hostBookingId = ''
  let hostName = ''
  let leaverBookingId = ''
  const others: TestMember[] = []

  const getPlan = async () => (await (await admin.request.get(`/api/admin/outings/${outingId}/seating`)).json())
  const setGuests = (names: string[]) =>
    member.request.put(`/api/bookings/${hostBookingId}`, {
      data: {
        guestCount: names.length, guestNames: names, guestHandicaps: names.map(() => 0),
        memberMeals: {}, guestMeals: names.map(() => ({})), expectedGuests: 0, totalCost: 0,
      },
    })

  test.beforeAll(async ({ browser }) => {
    admin = await browser.newContext({ storageState: path.join(authDir, 'admin.json'), ...phone })
    member = await browser.newContext({ storageState: path.join(authDir, 'member.json'), ...phone })
    const outing = await createTestOuting(admin, {
      name: uniqueName('E2E Xmas Seating Changes'), eventType: 'christmas_dinner',
      guestsEnabled: true, maxGuests: 5, memberPrice: 50, guestPrice: 60,
    })
    outingId = outing.id

    // Host (the signed-in test member) with guest Ann, plus two other members
    const host = await createTestBooking(member, { outingId, guests: [{ name: 'Ann Guest', handicap: 0 }] })
    hostBookingId = host.id
    hostName = (await (await member.request.get('/api/profile')).json()).user.name
    for (const label of ['Leaver', 'Stayer']) {
      const m = await createTestMember(admin, { name: uniqueName(`E2E ${label}`) })
      others.push(m)
      const res = await admin.request.post('/api/admin/bookings/create-for-member', {
        data: { userId: m.id, outingId, guests: [], totalCost: 50, paymentStatus: 'pending' },
      })
      expect(res.status(), await res.text()).toBe(201)
      if (label === 'Leaver') leaverBookingId = (await res.json()).id
    }
    const stayerBookingId = (await getPlan()).parties.find((p: { bookingId: string }) => p.bookingId !== hostBookingId && p.bookingId !== leaverBookingId).bookingId

    // Table 1 (3 seats) is full: host, Ann (pinned), Leaver. Table 2 has Stayer and room.
    const save = await admin.request.put(`/api/admin/outings/${outingId}/seating`, {
      data: {
        version: 0,
        tables: [
          { id: 't1', name: 'Table 1', shape: 'round', seats: 3 },
          { id: 't2', name: 'Table 2', shape: 'round', seats: 4 },
        ],
        assignments: {
          [`${hostBookingId}:m`]: { tableId: 't1', seat: 0 },
          [`${hostBookingId}:g0`]: { tableId: 't1', seat: 1 },
          [`${leaverBookingId}:m`]: { tableId: 't1', seat: 2 },
          [`${stayerBookingId}:m`]: { tableId: 't2', seat: 0 },
        },
        pinned: [`${hostBookingId}:g0`],
      },
    })
    expect(save.status(), await save.text()).toBe(200)

    page = await admin.newPage()
    await page.goto(`/admin/bookings/${outingId}#seating`)
    await expect(page.getByTestId('seating-seated-count')).toContainText('4 seated', { timeout: 90000 })
  })

  test.afterAll(async () => {
    if (outingId) await deleteTestOuting(admin, outingId)
    for (const m of others) await deleteTestMember(admin, m.id)
    await admin.close()
    await member.close()
  })

  test('a guest added after the plan is made is flagged: must sit with the host, whose table is full', async () => {
    const before = (await getPlan()).plan.version
    expect((await setGuests(['Ann Guest', 'Bob Guest'])).status()).toBe(200)
    // Adding a guest does not move anybody
    expect((await getPlan()).plan.version).toBe(before)

    await returnToApp(page)
    await expect(page.getByTestId('seating-unseated')).toContainText('Not seated (1)', { timeout: 30000 })
    const flag = page.getByTestId('seating-host-flag')
    await expect(flag).toContainText(`Bob Guest needs to sit with ${hostName} at Table 1, but Table 1 is full.`)
    // Badge on the Seating plan button so it is noticed from the bookings view too
    await expect(page.getByTestId('seating-unseated-badge')).toHaveText('1')
    // Moving the whole group is offered when another table has room for all three
    await expect(page.getByTestId('seating-flag-move')).toContainText('Table 2')
  })

  test('"Seat them" never sends the guest to another table', async () => {
    await page.getByTestId('seating-seat-unseated').click()
    await expect(page.getByText(/must sit with .* but Table 1 is full/).first()).toBeVisible({ timeout: 15000 })
    const { plan } = await getPlan()
    expect(plan.assignments[`${hostBookingId}:g1`]).toBeUndefined()
    await expect(page.getByTestId('seating-host-flag')).toBeVisible()
  })

  test('printing with someone unseated warns first, then still produces the PDF', async () => {
    await page.getByTestId('seating-pdf-plan').click()
    await expect(page.getByText("1 person isn't seated yet")).toBeVisible()
    const [pdf] = await Promise.all([page.waitForEvent('download'), page.getByTestId('seating-pdf-anyway').click()])
    expect(pdf.suggestedFilename()).toMatch(/seating-plan-v\d+\.pdf$/)
  })

  test('"Add a seat" seats the guest right beside the host', async () => {
    await page.getByTestId('seating-flag-add-seat').click()
    await expect(page.getByTestId('seating-host-flag')).toHaveCount(0)
    await expect(page.getByTestId('seating-unseated')).toHaveCount(0)
    await expect(page.getByTestId('seating-save-state')).toContainText(/saved/i, { timeout: 15000 })

    const { plan } = await getPlan()
    expect(plan.tables.find((t: { id: string }) => t.id === 't1').seats).toBe(4)
    expect(plan.assignments[`${hostBookingId}:m`]).toEqual({ tableId: 't1', seat: 0 })
    expect(plan.assignments[`${hostBookingId}:g1`]).toEqual({ tableId: 't1', seat: 1 }) // Bob beside host
    expect(plan.assignments[`${hostBookingId}:g0`]).toEqual({ tableId: 't1', seat: 2 }) // Ann shifted, still in the group
    expect(plan.assignments[`${leaverBookingId}:m`]).toEqual({ tableId: 't1', seat: 3 })
    await expect(page.getByTestId('seating-unseated-badge')).toHaveCount(0)
  })

  test('removing a pinned guest frees their seat and the other guest keeps theirs', async () => {
    const before = await getPlan()
    const bobSeat = before.plan.assignments[`${hostBookingId}:g1`]
    expect((await setGuests(['Bob Guest'])).status()).toBe(200)

    const after = await getPlan()
    expect(after.plan.version).toBe(before.plan.version + 1) // admins with it open must reload
    expect(after.plan.assignments[`${hostBookingId}:g0`]).toEqual(bobSeat) // Bob is now guest 0, same seat
    expect(after.plan.assignments[`${hostBookingId}:g1`]).toBeUndefined()
    expect(after.plan.pinned).toEqual([]) // Ann's pin went with her, not to Bob
    const t1Taken = Object.values(after.plan.assignments).filter((r: any) => r.tableId === 't1').map((r: any) => r.seat)
    expect(t1Taken.sort()).toEqual([0, 1, 3]) // Ann's seat is free

    await returnToApp(page)
    await expect(page.getByTestId('seating-seated-count')).toContainText('4 seated', { timeout: 30000 })
    await expect(page.getByTestId('seating-unseated')).toHaveCount(0)
  })

  test('a member backing out frees their seat and nobody else moves', async () => {
    const before = (await getPlan()).plan.assignments
    const del = await admin.request.delete(`/api/admin/bookings/${leaverBookingId}`)
    expect(del.status(), await del.text()).toBe(200)

    const after = await getPlan()
    expect(after.plan.assignments[`${leaverBookingId}:m`]).toBeUndefined()
    for (const [k, ref] of Object.entries(before)) if (!k.startsWith(leaverBookingId)) expect(after.plan.assignments[k]).toEqual(ref)

    await returnToApp(page)
    await expect(page.getByTestId('seating-seated-count')).toContainText('3 seated', { timeout: 30000 })
    await expect(page.getByTestId('seat-0-3')).toContainText('Empty seat')
  })
})
