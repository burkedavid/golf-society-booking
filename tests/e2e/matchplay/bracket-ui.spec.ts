/**
 * Matchplay Bracket UI Tests - Comprehensive Coverage
 *
 * Tests all bracket UI scenarios including:
 * - BYE handling (7 players = 8-slot bracket with 1 BYE)
 * - Multiple rounds (Quarter-finals, Semi-finals, Final)
 * - Player1 and Player2 winning paths
 * - Round navigation
 * - Result submission, editing, and resetting
 * - TBD slots and winner advancement
 *
 * Uses 7 test members to create realistic bracket with BYE
 */

import { test, expect, BrowserContext } from '@playwright/test'
import path from 'path'
import { fileURLToPath } from 'url'
import { uniqueName } from '../helpers/api'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const authDir = path.join(__dirname, '../../.auth')

// ============================================================================
// API HELPERS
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

async function getTestMembers(api: BrowserContext['request'], count: number): Promise<Member[]> {
  const response = await api.get('/api/admin/members')
  if (!response.ok()) {
    throw new Error(`Failed to get members: ${await response.text()}`)
  }
  const allMembers = await response.json()

  return allMembers
    .filter((m: Member) => /Test Member \d+/i.test(m.name))
    .sort((a: Member, b: Member) => {
      const numA = parseInt(a.name.match(/\d+/)?.[0] || '0')
      const numB = parseInt(b.name.match(/\d+/)?.[0] || '0')
      return numA - numB
    })
    .slice(0, count)
}

async function createCompetition(api: BrowserContext['request'], name: string): Promise<Competition> {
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

async function addEntry(api: BrowserContext['request'], competitionId: string, memberId: string): Promise<void> {
  const response = await api.post(`/api/admin/competitions/${competitionId}/entries`, {
    data: { memberId }
  })
  if (!response.ok()) {
    throw new Error(`Failed to add entry: ${await response.text()}`)
  }
}

async function generateDraw(api: BrowserContext['request'], competitionId: string): Promise<void> {
  const response = await api.post(`/api/admin/competitions/${competitionId}/generate-draw`, {
    data: {}
  })
  if (!response.ok()) {
    throw new Error(`Failed to generate draw: ${await response.text()}`)
  }
}

async function getCompetition(api: BrowserContext['request'], competitionId: string): Promise<any> {
  const response = await api.get(`/api/admin/competitions/${competitionId}`)
  if (!response.ok()) {
    throw new Error(`Failed to get competition: ${await response.text()}`)
  }
  return await response.json()
}

async function deleteCompetition(api: BrowserContext['request'], competitionId: string): Promise<void> {
  await api.delete(`/api/admin/competitions/${competitionId}`)
}

// Helper to navigate to bracket tab
async function goToBracket(page: any, competitionId: string) {
  await page.goto(`/admin/competitions/${competitionId}#bracket`)
  await page.waitForLoadState('networkidle')
  await page.locator('button:has-text("Bracket")').click()
  await page.waitForTimeout(500)
}

// ============================================================================
// TEST SUITE
// ============================================================================

test.describe('Bracket UI - Comprehensive Tests', () => {
  test.setTimeout(120000) // 2 minutes per test

  let adminContext: BrowserContext
  let competition: Competition
  let testMembers: Member[] = []

  test.beforeAll(async ({ browser }) => {
    adminContext = await browser.newContext({
      storageState: path.join(authDir, 'admin.json')
    })

    const api = adminContext.request

    // Get 7 test members (creates 8-slot bracket with 1 BYE)
    testMembers = await getTestMembers(api, 7)
    if (testMembers.length < 7) {
      throw new Error(`Need 7 test members, found ${testMembers.length}`)
    }

    // Create competition
    competition = await createCompetition(api, uniqueName('Bracket UI Full Test'))

    // Add all 7 entries
    for (const member of testMembers) {
      await addEntry(api, competition.id, member.id)
    }

    // Generate draw
    await generateDraw(api, competition.id)
  })

  test.afterAll(async () => {
    if (competition) {
      await deleteCompetition(adminContext.request, competition.id)
    }
    await adminContext.close()
  })

  // ==========================================================================
  // BRACKET STRUCTURE TESTS
  // ==========================================================================
  test.describe('Bracket Structure (7 players, 1 BYE)', () => {
    test('should display 3 rounds for 8-slot bracket', async () => {
      const page = await adminContext.newPage()
      await goToBracket(page, competition.id)

      // Should have 3 round columns
      await expect(page.locator('#round-1')).toBeVisible({ timeout: 10000 })
      await expect(page.locator('#round-2')).toBeVisible()
      await expect(page.locator('#round-3')).toBeVisible()

      // Should show correct round names
      await expect(page.locator('text=Quarter-Finals')).toBeVisible()
      await expect(page.locator('text=Semi-Finals')).toBeVisible()
      await expect(page.locator('text=Final')).toBeVisible()

      await page.close()
    })

    test('should display 4 matches in Round 1 (Quarter-Finals)', async () => {
      const page = await adminContext.newPage()
      await goToBracket(page, competition.id)

      // Round 1 should have 4 match cards
      await expect(page.locator('[data-testid="match-r1-m1"]')).toBeVisible({ timeout: 10000 })
      await expect(page.locator('[data-testid="match-r1-m2"]')).toBeVisible()
      await expect(page.locator('[data-testid="match-r1-m3"]')).toBeVisible()
      await expect(page.locator('[data-testid="match-r1-m4"]')).toBeVisible()

      await page.close()
    })

    test('should display 2 matches in Round 2 (Semi-Finals)', async () => {
      const page = await adminContext.newPage()
      await goToBracket(page, competition.id)

      await expect(page.locator('[data-testid="match-r2-m1"]')).toBeVisible({ timeout: 10000 })
      await expect(page.locator('[data-testid="match-r2-m2"]')).toBeVisible()

      await page.close()
    })

    test('should display 1 match in Round 3 (Final)', async () => {
      const page = await adminContext.newPage()
      await goToBracket(page, competition.id)

      await expect(page.locator('[data-testid="match-r3-m1"]')).toBeVisible({ timeout: 10000 })

      await page.close()
    })

    test('should have 1 BYE match auto-completed', async () => {
      const page = await adminContext.newPage()
      await goToBracket(page, competition.id)

      // One of the Round 1 matches should show "Bye" and be completed
      const byeText = page.locator('#round-1 >> text=BYE')
      await expect(byeText.first()).toBeVisible({ timeout: 10000 })

      // That match should have Edit button (completed) not Report button
      // Find which match has the BYE
      const comp = await getCompetition(adminContext.request, competition.id)
      const byeMatch = comp.matches.find((m: Match) =>
        m.roundNumber === 1 && m.status === 'completed' && m.winnerId
      )

      if (byeMatch) {
        await expect(page.locator(`[data-testid="match-r1-m${byeMatch.matchNumber}-edit-btn"]`)).toBeVisible()
      }

      await page.close()
    })

    test('should show round navigation with completion stats', async () => {
      const page = await adminContext.newPage()
      await goToBracket(page, competition.id)

      // All 3 round navigation buttons should be visible
      await expect(page.locator('[data-testid="round-nav-1"]')).toBeVisible({ timeout: 10000 })
      await expect(page.locator('[data-testid="round-nav-2"]')).toBeVisible()
      await expect(page.locator('[data-testid="round-nav-3"]')).toBeVisible()

      // Should show stats like "1/4" for Round 1 (1 BYE completed)
      await expect(page.locator('[data-testid="round-nav-1"]')).toContainText(/\d+\/4/)
      await expect(page.locator('[data-testid="round-nav-2"]')).toContainText(/\d+\/2/)
      await expect(page.locator('[data-testid="round-nav-3"]')).toContainText(/\d+\/1/)

      await page.close()
    })
  })

  // ==========================================================================
  // RESULT SUBMISSION TESTS
  // ==========================================================================
  test.describe('Result Submission', () => {
    test('should open result dialog when clicking pending match', async () => {
      const page = await adminContext.newPage()
      await goToBracket(page, competition.id)

      // Find a ready match (not BYE)
      const comp = await getCompetition(adminContext.request, competition.id)
      const readyMatch = comp.matches.find((m: Match) =>
        m.roundNumber === 1 && m.status === 'ready' && m.player1Id && m.player2Id
      )

      if (readyMatch) {
        await page.locator(`[data-testid="match-r1-m${readyMatch.matchNumber}"]`).click()

        // Dialog should open
        await expect(page.locator('[data-testid="report-result-dialog"]')).toBeVisible({ timeout: 5000 })
        await expect(page.locator('[data-testid="winner-option-player1"]')).toBeVisible()
        await expect(page.locator('[data-testid="winner-option-player2"]')).toBeVisible()
        await expect(page.locator('[data-testid="result-notes-input"]')).toBeVisible()
        await expect(page.locator('[data-testid="submit-result-btn"]')).toBeVisible()
        await expect(page.locator('[data-testid="cancel-result-btn"]')).toBeVisible()
      }

      await page.close()
    })

    test('should submit result selecting Player 1 as winner', async () => {
      const page = await adminContext.newPage()
      await goToBracket(page, competition.id)

      // Find first ready match
      const comp = await getCompetition(adminContext.request, competition.id)
      const readyMatch = comp.matches.find((m: Match) =>
        m.roundNumber === 1 && m.status === 'ready'
      )

      if (readyMatch) {
        await page.locator(`[data-testid="match-r1-m${readyMatch.matchNumber}"]`).click()
        await expect(page.locator('[data-testid="report-result-dialog"]')).toBeVisible({ timeout: 5000 })

        // Select Player 1
        await page.locator('[data-testid="winner-option-player1"]').click()
        await page.locator('[data-testid="result-notes-input"]').fill('3 & 2')
        await page.locator('[data-testid="submit-result-btn"]').click()

        // Wait for reload
        await page.waitForURL(/.*#bracket/, { timeout: 15000 })
        await page.waitForLoadState('networkidle')

        // Verify match now shows Edit button
        await page.locator('button:has-text("Bracket")').click()
        await page.waitForTimeout(500)
        await expect(page.locator(`[data-testid="match-r1-m${readyMatch.matchNumber}-edit-btn"]`)).toBeVisible({ timeout: 10000 })
      }

      await page.close()
    })

    test('should submit result selecting Player 2 as winner', async () => {
      const page = await adminContext.newPage()
      await goToBracket(page, competition.id)

      // Find next ready match
      const comp = await getCompetition(adminContext.request, competition.id)
      const readyMatch = comp.matches.find((m: Match) =>
        m.roundNumber === 1 && m.status === 'ready'
      )

      if (readyMatch) {
        await page.locator(`[data-testid="match-r1-m${readyMatch.matchNumber}"]`).click()
        await expect(page.locator('[data-testid="report-result-dialog"]')).toBeVisible({ timeout: 5000 })

        // Select Player 2 this time
        await page.locator('[data-testid="winner-option-player2"]').click()
        await page.locator('[data-testid="result-notes-input"]').fill('1 up')
        await page.locator('[data-testid="submit-result-btn"]').click()

        await page.waitForURL(/.*#bracket/, { timeout: 15000 })
      }

      await page.close()
    })

    test('should complete remaining Quarter-Final matches', async () => {
      const page = await adminContext.newPage()

      // Complete any remaining R1 matches
      let hasReadyMatches = true
      while (hasReadyMatches) {
        const comp = await getCompetition(adminContext.request, competition.id)
        const readyMatch = comp.matches.find((m: Match) =>
          m.roundNumber === 1 && m.status === 'ready'
        )

        if (readyMatch) {
          await goToBracket(page, competition.id)
          await page.locator(`[data-testid="match-r1-m${readyMatch.matchNumber}"]`).click()

          const dialog = page.locator('[data-testid="report-result-dialog"]')
          if (await dialog.isVisible({ timeout: 3000 })) {
            await page.locator('[data-testid="winner-option-player1"]').click()
            await page.locator('[data-testid="submit-result-btn"]').click()
            await page.waitForURL(/.*#bracket/, { timeout: 15000 })
          }
        } else {
          hasReadyMatches = false
        }
      }

      // Verify all R1 matches complete
      await goToBracket(page, competition.id)
      await expect(page.locator('[data-testid="round-nav-1"]')).toContainText('4/4', { timeout: 10000 })

      await page.close()
    })
  })

  // ==========================================================================
  // WINNER ADVANCEMENT TESTS
  // ==========================================================================
  test.describe('Winner Advancement', () => {
    test('should show Semi-Finals ready after Quarter-Finals complete', async () => {
      const page = await adminContext.newPage()
      await goToBracket(page, competition.id)

      // Semi-final matches should now have Report buttons
      const r2m1Report = page.locator('[data-testid="match-r2-m1-report-btn"]')
      const r2m2Report = page.locator('[data-testid="match-r2-m2-report-btn"]')

      // At least one should be visible (might have BYE advancement)
      const r2m1Visible = await r2m1Report.isVisible({ timeout: 5000 }).catch(() => false)
      const r2m2Visible = await r2m2Report.isVisible({ timeout: 5000 }).catch(() => false)

      expect(r2m1Visible || r2m2Visible).toBe(true)

      await page.close()
    })

    test('should complete Semi-Final matches', async () => {
      const page = await adminContext.newPage()

      // Complete R2 matches
      for (let matchNum = 1; matchNum <= 2; matchNum++) {
        const comp = await getCompetition(adminContext.request, competition.id)
        const match = comp.matches.find((m: Match) =>
          m.roundNumber === 2 && m.matchNumber === matchNum && m.status === 'ready'
        )

        if (match) {
          await goToBracket(page, competition.id)
          await page.locator(`[data-testid="match-r2-m${matchNum}"]`).click()

          const dialog = page.locator('[data-testid="report-result-dialog"]')
          if (await dialog.isVisible({ timeout: 3000 })) {
            await page.locator('[data-testid="winner-option-player1"]').click()
            await page.locator('[data-testid="result-notes-input"]').fill(`SF Match ${matchNum}`)
            await page.locator('[data-testid="submit-result-btn"]').click()
            await page.waitForURL(/.*#bracket/, { timeout: 15000 })
          }
        }
      }

      // Verify R2 complete
      await goToBracket(page, competition.id)
      await expect(page.locator('[data-testid="round-nav-2"]')).toContainText('2/2', { timeout: 10000 })

      await page.close()
    })

    test('should show Final ready after Semi-Finals complete', async () => {
      const page = await adminContext.newPage()
      await goToBracket(page, competition.id)

      // Final should have Report button
      await expect(page.locator('[data-testid="match-r3-m1-report-btn"]')).toBeVisible({ timeout: 10000 })

      await page.close()
    })
  })

  // ==========================================================================
  // EDIT AND RESET TESTS
  // ==========================================================================
  test.describe('Edit and Reset Results', () => {
    test('should open edit dialog for completed match', async () => {
      const page = await adminContext.newPage()
      await goToBracket(page, competition.id)

      // Click edit on a completed R1 match
      await page.locator('[data-testid="match-r1-m1-edit-btn"]').click()

      await expect(page.locator('[data-testid="edit-result-dialog"]')).toBeVisible({ timeout: 5000 })
      await expect(page.locator('[data-testid="edit-winner-option-player1"]')).toBeVisible()
      await expect(page.locator('[data-testid="edit-winner-option-player2"]')).toBeVisible()
      await expect(page.locator('[data-testid="edit-result-notes-input"]')).toBeVisible()
      await expect(page.locator('[data-testid="reset-result-btn"]')).toBeVisible()
      await expect(page.locator('[data-testid="save-edit-btn"]')).toBeVisible()
      await expect(page.locator('[data-testid="cancel-edit-btn"]')).toBeVisible()

      // Cancel
      await page.locator('[data-testid="cancel-edit-btn"]').click()

      await page.close()
    })

    test('should show reset confirmation dialog', async () => {
      const page = await adminContext.newPage()
      await goToBracket(page, competition.id)

      // Open edit dialog
      await page.locator('[data-testid="match-r1-m1-edit-btn"]').click()
      await expect(page.locator('[data-testid="edit-result-dialog"]')).toBeVisible({ timeout: 5000 })

      // Click reset
      await page.locator('[data-testid="reset-result-btn"]').click()

      // Confirmation should appear
      await expect(page.locator('[data-testid="reset-confirm-dialog"]')).toBeVisible({ timeout: 5000 })
      await expect(page.locator('[data-testid="confirm-reset-btn"]')).toBeVisible()
      await expect(page.locator('[data-testid="cancel-reset-btn"]')).toBeVisible()

      // Cancel the reset
      await page.locator('[data-testid="cancel-reset-btn"]').click()

      await page.close()
    })

    test('should update result notes via edit dialog', async () => {
      const page = await adminContext.newPage()
      await goToBracket(page, competition.id)

      // Open edit dialog
      await page.locator('[data-testid="match-r2-m1-edit-btn"]').click()
      await expect(page.locator('[data-testid="edit-result-dialog"]')).toBeVisible({ timeout: 5000 })

      // Update notes
      await page.locator('[data-testid="edit-result-notes-input"]').fill('Updated: 2 & 1')
      await page.locator('[data-testid="save-edit-btn"]').click()

      await page.waitForURL(/.*#bracket/, { timeout: 15000 })

      await page.close()
    })
  })

  // ==========================================================================
  // ROUND NAVIGATION TESTS
  // ==========================================================================
  test.describe('Round Navigation', () => {
    test('should scroll to Final when clicking nav button', async () => {
      const page = await adminContext.newPage()
      await goToBracket(page, competition.id)

      // Click Final nav
      await page.locator('[data-testid="round-nav-3"]').click()
      await page.waitForTimeout(500)

      // Final round should be in viewport
      await expect(page.locator('#round-3')).toBeInViewport()

      await page.close()
    })

    test('should scroll to Quarter-Finals when clicking nav button', async () => {
      const page = await adminContext.newPage()
      await goToBracket(page, competition.id)

      // First scroll to final
      await page.locator('[data-testid="round-nav-3"]').click()
      await page.waitForTimeout(500)

      // Then back to QF
      await page.locator('[data-testid="round-nav-1"]').click()
      await page.waitForTimeout(500)

      await expect(page.locator('#round-1')).toBeInViewport()

      await page.close()
    })
  })

  // ==========================================================================
  // COMPLETE TOURNAMENT
  // ==========================================================================
  test.describe('Complete Tournament', () => {
    test('should submit Final result and complete tournament', async () => {
      const page = await adminContext.newPage()
      await goToBracket(page, competition.id)

      // Submit final result
      const finalReport = page.locator('[data-testid="match-r3-m1-report-btn"]')
      if (await finalReport.isVisible({ timeout: 5000 })) {
        await finalReport.click()
        await expect(page.locator('[data-testid="report-result-dialog"]')).toBeVisible({ timeout: 5000 })

        await page.locator('[data-testid="winner-option-player1"]').click()
        await page.locator('[data-testid="result-notes-input"]').fill('Championship Final - 3 & 2')
        await page.locator('[data-testid="submit-result-btn"]').click()

        await page.waitForURL(/.*#bracket/, { timeout: 15000 })
      }

      await page.close()
    })

    test('should show all rounds complete in navigation', async () => {
      const page = await adminContext.newPage()
      await goToBracket(page, competition.id)

      await expect(page.locator('[data-testid="round-nav-1"]')).toContainText('4/4', { timeout: 10000 })
      await expect(page.locator('[data-testid="round-nav-2"]')).toContainText('2/2')
      await expect(page.locator('[data-testid="round-nav-3"]')).toContainText('1/1')

      await page.close()
    })

    test('should show competition status as completed', async () => {
      const page = await adminContext.newPage()
      await page.goto(`/admin/competitions/${competition.id}`)
      await page.waitForLoadState('networkidle')

      await expect(page.locator('text=/completed/i').first()).toBeVisible({ timeout: 10000 })

      await page.close()
    })

    test('should show Final match has Edit button (completed)', async () => {
      const page = await adminContext.newPage()
      await goToBracket(page, competition.id)

      await expect(page.locator('[data-testid="match-r3-m1-edit-btn"]')).toBeVisible({ timeout: 10000 })

      await page.close()
    })
  })
})
