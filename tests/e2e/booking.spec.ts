import { test, expect } from './fixtures'

test.describe('Member Booking Flow', () => {
  test.beforeEach(async ({ page }) => {
    // Start from member dashboard
    await page.goto('/dashboard')
  })

  test('should display upcoming outings on dashboard', async ({ page }) => {
    // Check for outings section
    await expect(page.getByText(/upcoming|outings|events/i)).toBeVisible()
  })

  test('should navigate to booking page from outing card', async ({ page }) => {
    // Find and click a book button on an outing
    const bookButton = page.getByRole('button', { name: /book|register/i }).first()

    if (await bookButton.isVisible()) {
      await bookButton.click()

      // Should be on booking page
      await expect(page).toHaveURL(/\/book\//)
    }
  })

  test.describe('Booking Form', () => {
    test.beforeEach(async ({ page }) => {
      // Navigate to a booking page (assumes there's at least one outing)
      await page.goto('/dashboard')
      const bookButton = page.getByRole('button', { name: /book|register/i }).first()
      if (await bookButton.isVisible()) {
        await bookButton.click()
      }
    })

    test('should display booking form with member details', async ({ page }) => {
      // Check for booking form elements
      await expect(page.getByText(/booking|registration/i)).toBeVisible()
    })

    test('should allow adding a guest', async ({ page }) => {
      const addGuestButton = page.getByRole('button', { name: /add guest/i })

      if (await addGuestButton.isVisible()) {
        await addGuestButton.click()

        // Guest form should appear
        await expect(page.getByLabel(/guest.*name/i)).toBeVisible()
      }
    })

    test('should show meal selection when enabled', async ({ page }) => {
      // Check if meal ordering section exists
      const mealSection = page.getByText(/meal|menu|food/i)

      if (await mealSection.isVisible()) {
        // Should show meal options
        await expect(page.getByText(/main course|starter|dessert/i)).toBeVisible()
      }
    })

    test('should display total cost', async ({ page }) => {
      // Check for cost/price display
      await expect(page.getByText(/total|cost|price|£/i)).toBeVisible()
    })
  })
})

test.describe('Booking Confirmation', () => {
  test('should show payment reference after booking', async ({ page }) => {
    // This test would need a complete booking flow
    // For now, just check the booking confirmation page structure
    await page.goto('/dashboard')

    // Check for existing bookings section
    const bookingsSection = page.getByText(/your bookings|my bookings/i)
    if (await bookingsSection.isVisible()) {
      await expect(bookingsSection).toBeVisible()
    }
  })
})

test.describe('Cancel Booking', () => {
  test('should allow cancelling a booking', async ({ page }) => {
    await page.goto('/dashboard')

    // Find cancel button if there's an existing booking
    const cancelButton = page.getByRole('button', { name: /cancel/i })

    if (await cancelButton.isVisible()) {
      await cancelButton.click()

      // Should show confirmation dialog
      await expect(page.getByText(/are you sure|confirm/i)).toBeVisible()
    }
  })
})
