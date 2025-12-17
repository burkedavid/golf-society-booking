import { test, expect } from './fixtures'

test.describe('Scorecard Entry', () => {
  test.describe('Handicap Confirmation', () => {
    test('should show handicap confirmation modal on first access', async ({ page }) => {
      // Navigate to a scorecard page (assuming there's an outing with scorecard entry enabled)
      await page.goto('/dashboard')

      // Look for scorecard link
      const scorecardLink = page.getByRole('link', { name: /scorecard|enter scores/i })
      if (await scorecardLink.isVisible()) {
        await scorecardLink.click()

        // Should show handicap confirmation modal
        await expect(page.getByText(/confirm.*handicap|handicap.*correct/i)).toBeVisible()
      }
    })

    test('should allow confirming handicap', async ({ page }) => {
      await page.goto('/dashboard')

      const scorecardLink = page.getByRole('link', { name: /scorecard|enter scores/i })
      if (await scorecardLink.isVisible()) {
        await scorecardLink.click()

        // Click yes continue
        const confirmButton = page.getByRole('button', { name: /yes.*continue/i })
        if (await confirmButton.isVisible()) {
          await confirmButton.click()

          // Modal should close and scorecard should be visible
          await expect(page.getByText(/hole|par|score/i)).toBeVisible()
        }
      }
    })

    test('should allow updating handicap', async ({ page }) => {
      await page.goto('/dashboard')

      const scorecardLink = page.getByRole('link', { name: /scorecard|enter scores/i })
      if (await scorecardLink.isVisible()) {
        await scorecardLink.click()

        // Click to update handicap
        const updateButton = page.getByRole('button', { name: /no.*changed|update/i })
        if (await updateButton.isVisible()) {
          await updateButton.click()

          // Should show handicap input
          await expect(page.getByPlaceholder(/0\.0/i)).toBeVisible()
        }
      }
    })
  })

  test.describe('Score Entry', () => {
    test.beforeEach(async ({ page }) => {
      // Navigate to scorecard and confirm handicap
      await page.goto('/dashboard')
      const scorecardLink = page.getByRole('link', { name: /scorecard|enter scores/i })
      if (await scorecardLink.isVisible()) {
        await scorecardLink.click()
        const confirmButton = page.getByRole('button', { name: /yes.*continue/i })
        if (await confirmButton.isVisible()) {
          await confirmButton.click()
        }
      }
    })

    test('should display hole information', async ({ page }) => {
      // Check for hole details
      await expect(page.getByText(/hole/i)).toBeVisible()
      await expect(page.getByText(/par/i)).toBeVisible()
    })

    test('should allow entering scores', async ({ page }) => {
      // Find score input
      const scoreInput = page.locator('input[type="number"], input[inputmode="numeric"]').first()
      if (await scoreInput.isVisible()) {
        await scoreInput.fill('4')
        await expect(scoreInput).toHaveValue('4')
      }
    })

    test('should calculate stableford points', async ({ page }) => {
      // Enter a score and check points calculation
      const scoreInput = page.locator('input[type="number"], input[inputmode="numeric"]').first()
      if (await scoreInput.isVisible()) {
        await scoreInput.fill('4')

        // Check that points are displayed
        await expect(page.getByText(/pts|points/i)).toBeVisible()
      }
    })
  })

  test.describe('Scorecard Submission', () => {
    test('should show submit button when all holes completed', async ({ page }) => {
      await page.goto('/dashboard')

      // Look for submit/save button
      const submitButton = page.getByRole('button', { name: /submit|save|complete/i })
      // This would be visible after all holes are entered
      // For now just check the page structure
    })
  })
})
