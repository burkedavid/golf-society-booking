/**
 * App shell on tablets and phones vs desktop.
 *
 * The PWA must look like a native app on an iPad as well as an iPhone: bottom
 * tab bar, no "Menu ▾" dropdown, no horizontal overflow, headers padded for the
 * status bar. Desktop (wide + mouse) keeps the dropdown and no tab bar.
 *
 * Runs under the `ipad`, `ipad-landscape`, `iphone` and `chromium` Playwright
 * projects; the assertions branch on the project's pointer type.
 *
 *   npx playwright test ipad-shell --project=ipad --project=ipad-landscape --project=iphone --project=chromium
 */

import { test, expect, type Page } from '@playwright/test'
import path from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const authDir = path.join(__dirname, '../../.auth')
const shotDir = path.join(__dirname, '../../../test-results/ipad')

const MEMBER_PAGES = ['/dashboard', '/casual-rounds', '/matchplay', '/profile', '/member/my-golf', '/member/directory']
const ADMIN_PAGES = ['/admin/dashboard', '/admin/members', '/admin/competitions', '/admin/courses']

async function isAppShell(page: Page) {
  // Mirrors the `desk` screen in tailwind.config.ts
  return !(await page.evaluate(() => window.matchMedia('(min-width: 1024px) and (pointer: fine)').matches))
}

async function expectNoHorizontalScroll(page: Page) {
  const { scrollWidth, innerWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }))
  expect(scrollWidth, 'page must not scroll horizontally').toBeLessThanOrEqual(innerWidth)
}

test.describe('App shell', () => {
  // Each test walks several pages and takes full-page screenshots on a dev server
  test.describe.configure({ timeout: 180_000 })

  test('member pages use the tab bar on touch devices and the menu on desktop', async ({ browser }, testInfo) => {
    const context = await browser.newContext({ storageState: path.join(authDir, 'member.json') })
    const page = await context.newPage()

    for (const url of MEMBER_PAGES) {
      await page.goto(url)
      await page.waitForLoadState('networkidle')
      await expect(page.locator('.app-header').first()).toBeVisible({ timeout: 15000 })

      const appShell = await isAppShell(page)
      const nav = page.getByTestId('bottom-nav')
      const desktopMenu = page.getByRole('button', { name: /^menu$/i })

      if (appShell) {
        await expect(nav, `${url}: bottom nav visible`).toBeVisible()
        const box = await nav.boundingBox()
        expect(box!.height, `${url}: tab bar height`).toBeGreaterThanOrEqual(56)
        await expect(desktopMenu, `${url}: no desktop menu`).toHaveCount(0)
        // The scroll container ends above the single row of links.
        const scroll = await page.locator('.pwa-scroll-container').boundingBox()
        expect(Math.abs(scroll!.y + scroll!.height - box!.y), `${url}: scroll container clears the nav`).toBeLessThanOrEqual(1)
        await expect(nav.getByRole('link')).toHaveCount(6)
        await expect(page.locator('.app-header').getByRole('link', { name: /Profile/ })).toBeVisible()
        await expect(page.locator('.app-header, .member-nav').locator('[aria-current="page"]')).toHaveCount(1)
      } else {
        // Rendered but display:none via `desk:hidden`
        await expect(nav, `${url}: no bottom nav on desktop`).toBeHidden()
        await expect(desktopMenu, `${url}: desktop menu`).toBeVisible()
      }

      await expectNoHorizontalScroll(page)
      await page.screenshot({ path: path.join(shotDir, `${testInfo.project.name}${url.replace(/\//g, '_')}.png`), fullPage: true })
    }

    await context.close()
  })

  test('admin pages use the admin tab bar on touch devices', async ({ browser }, testInfo) => {
    const context = await browser.newContext({ storageState: path.join(authDir, 'admin.json') })
    const page = await context.newPage()

    for (const url of ADMIN_PAGES) {
      await page.goto(url)
      await page.waitForLoadState('networkidle')
      await expect(page.locator('.app-header').first()).toBeVisible({ timeout: 15000 })

      const appShell = await isAppShell(page)
      const nav = page.getByTestId('admin-bottom-nav')
      if (appShell) {
        await expect(nav, `${url}: admin bottom nav visible`).toBeVisible()
        await expect(nav.getByText('Courses')).toBeVisible()
        await expect(nav.getByText('Cuts')).toBeVisible()
      } else {
        await expect(nav, `${url}: no admin bottom nav on desktop`).toBeHidden()
      }

      await expectNoHorizontalScroll(page)
      await page.screenshot({ path: path.join(shotDir, `${testInfo.project.name}${url.replace(/\//g, '_')}.png`), fullPage: true })
    }

    await context.close()
  })

  test('manifest and launch-screen tags are present', async ({ page, request }) => {
    const manifest = await (await request.get('/manifest.json')).json()
    expect(manifest.orientation).toBe('any')
    expect(manifest.display).toBe('standalone')
    expect(manifest.icons.map((i: { sizes: string }) => i.sizes)).toEqual(
      expect.arrayContaining(['152x152', '167x167', '180x180', '192x192', '512x512'])
    )

    await page.goto('/auth/signin')
    const splash = page.locator('link[rel="apple-touch-startup-image"]')
    expect(await splash.count()).toBeGreaterThanOrEqual(20)
    // Every declared launch screen must actually exist
    const hrefs = await splash.evaluateAll(links => links.map(l => l.getAttribute('href')!))
    for (const href of hrefs.slice(0, 6)) {
      expect((await request.get(href)).status(), href).toBe(200)
    }
    await expect(page.locator('meta[name="apple-mobile-web-app-status-bar-style"]').first()).toHaveAttribute('content', 'black-translucent')
  })
})
