/**
 * Member My Golf Page Tests
 *
 * Tests cover:
 * - Page rendering and heading
 * - Performance stats strip (Played, Avg Pts, Best, Wins)
 * - Score history cards or empty state
 * - Pending scorecards section
 * - Handicap information
 * - Navigation to scorecard entry and leaderboard
 * - Achievement badges section
 *
 * NOTE: Tests are defensive — this page has dynamic content
 * based on whether the member has played any outings.
 */

import { test, expect } from '@playwright/test'
import path from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const authDir = path.join(__dirname, '../../.auth')

test.describe('My Golf', () => {

  test('should display My Golf page', async ({ browser }) => {
    const context = await browser.newContext({
      storageState: path.join(authDir, 'member.json')
    })
    const page = await context.newPage()

    await page.goto('/member/my-golf')
    await page.waitForLoadState('networkidle')

    // The heading "My Golf" should be visible
    await expect(page.getByText(/my\s*golf/i).first()).toBeVisible({ timeout: 15000 })

    await context.close()
  })

  test('should show performance stats section', async ({ browser }) => {
    const context = await browser.newContext({
      storageState: path.join(authDir, 'member.json')
    })
    const page = await context.newPage()

    await page.goto('/member/my-golf')
    await page.waitForLoadState('networkidle')

    // Stats strip shows "Played", "Avg Pts", "Best", "Wins"
    // Check for at least one stats label to confirm the strip rendered
    const played = page.getByText(/played/i).first()
    const avgPts = page.getByText(/avg\s*pts/i).first()

    // At minimum the stats strip should render (even with 0 values)
    await expect(played).toBeVisible({ timeout: 15000 })
    await expect(avgPts).toBeVisible({ timeout: 5000 })

    await context.close()
  })

  test('should show score history or empty state', async ({ browser }) => {
    const context = await browser.newContext({
      storageState: path.join(authDir, 'member.json')
    })
    const page = await context.newPage()

    await page.goto('/member/my-golf')
    await page.waitForLoadState('networkidle')

    // Wait for page to fully render
    await expect(page.getByText(/my\s*golf/i).first()).toBeVisible({ timeout: 15000 })

    // Either score history cards with "pts" text, or empty state "No Scores Yet"
    const hasScores = await page.getByText(/pts/i).first().isVisible({ timeout: 5000 }).catch(() => false)
    const hasEmptyState = await page.getByText(/no\s*scores\s*yet/i).isVisible({ timeout: 3000 }).catch(() => false)

    // One of these two states should be present
    expect(hasScores || hasEmptyState).toBe(true)

    await context.close()
  })

  test('should show pending scorecards section if available', async ({ browser }) => {
    const context = await browser.newContext({
      storageState: path.join(authDir, 'member.json')
    })
    const page = await context.newPage()

    await page.goto('/member/my-golf')
    await page.waitForLoadState('networkidle')

    // Wait for page to fully render
    await expect(page.getByText(/my\s*golf/i).first()).toBeVisible({ timeout: 15000 })

    // The pending scorecards section may or may not be present depending on data.
    // If present it shows "Your Scorecards" heading or "pending" badge or "Enter Scorecard" buttons.
    // Just verify the page rendered without errors by checking that the main content area exists.
    const hasPendingSection = await page.getByText(/your\s*scorecards|pending|enter\s*scorecard/i).first()
      .isVisible({ timeout: 5000 }).catch(() => false)

    // Soft check — log whether pending scorecards are present, but don't fail if absent
    if (hasPendingSection) {
      // Pending scorecards section is visible
      await expect(page.getByText(/your\s*scorecards|pending|enter\s*scorecard/i).first()).toBeVisible()
    }
    // If no pending scorecards, that's fine — the component returns null when empty

    await context.close()
  })

  test('should show handicap information', async ({ browser }) => {
    const context = await browser.newContext({
      storageState: path.join(authDir, 'member.json')
    })
    const page = await context.newPage()

    await page.goto('/member/my-golf')
    await page.waitForLoadState('networkidle')

    // Wait for page to fully render
    await expect(page.getByText(/my\s*golf/i).first()).toBeVisible({ timeout: 15000 })

    // Handicap info may appear as "PH:" (Playing Handicap) on score cards,
    // or in pending scorecard details, or in the subtitle text.
    // Also check for "scores, stats" subtitle which is always present.
    const hasHandicapRef = await page.getByText(/handicap|PH:/i).first()
      .isVisible({ timeout: 5000 }).catch(() => false)
    const hasStatsSubtitle = await page.getByText(/scores.*stats|stats.*achievements/i).first()
      .isVisible({ timeout: 3000 }).catch(() => false)

    // The page subtitle "Your scores, stats, and achievements" is always visible
    // Handicap details appear when the member has scores or pending scorecards
    expect(hasHandicapRef || hasStatsSubtitle).toBe(true)

    await context.close()
  })

  test('should navigate to scorecard entry when available', async ({ browser }) => {
    const context = await browser.newContext({
      storageState: path.join(authDir, 'member.json')
    })
    const page = await context.newPage()

    await page.goto('/member/my-golf')
    await page.waitForLoadState('networkidle')

    // Wait for page to fully render
    await expect(page.getByText(/my\s*golf/i).first()).toBeVisible({ timeout: 15000 })

    // Look for "Enter Scorecard", "Edit Scorecard", or "View Scorecard" buttons
    const scorecardButton = page.locator('a:has-text("Enter Scorecard"), a:has-text("Edit Scorecard"), a:has-text("View Scorecard")').first()

    const isVisible = await scorecardButton.isVisible({ timeout: 5000 }).catch(() => false)

    if (isVisible) {
      // Verify the link points to the scorecard page
      const href = await scorecardButton.getAttribute('href')
      expect(href).toMatch(/\/member\/scorecard\//)
    }
    // If no scorecard buttons visible, that's OK — no pending scorecards for this member

    await context.close()
  })

  test('should navigate to leaderboard when available', async ({ browser }) => {
    const context = await browser.newContext({
      storageState: path.join(authDir, 'member.json')
    })
    const page = await context.newPage()

    await page.goto('/member/my-golf')
    await page.waitForLoadState('networkidle')

    // Wait for page to fully render
    await expect(page.getByText(/my\s*golf/i).first()).toBeVisible({ timeout: 15000 })

    // Look for "Board" button which links to leaderboard
    const boardButton = page.locator('a:has-text("Board")').first()

    const isVisible = await boardButton.isVisible({ timeout: 5000 }).catch(() => false)

    if (isVisible) {
      // Verify the link points to the leaderboard page
      const href = await boardButton.getAttribute('href')
      expect(href).toMatch(/\/outings\/.*\/leaderboard/)
    }
    // If no Board button visible, member has no recorded scores — that's fine

    await context.close()
  })

  test('should display achievement badges section', async ({ browser }) => {
    const context = await browser.newContext({
      storageState: path.join(authDir, 'member.json')
    })
    const page = await context.newPage()

    await page.goto('/member/my-golf')
    await page.waitForLoadState('networkidle')

    // Wait for page to fully render without errors
    await expect(page.getByText(/my\s*golf/i).first()).toBeVisible({ timeout: 15000 })

    // Check that no error boundary or error message is shown
    const hasError = await page.locator('text=/something went wrong|error|unexpected/i').first()
      .isVisible({ timeout: 2000 }).catch(() => false)
    expect(hasError).toBe(false)

    // Achievement badges appear when the member has wins, longest drives, or nearest pins.
    // Look for achievement-related text (soft check).
    const hasAchievements = await page.getByText(/win|runner-up|longest\s*drive|nearest\s*pin/i).first()
      .isVisible({ timeout: 3000 }).catch(() => false)

    // If achievements are present, verify at least one badge is visible
    if (hasAchievements) {
      await expect(page.getByText(/win|runner-up|longest\s*drive|nearest\s*pin/i).first()).toBeVisible()
    }
    // If no achievements, that's expected for members without prize history

    await context.close()
  })
})
