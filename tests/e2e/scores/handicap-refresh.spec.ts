/**
 * Handicap changes must reach today's outing.
 *
 * Reported 2026-10-19: a member raised their handicap on the profile on the day of
 * an outing, but the scorecard kept the playing handicap stored when the card was
 * started. Both the member profile update and the admin member edit now recalculate
 * in-progress (unsubmitted) scorecards and refresh the booking snapshot.
 */

import { test, expect, type BrowserContext } from '@playwright/test'
import path from 'path'
import { fileURLToPath } from 'url'
import {
  createTestOuting,
  deleteTestOuting,
  createTestBooking,
  createTestCourse,
  deleteTestCourse,
  createTestTee,
  setupOutingCourse,
  submitScorecard,
  getScorecard,
  uniqueName,
} from '../helpers/api'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const authDir = path.join(__dirname, '../../.auth')

test.describe('Handicap change refreshes today\'s scorecard', () => {
  let adminContext: BrowserContext
  let memberContext: BrowserContext
  let courseId: string
  let outingId: string
  let originalProfile: { email: string; phone?: string | null; handicap: number; homeGolfClub?: string | null }

  test.beforeAll(async ({ browser }) => {
    test.setTimeout(90000)
    adminContext = await browser.newContext({ storageState: path.join(authDir, 'admin.json') })
    memberContext = await browser.newContext({ storageState: path.join(authDir, 'member.json') })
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
    const me = (await (await memberContext.request.get('/api/profile')).json()).user
    originalProfile = { email: me.email, phone: me.phone, handicap: me.handicap, homeGolfClub: me.homeGolfClub }
  })

  test.afterAll(async () => {
    // Put the shared E2E member's handicap back so other specs are unaffected
    if (originalProfile) {
      await memberContext.request.put('/api/profile', {
        data: { email: originalProfile.email, phone: originalProfile.phone ?? undefined, handicap: originalProfile.handicap, homeGolfClub: originalProfile.homeGolfClub ?? undefined },
      })
    }
    if (outingId) await deleteTestOuting(adminContext, outingId)
    if (courseId) await deleteTestCourse(adminContext, courseId)
    await memberContext.close()
    await adminContext.close()
  })

  test('raising the handicap on the profile updates the in-progress scorecard and booking', async () => {
    // Start a card today: hole 1 entered, not submitted
    await submitScorecard(memberContext, { outingId, holes: [{ holeNumber: 1, grossScore: 5 }] })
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
    const res = await adminContext.request.put(`/api/admin/members/${me.id}`, {
      data: { name: me.name, email: me.email, phone: me.phone, handicap: lower, homeGolfClub: me.homeGolfClub, placeOfBirth: me.placeOfBirth, membershipType: me.membershipType },
    })
    expect(res.ok(), await res.text()).toBeTruthy()

    const after = await getScorecard(memberContext, outingId)
    expect(after.score.playingHandicap).toBeLessThan(phBefore)
  })
})
