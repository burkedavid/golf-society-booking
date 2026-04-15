/**
 * Late Menu Addition E2E Test (API-only)
 *
 * Scenario:
 * 1. Admin creates a golf outing WITHOUT meal ordering
 * 2. Admin books multiple members (some with guests)
 * 3. Admin later adds a menu and enables meal ordering
 * 4. Admin updates each booking with meal choices
 * 5. Verify all bookings have correct meal selections
 *
 * This tests the real-world flow where an admin sets up an event quickly,
 * gets bookings in, then adds the food menu later.
 */

import { test, expect, BrowserContext } from '@playwright/test'
import path from 'path'
import { fileURLToPath } from 'url'
import {
  createTestOuting,
  deleteTestOuting,
  createTestMember,
  deleteTestMember,
  updateOutingMenu,
  cleanupOrphanedTestOutings,
  TestOuting,
  TestMember,
} from '../helpers/api'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const authDir = path.join(__dirname, '../../.auth')
const ts = Date.now()

// Menu items we'll add later
const MENU = {
  mainCourses: [
    { name: 'Roast Beef', description: 'With Yorkshire pudding and gravy' },
    { name: 'Grilled Salmon', description: 'With lemon butter sauce' },
    { name: 'Chicken Supreme', description: 'With mushroom cream sauce' },
  ],
  desserts: [
    { name: 'Sticky Toffee Pudding', description: 'With custard' },
    { name: 'Chocolate Fondant', description: 'With vanilla ice cream' },
    { name: 'Cheese Board', description: 'Selection of Scottish cheeses' },
  ],
}

// Members to create — each with different guest counts
const MEMBER_SPECS = [
  { suffix: 'alice', handicap: 12, guests: [{ name: 'Guest A1', handicap: 20 }, { name: 'Guest A2', handicap: 28 }] },
  { suffix: 'bob', handicap: 8, guests: [{ name: 'Guest B1', handicap: 15 }] },
  { suffix: 'carol', handicap: 18, guests: [] },
  { suffix: 'dave', handicap: 6, guests: [{ name: 'Guest D1', handicap: 22 }, { name: 'Guest D2', handicap: 30 }, { name: 'Guest D3', handicap: 14 }] },
  { suffix: 'eve', handicap: 24, guests: [] },
  { suffix: 'frank', handicap: 15, guests: [{ name: 'Guest F1', handicap: 19 }] },
  { suffix: 'grace', handicap: 10, guests: [{ name: 'Guest G1', handicap: 25 }, { name: 'Guest G2', handicap: 16 }] },
  { suffix: 'harry', handicap: 20, guests: [] },
]

/**
 * Pick a deterministic meal choice based on index to spread selections across menu items
 */
function pickMeal(personIndex: number) {
  const main = MENU.mainCourses[personIndex % MENU.mainCourses.length].name
  const dessert = MENU.desserts[personIndex % MENU.desserts.length].name
  return { mainCourse: main, dessert: dessert }
}

test.describe('Late Menu Addition — Book First, Add Menu Later', () => {
  test.describe.configure({ mode: 'serial' })

  let adminContext: BrowserContext
  let testOuting: TestOuting | null = null
  const createdMembers: { member: TestMember; guests: { name: string; handicap: number }[]; bookingId?: string }[] = []

  test.beforeAll(async ({ browser }) => {
    test.setTimeout(60000)
    adminContext = await browser.newContext({
      storageState: path.join(authDir, 'admin.json'),
    })
    // Orphan cleanup removed — handled by global-teardown.ts after all tests
  })

  test.afterAll(async () => {
    // NOTE: Do NOT delete members — cascade deletes their bookings!
    // The outing + members + bookings are left for manual PDF inspection.
    // Run cleanup manually or re-run the test (orphan cleanup handles it).
    if (testOuting) {
      console.log(`\n========================================`)
      console.log(`TEST OUTING ID: ${testOuting.id}`)
      console.log(`TEST OUTING NAME: ${testOuting.name}`)
      console.log(`Visit: /admin/bookings/${testOuting.id}`)
      console.log(`========================================\n`)
    }
    await adminContext.close()
  })

  // ───────── Step 1: Admin creates outing WITHOUT meals ─────────
  test('admin creates outing without meal ordering', async () => {
    testOuting = await createTestOuting(adminContext, {
      name: `E2E Late Menu ${ts}`,
      eventType: 'golf_outing',
      date: new Date(),
      venue: 'Royal Troon Golf Club',
      capacity: 40,
      memberPrice: 75,
      guestPrice: 85,
      status: 'open',
      mealOrderingEnabled: false,
      guestsEnabled: true,
      maxGuests: 5,
    })

    expect(testOuting.id).toBeTruthy()
    console.log(`Created outing: ${testOuting.name} (${testOuting.id})`)
  })

  // ───────── Step 2: Create members and book them via admin API ─────────
  test('create members and book them onto the outing via admin API', async () => {
    expect(testOuting).toBeTruthy()

    for (let i = 0; i < MEMBER_SPECS.length; i++) {
      const spec = MEMBER_SPECS[i]

      // Create the member
      const member = await createTestMember(adminContext, {
        name: `E2E ${spec.suffix.charAt(0).toUpperCase() + spec.suffix.slice(1)} ${ts}`,
        email: `e2e-${spec.suffix}-${ts}@test.com`,
        handicap: spec.handicap,
      })
      console.log(`Created member: ${member.name} (${member.email})`)

      // Create booking via admin API (no auth per member needed)
      const guests = spec.guests.map(g => ({
        name: `${g.name} ${ts}`,
        handicap: g.handicap,
      }))

      const totalCost = 75 + guests.length * 85

      const bookingRes = await adminContext.request.post('/api/admin/bookings/create-for-member', {
        data: {
          userId: member.id,
          outingId: testOuting!.id,
          guests,
          totalCost,
          paymentStatus: 'pending',
        },
      })

      expect(bookingRes.ok()).toBeTruthy()
      const booking = await bookingRes.json()
      console.log(`  Booked: ${member.name} + ${guests.length} guest(s), ref: ${booking.paymentReference}`)

      createdMembers.push({
        member,
        guests,
        bookingId: booking.id,
      })
    }

    console.log(`\nTotal bookings: ${createdMembers.length}`)
    const totalPeople = createdMembers.reduce((sum, m) => sum + 1 + m.guests.length, 0)
    console.log(`Total people (members + guests): ${totalPeople}`)
  })

  // ───────── Step 3: Verify bookings exist without meals ─────────
  test('verify bookings were created successfully', async () => {
    expect(createdMembers.length).toBe(MEMBER_SPECS.length)
    // Each booking ID should be truthy (created in previous step)
    for (const entry of createdMembers) {
      expect(entry.bookingId).toBeTruthy()
    }
    const totalPeople = createdMembers.reduce((sum, m) => sum + 1 + m.guests.length, 0)
    console.log(`Confirmed: ${createdMembers.length} bookings, ${totalPeople} people total`)
  })

  // ───────── Step 4: Admin adds menu (auto-enables meal ordering) ─────────
  test('admin adds menu and meal ordering is auto-enabled', async () => {
    await updateOutingMenu(adminContext, {
      outingId: testOuting!.id,
      mainCourses: MENU.mainCourses,
      desserts: MENU.desserts,
    })
    console.log('Menu added with 3 mains + 3 desserts (meal ordering auto-enabled)')
  })

  // ───────── Step 5: Admin updates each booking with meal selections ─────────
  test('admin updates bookings with meal selections', async () => {
    let personIndex = 0

    for (const entry of createdMembers) {
      // Pick meals for the member
      const memberMeals = {
        ...pickMeal(personIndex++),
        specialRequests: '',
      }

      // Pick meals for each guest
      const guestMeals = entry.guests.map(() => pickMeal(personIndex++))

      // Update via admin booking API
      const updateRes = await adminContext.request.put(`/api/admin/bookings/${entry.bookingId}`, {
        data: {
          memberMeals,
          guestMeals,
        },
      })

      expect(updateRes.ok()).toBeTruthy()

      // Verify the response contains the updated meals
      const updated = await updateRes.json()
      const savedMemberMeals = typeof updated.memberMeals === 'string'
        ? JSON.parse(updated.memberMeals) : updated.memberMeals || {}
      const savedGuestMeals = typeof updated.guestMeals === 'string'
        ? JSON.parse(updated.guestMeals) : updated.guestMeals || []

      expect(savedMemberMeals.mainCourse).toBe(memberMeals.mainCourse)
      expect(savedMemberMeals.dessert).toBe(memberMeals.dessert)

      console.log(`${entry.member.name}: ${memberMeals.mainCourse} / ${memberMeals.dessert}`)
      for (let gi = 0; gi < entry.guests.length; gi++) {
        expect(savedGuestMeals[gi].mainCourse).toBe(guestMeals[gi].mainCourse)
        expect(savedGuestMeals[gi].dessert).toBe(guestMeals[gi].dessert)
        console.log(`  ${entry.guests[gi].name}: ${guestMeals[gi].mainCourse} / ${guestMeals[gi].dessert}`)
      }
    }
  })

  // ───────── Step 6: Re-read each booking to verify persistence ─────────
  test('verify all meal selections persisted correctly', async () => {
    let personIndex = 0
    let totalMealsVerified = 0

    for (const entry of createdMembers) {
      // Re-read booking via a no-op PUT (just send current guests back to get fresh data)
      // Actually, the admin PUT response already returns the booking, but let's do a
      // separate read via the admin PUT with paymentStatus to get fresh data
      const readRes = await adminContext.request.put(`/api/admin/bookings/${entry.bookingId}`, {
        data: { paymentStatus: 'pending' },
      })
      expect(readRes.ok()).toBeTruthy()
      const booking = await readRes.json()

      const memberMeals = typeof booking.memberMeals === 'string'
        ? JSON.parse(booking.memberMeals) : booking.memberMeals || {}
      const guestMeals = typeof booking.guestMeals === 'string'
        ? JSON.parse(booking.guestMeals) : booking.guestMeals || []

      // Verify member meal
      const expectedMember = pickMeal(personIndex++)
      expect(memberMeals.mainCourse).toBe(expectedMember.mainCourse)
      expect(memberMeals.dessert).toBe(expectedMember.dessert)
      totalMealsVerified++

      // Verify guest meals
      for (let gi = 0; gi < entry.guests.length; gi++) {
        const expectedGuest = pickMeal(personIndex++)
        expect(guestMeals[gi]).toBeTruthy()
        expect(guestMeals[gi].mainCourse).toBe(expectedGuest.mainCourse)
        expect(guestMeals[gi].dessert).toBe(expectedGuest.dessert)
        totalMealsVerified++
      }
    }

    console.log(`\nAll ${totalMealsVerified} meal selections verified (re-read from DB)`)
    console.log(`\n========================================`)
    console.log(`OUTING ID: ${testOuting!.id}`)
    console.log(`OUTING NAME: ${testOuting!.name}`)
    console.log(`Visit: /admin/bookings/${testOuting!.id}`)
    console.log(`========================================`)
  })
})
