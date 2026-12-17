import { expect, test } from '@playwright/test'
import { fileURLToPath } from 'url'
import { expectDashboardReady } from '../helpers/wait-utils'

const member = fileURLToPath(new URL('../../.auth/member.json', import.meta.url))

test.use({ viewport: { width: 375, height: 667 }, hasTouch: true })

test('sign-in form is centred and the password toggle works', async ({ page }) => {
  await page.goto('/auth/signin')
  const heading = page.getByRole('heading', { name: 'Member sign in' })
  await expect(heading).toBeVisible()
  const password = page.getByLabel('Password', { exact: true })
  await expect(password).toHaveAttribute('type', 'password')
  await page.getByRole('button', { name: 'Show password' }).click()
  await expect(password).toHaveAttribute('type', 'text')
  await page.getByRole('button', { name: 'Hide password' }).click()
  await expect(password).toHaveAttribute('type', 'password')
  await expect(page.getByRole('link', { name: 'Forgot password?' })).toBeVisible()
  for (const width of [320, 375, 1366]) {
    await page.setViewportSize({ width, height: 768 })
    await expect(page.getByTestId('signin-button')).toBeInViewport({ ratio: 1 })
    const box = await page.getByLabel('Email address', { exact: true }).boundingBox()
    expect(box!.x + box!.width / 2).toBeCloseTo(width / 2, 0)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
  }
})

test.describe('Member navigation', () => {
  test.use({ storageState: member })

  test('all six links fit on a small phone and Profile opens from the header', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 })
    await page.goto('/dashboard')
    await expectDashboardReady(page, 'member')
    const nav = page.getByRole('navigation', { name: 'Member navigation' })
    const links = nav.getByRole('link')
    await expect(links).toHaveText(['Home', 'Bookings', 'Compete', 'Casual', 'My Golf', 'Members'])
    const first = await links.first().boundingBox()
    for (const link of await links.all()) {
      await expect(link).toBeInViewport({ ratio: 1 })
      const box = await link.boundingBox()
      expect(box!.y).toBe(first!.y)
      expect(box!.width).toBeGreaterThanOrEqual(44)
      expect(box!.height).toBeGreaterThanOrEqual(44)
      expect(await link.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
    }
    await page.locator('.app-header').getByRole('link', { name: /Profile/ }).click()
    await expect(page).toHaveURL('/profile')
    await expect(page.locator('.app-header').getByRole('link', { name: 'Profile' })).toHaveAttribute('aria-current', 'page')
    await nav.getByRole('link', { name: 'Home' }).click()
    await expect(page).toHaveURL('/dashboard')
    await expect(nav.getByRole('link', { name: 'Home' })).toHaveAttribute('aria-current', 'page')
  })

  test('mobile branding and navigation match the approved layout', async ({ page }) => {
    // System font rendering varies by OS. Keep the geometry checks above portable.
    test.skip(process.platform !== 'win32', 'Pixel baselines were captured on Windows Chromium')
    await page.goto('/dashboard')
    await expectDashboardReady(page, 'member')
    const nav = page.getByRole('navigation', { name: 'Member navigation' })
    await expect(nav.getByRole('link', { name: 'Home' })).toHaveAttribute('aria-current', 'page')
    await expect(nav).toHaveScreenshot('member-navigation.png', { animations: 'disabled' })
  })
})

test('sign-in masthead matches the approved layout', async ({ page }) => {
  test.skip(process.platform !== 'win32', 'Pixel baselines were captured on Windows Chromium')
  await page.goto('/auth/signin')
  await expect(page.getByRole('heading', { name: 'Member sign in' })).toBeVisible()
  const brand = page.locator('.access-brand')
  await brand.locator('img').evaluate((logo: HTMLImageElement) => logo.decode())
  await expect(brand).toHaveScreenshot('sign-in-brand.png', { animations: 'disabled' })
})
