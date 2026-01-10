/**
 * Matchplay Full Tournament Integration Tests
 *
 * These tests run complete tournaments from creation to winner,
 * testing various bracket sizes and ensuring winner advancement
 * works correctly through all rounds.
 *
 * Uses real test member accounts (Test Member 1 through Test Member 30)
 */

import { test, expect, BrowserContext, APIRequestContext } from '@playwright/test'
import path from 'path'
import { fileURLToPath } from 'url'
import { uniqueName, cleanupOrphanedTestCompetitions } from '../helpers/api'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const authDir = path.join(__dirname, '../../.auth')

// ============================================================================
// API HELPER FUNCTIONS
// ============================================================================

interface Competition {
  id: string
  name: string
  status: string
}

interface Member {
  id: string
  name: string
  email: string
  memberNumber: string
  handicap: number
}

interface Entry {
  id: string
  userId?: string
  user?: Member
}

interface Match {
  id: string
  roundNumber: number
  matchNumber: number
  player1Id: string | null
  player2Id: string | null
  winnerId: string | null
  status: string
}

async function getAllMembers(api: APIRequestContext): Promise<Member[]> {
  const response = await api.get('/api/admin/members')
  if (!response.ok()) {
    throw new Error(`Failed to get members: ${await response.text()}`)
  }
  return await response.json()
}

async function getTestMembers(api: APIRequestContext, count: number): Promise<Member[]> {
  const allMembers = await getAllMembers(api)

  // Filter for "Test Member X" pattern and sort by number
  const testMembers = allMembers
    .filter((m: Member) => /Test Member \d+/i.test(m.name))
    .sort((a: Member, b: Member) => {
      const numA = parseInt(a.name.match(/\d+/)?.[0] || '0')
      const numB = parseInt(b.name.match(/\d+/)?.[0] || '0')
      return numA - numB
    })
    .slice(0, count)

  if (testMembers.length < count) {
    throw new Error(`Only found ${testMembers.length} test members, need ${count}. Available: ${testMembers.map((m: Member) => m.name).join(', ')}`)
  }

  return testMembers
}

async function createCompetition(api: APIRequestContext, name: string): Promise<Competition> {
  const startDate = new Date()
  startDate.setDate(startDate.getDate() + 14)
  const entryDeadline = new Date()
  entryDeadline.setDate(entryDeadline.getDate() + 7)
  const endDate = new Date()
  endDate.setDate(endDate.getDate() + 90)

  const response = await api.post('/api/admin/competitions', {
    data: {
      name,
      startDate: startDate.toISOString(),
      entryDeadline: entryDeadline.toISOString(),
      endDate: endDate.toISOString(),
      status: 'open'
    }
  })

  if (!response.ok()) {
    throw new Error(`Failed to create competition: ${await response.text()}`)
  }

  const result = await response.json()
  return result.competition
}

async function addMemberEntry(
  api: APIRequestContext,
  competitionId: string,
  memberId: string
): Promise<Entry> {
  const response = await api.post(`/api/admin/competitions/${competitionId}/entries`, {
    data: {
      memberId
    }
  })

  if (!response.ok()) {
    throw new Error(`Failed to add entry: ${await response.text()}`)
  }

  const result = await response.json()
  return result.entry
}

async function generateDraw(api: APIRequestContext, competitionId: string): Promise<any> {
  const response = await api.post(`/api/admin/competitions/${competitionId}/generate-draw`, {
    data: {}
  })

  if (!response.ok()) {
    throw new Error(`Failed to generate draw: ${await response.text()}`)
  }

  return await response.json()
}

async function getCompetition(api: APIRequestContext, competitionId: string): Promise<any> {
  const response = await api.get(`/api/admin/competitions/${competitionId}`)

  if (!response.ok()) {
    throw new Error(`Failed to get competition: ${await response.text()}`)
  }

  return await response.json()
}

async function submitMatchResult(
  api: APIRequestContext,
  competitionId: string,
  matchId: string,
  winnerId: string,
  resultNotes?: string
): Promise<Match> {
  const response = await api.put(`/api/admin/competitions/${competitionId}/matches/${matchId}`, {
    data: {
      winnerId,
      resultNotes: resultNotes || '3 & 2'
    }
  })

  if (!response.ok()) {
    throw new Error(`Failed to submit result: ${await response.text()}`)
  }

  const result = await response.json()
  return result.match
}

async function deleteCompetition(api: APIRequestContext, competitionId: string): Promise<void> {
  const response = await api.delete(`/api/admin/competitions/${competitionId}`)
  if (!response.ok()) {
    console.warn(`Failed to delete competition: ${await response.text()}`)
  }
}

// ============================================================================
// TEST SUITE
// ============================================================================

test.describe('Matchplay Full Tournament Tests', () => {
  // Increase timeout for these long-running tournament tests
  test.setTimeout(180000) // 3 minutes per test

  let adminContext: BrowserContext
  let api: APIRequestContext
  let availableTestMembers: Member[] = []

  test.beforeAll(async ({ browser }) => {
    test.setTimeout(180000) // 3 minutes for setup

    adminContext = await browser.newContext({
      storageState: path.join(authDir, 'admin.json')
    })
    api = adminContext.request

    // Note: Do NOT run cleanup here in beforeAll as it can delete data from parallel test workers.
    // Cleanup is handled by afterAll (for this test's data) and global teardown (for orphaned data).

    // Pre-fetch all test members to verify they exist
    try {
      availableTestMembers = await getTestMembers(api, 30)
      console.log(`Found ${availableTestMembers.length} test members available`)
    } catch (error) {
      console.log('Could not find 30 test members, will try with fewer')
      try {
        availableTestMembers = await getTestMembers(api, 16)
      } catch {
        availableTestMembers = []
      }
    }
  })

  test.afterAll(async () => {
    await adminContext.close()
  })

  // ==========================================================================
  // 4-PLAYER TOURNAMENT (2 rounds: Semi-finals, Final)
  // ==========================================================================
  test.describe('4-Player Tournament', () => {
    let competition: Competition

    test.afterAll(async () => {
      if (competition) {
        await deleteCompetition(api, competition.id)
      }
    })

    test('should complete a 4-player tournament from start to finish', async () => {

      const members = availableTestMembers.slice(0, 4)

      // 1. Create competition
      competition = await createCompetition(api, uniqueName('4-Player Tournament'))
      expect(competition.id).toBeTruthy()
      expect(competition.status).toBe('open')

      // 2. Add 4 real member entries
      const entries: Entry[] = []
      for (const member of members) {
        const entry = await addMemberEntry(api, competition.id, member.id)
        entries.push(entry)
        console.log(`Added entry for ${member.name} (${member.memberNumber})`)
      }
      expect(entries).toHaveLength(4)

      // 3. Generate draw
      const drawResult = await generateDraw(api, competition.id)
      expect(drawResult.bracketSize).toBe(4)
      expect(drawResult.totalRounds).toBe(2)
      expect(drawResult.byesNeeded).toBe(0)
      expect(drawResult.matchesCreated).toBe(3) // 2 semis + 1 final

      // 4. Get competition with matches
      const comp = await getCompetition(api, competition.id)
      expect(comp.status).toBe('draw_made')
      expect(comp.matches).toHaveLength(3)

      // 5. Get round 1 matches (semi-finals)
      const round1Matches = comp.matches.filter((m: Match) => m.roundNumber === 1)
      expect(round1Matches).toHaveLength(2)

      // All round 1 matches should be ready
      for (const match of round1Matches) {
        expect(match.status).toBe('ready')
        expect(match.player1Id).toBeTruthy()
        expect(match.player2Id).toBeTruthy()
      }

      // 6. Submit results for semi-finals
      for (const match of round1Matches) {
        const winner = match.player1Id // Player 1 always wins for simplicity
        await submitMatchResult(api, competition.id, match.id, winner)
      }

      // 7. Verify semi-final winners advanced to final
      const updatedComp = await getCompetition(api, competition.id)
      expect(updatedComp.status).toBe('in_progress')

      const finalMatch = updatedComp.matches.find((m: Match) => m.roundNumber === 2)
      expect(finalMatch).toBeTruthy()
      expect(finalMatch.status).toBe('ready')
      expect(finalMatch.player1Id).toBeTruthy()
      expect(finalMatch.player2Id).toBeTruthy()

      // 8. Submit final result
      await submitMatchResult(api, competition.id, finalMatch.id, finalMatch.player1Id, '2 & 1')

      // 9. Verify competition is complete
      const finalComp = await getCompetition(api, competition.id)
      expect(finalComp.status).toBe('completed')

      // Verify final has winner
      const completedFinal = finalComp.matches.find((m: Match) => m.roundNumber === 2)
      expect(completedFinal.winnerId).toBe(finalMatch.player1Id)
      expect(completedFinal.status).toBe('completed')
    })
  })

  // ==========================================================================
  // 8-PLAYER TOURNAMENT (3 rounds: Quarter-finals, Semi-finals, Final)
  // ==========================================================================
  test.describe('8-Player Tournament', () => {
    let competition: Competition

    test.afterAll(async () => {
      if (competition) {
        await deleteCompetition(api, competition.id)
      }
    })

    test('should complete an 8-player tournament with all rounds', async () => {

      const members = availableTestMembers.slice(0, 8)

      // 1. Create competition
      competition = await createCompetition(api, uniqueName('8-Player Tournament'))

      // 2. Add 8 entries
      for (const member of members) {
        await addMemberEntry(api, competition.id, member.id)
      }

      // 3. Generate draw
      const drawResult = await generateDraw(api, competition.id)
      expect(drawResult.bracketSize).toBe(8)
      expect(drawResult.totalRounds).toBe(3)
      expect(drawResult.byesNeeded).toBe(0)
      expect(drawResult.matchesCreated).toBe(7) // 4 QF + 2 SF + 1 F

      // 4. Get matches
      let comp = await getCompetition(api, competition.id)
      expect(comp.matches).toHaveLength(7)

      // 5. Round 1 - Quarter-finals (4 matches)
      const qfMatches = comp.matches.filter((m: Match) => m.roundNumber === 1)
      expect(qfMatches).toHaveLength(4)

      for (const match of qfMatches) {
        expect(match.status).toBe('ready')
        await submitMatchResult(api, competition.id, match.id, match.player1Id)
      }

      // 6. Round 2 - Semi-finals (2 matches)
      comp = await getCompetition(api, competition.id)
      const sfMatches = comp.matches.filter((m: Match) => m.roundNumber === 2)
      expect(sfMatches).toHaveLength(2)

      for (const match of sfMatches) {
        expect(match.status).toBe('ready')
        expect(match.player1Id).toBeTruthy()
        expect(match.player2Id).toBeTruthy()
        await submitMatchResult(api, competition.id, match.id, match.player1Id)
      }

      // 7. Round 3 - Final (1 match)
      comp = await getCompetition(api, competition.id)
      const finalMatches = comp.matches.filter((m: Match) => m.roundNumber === 3)
      expect(finalMatches).toHaveLength(1)

      const final = finalMatches[0]
      expect(final.status).toBe('ready')
      await submitMatchResult(api, competition.id, final.id, final.player1Id, '1 up')

      // 8. Verify completion
      comp = await getCompetition(api, competition.id)
      expect(comp.status).toBe('completed')
    })
  })

  // ==========================================================================
  // 7-PLAYER TOURNAMENT (with 1 BYE)
  // ==========================================================================
  test.describe('7-Player Tournament with BYE', () => {
    let competition: Competition

    test.afterAll(async () => {
      if (competition) {
        await deleteCompetition(api, competition.id)
      }
    })

    test('should handle BYE correctly in 7-player bracket', async () => {
      const members = availableTestMembers.slice(0, 7)

      // 1. Create competition
      competition = await createCompetition(api, uniqueName('7-Player BYE Test'))

      // 2. Add 7 entries (will create 8-slot bracket with 1 BYE)
      for (const member of members) {
        await addMemberEntry(api, competition.id, member.id)
      }

      // 3. Generate draw
      const drawResult = await generateDraw(api, competition.id)
      expect(drawResult.bracketSize).toBe(8)
      expect(drawResult.byesNeeded).toBe(1)
      expect(drawResult.matchesCreated).toBe(7)

      // 4. Get matches
      let comp = await getCompetition(api, competition.id)

      // Find the BYE match (already completed)
      const round1Matches = comp.matches.filter((m: Match) => m.roundNumber === 1)
      const byeMatches = round1Matches.filter((m: Match) => m.status === 'completed')
      expect(byeMatches).toHaveLength(1)
      expect(byeMatches[0].winnerId).toBeTruthy()
      console.log('BYE match auto-completed for winner')

      // Remaining round 1 matches should be ready
      const readyMatches = round1Matches.filter((m: Match) => m.status === 'ready')
      expect(readyMatches).toHaveLength(3)

      // 5. Complete round 1
      for (const match of readyMatches) {
        await submitMatchResult(api, competition.id, match.id, match.player1Id)
      }

      // 6. Complete round 2
      comp = await getCompetition(api, competition.id)
      const sfMatches = comp.matches.filter((m: Match) => m.roundNumber === 2 && m.status === 'ready')
      expect(sfMatches).toHaveLength(2)

      for (const match of sfMatches) {
        await submitMatchResult(api, competition.id, match.id, match.player1Id)
      }

      // 7. Complete final
      comp = await getCompetition(api, competition.id)
      const final = comp.matches.find((m: Match) => m.roundNumber === 3)
      await submitMatchResult(api, competition.id, final.id, final.player1Id)

      // 8. Verify completion
      comp = await getCompetition(api, competition.id)
      expect(comp.status).toBe('completed')
    })
  })

  // ==========================================================================
  // 5-PLAYER TOURNAMENT (with 3 BYEs)
  // ==========================================================================
  test.describe('5-Player Tournament with 3 BYEs', () => {
    let competition: Competition

    test.afterAll(async () => {
      if (competition) {
        await deleteCompetition(api, competition.id)
      }
    })

    test('should handle multiple BYEs correctly', async () => {
      const members = availableTestMembers.slice(0, 5)
      competition = await createCompetition(api, uniqueName('5-Player Multiple BYEs'))

      // Add 5 entries (creates 8-slot bracket with 3 BYEs)
      for (const member of members) {
        await addMemberEntry(api, competition.id, member.id)
      }

      const drawResult = await generateDraw(api, competition.id)
      expect(drawResult.bracketSize).toBe(8)
      expect(drawResult.byesNeeded).toBe(3)

      let comp = await getCompetition(api, competition.id)
      const round1 = comp.matches.filter((m: Match) => m.roundNumber === 1)

      // 3 matches should be BYEs (completed), 1 should be ready
      const byeMatches = round1.filter((m: Match) => m.status === 'completed')
      const readyMatches = round1.filter((m: Match) => m.status === 'ready')
      expect(byeMatches).toHaveLength(3)
      expect(readyMatches).toHaveLength(1)

      // Complete the one real match
      await submitMatchResult(api, competition.id, readyMatches[0].id, readyMatches[0].player1Id)

      // Complete semi-finals and final
      comp = await getCompetition(api, competition.id)
      for (const match of comp.matches.filter((m: Match) => m.roundNumber === 2 && m.status === 'ready')) {
        await submitMatchResult(api, competition.id, match.id, match.player1Id)
      }

      comp = await getCompetition(api, competition.id)
      const final = comp.matches.find((m: Match) => m.roundNumber === 3)
      await submitMatchResult(api, competition.id, final.id, final.player1Id)

      comp = await getCompetition(api, competition.id)
      expect(comp.status).toBe('completed')
    })
  })

  // ==========================================================================
  // 16-PLAYER TOURNAMENT (4 rounds)
  // ==========================================================================
  test.describe('16-Player Tournament', () => {
    let competition: Competition

    test.afterAll(async () => {
      if (competition) {
        await deleteCompetition(api, competition.id)
      }
    })

    test('should complete a full 16-player tournament', async () => {
      // 16-player tournament needs more time: 16 entries + draw generation + 15 matches
      test.setTimeout(300000) // 5 minutes

      const members = availableTestMembers.slice(0, 16)
      competition = await createCompetition(api, uniqueName('16-Player Tournament'))

      // Add 16 entries
      for (const member of members) {
        await addMemberEntry(api, competition.id, member.id)
      }

      const drawResult = await generateDraw(api, competition.id)
      expect(drawResult.bracketSize).toBe(16)
      expect(drawResult.totalRounds).toBe(4)
      expect(drawResult.byesNeeded).toBe(0)
      expect(drawResult.matchesCreated).toBe(15) // 8 + 4 + 2 + 1

      // Complete all 4 rounds
      for (let round = 1; round <= 4; round++) {
        const comp = await getCompetition(api, competition.id)
        const roundMatches = comp.matches.filter(
          (m: Match) => m.roundNumber === round && m.status === 'ready'
        )

        console.log(`Round ${round}: ${roundMatches.length} matches to play`)
        for (const match of roundMatches) {
          await submitMatchResult(api, competition.id, match.id, match.player1Id)
        }
      }

      const finalComp = await getCompetition(api, competition.id)
      expect(finalComp.status).toBe('completed')

      // Count completed matches
      const completedMatches = finalComp.matches.filter((m: Match) => m.status === 'completed')
      expect(completedMatches).toHaveLength(15)
    })
  })

  // ==========================================================================
  // WINNER ADVANCEMENT VERIFICATION
  // ==========================================================================
  test.describe('Winner Advancement Verification', () => {
    let competition: Competition

    test.afterAll(async () => {
      if (competition) {
        await deleteCompetition(api, competition.id)
      }
    })

    test('should correctly place winners in next round slots', async () => {
      const members = availableTestMembers.slice(0, 8)
      competition = await createCompetition(api, uniqueName('Advancement Test'))

      // Add entries
      for (const member of members) {
        await addMemberEntry(api, competition.id, member.id)
      }

      await generateDraw(api, competition.id)

      let comp = await getCompetition(api, competition.id)
      const round1 = comp.matches.filter((m: Match) => m.roundNumber === 1)

      // Submit results for round 1, always picking player1 as winner
      const round1Winners: string[] = []
      for (const match of round1) {
        await submitMatchResult(api, competition.id, match.id, match.player1Id)
        round1Winners.push(match.player1Id)
      }

      // Verify round 2 has the correct winners
      comp = await getCompetition(api, competition.id)
      const round2 = comp.matches.filter((m: Match) => m.roundNumber === 2)

      // Each round 2 match should have winners from round 1
      for (const match of round2) {
        expect(round1Winners).toContain(match.player1Id)
        expect(round1Winners).toContain(match.player2Id)
      }

      // Complete tournament
      for (const match of round2) {
        await submitMatchResult(api, competition.id, match.id, match.player1Id)
      }

      comp = await getCompetition(api, competition.id)
      const final = comp.matches.find((m: Match) => m.roundNumber === 3)

      // Final should have semi-final winners
      expect(final.player1Id).toBeTruthy()
      expect(final.player2Id).toBeTruthy()

      await submitMatchResult(api, competition.id, final.id, final.player1Id)

      comp = await getCompetition(api, competition.id)
      expect(comp.status).toBe('completed')
    })
  })

  // ==========================================================================
  // 2-PLAYER TOURNAMENT (minimal - just a final)
  // ==========================================================================
  test.describe('2-Player Tournament (Minimal)', () => {
    let competition: Competition

    test.afterAll(async () => {
      if (competition) {
        await deleteCompetition(api, competition.id)
      }
    })

    test('should handle 2-player tournament (just a final)', async () => {
      const members = availableTestMembers.slice(0, 2)
      competition = await createCompetition(api, uniqueName('2-Player Final'))

      await addMemberEntry(api, competition.id, members[0].id)
      await addMemberEntry(api, competition.id, members[1].id)

      const drawResult = await generateDraw(api, competition.id)
      expect(drawResult.bracketSize).toBe(2)
      expect(drawResult.totalRounds).toBe(1)
      expect(drawResult.matchesCreated).toBe(1)

      const comp = await getCompetition(api, competition.id)
      expect(comp.matches).toHaveLength(1)

      const final = comp.matches[0]
      expect(final.roundNumber).toBe(1)
      expect(final.status).toBe('ready')

      await submitMatchResult(api, competition.id, final.id, final.player1Id)

      const finalComp = await getCompetition(api, competition.id)
      expect(finalComp.status).toBe('completed')
    })
  })

  // ==========================================================================
  // PLAYER 2 WINS TEST (verify both advancement paths work)
  // ==========================================================================
  test.describe('Player 2 Wins Path', () => {
    let competition: Competition

    test.afterAll(async () => {
      if (competition) {
        await deleteCompetition(api, competition.id)
      }
    })

    test('should correctly advance player2 winners', async () => {
      const members = availableTestMembers.slice(0, 8)
      competition = await createCompetition(api, uniqueName('Player2 Wins Test'))

      for (const member of members) {
        await addMemberEntry(api, competition.id, member.id)
      }

      await generateDraw(api, competition.id)

      // Round 1: Player 2 wins all matches
      let comp = await getCompetition(api, competition.id)
      const round1 = comp.matches.filter((m: Match) => m.roundNumber === 1)

      const round1Winners: string[] = []
      for (const match of round1) {
        await submitMatchResult(api, competition.id, match.id, match.player2Id) // Player 2 wins!
        round1Winners.push(match.player2Id)
      }

      // Verify round 2 advancement
      comp = await getCompetition(api, competition.id)
      const round2 = comp.matches.filter((m: Match) => m.roundNumber === 2)

      for (const match of round2) {
        // Winners should be in correct slots based on odd/even match numbers
        expect(round1Winners).toContain(match.player1Id)
        expect(round1Winners).toContain(match.player2Id)
      }

      // Complete tournament with alternating winners
      for (const match of round2) {
        await submitMatchResult(api, competition.id, match.id, match.player2Id)
      }

      comp = await getCompetition(api, competition.id)
      const final = comp.matches.find((m: Match) => m.roundNumber === 3)
      await submitMatchResult(api, competition.id, final.id, final.player2Id)

      comp = await getCompetition(api, competition.id)
      expect(comp.status).toBe('completed')
    })
  })
})
