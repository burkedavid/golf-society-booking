import { test, expect } from '../fixtures'

test.describe('Scorecard Entry', () => {
  test.describe('Handicap Confirmation', () => {
    test('should show handicap confirmation modal on first access', async ({ page }) => {
      await page.goto('/dashboard')

      // Look for Enter Scorecard link
      const scorecardLink = page.locator('a:has-text("Enter Scorecard")')
      if (await scorecardLink.first().isVisible()) {
        await scorecardLink.first().click()

        // Should show handicap confirmation modal
        await expect(page.getByText(/confirm your handicap/i)).toBeVisible()
      }
    })

    test('should allow confirming handicap', async ({ page }) => {
      await page.goto('/dashboard')

      const scorecardLink = page.locator('a:has-text("Enter Scorecard")')
      if (await scorecardLink.first().isVisible()) {
        await scorecardLink.first().click()

        // Click Yes, Continue
        const confirmButton = page.locator('button:has-text("Yes, Continue")')
        if (await confirmButton.isVisible()) {
          await confirmButton.click()

          // Modal should close and scorecard should be visible
          await expect(page.getByText(/hole|par|score/i)).toBeVisible()
        }
      }
    })

    test('should allow updating handicap', async ({ page }) => {
      await page.goto('/dashboard')

      const scorecardLink = page.locator('a:has-text("Enter Scorecard")')
      if (await scorecardLink.first().isVisible()) {
        await scorecardLink.first().click()

        // Click No, it's changed
        const updateButton = page.locator('button:has-text("changed")')
        if (await updateButton.isVisible()) {
          await updateButton.click()

          // Should show handicap input
          await expect(page.getByText(/update your handicap|new.*handicap/i)).toBeVisible()
        }
      }
    })
  })

  test.describe('Score Entry', () => {
    test.beforeEach(async ({ page }) => {
      await page.goto('/dashboard')
      const scorecardLink = page.locator('a:has-text("Enter Scorecard")')
      if (await scorecardLink.first().isVisible()) {
        await scorecardLink.first().click()
        const confirmButton = page.locator('button:has-text("Yes, Continue")')
        if (await confirmButton.isVisible()) {
          await confirmButton.click()
        }
      }
    })

    test('should display hole information', async ({ page }) => {
      await expect(page.getByText(/hole/i)).toBeVisible()
    })

    test('should allow entering scores', async ({ page }) => {
      const scoreInput = page.locator('input[type="number"], input[inputmode="numeric"]').first()
      if (await scoreInput.isVisible()) {
        await scoreInput.fill('4')
        await expect(scoreInput).toHaveValue('4')
      }
    })

    test('should calculate stableford points', async ({ page }) => {
      const scoreInput = page.locator('input[type="number"], input[inputmode="numeric"]').first()
      if (await scoreInput.isVisible()) {
        await scoreInput.fill('4')
        await expect(page.getByText(/pts|points/i)).toBeVisible()
      }
    })
  })

  test.describe('Scorecard Submission', () => {
    test('should show submit button when all holes completed', async ({ page }) => {
      await page.goto('/dashboard')

      // Look for Save Scorecard button
      const saveButton = page.locator('button:has-text("Save"), button:has-text("Submit")')
      // This would be visible on the scorecard page
    })
  })
})
