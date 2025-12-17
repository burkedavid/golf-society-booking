import { test, expect } from '@playwright/test'

test.describe('Authentication', () => {
  test.describe('Login Page', () => {
    test('should display login form', async ({ page }) => {
      await page.goto('/auth/signin')

      // Check form elements are visible
      await expect(page.getByLabel('Email')).toBeVisible()
      await expect(page.getByLabel('Password')).toBeVisible()
      await expect(page.getByRole('button', { name: /sign in/i })).toBeVisible()
    })

    test('should show error for invalid credentials', async ({ page }) => {
      await page.goto('/auth/signin')

      await page.getByLabel('Email').fill('invalid@email.com')
      await page.getByLabel('Password').fill('wrongpassword')
      await page.getByRole('button', { name: /sign in/i }).click()

      // Should show error message
      await expect(page.getByText(/invalid|incorrect|error/i)).toBeVisible({ timeout: 5000 })
    })

    test('should login as member successfully', async ({ page }) => {
      await page.goto('/auth/signin')

      await page.getByLabel('Email').fill('seamus@email.com')
      await page.getByLabel('Password').fill('member123')
      await page.getByRole('button', { name: /sign in/i }).click()

      // Should redirect to member dashboard
      await page.waitForURL('/dashboard')
      await expect(page.getByText(/welcome/i)).toBeVisible()
    })

    test('should login as admin successfully', async ({ page }) => {
      await page.goto('/auth/signin')

      await page.getByLabel('Email').fill('admin@irishgolfsocietyscotland.com')
      await page.getByLabel('Password').fill('admin123')
      await page.getByRole('button', { name: /sign in/i }).click()

      // Should redirect to admin dashboard
      await page.waitForURL('/admin/dashboard')
      await expect(page.getByText(/admin dashboard/i)).toBeVisible()
    })
  })

  test.describe('Registration', () => {
    test('should display registration form when switching tabs', async ({ page }) => {
      await page.goto('/auth/signin')

      // Click on Sign Up tab
      await page.getByRole('tab', { name: /sign up/i }).click()

      // Check registration form elements
      await expect(page.getByLabel('Full Name')).toBeVisible()
      await expect(page.getByLabel('Email')).toBeVisible()
      await expect(page.getByLabel('Password')).toBeVisible()
    })

    test('should show validation errors for empty fields', async ({ page }) => {
      await page.goto('/auth/signin')
      await page.getByRole('tab', { name: /sign up/i }).click()

      // Try to submit empty form
      await page.getByRole('button', { name: /create account/i }).click()

      // Should show validation errors
      await expect(page.getByText(/required|invalid/i)).toBeVisible()
    })
  })

  test.describe('Protected Routes', () => {
    test('should redirect unauthenticated users to login', async ({ page }) => {
      // Try to access protected route without auth
      await page.goto('/dashboard')

      // Should redirect to signin
      await expect(page).toHaveURL(/signin/)
    })

    test('should redirect non-admin users from admin routes', async ({ page }) => {
      // Login as member first
      await page.goto('/auth/signin')
      await page.getByLabel('Email').fill('seamus@email.com')
      await page.getByLabel('Password').fill('member123')
      await page.getByRole('button', { name: /sign in/i }).click()
      await page.waitForURL('/dashboard')

      // Try to access admin route
      await page.goto('/admin/dashboard')

      // Should redirect or show unauthorized
      await expect(page).not.toHaveURL('/admin/dashboard')
    })
  })
})
