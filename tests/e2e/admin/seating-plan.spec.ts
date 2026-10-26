/**
 * Christmas Dinner seating plan (admin only), driven at phone width.
 *
 * Covers: first-time table setup + auto-arrange with every member beside their
 * guests, tap-to-swap, unseat + "Seat them", persistence across reload, the
 * two-admin version guard (409), both PDFs downloading, and that the tab only
 * exists for Christmas Dinners.
 */

import { test, expect, type BrowserContext, type Page } from '@playwright/test'
import path from 'path'
import { fileURLToPath } from 'url'
import { createTestOuting, deleteTestOuting, createTestMember, deleteTestMember, uniqueName, type TestMember } from '../helpers/api'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const adminState = path.join(__dirname, '../../.auth/admin.json')

/** True when the party's seats are one unbroken (circular) run at one table. */
function sitsTogether(seats: { tableId: string; seat: number }[], tableSizes: Map<string, number>): boolean {
  if (seats.length === 0 || seats.some(s => s.tableId !== seats[0].tableId)) return false
  const size = tableSizes.get(seats[0].tableId)!
  const set = new Set(seats.map(s => s.seat))
  return seats.some(start => Array.from({ length: seats.length }, (_, j) => (start.seat + j) % size).every(s => set.has(s)))
}

test.describe.serial('Christmas Dinner seating plan', () => {
  test.setTimeout(120000)
  let admin: BrowserContext
  let page: Page
  let outingId = ''
  let golfOutingId = ''
  const members: TestMember[] = []

  const getPlan = async () => (await (await admin.request.get(`/api/admin/outings/${outingId}/seating`)).json())

  test.beforeAll(async ({ browser }) => {
    // Phone-sized, but a desktop user agent so PDFs download rather than open the share sheet
    admin = await browser.newContext({ storageState: adminState, viewport: { width: 390, height: 844 } })
    const outing = await createTestOuting(admin, { name: uniqueName('E2E Xmas Seating'), eventType: 'christmas_dinner', mealOrderingEnabled: false, guestsEnabled: true, maxGuests: 5 })
    outingId = outing.id
    const golf = await createTestOuting(admin, { name: uniqueName('E2E Golf No Seating'), eventType: 'golf_outing' })
    golfOutingId = golf.id

    // Three parties: 3, 2 and 1 people = 6 people
    const guestsPer = [2, 1, 0]
    for (let i = 0; i < guestsPer.length; i++) {
      const m = await createTestMember(admin, { name: uniqueName(`E2E Diner ${i + 1}`) })
      members.push(m)
      const res = await admin.request.post('/api/admin/bookings/create-for-member', {
        data: {
          userId: m.id,
          outingId,
          guests: Array.from({ length: guestsPer[i] }, (_, g) => ({ name: `Guest ${g + 1} of Diner ${i + 1}`, handicap: 20 })),
          memberMeals: { starter: 'Soup', mainCourse: 'Turkey', dessert: 'Pudding' },
          guestMeals: Array.from({ length: guestsPer[i] }, () => ({ starter: 'Melon', mainCourse: 'Salmon', dessert: 'Cheesecake' })),
          totalCost: 50 * (1 + guestsPer[i]),
          paymentStatus: 'pending',
        },
      })
      expect(res.status(), await res.text()).toBe(201)
    }
    page = await admin.newPage()
  })

  test.afterAll(async () => {
    if (outingId) await deleteTestOuting(admin, outingId)
    if (golfOutingId) await deleteTestOuting(admin, golfOutingId)
    for (const m of members) await deleteTestMember(admin, m.id)
    await admin.close()
  })

  test('the Seating tab only exists for Christmas Dinners', async () => {
    await page.goto(`/admin/bookings/${golfOutingId}`)
    await expect(page.getByTestId('scores-tab')).toBeVisible({ timeout: 20000 })
    await expect(page.getByTestId('seating-tab-button')).toHaveCount(0)
  })

  test('first-time setup creates tables and seats every member beside their guests', async () => {
    await page.goto(`/admin/bookings/${outingId}#seating`)
    await expect(page.getByTestId('seating-setup')).toBeVisible({ timeout: 20000 })
    await expect(page.getByTestId('seating-setup')).toContainText('6 people are booked')

    // 2 round tables of 4 = 8 seats for 6 people
    await page.getByRole('button', { name: 'More tables' }).click()
    for (let i = 0; i < 6; i++) await page.getByRole('button', { name: 'Fewer seats' }).click()
    await expect(page.getByTestId('seating-setup')).toContainText('8 seats for 6 people')
    await page.getByTestId('seating-create-tables').click()

    await expect(page.getByTestId('seating-table-0')).toBeVisible()
    await expect(page.getByTestId('seating-table-1')).toBeVisible()
    await expect(page.getByTestId('seating-save-state')).toContainText(/Saved/, { timeout: 15000 })
    await expect(page.getByTestId('seating-unseated')).toHaveCount(0)

    const data = await getPlan()
    expect(data.plan.tables).toHaveLength(2)
    expect(Object.keys(data.plan.assignments)).toHaveLength(6)
    const sizes = new Map<string, number>(data.plan.tables.map((t: any) => [t.id, t.seats]))
    for (const party of data.parties) {
      const seats = party.keys.map((k: string) => data.plan.assignments[k])
      expect(sitsTogether(seats, sizes), `party ${party.bookingId} sits together`).toBe(true)
    }
  })

  test('tap one person then another to swap them', async () => {
    const before = (await getPlan()).plan.assignments
    const a = await page.getByTestId('seat-0-0').getAttribute('data-person-key')
    const b = await page.getByTestId('seat-1-0').getAttribute('data-person-key')
    expect(a && b).toBeTruthy()

    await page.getByTestId('seat-0-0').click()
    await expect(page.getByTestId('seating-selection-bar')).toBeVisible()
    await page.getByTestId('seat-1-0').click()
    await expect(page.getByTestId('seating-selection-bar')).toHaveCount(0)
    await expect(page.getByTestId('seating-save-state')).toContainText(/Saved/, { timeout: 15000 })

    const after = (await getPlan()).plan.assignments
    expect(after[a!]).toEqual(before[b!])
    expect(after[b!]).toEqual(before[a!])
  })

  test('unseat someone, then "Seat them" puts them back without moving anyone else', async () => {
    const key = await page.getByTestId('seat-0-1').getAttribute('data-person-key')
    expect(key).toBeTruthy()
    const before = (await getPlan()).plan.assignments

    await page.getByTestId('seat-0-1').click()
    await page.getByTestId('seating-unseat').click()
    await expect(page.getByTestId('seating-unseated')).toContainText('Not seated (1)')

    await page.getByTestId('seating-seat-unseated').click()
    await expect(page.getByTestId('seating-unseated')).toHaveCount(0)
    await expect(page.getByTestId('seating-save-state')).toContainText(/Saved/, { timeout: 15000 })

    const after = (await getPlan()).plan.assignments
    for (const [k, ref] of Object.entries(before)) if (k !== key) expect(after[k]).toEqual(ref)
    expect(after[key!]).toBeTruthy()
  })

  test('the plan survives a reload', async () => {
    await page.reload()
    await expect(page.getByTestId('seating-tab')).toBeVisible({ timeout: 20000 })
    await expect(page.getByTestId('seating-seated-count')).toContainText('6 seated')
  })

  test('a save from a stale version is refused so two admins cannot overwrite each other', async () => {
    const { plan } = await getPlan()
    const stale = await admin.request.put(`/api/admin/outings/${outingId}/seating`, {
      data: { version: plan.version - 1, tables: plan.tables, assignments: {}, pinned: [] },
    })
    expect(stale.status()).toBe(409)
    expect((await stale.json()).plan.version).toBe(plan.version)
    // Nothing was wiped
    expect(Object.keys((await getPlan()).plan.assignments)).toHaveLength(6)
  })

  test('both PDFs download, stamped with the plan version', async () => {
    const { plan } = await getPlan()
    const [planPdf] = await Promise.all([page.waitForEvent('download'), page.getByTestId('seating-pdf-plan').click()])
    expect(planPdf.suggestedFilename()).toMatch(new RegExp(`seating-plan-v${plan.version}\\.pdf$`))
    const [cards] = await Promise.all([page.waitForEvent('download'), page.getByTestId('seating-pdf-cards').click()])
    expect(cards.suggestedFilename()).toMatch(/place-cards-v\d+\.pdf$/)
  })

  test('reset table plan clears every table and returns to setup', async () => {
    await expect(page.getByTestId('seating-move-hint')).toBeVisible()
    await page.getByTestId('seating-edit-tables').click()
    await page.getByTestId('seating-reset').click()
    await page.getByTestId('seating-confirm-reset').click()

    await expect(page.getByTestId('seating-setup')).toBeVisible()
    await expect(page.getByTestId('seating-save-state')).toContainText(/Saved/, { timeout: 15000 })
    const { plan } = await getPlan()
    expect(plan.tables).toHaveLength(0)
    expect(plan.assignments).toEqual({})

    // And it can be set up again straight away
    await page.getByTestId('seating-create-tables').click()
    await expect(page.getByTestId('seating-table-0')).toBeVisible()
    await expect(page.getByTestId('seating-unseated')).toHaveCount(0)
  })

  test('members cannot read or change the seating plan', async ({ browser }) => {
    const member = await browser.newContext({ storageState: path.join(__dirname, '../../.auth/member.json') })
    try {
      expect((await member.request.get(`/api/admin/outings/${outingId}/seating`)).status()).toBe(401)
      expect((await member.request.put(`/api/admin/outings/${outingId}/seating`, { data: {} })).status()).toBe(401)
    } finally {
      await member.close()
    }
  })
})
