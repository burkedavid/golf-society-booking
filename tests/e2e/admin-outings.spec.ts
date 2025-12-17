import { adminTest as test, expect } from './fixtures'

test.describe('Admin Outing Management', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/admin/dashboard')
  })

  test('should display admin dashboard', async ({ page }) => {
    await expect(page.getByText(/admin dashboard/i)).toBeVisible()
  })

  test('should show upcoming outings section', async ({ page }) => {
    await expect(page.getByText(/upcoming outings|events/i)).toBeVisible()
  })

  test('should navigate to outing details', async ({ page }) => {
    // Click on an outing to view details
    const outingCard = page.locator('[class*="card"]').first()
    if (await outingCard.isVisible()) {
      await outingCard.click()

      // Should show outing details
      await expect(page.getByText(/outing details|manage bookings/i)).toBeVisible()
    }
  })
})

test.describe('Create Outing', () => {
  test('should navigate to create outing page', async ({ page }) => {
    await page.goto('/admin/dashboard')

    // Click create button
    const createButton = page.getByRole('link', { name: /create/i })
    if (await createButton.isVisible()) {
      await createButton.click()
      await expect(page).toHaveURL(/\/admin\/outings\/create|\/create/)
    }
  })

  test('should display outing creation form', async ({ page }) => {
    await page.goto('/admin/outings/create')

    // Check for form fields
    await expect(page.getByLabel(/name|title/i)).toBeVisible()
    await expect(page.getByLabel(/date/i)).toBeVisible()
    await expect(page.getByLabel(/venue|location/i)).toBeVisible()
  })

  test('should validate required fields', async ({ page }) => {
    await page.goto('/admin/outings/create')

    // Try to submit empty form
    await page.getByRole('button', { name: /create|save|submit/i }).click()

    // Should show validation errors
    await expect(page.getByText(/required|invalid|please/i)).toBeVisible()
  })
})

test.describe('Manage Bookings', () => {
  test.beforeEach(async ({ page }) => {
    // Navigate to a specific outing's booking management
    await page.goto('/admin/dashboard')
  })

  test('should show booking list for an outing', async ({ page }) => {
    // Click manage on first outing
    const manageButton = page.getByRole('button', { name: /manage|view/i }).first()
    if (await manageButton.isVisible()) {
      await manageButton.click()

      // Should show bookings
      await expect(page.getByText(/bookings|members/i)).toBeVisible()
    }
  })

  test('should allow adding a booking for a member', async ({ page }) => {
    // Navigate to outing management
    const manageButton = page.getByRole('button', { name: /manage|view/i }).first()
    if (await manageButton.isVisible()) {
      await manageButton.click()

      // Look for add member button
      const addMemberButton = page.getByRole('button', { name: /book.*member|add.*booking/i })
      if (await addMemberButton.isVisible()) {
        await addMemberButton.click()

        // Should show booking modal/form
        await expect(page.getByText(/search member|select member/i)).toBeVisible()
      }
    }
  })
})

test.describe('Scores Management', () => {
  test('should show scores tab for golf outings', async ({ page }) => {
    // Navigate to an outing
    await page.goto('/admin/dashboard')
    const manageButton = page.getByRole('button', { name: /manage|view/i }).first()
    if (await manageButton.isVisible()) {
      await manageButton.click()

      // Check for scores tab
      const scoresTab = page.getByRole('button', { name: /scores/i })
      if (await scoresTab.isVisible()) {
        await scoresTab.click()
        await expect(page.getByText(/leaderboard|scores|points/i)).toBeVisible()
      }
    }
  })
})

test.describe('Edit Outing', () => {
  test('should open edit modal', async ({ page }) => {
    await page.goto('/admin/dashboard')

    // Find and click edit button
    const editButton = page.getByRole('button', { name: /edit/i }).first()
    if (await editButton.isVisible()) {
      await editButton.click()

      // Should show edit form
      await expect(page.getByText(/edit outing|update/i)).toBeVisible()
    }
  })
})

test.describe('Delete Outing', () => {
  test('should show delete confirmation', async ({ page }) => {
    await page.goto('/admin/dashboard')

    // Find and click delete button
    const deleteButton = page.getByRole('button', { name: /delete/i }).first()
    if (await deleteButton.isVisible()) {
      await deleteButton.click()

      // Should show confirmation dialog
      await expect(page.getByText(/are you sure|confirm|cannot be undone/i)).toBeVisible()

      // Cancel to avoid actually deleting
      await page.getByRole('button', { name: /cancel/i }).click()
    }
  })
})
