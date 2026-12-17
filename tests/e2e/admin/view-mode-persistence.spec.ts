/**
 * Admin view-mode persistence
 *
 * Opening the app at "/" should return an admin to whichever side (admin or
 * member) they last used, instead of always landing on the admin dashboard.
 * The last-used side is remembered in a `lastView` cookie written by
 * ViewModeMarker (member dashboard + admin layout) and read by app/page.tsx.
 */

import { test, expect, type BrowserContext } from '@playwright/test'
import path from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const authDir = path.join(__dirname, '../../.auth')

async function lastViewCookie(context: BrowserContext) {
  const cookies = await context.cookies()
  return cookies.find(c => c.name === 'lastView')?.value ?? null
}

test.describe('Admin view-mode persistence', () => {
  test('admin returns to the side of the app they last used', async ({ browser }) => {
    const context = await browser.newContext({ storageState: path.join(authDir, 'admin.json') })
    const page = await context.newPage()

    // No cookie: admins default to the admin dashboard (auth setup may have
    // baked a lastView cookie into the storage state, so clear it first)
    await context.clearCookies({ name: 'lastView' })
    await page.goto('/')
    await expect(page).toHaveURL(/\/admin\/dashboard/)
    await expect.poll(() => lastViewCookie(context)).toBe('admin')

    // Switch to the member side via the header button
    await page.getByRole('link', { name: 'Member', exact: true }).click()
    await expect(page).toHaveURL(/\/dashboard/)
    await expect.poll(() => lastViewCookie(context)).toBe('member')

    // Reopening the app now stays on the member side
    await page.goto('/')
    await expect(page).toHaveURL(/^(?!.*admin).*\/dashboard/)

    // Browsing other member pages does not flip the mode back
    await page.goto('/casual-rounds')
    await page.goto('/')
    await expect(page).toHaveURL(/^(?!.*admin).*\/dashboard/)
    expect(await lastViewCookie(context)).toBe('member')

    // Press the Admin button -> admin mode sticks again
    await page.getByRole('link', { name: 'Admin', exact: true }).click()
    await expect(page).toHaveURL(/\/admin\/dashboard/)
    await expect.poll(() => lastViewCookie(context)).toBe('admin')
    await page.goto('/')
    await expect(page).toHaveURL(/\/admin\/dashboard/)

    // Visiting ANY admin page (not just the dashboard) marks admin mode
    await page.goto('/dashboard')
    await expect.poll(() => lastViewCookie(context)).toBe('member')
    await page.goto('/admin/members')
    await expect.poll(() => lastViewCookie(context)).toBe('admin')

    await context.close()
  })

  test('regular members always land on the member dashboard', async ({ browser }) => {
    const context = await browser.newContext({ storageState: path.join(authDir, 'member.json') })
    const page = await context.newPage()

    await page.goto('/')
    await expect(page).toHaveURL(/^(?!.*admin).*\/dashboard/)

    // Even with a stray admin cookie the role check wins
    await context.addCookies([{ name: 'lastView', value: 'admin', url: page.url() }])
    await page.goto('/')
    await expect(page).toHaveURL(/^(?!.*admin).*\/dashboard/)

    await context.close()
  })
})
