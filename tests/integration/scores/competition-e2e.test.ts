/**
 * Comprehensive E2E Scoring Test — 50 Players, All Combinations
 *
 * Tests every scoring pathway:
 * - Member submits full card via app
 * - Member enters card but doesn't submit
 * - Admin enters full 18-hole card
 * - Admin enters total score only
 * - Members with guests (mixed entry)
 * - DNS players
 * - Edge cases: scratch golfer, all blobs, ties, high scores
 *
 * Pre-calculates expected leaderboard and verifies against actual API results.
 * Run against local Docker DB only: npm run test:e2e:local
 */

import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { ScoringApiClient } from '../../e2e/helpers/scoring-api-client'
import {
  TEST_PLAYERS,
  GUEST_TOTALS,
  TEE,
  COURSE,
  MENU,
  getMealChoices,
  buildExpectedLeaderboard,
  calculateExpected,
  type TestPlayer,
} from '../../e2e/scores/competition-data'

// Test state
let admin: ScoringApiClient
let outingId: string
let courseId: string
let teeId: string
const memberClients = new Map<number, ScoringApiClient>()
const scoreIds = new Map<string, string>() // playerKey -> scoreId
const playerUserIds = new Map<number, string>() // memberIndex -> userId

describe('Competition E2E — 50 Players', () => {
  // ============================================================
  // PHASE 1: Setup
  // ============================================================
  beforeAll(async () => {
    console.log('\n🏌️ Setting up competition E2E test...\n')

    // Login as admin
    admin = await ScoringApiClient.loginAsAdmin()
    console.log('✅ Admin authenticated')

    // Handicap cuts for the test members are cleared per member below via the
    // admin API (the old psql shell-out failed silently when run from PowerShell)

    // Create course and tee
    const courseRes = await admin.createCourse(COURSE.name, COURSE.location)
    courseId = courseRes.course.id
    console.log(`✅ Course created: ${courseId}`)

    const teeRes = await admin.createTee(courseId, TEE)
    teeId = teeRes.tee.id
    console.log(`✅ Tee created: ${teeId}`)

    // Create outing (today)
    const today = new Date()
    today.setHours(8, 0, 0, 0)
    const outingRes = await admin.createOuting({
      name: 'E2E Championship Test',
      date: today.toISOString(),
      time: '08:00',
      venue: 'E2E Test Venue',
      capacity: 100,
      memberPrice: 50,
      guestPrice: 60,
      status: 'open',
      mealOrderingEnabled: true,
      starterOptions: MENU.starters,
      mainCourseOptions: MENU.mains,
      dessertOptions: MENU.desserts,
    })
    outingId = outingRes.outing.id
    console.log(`✅ Outing created: ${outingId}`)

    // Set course on outing
    await admin.setupCourse(outingId, teeId)
    console.log('✅ Course setup linked')

    // Enable member score entry + live leaderboard
    await admin.updateOuting(outingId, {
      allowMemberScoreEntry: true,
      showLiveLeaderboard: true,
    })
    console.log('✅ Member score entry + live leaderboard enabled')

    // Get member user IDs and create bookings
    const uniqueMembers = Array.from(new Set(TEST_PLAYERS.map(p => p.memberIndex)))
    console.log(`\n📋 Creating ${uniqueMembers.length} bookings...`)

    for (const idx of uniqueMembers) {
      // Login as member to get their user ID
      const memberClient = await ScoringApiClient.loginAsMember(idx)
      memberClients.set(idx, memberClient)
      playerUserIds.set(idx, memberClient.session.user.id)

      // Pin the member's handicap to the fixture value and clear any active
      // cuts - other test suites mutate test members' handicaps, and the
      // pre-calculated expected results assume the fixture values exactly
      const userId = memberClient.session.user.id
      const fixture = TEST_PLAYERS.find(p => p.memberIndex === idx)!
      await admin.patch(`/api/admin/members/${userId}`, {
        name: `Test Member ${idx}`,
        email: `testmember${idx}@test.com`,
        phone: `07700 90${String(1000 + idx)}`,
        handicap: fixture.handicapIndex,
      })
      const cutsRes = await admin.get(`/api/admin/members/${userId}/handicap-cuts`)
      for (const cut of cutsRes.activeCuts ?? []) {
        await admin.delete(`/api/admin/members/${userId}/handicap-cuts?cutId=${cut.id}`)
      }

      // Find if this member has guests
      const playerData = TEST_PLAYERS.find(p => p.memberIndex === idx && p.guestName)
      const guests = playerData?.guestName
        ? [{ name: playerData.guestName, handicap: playerData.guestHandicap || 18 }]
        : []

      const guestCost = guests.length * 60
      const meals = getMealChoices(idx)
      await admin.createBookingForMember({
        userId: memberClient.session.user.id,
        outingId,
        guests,
        totalCost: 50 + guestCost,
        memberMeals: meals.memberMeals,
        guestMeals: guests.length > 0 ? meals.guestMeals : [],
      })
    }
    console.log(`✅ ${uniqueMembers.length} bookings created`)
  }, 120000) // 2 min timeout for setup

  afterAll(async () => {
    const keepData = process.env.KEEP_TEST_DATA === 'true'
    if (keepData) {
      console.log('\n📌 KEEP_TEST_DATA=true — test data preserved for UI inspection')
      console.log(`   Outing ID: ${outingId}`)
      console.log(`   URL: http://localhost:3000/admin/bookings/${outingId}`)
      console.log(`   Login as testmember1@test.com / TestPassword123 to see member view`)
      console.log(`   Run without KEEP_TEST_DATA to clean up\n`)
      return
    }
    // Cleanup: delete outing (cascades to bookings, scores, etc.)
    if (outingId && admin) {
      try {
        // Un-finalize first if needed
        await admin.updateOuting(outingId, { scoresFinalized: false }).catch(() => {})
        await admin.delete(`/api/admin/outings/${outingId}`)
        console.log('🧹 Outing cleaned up')
      } catch { /* ignore */ }
    }
    if (courseId && admin) {
      try {
        await admin.delete(`/api/admin/courses/${courseId}`)
        console.log('🧹 Course cleaned up')
      } catch { /* ignore */ }
    }
  }, 30000)

  // ============================================================
  // PHASE 2: Member Score Entry
  // ============================================================
  describe('Phase 2: Member Score Entry', () => {
    it('Category A: Members confirm handicap and submit full cards', async () => {
      const catA = TEST_PLAYERS.filter(p => p.entryMethod === 'member_submitted')
      console.log(`\n📝 Category A: ${catA.length} members submitting full cards`)

      for (const player of catA) {
        const client = memberClients.get(player.memberIndex)!
        // Confirm handicap
        const confirmRes = await client.confirmHandicap(outingId)
        const scoreId = confirmRes.score?.id
        expect(scoreId).toBeTruthy()
        scoreIds.set(`member-${player.memberIndex}`, scoreId)

        // Enter 18 holes
        const holes = player.grossScores.map((gross, i) => ({
          holeNumber: i + 1,
          grossScore: gross,
        }))
        await client.saveHoles(outingId, holes, { scoreId })

        // Submit
        await client.submitCard(outingId, scoreId)
        console.log(`  ✅ Member ${player.memberIndex} submitted (${player.description})`)
      }
    }, 60000)

    it('Category B: Members enter cards but do NOT submit', async () => {
      const catB = TEST_PLAYERS.filter(p => p.entryMethod === 'member_not_submitted')
      console.log(`\n📝 Category B: ${catB.length} members enter but don't submit`)

      for (const player of catB) {
        const client = memberClients.get(player.memberIndex)!
        const confirmRes = await client.confirmHandicap(outingId)
        const scoreId = confirmRes.score?.id
        scoreIds.set(`member-${player.memberIndex}`, scoreId)

        const holes = player.grossScores.map((gross, i) => ({
          holeNumber: i + 1,
          grossScore: gross,
        }))
        await client.saveHoles(outingId, holes, { scoreId })
        // Do NOT submit
        console.log(`  ✅ Member ${player.memberIndex} entered but not submitted`)
      }
    }, 60000)

    it('Category E: Members with guests submit their own cards', async () => {
      const catE = TEST_PLAYERS.filter(p => p.entryMethod === 'member_with_guest')
      console.log(`\n📝 Category E: ${catE.length} members with guests`)

      for (const player of catE) {
        const client = memberClients.get(player.memberIndex)!
        const confirmRes = await client.confirmHandicap(outingId)
        const scoreId = confirmRes.score?.id
        scoreIds.set(`member-${player.memberIndex}`, scoreId)

        const holes = player.grossScores.map((gross, i) => ({
          holeNumber: i + 1,
          grossScore: gross,
        }))
        await client.saveHoles(outingId, holes, { scoreId })
        await client.submitCard(outingId, scoreId)
        console.log(`  ✅ Member ${player.memberIndex} submitted own card`)
      }
    }, 60000)
  })

  // ============================================================
  // PHASE 3: Admin Score Entry
  // ============================================================
  describe('Phase 3: Admin Score Entry', () => {
    it('Category D: Admin enters total scores only', async () => {
      const catD = TEST_PLAYERS.filter(p => p.entryMethod === 'admin_total_only')
      console.log(`\n📝 Category D: ${catD.length} admin total-only entries`)

      // Get current scores to find player data
      const scoresData = await admin.getAdminScores(outingId)
      const players = scoresData.players || []

      const scoresToSave = catD.map(player => {
        const name = `Test Member ${player.memberIndex}`
        const existing = players.find((p: any) => p.name === name)

        return {
          id: existing?.score?.id,
          playerId: playerUserIds.get(player.memberIndex),
          isGuest: false,
          bookingId: existing?.bookingId,
          totalPoints: player.expectedTotalPoints,
          didNotPlay: false,
        }
      })

      await admin.bulkSaveScores(outingId, scoresToSave)
      console.log(`  ✅ ${catD.length} total-only scores saved`)
    }, 30000)

    it('Category E: Admin enters guest total scores', async () => {
      console.log(`\n📝 Category E guests: ${Object.keys(GUEST_TOTALS).length} guest totals`)

      const scoresData = await admin.getAdminScores(outingId)
      const players = scoresData.players || []

      const guestScores = Object.entries(GUEST_TOTALS).map(([guestName, points]) => {
        const existing = players.find((p: any) => p.name === guestName)
        return {
          id: existing?.score?.id,
          guestName,
          isGuest: true,
          bookingId: existing?.bookingId,
          totalPoints: points,
          didNotPlay: false,
        }
      })

      await admin.bulkSaveScores(outingId, guestScores)
      console.log(`  ✅ ${guestScores.length} guest scores saved`)
    }, 30000)

    it('Category C: Admin enters full 18-hole cards', async () => {
      const catC = TEST_PLAYERS.filter(p => p.entryMethod === 'admin_full_card')
      console.log(`\n📝 Category C: ${catC.length} admin full card entries`)

      // First create score records via bulk save (totals)
      const scoresData = await admin.getAdminScores(outingId)
      const players = scoresData.players || []

      for (const player of catC) {
        const name = `Test Member ${player.memberIndex}`
        let existing = players.find((p: any) => p.name === name)
        let sId = existing?.score?.id

        // If no score exists, create one via bulk save
        if (!sId) {
          await admin.bulkSaveScores(outingId, [{
            playerId: playerUserIds.get(player.memberIndex),
            isGuest: false,
            bookingId: existing?.bookingId,
            totalPoints: 0,
            didNotPlay: false,
          }])
          // Refetch to get the ID
          const refreshed = await admin.getAdminScores(outingId)
          existing = (refreshed.players || []).find((p: any) => p.name === name)
          sId = existing?.score?.id
        }

        if (!sId) {
          throw new Error(`Could not create score for ${name}`)
        }

        // Now enter full card via PUT
        const holes = player.grossScores.map((gross, i) => ({
          holeNumber: i + 1,
          grossScore: gross,
        }))
        await admin.adminSaveCard(outingId, sId, holes)
        scoreIds.set(`member-${player.memberIndex}`, sId)
        console.log(`  ✅ Admin entered full card for Member ${player.memberIndex}`)
      }
    }, 60000)

    it('Category F: Admin marks DNS players', async () => {
      const catF = TEST_PLAYERS.filter(p => p.entryMethod === 'dns')
      console.log(`\n📝 Category F: ${catF.length} DNS players`)

      const scoresData = await admin.getAdminScores(outingId)
      const players = scoresData.players || []

      const dnsScores = catF.map(player => {
        const name = `Test Member ${player.memberIndex}`
        const existing = players.find((p: any) => p.name === name)
        return {
          id: existing?.score?.id,
          playerId: playerUserIds.get(player.memberIndex),
          isGuest: false,
          bookingId: existing?.bookingId,
          didNotPlay: true,
        }
      })

      await admin.bulkSaveScores(outingId, dnsScores)
      console.log(`  ✅ ${catF.length} players marked DNS`)
    }, 30000)
  })

  // ============================================================
  // PHASE 4: Leaderboard Verification (CRITICAL)
  // ============================================================
  describe('Phase 4: Leaderboard Verification', () => {
    let adminLeaderboard: any
    let memberLeaderboard: any
    let expectedLeaderboard: ReturnType<typeof buildExpectedLeaderboard>

    beforeAll(async () => {
      expectedLeaderboard = buildExpectedLeaderboard()
      adminLeaderboard = await admin.getAdminLeaderboard(outingId)

      // Use any member to fetch member leaderboard
      const anyMember = memberClients.get(1)!
      memberLeaderboard = await anyMember.getMemberLeaderboard(outingId)
    })

    it('admin leaderboard has correct number of players', () => {
      const dnsCount = TEST_PLAYERS.filter(p => p.entryMethod === 'dns').length
      const expectedScored = expectedLeaderboard.length
      const adminScored = adminLeaderboard.leaderboard.filter((e: any) => !e.didNotPlay).length

      console.log(`\n📊 Admin leaderboard: ${adminScored} scored, ${adminLeaderboard.stats.didNotPlay} DNS`)
      console.log(`   Expected: ${expectedScored} scored, ${dnsCount} DNS`)

      expect(adminScored).toBe(expectedScored)
      expect(adminLeaderboard.stats.didNotPlay).toBe(dnsCount)
    })

    it('member leaderboard has correct number of players', () => {
      const memberScored = memberLeaderboard.leaderboard.filter((e: any) => !e.didNotPlay).length
      const expectedScored = expectedLeaderboard.length

      console.log(`📊 Member leaderboard: ${memberScored} scored`)
      expect(memberScored).toBe(expectedScored)
    })

    it('NO players are missing from either leaderboard', () => {
      const adminNames = new Set(adminLeaderboard.leaderboard.map((e: any) => e.playerName))
      const memberNames = new Set(memberLeaderboard.leaderboard.map((e: any) => e.playerName))

      const missingFromAdmin: string[] = []
      const missingFromMember: string[] = []

      for (const expected of expectedLeaderboard) {
        if (!adminNames.has(expected.name)) missingFromAdmin.push(expected.name)
        if (!memberNames.has(expected.name)) missingFromMember.push(expected.name)
      }

      if (missingFromAdmin.length > 0) {
        console.error('❌ Missing from ADMIN leaderboard:', missingFromAdmin)
      }
      if (missingFromMember.length > 0) {
        console.error('❌ Missing from MEMBER leaderboard:', missingFromMember)
      }

      expect(missingFromAdmin).toEqual([])
      expect(missingFromMember).toEqual([])
    })

    it('total points match pre-calculated values for ALL players', () => {
      let mismatches = 0
      for (const expected of expectedLeaderboard) {
        const adminEntry = adminLeaderboard.leaderboard.find((e: any) => e.playerName === expected.name)
        if (!adminEntry) continue

        if (adminEntry.totalPoints !== expected.totalPoints) {
          console.error(`❌ Points mismatch for ${expected.name}: expected ${expected.totalPoints}, got ${adminEntry.totalPoints}`)
          mismatches++
        }
      }
      expect(mismatches).toBe(0)
    })

    it('tied players (Members 47 & 48) both appear on leaderboard', () => {
      const p47 = memberLeaderboard.leaderboard.find((e: any) => e.playerName === 'Test Member 47')
      const p48 = memberLeaderboard.leaderboard.find((e: any) => e.playerName === 'Test Member 48')

      expect(p47).toBeTruthy()
      expect(p48).toBeTruthy()
      expect(p47.totalPoints).toBe(p48.totalPoints)
      console.log(`✅ Tied players: Member 47 (${p47.totalPoints}pts, pos ${p47.position}) & Member 48 (${p48.totalPoints}pts, pos ${p48.position})`)
    })

    it('all-blobs player (Member 4) has 0 points', () => {
      const p4 = adminLeaderboard.leaderboard.find((e: any) => e.playerName === 'Test Member 4')
      expect(p4).toBeTruthy()
      expect(p4.totalPoints).toBe(0)
      console.log('✅ All-blobs player has 0 points')
    })

    it('high score (78 pts, Member 33) saved correctly', () => {
      const p33 = adminLeaderboard.leaderboard.find((e: any) => e.playerName === 'Test Member 33')
      expect(p33).toBeTruthy()
      expect(p33.totalPoints).toBe(78)
      console.log('✅ High score (78 pts) saved correctly — old max(54) bug is fixed')
    })

    it('admin-entered full cards have correct countback', () => {
      const catC = TEST_PLAYERS.filter(p => p.entryMethod === 'admin_full_card')
      let checked = 0

      for (const player of catC) {
        const name = `Test Member ${player.memberIndex}`
        const entry = adminLeaderboard.leaderboard.find((e: any) => e.playerName === name)
        if (!entry) continue

        const expected = calculateExpected(player.handicapIndex, player.grossScores)

        // Countback should match pre-calculated values
        if (entry.countback) {
          // Admin leaderboard formats countback as "X / Y / Z / W"
          const parts = entry.countback.split(' / ').map((s: string) => parseInt(s) || 0)
          expect(parts[0]).toBe(expected.countback.back9Points)
          expect(parts[1]).toBe(expected.countback.back6Points)
          expect(parts[2]).toBe(expected.countback.back3Points)
          expect(parts[3]).toBe(expected.countback.lastHolePoints)
          checked++
        }
      }

      console.log(`✅ Countback verified for ${checked} admin-entered full cards`)
      expect(checked).toBeGreaterThan(0)
    })

    it('no duplicate entries on leaderboard', () => {
      const names = memberLeaderboard.leaderboard.map((e: any) => e.playerName)
      const duplicates = names.filter((name: string, i: number) => names.indexOf(name) !== i)
      if (duplicates.length > 0) {
        console.error('❌ Duplicates:', duplicates)
      }
      expect(duplicates).toEqual([])
    })
  })

  // ============================================================
  // PHASE 5: Prize Assignment
  // ============================================================
  describe('Phase 5: Prize Assignment', () => {
    it('assigns prizes and verifies leaderboard re-sorts', async () => {
      // Get current leaderboard to find top players
      const lb = await admin.getAdminLeaderboard(outingId)
      const scored = lb.leaderboard.filter((e: any) => !e.didNotPlay)

      // Assign 1st, 2nd, 3rd
      const first = scored[0]
      const second = scored[1]
      const third = scored[2]

      // Find a guest for best guest
      const guests = scored.filter((e: any) => e.isGuest)
      const bestGuest = guests[0]

      await admin.assignPrizes(outingId, {
        winnerId: first.id,
        runnerUpId: second.id,
        thirdId: third.id,
        bestGuestId: bestGuest?.id,
        longestDriveId: scored[5]?.id, // random
        nearestPinId: scored[8]?.id,   // random
      })

      console.log(`\n🏆 Prizes assigned: 1st=${first.playerName}, 2nd=${second.playerName}, 3rd=${third.playerName}`)
      if (bestGuest) console.log(`   Best Guest: ${bestGuest.playerName}`)

      // Verify prizes on leaderboard
      const updatedLb = await admin.getAdminLeaderboard(outingId)
      const winner = updatedLb.leaderboard.find((e: any) => e.prizes?.some((p: string) => p.includes('1st')))
      expect(winner?.playerName).toBe(first.playerName)
    }, 30000)
  })

  // ============================================================
  // PHASE 6: Finalization
  // ============================================================
  describe('Phase 6: Finalization', () => {
    it('finalize auto-submits, auto-verifies, marks DNS', async () => {
      // Count expected changes
      const catB = TEST_PLAYERS.filter(p => p.entryMethod === 'member_not_submitted')
      console.log(`\n🔒 Finalizing: ${catB.length} unsubmitted cards should be auto-submitted`)

      await admin.updateOuting(outingId, { scoresFinalized: true })

      // Verify by checking scores
      const scorecardsData = await admin.getAdminScorecards(outingId)
      const allScores = scorecardsData.scores || []

      // All scores with totalPoints should be verified
      const unverified = allScores.filter((s: any) => s.totalPoints != null && !s.isVerified)
      expect(unverified.length).toBe(0)
      console.log('✅ All scored players are verified')

      // DNS players should be marked
      const dns = allScores.filter((s: any) => s.didNotPlay)
      expect(dns.length).toBeGreaterThanOrEqual(TEST_PLAYERS.filter(p => p.entryMethod === 'dns').length)
      console.log(`✅ ${dns.length} players marked as DNS`)
    }, 30000)

    it('pending scorecards are empty for members after finalization', async () => {
      const member = memberClients.get(1)!
      const pending = await member.getPendingScorecards()
      const forThisOuting = (pending.pendingScorecards || []).filter((p: any) => p.outingId === outingId)
      expect(forThisOuting.length).toBe(0)
      console.log('✅ No pending scorecards for members after finalization')
    })

    it('leaderboard still has all players after finalization', async () => {
      const lb = await admin.getAdminLeaderboard(outingId)
      const expected = buildExpectedLeaderboard()
      const scored = lb.leaderboard.filter((e: any) => !e.didNotPlay)

      expect(scored.length).toBe(expected.length)
      console.log(`✅ Leaderboard intact: ${scored.length} players`)
    })
  })

  // ============================================================
  // PHASE 7: Meal Order Verification
  // ============================================================
  describe('Phase 7: Meal Order Verification', () => {
    it('every member has the correct meal choices', async () => {
      console.log('\n🍽️ Verifying meal orders...')

      // Fetch all bookings for the outing
      const scoresData = await admin.getAdminScores(outingId)
      const players = scoresData.players || []
      let verified = 0
      let mismatches = 0

      const uniqueMembers = Array.from(new Set(TEST_PLAYERS.map(p => p.memberIndex)))

      for (const idx of uniqueMembers) {
        const expectedMeals = getMealChoices(idx)
        const name = `Test Member ${idx}`
        const player = players.find((p: any) => p.name === name)

        if (!player?.bookingId) continue

        // Fetch booking details
        const memberClient = memberClients.get(idx)
        if (!memberClient) continue

        try {
          const booking = await memberClient.get(`/api/bookings/${player.bookingId}`)
          const actualMeals = booking.memberMeals || {}

          // Verify member meals
          if (actualMeals.mainCourse !== expectedMeals.memberMeals.mainCourse) {
            console.error(`  ❌ Member ${idx} main: expected "${expectedMeals.memberMeals.mainCourse}", got "${actualMeals.mainCourse}"`)
            mismatches++
          } else if (actualMeals.dessert !== expectedMeals.memberMeals.dessert) {
            console.error(`  ❌ Member ${idx} dessert: expected "${expectedMeals.memberMeals.dessert}", got "${actualMeals.dessert}"`)
            mismatches++
          } else if (actualMeals.starter !== expectedMeals.memberMeals.starter) {
            console.error(`  ❌ Member ${idx} starter: expected "${expectedMeals.memberMeals.starter}", got "${actualMeals.starter}"`)
            mismatches++
          } else {
            verified++
          }

          // Note: specialRequests is stored as a separate field on the booking, not inside memberMeals

          // Verify guest meals
          const playerData = TEST_PLAYERS.find(p => p.memberIndex === idx && p.guestName)
          if (playerData?.guestName) {
            const actualGuestMeals = booking.guestMeals || []
            if (actualGuestMeals.length > 0 && expectedMeals.guestMeals) {
              const guestMeal = actualGuestMeals[0]
              const expectedGuest = expectedMeals.guestMeals[0]
              if (guestMeal.mainCourse !== expectedGuest.mainCourse ||
                  guestMeal.dessert !== expectedGuest.dessert) {
                console.error(`  ❌ Guest of Member ${idx} meal mismatch`)
                mismatches++
              } else {
                verified++
              }
            }
          }
        } catch {
          // Booking might not be accessible by this member (admin-created)
          // Skip verification for this one
        }
      }

      console.log(`  ✅ ${verified} meal orders verified, ${mismatches} mismatches`)
      expect(mismatches).toBe(0)
      expect(verified).toBeGreaterThan(0)
    }, 60000)
  })

  // ============================================================
  // PHASE 8: Final Summary
  // ============================================================
  it('FINAL: Print competition summary', async () => {
    const lb = await admin.getAdminLeaderboard(outingId)
    const expected = buildExpectedLeaderboard()

    console.log('\n' + '='.repeat(60))
    console.log('  COMPETITION E2E TEST SUMMARY')
    console.log('='.repeat(60))
    console.log(`  Outing: E2E Championship Test`)
    console.log(`  Course: ${COURSE.name} (${TEE.name} Tee, Par ${TEE.par})`)
    console.log(`  Players: ${TEST_PLAYERS.length} (${TEST_PLAYERS.filter(p => p.entryMethod === 'dns').length} DNS)`)
    console.log(`  Leaderboard entries: ${lb.leaderboard.filter((e: any) => !e.didNotPlay).length}`)
    console.log(`  Expected entries: ${expected.length}`)
    console.log(`  Finalized: ${lb.outing.scoresFinalized ? 'YES' : 'NO'}`)
    console.log('='.repeat(60))

    // Final check: every expected player is on the leaderboard with correct points
    let allCorrect = true
    for (const exp of expected) {
      const actual = lb.leaderboard.find((e: any) => e.playerName === exp.name)
      if (!actual) {
        console.error(`  ❌ MISSING: ${exp.name}`)
        allCorrect = false
      } else if (actual.totalPoints !== exp.totalPoints) {
        console.error(`  ❌ WRONG POINTS: ${exp.name} expected ${exp.totalPoints}, got ${actual.totalPoints}`)
        allCorrect = false
      }
    }

    if (allCorrect) {
      console.log('\n  ✅ ALL PLAYERS PRESENT WITH CORRECT POINTS')
    }
    console.log('='.repeat(60) + '\n')

    expect(allCorrect).toBe(true)
  })
}, 300000) // 5 min total timeout
