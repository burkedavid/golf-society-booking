/**
 * Scoring Group Hub — Manual UI Test Setup
 *
 * Creates an outing with course/tee, a member with 3 guests,
 * enters member scores, then STOPS so you can test the scoring
 * group hub in the browser UI.
 *
 * After the test completes, log in as the member and navigate to
 * the pending scorecards page to use the "Score Group" button.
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
  TestOuting,
  TestCourse,
  TestMember
} from '../helpers/api'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const authDir = path.join(__dirname, '../../.auth')

const TEST_PASSWORD = process.env.E2E_TEST_PASSWORD || process.env.E2E_MEMBER_PASSWORD || ''

const GUEST_NAMES = ['Alice TestGuest', 'Bob TestGuest', 'Charlie TestGuest']
const GUEST_HANDICAPS = [18, 24, 10]


test.describe('Scoring Group — Manual UI Setup', () => {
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

  test('set up outing with member scores — then test guests in UI', async ({ browser }) => {
    const ts = Date.now()

    // Create course + tee
    const course = await createTestCourse(adminContext, {
      name: `Manual UI Test ${ts}`,
      location: 'Scotland'
    })
    const tee = await createTestTee(adminContext, course.id, {
      name: 'White',
      par: 72,
      courseRating: 72.0,
      slopeRating: 125,
    })

    // Create outing
    const outing = await createTestOuting(adminContext, {
      name: `Manual UI Test ${ts}`,
      eventType: 'golf_outing',
      date: new Date(),
      venue: course.name,
      status: 'open',
      allowMemberScoreEntry: true,
      showLiveLeaderboard: true,
      guestsEnabled: true,
      maxGuests: 5,
    })
    await setupOutingCourse(adminContext, outing.id, tee.id)

    // Create member
    const member = await createTestMember(adminContext, {
      name: `UI Tester ${ts}`,
      email: `uitester-${ts}@test.com`,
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

    // Print login details — NO scores entered, test everything from scratch in UI
    console.log('\n========================================')
    console.log('  SETUP COMPLETE — TEST IN BROWSER NOW')
    console.log('========================================')
    console.log(`  Email:    ${member.email}`)
    console.log(`  Password: ${TEST_PASSWORD}`)
    console.log(`  Member:   ${member.name}`)
    console.log(`  Outing:   ${outing.name}`)
    console.log(`  Outing ID: ${outing.id}`)
    console.log(`  Guests:   ${GUEST_NAMES.join(', ')}`)
    console.log('')
    console.log('  No scores entered — start fresh from the UI.')
    console.log('  Log in, go to My Golf, tap "Score Group".')
    console.log('')
    console.log('  URLs:')
    console.log(`    Scoring Hub:  http://localhost:3000/outings/${outing.id}/scoring-group`)
    console.log(`    My Golf:      http://localhost:3000/member/my-golf`)
    console.log(`    Admin:        http://localhost:3000/admin/bookings/${outing.id}`)
    console.log('========================================\n')
  })
})
