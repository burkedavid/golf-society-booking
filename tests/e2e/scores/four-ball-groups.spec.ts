/**
 * 4-Ball Group Generator E2E Test
 *
 * Creates an outing with 50 members (some with guests) and tests:
 * - Generate groups via API
 * - Verify group structure (sizes, player distribution)
 * - Save rearranged groups
 * - Re-generate groups
 * - Clear groups
 * - Ungrouped player detection after new booking
 */

import { test, expect, BrowserContext } from '@playwright/test'
import path from 'path'
import { fileURLToPath } from 'url'
import {
  createTestOuting,
  deleteTestOuting,
  createTestMember,
  deleteTestMember,
  createTestCourse,
  createTestTee,
  setupOutingCourse,
  uniqueName,
  TestOuting,
  TestMember,
  TestCourse,
  TestTee,
} from '../helpers/api'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const authDir = path.join(__dirname, '../../.auth')

// Irish first/last names for realistic test data
const FIRST_NAMES = [
  'Seamus', 'Padraig', 'Colm', 'Declan', 'Eoin', 'Ciaran', 'Niall', 'Ronan', 'Cathal', 'Dermot',
  'Liam', 'Conor', 'Shane', 'Brendan', 'Kieran', 'Aidan', 'Fergus', 'Donal', 'Rory', 'Kevin',
  'Patrick', 'Michael', 'Sean', 'Brian', 'Cormac', 'Darragh', 'Fionn', 'Gavin', 'Hugh', 'Ian',
  'John', 'Kenneth', 'Lorcan', 'Martin', 'Noel', 'Owen', 'Paul', 'Ruairi', 'Stephen', 'Thomas',
  'Ultan', 'Vincent', 'William', 'Alan', 'Barry', 'Colin', 'David', 'Edward', 'Frank', 'Gerard'
]

const LAST_NAMES = [
  'Murphy', 'Kelly', 'Sullivan', 'Walsh', 'Smith', 'Brien', 'Byrne', 'Ryan', 'Connor', 'Neill',
  'Reilly', 'Doyle', 'McCarthy', 'Gallagher', 'Doherty', 'Kennedy', 'Lynch', 'Murray', 'Quinn', 'Moore',
  'McLoughlin', 'Carroll', 'Connolly', 'Daly', 'Maguire', 'Brady', 'Stewart', 'Casey', 'Fitzpatrick', 'Duffy',
  'Kavanagh', 'Power', 'Dunne', 'Griffin', 'Healy', 'Nolan', 'Brennan', 'Burke', 'Collins', 'Campbell',
  'Clarke', 'Johnston', 'Hughes', 'Farrell', 'Fitzgerald', 'Browne', 'Martin', 'Moran', 'Sweeney', 'Foley'
]

test.describe.configure({ mode: 'serial' })

test.describe('4-Ball Group Generator', () => {
  test.setTimeout(180000) // 3 min — creating 50 members + bookings against remote DB

  let adminContext: BrowserContext
  let testOuting: TestOuting
  let testCourse: TestCourse
  let testTee: TestTee
  const createdMembers: TestMember[] = []
  const createdBookingIds: string[] = []
  const MEMBER_COUNT = 50
  // 10 members will have 1 guest each = 60 total players
  const GUESTS_COUNT = 10

  test.beforeAll(async ({ browser }) => {
    test.setTimeout(180000) // 3 minutes for creating 50 members + bookings
    adminContext = await browser.newContext({
      storageState: path.join(authDir, 'admin.json')
    })

    const api = adminContext.request

    // Create outing with large capacity
    testOuting = await createTestOuting(adminContext, {
      name: uniqueName('E2E Four-Ball Test'),
      eventType: 'golf_outing',
      capacity: 80,
      memberPrice: 75,
      guestPrice: 85,
      status: 'open',
      mealOrderingEnabled: false,
      guestsEnabled: true,
      maxGuests: 5,
    })

    console.log(`Created test outing: ${testOuting.name} (${testOuting.id})`)

    // Create course with tee and assign to outing
    testCourse = await createTestCourse(adminContext, {
      name: `E2E Four-Ball Course ${Date.now()}`,
      location: 'Loch Lomond, Scotland',
    })
    testTee = await createTestTee(adminContext, testCourse.id, {
      name: 'White',
      par: 72,
      courseRating: 73.1,
      slopeRating: 131,
    })
    await setupOutingCourse(adminContext, testOuting.id, testTee.id)
    console.log(`Course setup: ${testCourse.name} / ${testTee.name} (Par ${testTee.par}, CR 73.1, Slope 131)`)

    // Enable live leaderboard
    const lbRes = await api.put(`/api/admin/outings/${testOuting.id}`, {
      data: { showLiveLeaderboard: true }
    })
    if (!lbRes.ok()) {
      console.warn(`Failed to enable live leaderboard: ${await lbRes.text().catch(() => 'unknown')}`)
    } else {
      console.log('Live leaderboard enabled')
    }

    // Create 50 members with varied handicaps
    console.log(`Creating ${MEMBER_COUNT} test members...`)
    for (let i = 0; i < MEMBER_COUNT; i++) {
      const handicap = Math.round((Math.random() * 36 + 2) * 10) / 10 // 2.0 - 38.0
      const member = await createTestMember(adminContext, {
        name: `${FIRST_NAMES[i]} ${LAST_NAMES[i]}`,
        email: `e2e-fourballs-${i}-${Date.now()}@test.com`,
        handicap,
      })
      createdMembers.push(member)
    }
    console.log(`Created ${createdMembers.length} members`)

    // Create bookings for all members (some with guests)
    console.log(`Creating ${MEMBER_COUNT} bookings...`)
    for (let i = 0; i < MEMBER_COUNT; i++) {
      const member = createdMembers[i]
      const guests = i < GUESTS_COUNT
        ? [{ name: `Guest of ${FIRST_NAMES[i]}`, handicap: Math.round(Math.random() * 20 + 10) }]
        : []

      const guestCost = guests.length * 85
      const totalCost = 75 + guestCost

      const res = await api.post('/api/admin/bookings/create-for-member', {
        data: {
          userId: member.id,
          outingId: testOuting.id,
          memberHandicap: (member as any).handicap || 18,
          guests,
          totalCost,
          paymentStatus: 'paid',
          adminNotes: `E2E test booking ${i}`,
        }
      })

      if (res.ok()) {
        const booking = await res.json()
        createdBookingIds.push(booking.id)
      } else {
        const errorText = await res.text().catch(() => 'unknown error')
        console.warn(`Failed to create booking for ${member.name}: ${errorText}`)
      }
    }
    console.log(`Created ${createdBookingIds.length} bookings`)
  }, 180000) // 3 min timeout for setup

  test.afterAll(async () => {
    // Skipping cleanup so data stays for manual testing
    console.log(`\n========================================`)
    console.log(`Test data preserved for manual testing:`)
    console.log(`Outing: ${testOuting?.name} (${testOuting?.id})`)
    console.log(`Course: ${testCourse?.name} / Tee: ${testTee?.name}`)
    console.log(`Members: ${createdMembers.length}, Bookings: ${createdBookingIds.length}`)
    console.log(`\nAdmin URL: /admin/bookings/${testOuting?.id}`)
    console.log(`========================================\n`)

    await adminContext.close()
  }, 120000)

  // ============================================
  // API TESTS
  // ============================================

  test('GET should return all players and no groups initially', async () => {
    const api = adminContext.request
    const res = await api.get(`/api/admin/outings/${testOuting.id}/four-balls`)

    expect(res.ok()).toBeTruthy()
    const data = await res.json()

    expect(data.players.length).toBe(MEMBER_COUNT + GUESTS_COUNT) // 50 members + 10 guests
    expect(data.groups).toBeNull()
    expect(data.ungroupedPlayers).toEqual([])
  })

  test('POST generate should create groups with correct structure', async () => {
    const api = adminContext.request
    const res = await api.post(`/api/admin/outings/${testOuting.id}/four-balls`, {
      data: { action: 'generate' }
    })

    expect(res.ok()).toBeTruthy()
    const data = await res.json()

    expect(data.success).toBe(true)
    expect(data.groups).toBeDefined()
    expect(data.groups.length).toBeGreaterThan(0)

    // Verify total players across all groups = 60
    const totalPlayers = data.groups.reduce(
      (sum: number, g: { players: { id: string }[] }) => sum + g.players.length, 0
    )
    expect(totalPlayers).toBe(MEMBER_COUNT + GUESTS_COUNT)

    // Each group should have 2-4 players (golf course rules: no 5-balls, no singles)
    for (const group of data.groups) {
      expect(group.players.length).toBeGreaterThanOrEqual(2)
      expect(group.players.length).toBeLessThanOrEqual(4)
      expect(group.id).toBeTruthy()
      expect(group.teeTime).toBeNull()
    }

    // Verify each player appears exactly once
    const playerIds = data.groups.flatMap((g: { players: { id: string }[] }) => g.players.map(p => p.id))
    const uniqueIds = new Set(playerIds)
    expect(uniqueIds.size).toBe(totalPlayers)

    // Verify player structure
    const firstPlayer = data.groups[0].players[0]
    expect(firstPlayer).toHaveProperty('id')
    expect(firstPlayer).toHaveProperty('name')
    expect(firstPlayer).toHaveProperty('handicap')
    expect(firstPlayer).toHaveProperty('isGuest')
    expect(firstPlayer).toHaveProperty('bookingId')
    expect(typeof firstPlayer.handicap).toBe('number')
  })

  test('GET should return saved groups after generation', async () => {
    const api = adminContext.request
    const res = await api.get(`/api/admin/outings/${testOuting.id}/four-balls`)

    expect(res.ok()).toBeTruthy()
    const data = await res.json()

    expect(data.groups).not.toBeNull()
    expect(data.groups.length).toBeGreaterThan(0)
    expect(data.ungroupedPlayers).toEqual([])
  })

  test('POST save should persist rearranged groups with tee times', async () => {
    const api = adminContext.request

    // First get current groups
    const getRes = await api.get(`/api/admin/outings/${testOuting.id}/four-balls`)
    const current = await getRes.json()
    const groups = current.groups

    // Swap first player of group 0 with first player of group 1
    const temp = groups[0].players[0]
    groups[0].players[0] = groups[1].players[0]
    groups[1].players[0] = temp

    // Add tee times
    groups[0].teeTime = '08:00'
    groups[1].teeTime = '08:10'

    const res = await api.post(`/api/admin/outings/${testOuting.id}/four-balls`, {
      data: { action: 'save', groups }
    })

    expect(res.ok()).toBeTruthy()
    const data = await res.json()
    expect(data.success).toBe(true)

    // Verify tee times persisted
    const verifyRes = await api.get(`/api/admin/outings/${testOuting.id}/four-balls`)
    const verified = await verifyRes.json()
    expect(verified.groups[0].teeTime).toBe('08:00')
    expect(verified.groups[1].teeTime).toBe('08:10')
  })

  test('POST re-generate should create new random groups', async () => {
    const api = adminContext.request

    // Get current groups order
    const beforeRes = await api.get(`/api/admin/outings/${testOuting.id}/four-balls`)
    const before = await beforeRes.json()
    const beforeOrder = before.groups.flatMap(
      (g: { players: { id: string }[] }) => g.players.map(p => p.id)
    ).join(',')

    // Re-generate
    const res = await api.post(`/api/admin/outings/${testOuting.id}/four-balls`, {
      data: { action: 'generate' }
    })
    expect(res.ok()).toBeTruthy()

    // New order should (very likely) differ
    const after = await res.json()
    const afterOrder = after.groups.flatMap(
      (g: { players: { id: string }[] }) => g.players.map(p => p.id)
    ).join(',')

    // With 60 players the chance of same order is astronomically low
    expect(afterOrder).not.toBe(beforeOrder)

    // Tee times should be cleared
    for (const group of after.groups) {
      expect(group.teeTime).toBeNull()
    }
  })

  test('DELETE should clear all groups', async () => {
    const api = adminContext.request
    const res = await api.delete(`/api/admin/outings/${testOuting.id}/four-balls`)

    expect(res.ok()).toBeTruthy()
    const data = await res.json()
    expect(data.success).toBe(true)

    // Verify cleared
    const verifyRes = await api.get(`/api/admin/outings/${testOuting.id}/four-balls`)
    const verified = await verifyRes.json()
    expect(verified.groups).toBeNull()
  })

  test('should detect ungrouped players after new booking', async () => {
    const api = adminContext.request

    // Generate groups first
    await api.post(`/api/admin/outings/${testOuting.id}/four-balls`, {
      data: { action: 'generate' }
    })

    // Create a new member and booking
    const newMember = await createTestMember(adminContext, {
      name: 'Late Arrival McTest',
      email: `e2e-fourballs-late-${Date.now()}@test.com`,
      handicap: 15,
    })
    createdMembers.push(newMember)

    const bookingRes = await api.post('/api/admin/bookings/create-for-member', {
      data: {
        userId: newMember.id,
        outingId: testOuting.id,
        memberHandicap: 15,
        guests: [],
        totalCost: 75,
        paymentStatus: 'paid',
      }
    })
    expect(bookingRes.ok()).toBeTruthy()
    const newBooking = await bookingRes.json()
    createdBookingIds.push(newBooking.id)

    // GET should show ungrouped player
    const res = await api.get(`/api/admin/outings/${testOuting.id}/four-balls`)
    const data = await res.json()

    expect(data.ungroupedPlayers.length).toBe(1)
    expect(data.ungroupedPlayers[0].name).toBe('Late Arrival McTest')
  })

  // ============================================
  // UI TEST
  // ============================================

  // Generate Groups button is rendered below the fold — scrollIntoView doesn't resolve it.
  // Needs viewport or container scroll investigation.
  test.fixme('should show Groups tab and generate/display groups in UI', async ({ browser }) => {
    const context = await browser.newContext({
      storageState: path.join(authDir, 'admin.json')
    })
    const page = await context.newPage()

    // Clear groups first so we can test the generate button
    const api = adminContext.request
    await api.delete(`/api/admin/outings/${testOuting.id}/four-balls`)

    await page.goto(`/admin/bookings/${testOuting.id}`)
    await page.waitForLoadState('networkidle')

    // Click Groups tab
    const groupsTab = page.locator('button:has-text("Groups")')
    await expect(groupsTab).toBeVisible({ timeout: 15000 })
    await groupsTab.click()

    // Should show player count and Generate button
    await expect(page.locator('text=/\\d+ players/')).toBeVisible({ timeout: 10000 })
    const generateBtn = page.locator('button:has-text("Generate Groups")')
    await generateBtn.scrollIntoViewIfNeeded()
    await expect(generateBtn).toBeVisible({ timeout: 5000 })

    // Click generate
    await generateBtn.click()

    // Groups should appear
    await expect(page.getByRole('heading', { name: /^Group 1\(/ })).toBeVisible({ timeout: 10000 })
    await expect(page.getByRole('heading', { name: /^Group 2\(/ })).toBeVisible()

    // Should show Save and Share buttons
    await expect(page.locator('button:has-text("Save")')).toBeVisible()
    await expect(page.locator('button:has-text("Share")')).toBeVisible()

    await context.close()
  })
})
