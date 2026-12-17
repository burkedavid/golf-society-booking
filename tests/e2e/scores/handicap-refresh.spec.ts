/**
 * Handicap changes must reach today's outing.
 *
 * Reported 2026-10-19: a member raised their handicap on the profile on the day of
 * an outing, but the scorecard kept the playing handicap stored when the card was
 * started. Both the member profile update and the admin member edit now recalculate
 * in-progress (unsubmitted) scorecards and refresh the booking snapshot.
 */

import { test, expect, type BrowserContext } from '@playwright/test'
import { randomUUID } from 'node:crypto'
import { expectDashboardReady } from '../helpers/wait-utils'
import path from 'path'
import { fileURLToPath } from 'url'
import {
  createTestOuting,
  deleteTestOuting,
  createTestBooking,
  createTestMember,
  deleteTestMember,
  createTestCourse,
  deleteTestCourse,
  createTestTee,
  setupOutingCourse,
  confirmHandicap,
  submitScorecard,
  getScorecard,
  uniqueName,
} from '../helpers/api'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const authDir = path.join(__dirname, '../../.auth')

test.describe('Handicap change refreshes today\'s scorecard', () => {
  // Both edits use this fixture's in-progress card.
  test.describe.configure({ mode: 'default' })
  let memberId: string
  let adminContext: BrowserContext
  let memberContext: BrowserContext
  let courseId: string
  let outingId: string
  let originalProfile: { email: string; phone?: string | null; handicap: number; homeGolfClub?: string | null }

  test.beforeAll(async ({ browser }) => {
    test.setTimeout(90000)
    adminContext = await browser.newContext({ storageState: path.join(authDir, 'admin.json') })
    // A handicap edit refreshes ALL of this member's active scorecards.
    // Using the shared test member changes scores in concurrent rounds.
    const password = randomUUID() + 'Aa1!'
    const member = await createTestMember(adminContext, {
      name: uniqueName('E2E Handicap Refresh'), password, handicap: 18,
    })
    memberId = member.id
    memberContext = await browser.newContext()
    const login = await memberContext.newPage()
    await login.goto('/auth/signin')
    await login.getByLabel('Email address', { exact: true }).fill(member.email)
    await login.getByLabel('Password', { exact: true }).fill(password)
    await login.getByTestId('signin-button').click()
    await expectDashboardReady(login, 'member')
    await login.close()
    const course = await createTestCourse(adminContext, { name: uniqueName('E2E HC Refresh') })
    courseId = course.id
    const tee = await createTestTee(adminContext, course.id, { name: 'White', par: 72, courseRating: 72, slopeRating: 125 })
    const outing = await createTestOuting(adminContext, {
      name: uniqueName('E2E HC Refresh Outing'),
      eventType: 'golf_outing',
      date: new Date(),
      allowMemberScoreEntry: true,
    })
    outingId = outing.id
    await setupOutingCourse(adminContext, outing.id, tee.id)
    await createTestBooking(memberContext, { outingId: outing.id })
    // Save a real in-progress card. The API expects a slot for every hole.
    await confirmHandicap(memberContext, outing.id)
    await submitScorecard(memberContext, {
      outingId: outing.id,
      holes: Array.from({ length: 18 }, (_, i) => ({ holeNumber: i + 1, grossScore: i === 0 ? 5 : null })),
      isComplete: false,
    })
    const me = (await (await memberContext.request.get('/api/profile')).json()).user
    originalProfile = { email: me.email, phone: me.phone, handicap: me.handicap, homeGolfClub: me.homeGolfClub }
  })

  test.afterAll(async () => {
    if (outingId) await deleteTestOuting(adminContext, outingId)
    if (courseId) await deleteTestCourse(adminContext, courseId)
    if (memberId) await deleteTestMember(adminContext, memberId)
    await memberContext?.close()
    await adminContext.close()
  })

  test('raising the handicap on the profile updates the in-progress scorecard and booking', async () => {
    // Start a card today: hole 1 entered, not submitted
    const before = await getScorecard(memberContext, outingId)
    const phBefore = before.score.playingHandicap
    expect(phBefore).not.toBeNull()

    // Member raises their handicap by 4 on the profile (slope 125, so PH rises by about 4)
    const newHandicap = Math.min(54, originalProfile.handicap + 4)
    const res = await memberContext.request.put('/api/profile', {
      data: { email: originalProfile.email, phone: originalProfile.phone ?? undefined, handicap: newHandicap, homeGolfClub: originalProfile.homeGolfClub ?? undefined },
    })
    expect(res.ok(), await res.text()).toBeTruthy()

    // The stored playing handicap on today's card has moved, not stayed at the old value
    const after = await getScorecard(memberContext, outingId)
    expect(after.score.playingHandicap).toBeGreaterThan(phBefore)

    // The booking snapshot follows too
    const bookings = await (await adminContext.request.get(`/api/admin/outings/${outingId}/scores`)).json()
    const me = bookings.players.find((p: { isGuest: boolean }) => !p.isGuest)
    expect(me.handicap).toBe(newHandicap)
  })

  test('admin editing the member handicap also refreshes the scorecard', async () => {
    const before = await getScorecard(memberContext, outingId)
    const phBefore = before.score.playingHandicap
    const me = (await (await memberContext.request.get('/api/profile')).json()).user

    const lower = Math.max(0, me.handicap - 6)
    const res = await adminContext.request.patch(`/api/admin/members/${me.id}`, {
      data: { name: me.name, email: me.email, phone: me.phone, handicap: lower, homeGolfClub: me.homeGolfClub, placeOfBirth: me.placeOfBirth, membershipType: me.membershipType },
    })
    expect(res.ok(), await res.text()).toBeTruthy()

    const after = await getScorecard(memberContext, outingId)
    expect(after.score.playingHandicap).toBeLessThan(phBefore)
  })
})
