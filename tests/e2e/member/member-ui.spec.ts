import { expect, test } from '@playwright/test'
import { fileURLToPath } from 'url'
import { expectDashboardReady } from '../helpers/wait-utils'

const member = fileURLToPath(new URL('../../.auth/member.json', import.meta.url))
const admin = fileURLToPath(new URL('../../.auth/admin.json', import.meta.url))

test.use({ viewport: { width: 375, height: 667 }, hasTouch: true })

test('sign-in form is centred and the password toggle works', async ({ page }) => {
  await page.goto('/auth/signin')
  const heading = page.getByRole('heading', { name: 'Member sign in' })
  await expect(heading).toBeVisible()
  await expect(heading).toHaveCSS('font-family', /Inter/)
  await expect(heading).toHaveCSS('font-weight', '600')
  await expect(page.locator('.society-brand')).toHaveCSS('font-family', /Georgia/)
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
    const header = page.locator('.app-header')
    const profile = header.getByRole('link', { name: /^Profile Handicap/ })
    const signOut = header.getByRole('button', { name: 'Sign out' })
    await expect(profile).toBeInViewport({ ratio: 1 })
    await expect(signOut).toBeInViewport({ ratio: 1 })
    await expect(header.getByRole('link', { name: 'Admin' })).toHaveCount(0)
    const profileBox = await profile.boundingBox()
    const signOutBox = await signOut.boundingBox()
    expect(profileBox!.x + profileBox!.width).toBeLessThan(signOutBox!.x)
    expect(Math.min(profileBox!.height, signOutBox!.height, signOutBox!.width)).toBeGreaterThanOrEqual(44)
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
    await profile.click()
    await expect(page).toHaveURL('/profile')
    await expect(page.locator('.app-header').getByRole('link', { name: 'Profile' })).toHaveAttribute('aria-current', 'page')
    const profileHeading = header.getByRole('heading', { name: 'Profile', exact: true })
    await expect(profileHeading).toHaveCSS('font-family', /Inter/)
    await expect(profileHeading).toHaveCSS('font-weight', '600')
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

for (const touch of [true, false]) {
  test.describe(touch ? 'Phone header' : 'Desktop header', () => {
    test.use({ hasTouch: touch, viewport: { width: touch ? 320 : 1280, height: 800 } })

    for (const role of ['member', 'admin'] as const) {
      test(`shows the correct identity and controls for ${role} accounts`, async ({ browser }) => {
        const context = await browser.newContext({ storageState: role === 'admin' ? admin : member })
        try {
          const page = await context.newPage()
          const { user } = await (await context.request.get('/api/auth/session')).json()
          const header = page.locator('.app-header')
          await page.goto('/dashboard')
          await expectDashboardReady(page, 'member')
          const identity = header.getByRole('link', { name: /Handicap/ })
          await expect(identity).toBeVisible()
          if (touch) {
            await expect(identity).toHaveAccessibleName(/^Profile Handicap/)
            await expect(identity.getByText(user.name, { exact: true })).toBeHidden()
          } else {
            await expect(identity.getByText(user.name, { exact: true })).toBeVisible()
            await expect(header.getByRole('button', { name: 'Menu' })).toBeVisible()
          }
          const switchToAdmin = header.getByRole('link', { name: 'Admin', exact: true })
          if (role === 'admin') {
            await expect(switchToAdmin).toBeInViewport({ ratio: 1 })
            await switchToAdmin.click()
            await expect(page).toHaveURL('/admin/dashboard')
            const switchToMember = header.getByRole('link', { name: 'Member', exact: true })
            await expect(switchToMember).toBeInViewport({ ratio: 1 })
            await switchToMember.click()
            await expect(page).toHaveURL('/dashboard')
            await expect(identity).toBeVisible()
            await expect(switchToAdmin).toBeVisible()
          } else {
            await expect(switchToAdmin).toHaveCount(0)
          }
        } finally {
          await context.close()
        }
      })
    }
  })
}

test('sign-in masthead matches the approved layout', async ({ page }) => {
  test.skip(process.platform !== 'win32', 'Pixel baselines were captured on Windows Chromium')
  await page.goto('/auth/signin')
  await expect(page.getByRole('heading', { name: 'Member sign in' })).toBeVisible()
  const brand = page.locator('.access-brand')
  await brand.locator('img').evaluate((logo: HTMLImageElement) => logo.decode())
  await expect(brand).toHaveScreenshot('sign-in-brand.png', { animations: 'disabled' })
})
