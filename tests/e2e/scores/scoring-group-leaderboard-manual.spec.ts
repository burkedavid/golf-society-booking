/**
 * Scoring Group + Leaderboard — Manual UI Test Setup
 *
 * Creates an outing with course/tee, live leaderboard enabled,
 * a member with 3 guests, and NO scores entered.
 * Log in and test the full flow: dashboard banner → score group → leaderboard.
 */

import { test, expect, BrowserContext } from '@playwright/test'
import path from 'path'
import { fileURLToPath } from 'url'
import {
  createTestOuting,
  createTestCourse,
  createTestTee,
  setupOutingCourse,
  createTestMember,
  cleanupOrphanedTestOutings,
  cleanupOrphanedTestCourses,
} from '../helpers/api'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const authDir = path.join(__dirname, '../../.auth')

const TEST_PASSWORD = process.env.E2E_TEST_PASSWORD || process.env.E2E_MEMBER_PASSWORD || ''

const GUEST_NAMES = ['Alice TestGuest', 'Bob TestGuest', 'Charlie TestGuest']
const GUEST_HANDICAPS = [18, 24, 10]

test.describe('Scoring Group + Leaderboard — Manual Setup', () => {
  test.describe.configure({ mode: 'serial' })

  let adminContext: BrowserContext

  test.beforeAll(async ({ browser }) => {
    test.setTimeout(180000)
    adminContext = await browser.newContext({
      storageState: path.join(authDir, 'admin.json')
    })
    await cleanupOrphanedTestOutings(adminContext)
    await cleanupOrphanedTestCourses(adminContext)
  })

  test.afterAll(async () => {
    await adminContext.close()
  })

  test('set up outing with leaderboard + guests — test full flow in UI', async () => {
    const ts = Date.now()

    // Create course + tee
    const course = await createTestCourse(adminContext, {
      name: `Leaderboard Test ${ts}`,
      location: 'Scotland'
    })
    const tee = await createTestTee(adminContext, course.id, {
      name: 'White',
      par: 72,
      courseRating: 72.0,
      slopeRating: 125,
    })

    // Create outing with score entry + leaderboard enabled
    const outing = await createTestOuting(adminContext, {
      name: `Leaderboard Test ${ts}`,
      eventType: 'golf_outing',
      date: new Date(),
      venue: course.name,
      status: 'open',
      allowMemberScoreEntry: true,
      guestsEnabled: true,
      maxGuests: 5,
    })
    await setupOutingCourse(adminContext, outing.id, tee.id)

    // Enable live leaderboard
    const lbRes = await adminContext.request.put(`/api/admin/outings/${outing.id}`, {
      data: { showLiveLeaderboard: true }
    })
    expect(lbRes.ok()).toBe(true)

    // Create member
    const member = await createTestMember(adminContext, {
      name: `LB Tester ${ts}`,
      email: `lbtester-${ts}@test.com`,
      handicap: 20,
    })

    // Create booking with 3 guests
    const bookingRes = await adminContext.request.post('/api/admin/bookings/create-for-member', {
      data: {
        userId: member.id,
        outingId: outing.id,
        guests: GUEST_NAMES.map((name, i) => ({ name, handicap: GUEST_HANDICAPS[i] })),
        totalCost: 75 + (85 * 3),
        paymentStatus: 'paid',
      }
    })
    expect(bookingRes.ok()).toBe(true)

    console.log('\n========================================')
    console.log('  SETUP COMPLETE — TEST IN BROWSER NOW')
    console.log('========================================')
    console.log(`  Email:    ${member.email}`)
    console.log(`  Password: ${TEST_PASSWORD}`)
    console.log(`  Member:   ${member.name}`)
    console.log(`  Outing:   ${outing.name}`)
    console.log(`  Outing ID: ${outing.id}`)
    console.log(`  Guests:   ${GUEST_NAMES.join(', ')}`)
    console.log(`  Leaderboard: ENABLED`)
    console.log('')
    console.log('  No scores entered — start fresh from the dashboard.')
    console.log('  You should see the "You\'re playing today" banner.')
    console.log('')
    console.log('  URLs:')
    console.log(`    Dashboard:    http://localhost:3000/dashboard`)
    console.log(`    Scoring Hub:  http://localhost:3000/outings/${outing.id}/scoring-group`)
    console.log(`    Leaderboard:  http://localhost:3000/outings/${outing.id}/leaderboard`)
    console.log(`    My Golf:      http://localhost:3000/member/my-golf`)
    console.log(`    Admin:        http://localhost:3000/admin/bookings/${outing.id}`)
    console.log('========================================\n')
  })
})
