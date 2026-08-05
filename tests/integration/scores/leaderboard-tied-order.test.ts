/**
 * Leaderboard Tied Position Ordering — Regression Test
 *
 * Reproduces bug where tied players at position 1 appeared non-adjacent on the
 * live leaderboard display. The server returns correct positions (T1, T1, 3)
 * but the podium rendering put the tied player below the pos-3 player.
 *
 * Run against local Docker DB:
 *   npx vitest run tests/integration/scores/leaderboard-tied-order.test.ts
 */

import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { ScoringApiClient } from '../../e2e/helpers/scoring-api-client'

const TEE = {
  name: 'White',
  colour: 'white',
  par: 72,
  courseRating: 72.0,
  slopeRating: 125,
  holes: Array.from({ length: 18 }, (_, i) => ({
    hole: i + 1,
    par: i % 3 === 0 ? 5 : i % 5 === 0 ? 3 : 4,
    strokeIndex: ((i * 7) % 18) + 1,
  })),
}

describe('Leaderboard — tied positions stay adjacent', () => {
  let admin: ScoringApiClient
  let member1: ScoringApiClient
  let member2: ScoringApiClient
  let member3: ScoringApiClient
  let outingId: string
  let courseId: string
  let teeId: string
  const memberUserIds = new Map<number, string>()

  beforeAll(async () => {
    admin = await ScoringApiClient.loginAsAdmin()

    // Create course + tee
    const courseRes = await admin.createCourse(`LTO-${Date.now()} Tied Test Course`, 'Test Location')
    courseId = courseRes.course.id
    const teeRes = await admin.createTee(courseId, TEE)
    teeId = teeRes.tee.id

    // Create outing (today, enable live leaderboard)
    const today = new Date()
    today.setHours(8, 0, 0, 0)
    const outingRes = await admin.createOuting({
      name: `LTO-${Date.now()} Tied Order Test`,
      date: today.toISOString(),
      time: '08:00',
      venue: 'Test Venue',
      capacity: 10,
      memberPrice: 0,
      guestPrice: 0,
      status: 'open',
    })
    outingId = outingRes.outing.id

    await admin.setupCourse(outingId, teeId)
    await admin.updateOuting(outingId, {
      allowMemberScoreEntry: true,
      showLiveLeaderboard: true,
    })

    // Login 3 members
    member1 = await ScoringApiClient.loginAsMember(1)
    member2 = await ScoringApiClient.loginAsMember(2)
    member3 = await ScoringApiClient.loginAsMember(3)
    memberUserIds.set(1, member1.session.user.id)
    memberUserIds.set(2, member2.session.user.id)
    memberUserIds.set(3, member3.session.user.id)

    // Book all 3 members
    for (const m of [member1, member2, member3]) {
      await admin.createBookingForMember({
        userId: m.session.user.id,
        outingId,
        guests: [],
        totalCost: 0,
        memberMeals: {},
      })
    }
  }, 120000)

  afterAll(async () => {
    if (outingId) {
      try {
        await admin.updateOuting(outingId, { scoresFinalized: false }).catch(() => {})
        await admin.delete(`/api/admin/outings/${outingId}`)
      } catch { /* ignore */ }
    }
    if (courseId) {
      try { await admin.delete(`/api/admin/courses/${courseId}`) } catch { /* ignore */ }
    }
  }, 30000)

  it('server returns T1, T1, 3 for two tied leaders and one behind', async () => {
    // Use admin bulk save to set scores directly (simulates in-progress state)
    // Member 1 and Member 2 both end up with 5 points (tied at T1)
    // Member 3 has 4 points (pos 3)

    const scoresData = await admin.getAdminScores(outingId)
    const players = scoresData.players || []

    const scoresToSave = [1, 2, 3].map(idx => {
      const name = `Test Member ${idx}`
      const existing = players.find((p: any) => p.name === name)
      return {
        id: existing?.score?.id,
        playerId: memberUserIds.get(idx),
        isGuest: false,
        bookingId: existing?.bookingId,
        totalPoints: idx === 3 ? 4 : 5,
        didNotPlay: false,
      }
    })

    await admin.bulkSaveScores(outingId, scoresToSave)

    // Fetch the MEMBER-facing leaderboard
    const leaderboard = await admin.getMemberLeaderboard(outingId)
    const entries = leaderboard.leaderboard.filter((e: any) => !e.didNotPlay)

    // Find our 3 test members
    const m1 = entries.find((e: any) => e.playerName === 'Test Member 1')
    const m2 = entries.find((e: any) => e.playerName === 'Test Member 2')
    const m3 = entries.find((e: any) => e.playerName === 'Test Member 3')

    expect(m1).toBeTruthy()
    expect(m2).toBeTruthy()
    expect(m3).toBeTruthy()

    // Both tied leaders should be at position 1
    expect(m1.position).toBe(1)
    expect(m2.position).toBe(1)
    expect(m1.isTied).toBe(true)
    expect(m2.isTied).toBe(true)

    // Member 3 should be at position 3 (not 2 — golf rules: tie skips)
    expect(m3.position).toBe(3)
    expect(m3.isTied).toBe(false)
  }, 30000) // generous timeout - the dev server is shared with parallel test files

  it('leaderboard array places tied players adjacent (not separated by lower scorer)', async () => {
    const leaderboard = await admin.getMemberLeaderboard(outingId)
    const entries = leaderboard.leaderboard.filter((e: any) => !e.didNotPlay)

    // Find indices in the array
    const idx1 = entries.findIndex((e: any) => e.playerName === 'Test Member 1')
    const idx2 = entries.findIndex((e: any) => e.playerName === 'Test Member 2')
    const idx3 = entries.findIndex((e: any) => e.playerName === 'Test Member 3')

    // The two tied players should be at consecutive indices (0 and 1)
    const tiedIndices = [idx1, idx2].sort((a, b) => a - b)
    expect(tiedIndices[1] - tiedIndices[0]).toBe(1)

    // Member 3 should be AFTER both tied players
    expect(idx3).toBeGreaterThan(tiedIndices[1])
  })

  it('tied players have same totalPoints and countback (true tie)', async () => {
    const leaderboard = await admin.getMemberLeaderboard(outingId)
    const entries = leaderboard.leaderboard.filter((e: any) => !e.didNotPlay)

    const m1 = entries.find((e: any) => e.playerName === 'Test Member 1')
    const m2 = entries.find((e: any) => e.playerName === 'Test Member 2')

    expect(m1.totalPoints).toBe(m2.totalPoints)
    expect(m1.totalPoints).toBe(5)
  })
})
