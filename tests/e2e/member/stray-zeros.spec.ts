/**
 * Test: No stray zeros rendered on booking cards.
 *
 * Regression test for the React `{0 && <JSX>}` bug where
 * a member with handicap 0 (scratch golfer) causes "0" to
 * render as visible text on the dashboard booking card.
 *
 * Run: npx playwright test tests/e2e/member/stray-zeros.spec.ts --project=chromium --headed
 */

import { test, expect } from '@playwright/test'
import path from 'path'
import { fileURLToPath } from 'url'
import { ScoringApiClient } from '../helpers/scoring-api-client'
import { cleanupTestData } from '../helpers/db-cleanup'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const authDir = path.join(__dirname, '../../.auth')
const BASE = 'http://localhost:3000'

test.describe('Stray zeros regression', () => {
  let admin: ScoringApiClient
  let outingId: string
  let memberId: string

  test.beforeAll(async () => {
    cleanupTestData('SZ-%')

    admin = await ScoringApiClient.loginAsAdmin()

    // Create outing with meals enabled
    const today = new Date()
    today.setHours(8, 0, 0, 0)
    const outingRes = await admin.createOuting({
      name: 'SZ-Stray Zeros Test',
      date: today.toISOString(),
      time: '08:00',
      venue: 'Test Venue',
      capacity: 10,
      memberPrice: 50,
      guestPrice: 60,
      status: 'open',
      mealOrderingEnabled: true,
      starterOptions: [{ name: 'Soup' }],
      mainCourseOptions: [{ name: 'Steak' }],
      dessertOptions: [{ name: 'Ice Cream' }],
    })
    outingId = outingRes.outing.id

    // Create booking with memberHandicap: 0 (scratch golfer) + guest + meals
    const member = await ScoringApiClient.loginAsMember(1)
    memberId = member.session.user.id
    await admin.createBookingForMember({
      userId: memberId,
      outingId,
      guests: [{ name: 'Zero Guest', handicap: 0 }],
      totalCost: 110,
      memberHandicap: 0,
      memberMeals: { starter: 'Soup', mainCourse: 'Steak', dessert: 'Ice Cream' },
      guestMeals: [{ starter: 'Soup', mainCourse: 'Steak', dessert: 'Ice Cream' }],
    })
  })

  test.afterAll(async () => {
    cleanupTestData('SZ-%')
  })

  test('no stray "0" text on dashboard booking card', async ({ browser }) => {
    const context = await browser.newContext({
      storageState: path.join(authDir, 'member.json'),
    })
    const page = await context.newPage()

    await page.goto(`${BASE}/dashboard`)
    await page.waitForLoadState('networkidle')
    await page.waitForTimeout(2000)

    // Click My Bookings tab
    const bookingsTab = page.locator('button:has-text("My Bookings")')
    if (await bookingsTab.isVisible({ timeout: 5000 }).catch(() => false)) {
      await bookingsTab.click()
      await page.waitForTimeout(1000)
    }

    // Find the booking card — it's inside the My Bookings tab content
    const bookingsContent = page.locator('[data-testid="my-event-bookings"]')
    const card = bookingsContent.locator('text=SZ-Stray Zeros Test').first()
    await expect(card).toBeVisible({ timeout: 10000 })

    // Get the full text of the booking card container
    const cardContainer = bookingsContent.locator('div:has-text("SZ-Stray Zeros Test")').first()
    const cardText = await cardContainer.innerText()

    // Check for stray "0" — it should not appear as standalone text
    // Split by whitespace and look for bare "0" tokens
    // (Exclude things like "£50.00", "08:00", "0/18" which legitimately contain 0)
    const lines = cardText.split('\n').map(l => l.trim()).filter(Boolean)
    const strayZeros = lines.filter(line => line === '0')

    if (strayZeros.length > 0) {
      console.error('❌ Found stray "0" text in booking card:')
      console.error('Full card text:', cardText)
    }

    expect(strayZeros.length).toBe(0)

    await context.close()
  })

  test('no stray "0" in page HTML source', async ({ browser }) => {
    const context = await browser.newContext({
      storageState: path.join(authDir, 'member.json'),
    })
    const page = await context.newPage()

    await page.goto(`${BASE}/dashboard`)
    await page.waitForLoadState('networkidle')
    await page.waitForTimeout(2000)

    const bookingsTab = page.locator('button:has-text("My Bookings")')
    if (await bookingsTab.isVisible({ timeout: 5000 }).catch(() => false)) {
      await bookingsTab.click()
      await page.waitForTimeout(1000)
    }

    const html = await page.content()

    // Look for the pattern: closing tag immediately followed by bare "0" then opening tag
    // e.g., </div>0<button or </div>0<p — these are stray React renders
    const strayPattern = /<\/\w+>0<\w/g
    const matches = html.match(strayPattern)

    if (matches) {
      console.error('❌ Found stray "0" in HTML:', matches)
    }

    expect(matches).toBeNull()

    await context.close()
  })
})
