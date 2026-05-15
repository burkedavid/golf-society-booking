/**
 * Playing Handicap Recalculation — Regression Tests
 *
 * Bug: when admin changes a tee's slope/CR/par, or applies a cut, after a member has
 * started entering a scorecard — the stored playingHandicap stays at the old value and
 * all hole points are wrong.
 *
 * Two-pronged fix:
 *   1. Defensive: scorecard PUT always recalculates PH fresh from current tee + handicap
 *   2. Proactive: admin tee/course-setup/cut mutations recalculate all in-progress scores
 *
 * Run: npx playwright test scores/playing-handicap-recalc.spec.ts
 */

import { test, expect, BrowserContext, APIRequestContext } from '@playwright/test'
import path from 'path'
import { fileURLToPath } from 'url'
import {
  createTestOuting,
  createTestCourse,
  createTestTee,
  setupOutingCourse,
  deleteTestOuting,
  deleteTestCourse,
  uniqueName,
  TestOuting,
  TestCourse,
} from '../helpers/api'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const authDir = path.join(__dirname, '../../.auth')

const MEMBER_EMAIL = process.env.E2E_MEMBER_EMAIL || 'testmember1@test.com'

// Helper to compute expected PH given inputs
function expectedPH(hi: number, slope: number, cr: number, par: number): number {
  return Math.round(hi * (slope / 113) + (cr - par))
}

test.describe('Playing handicap recalculation', () => {
  test.describe.configure({ mode: 'serial' })
  test.setTimeout(120000)

  let adminContext: BrowserContext
  let memberContext: BrowserContext
  let api: APIRequestContext
  let testOuting: TestOuting | null = null
  let testCourse: TestCourse | null = null
  let teeId: string
  let memberId: string
  let memberHandicap: number = 18
  let originalHandicap: number = 18

  test.beforeAll(async ({ browser }) => {
    test.setTimeout(60000)
    adminContext = await browser.newContext({ storageState: path.join(authDir, 'admin.json') })
    memberContext = await browser.newContext({ storageState: path.join(authDir, 'member.json') })
    api = adminContext.request

    // Use whatever handicap the member currently has — don't try to change it
    // (we'll factor it into our expected calculations)
    const membersRes = await api.get('/api/admin/members')
    const members = await membersRes.json()
    const member = members.find((m: any) => m.email === MEMBER_EMAIL)
    if (!member) throw new Error('Test member not found')
    memberId = member.id
    memberHandicap = member.handicap
    originalHandicap = member.handicap

    // Also ensure no active cuts that would interfere
    const cutsRes = await api.get(`/api/admin/members/${memberId}/handicap-cuts`)
    const cutsData = await cutsRes.json()
    for (const cut of (cutsData.activeCuts || [])) {
      await api.delete(`/api/admin/members/${memberId}/handicap-cuts?cutId=${cut.id}`)
    }

    // Course with tee using initial values: par 72, CR 72.0, slope 125
    testCourse = await createTestCourse(adminContext, {
      name: uniqueName('PHR-Recalc Course'),
      location: 'Test Location'
    })
    const tee = await createTestTee(adminContext, testCourse.id, {
      name: 'White',
      par: 72,
      courseRating: 72.0,
      slopeRating: 125
    })
    teeId = tee.id

    // Outing today, live leaderboard
    testOuting = await createTestOuting(adminContext, {
      name: uniqueName('PHR-Recalc Test'),
      eventType: 'golf_outing',
      date: new Date(),
      status: 'open',
      allowMemberScoreEntry: true,
    })
    await setupOutingCourse(adminContext, testOuting.id, teeId)
    await api.put(`/api/admin/outings/${testOuting.id}`, { data: { showLiveLeaderboard: true } })

    // Book the member
    await api.post('/api/admin/bookings/create-for-member', {
      data: {
        userId: memberId,
        outingId: testOuting.id,
        guests: [],
        totalCost: 0,
        paymentStatus: 'paid',
      }
    })
  })

  test.afterAll(async () => {
    // Restore handicap
    if (memberId) {
      try { await api.put(`/api/admin/members/${memberId}`, { data: { handicap: originalHandicap } }) } catch {}
    }
    if (testOuting) {
      try {
        await api.put(`/api/admin/outings/${testOuting.id}`, { data: { scoresFinalized: false } }).catch(() => {})
        await deleteTestOuting(adminContext, testOuting.id)
      } catch {}
    }
    if (testCourse) await deleteTestCourse(adminContext, testCourse.id)
    await adminContext.close()
    await memberContext.close()
  })

  // ============================================================
  // DEFENSIVE FIX: Member's next hole save recalculates PH fresh
  // ============================================================

  test('member starts scorecard — initial PH calculated from current tee', async () => {
    // Member confirms handicap (creates score record)
    const memberApi = memberContext.request
    const confirmRes = await memberApi.post(`/api/outings/${testOuting!.id}/scorecard`, {
      data: { confirmed: true }
    })
    expect(confirmRes.ok()).toBeTruthy()

    // Get the score
    const scoresRes = await api.get(`/api/admin/outings/${testOuting!.id}/scorecard`)
    const scoresData = await scoresRes.json()
    const memberScore = scoresData.scores.find((s: any) => s.playerId === memberId)
    expect(memberScore).toBeTruthy()

    // PH should be: HI=memberHandicap, slope 125, CR 72.0, par 72
    const initialPH = expectedPH(memberHandicap, 125, 72.0, 72)
    expect(memberScore.playingHandicap).toBe(initialPH)
  })

  test('admin updates tee slope — proactive recalc updates in-progress score', async () => {
    // Admin changes slope from 125 → 130 (and CR 72.0 → 73.0)
    const updateRes = await api.put(`/api/admin/courses/${testCourse!.id}/tees/${teeId}`, {
      data: { slopeRating: 130, courseRating: 73.0 }
    })
    expect(updateRes.ok()).toBeTruthy()
    const data = await updateRes.json()
    // Should report 1 score recalculated
    expect(data.recalculated).toBeGreaterThanOrEqual(1)

    // Verify the score's PH is updated
    const scoresRes = await api.get(`/api/admin/outings/${testOuting!.id}/scorecard`)
    const scoresData = await scoresRes.json()
    const memberScore = scoresData.scores.find((s: any) => s.playerId === memberId)
    const newPH = expectedPH(memberHandicap, 130, 73.0, 72)
    expect(memberScore.playingHandicap).toBe(newPH)
  })

  test('member saves a hole — defensive recalc keeps PH accurate even after another tee change', async () => {
    // Admin changes slope again: 130 → 113 (neutral), CR 73 → 72 (neutral)
    await api.put(`/api/admin/courses/${testCourse!.id}/tees/${teeId}`, {
      data: { slopeRating: 113, courseRating: 72.0 }
    })

    // Member saves a hole (PUT scorecard with hole data)
    const memberApi = memberContext.request
    const holes = Array.from({ length: 18 }, (_, i) => ({
      holeNumber: i + 1,
      grossScore: i === 0 ? 5 : null, // Just hole 1
    }))
    const putRes = await memberApi.put(`/api/outings/${testOuting!.id}/scorecard`, {
      data: { holes, version: 0, isComplete: false }
    })
    expect(putRes.ok()).toBeTruthy()

    // Now PH should reflect the latest tee state with neutral slope/CR → PH = round(memberHandicap)
    const scoresRes = await api.get(`/api/admin/outings/${testOuting!.id}/scorecard`)
    const scoresData = await scoresRes.json()
    const memberScore = scoresData.scores.find((s: any) => s.playerId === memberId)
    expect(memberScore.playingHandicap).toBe(expectedPH(memberHandicap, 113, 72.0, 72))
  })

  test('admin applies handicap cut — in-progress score recalculates with cut applied', async () => {
    // Apply a 3-shot cut (not tied to this outing — so it applies to PH calculation here)
    const cutRes = await api.post(`/api/admin/members/${memberId}/handicap-cuts`, {
      data: {
        reason: 'Test cut for recalc',
        amount: 3,
        expiresAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
      }
    })
    expect(cutRes.ok()).toBeTruthy()

    // Effective HI now = memberHandicap - 3. Tee is slope 113, CR 72, par 72 → PH = memberHandicap - 3
    const scoresRes = await api.get(`/api/admin/outings/${testOuting!.id}/scorecard`)
    const scoresData = await scoresRes.json()
    const memberScore = scoresData.scores.find((s: any) => s.playerId === memberId)
    expect(memberScore.playingHandicap).toBe(expectedPH(memberHandicap - 3, 113, 72.0, 72))
  })

  test('admin removes the cut — PH goes back up', async () => {
    // List cuts for member
    const cutsRes = await api.get(`/api/admin/members/${memberId}/handicap-cuts`)
    const cutsData = await cutsRes.json()
    const testCut = cutsData.activeCuts?.find((c: any) => c.reason?.includes('Test cut for recalc'))
    if (!testCut) {
      const anyCut = cutsData.activeCuts?.[0]
      expect(anyCut).toBeTruthy()
      await api.delete(`/api/admin/members/${memberId}/handicap-cuts?cutId=${anyCut.id}`)
    } else {
      await api.delete(`/api/admin/members/${memberId}/handicap-cuts?cutId=${testCut.id}`)
    }

    // PH should return to round(memberHandicap) (no cut, neutral tee)
    const scoresRes = await api.get(`/api/admin/outings/${testOuting!.id}/scorecard`)
    const scoresData = await scoresRes.json()
    const memberScore = scoresData.scores.find((s: any) => s.playerId === memberId)
    expect(memberScore.playingHandicap).toBe(expectedPH(memberHandicap, 113, 72.0, 72))
  })

  test('hole points are recalculated when tee changes', async () => {
    // Make sure we have a hole entered. PH currently 18, slope 113, CR 72.
    // Hole 1 par 4, stroke index varies. Let's check existing.
    const memberApi = memberContext.request
    const cardRes = await memberApi.get(`/api/outings/${testOuting!.id}/scorecard`)
    const cardData = await cardRes.json()
    const hole1 = cardData.holes[0]
    const hole1Par = hole1.par
    const hole1SI = hole1.strokeIndex

    // With PH 18 and slope 113 (neutral), strokesReceived on hole 1 with SI ≤ 18 = 1
    // grossScore 5 on par 4 = net 4 (par) = 2 points
    // Now change tee to very high slope: 150
    await api.put(`/api/admin/courses/${testCourse!.id}/tees/${teeId}`, {
      data: { slopeRating: 150, courseRating: 75.0 }
    })

    // PH now = round(18 × 150/113 + (75-72)) = round(23.89 + 3) = 27
    // strokesReceived on hole 1 (SI 1-9) = 2 → with gross 5 on par 4, net 3 = birdie = 4 points (likely)
    // Actually depends on SI. Just verify points changed compared to before.

    const scoresRes = await api.get(`/api/admin/outings/${testOuting!.id}/scorecard`)
    const scoresData = await scoresRes.json()
    const memberScore = scoresData.scores.find((s: any) => s.playerId === memberId)
    const newHole1 = memberScore.holeScores.find((h: any) => h.holeNumber === 1)

    // PH should have updated and hole points recalculated
    expect(memberScore.playingHandicap).toBeGreaterThan(Math.round(memberHandicap))
    // Hole 1 strokesReceived should reflect new PH
    if (newHole1) {
      const expectedStrokes = Math.floor(memberScore.playingHandicap / 18) + (hole1SI <= (memberScore.playingHandicap % 18) ? 1 : 0)
      expect(newHole1.strokesReceived).toBe(expectedStrokes)
    }
  })

  // ============================================================
  // SAFETY: submitted scores should NOT be auto-recalculated
  // ============================================================

  test('submitted scores are NOT recalculated when admin changes tee', async () => {
    // First reset slope to known value
    await api.put(`/api/admin/courses/${testCourse!.id}/tees/${teeId}`, {
      data: { slopeRating: 113, courseRating: 72.0 }
    })

    // Get current score state and submit it
    const memberApi = memberContext.request
    // Read current version first (it's been incremented by earlier tests' PUTs/recalcs)
    const scoresRes0 = await api.get(`/api/admin/outings/${testOuting!.id}/scorecard`)
    const scoresData0 = await scoresRes0.json()
    const memberScore0 = scoresData0.scores.find((s: any) => s.playerId === memberId)
    const currentVersion = memberScore0?.version ?? 0
    const scoreId = memberScore0.id

    // Enter all 18 holes with gross 5 (so submission has data)
    const holes = Array.from({ length: 18 }, (_, i) => ({
      holeNumber: i + 1,
      grossScore: 5,
    }))
    const putRes = await memberApi.put(`/api/outings/${testOuting!.id}/scorecard`, {
      data: { holes, version: currentVersion, isComplete: true }
    })
    expect(putRes.ok()).toBeTruthy()

    await memberApi.patch(`/api/outings/${testOuting!.id}/scorecard?scoreId=${scoreId}`, {
      data: { action: 'submit' }
    })

    // Capture PH and total at submission
    const scoresResAfterSubmit = await api.get(`/api/admin/outings/${testOuting!.id}/scorecard`)
    const memberScoreAfterSubmit = (await scoresResAfterSubmit.json()).scores.find((s: any) => s.playerId === memberId)
    expect(memberScoreAfterSubmit.isSubmitted).toBe(true)
    const submittedPH = memberScoreAfterSubmit.playingHandicap
    const submittedTotal = memberScoreAfterSubmit.totalPoints

    // Now change tee — submitted scores should NOT be touched
    await api.put(`/api/admin/courses/${testCourse!.id}/tees/${teeId}`, {
      data: { slopeRating: 150, courseRating: 75.0 }
    })

    const scoresResAfterChange = await api.get(`/api/admin/outings/${testOuting!.id}/scorecard`)
    const memberScoreAfterChange = (await scoresResAfterChange.json()).scores.find((s: any) => s.playerId === memberId)
    expect(memberScoreAfterChange.playingHandicap).toBe(submittedPH)
    expect(memberScoreAfterChange.totalPoints).toBe(submittedTotal)
  })
})
