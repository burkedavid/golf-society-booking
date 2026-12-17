/**
 * Waiting Utilities for E2E Tests
 *
 * Provides proper waiting patterns instead of hardcoded waitForTimeout calls.
 * Uses Playwright's built-in waiting mechanisms for stability.
 */

import { Page, Locator, expect } from '@playwright/test'

// Next can briefly stream a hidden second copy of a page. The navigation
// mounts after the session resolves, even on desktop where CSS hides it.
export async function expectDashboardReady(page: Page, view: 'member' | 'admin') {
  const admin = view === 'admin'
  await expect(page.getByTestId(admin ? 'admin-bottom-nav' : 'bottom-nav')).not.toHaveCount(0, { timeout: 15000 })
  const header = page.getByTestId(admin ? 'admin-dashboard-header' : 'upcoming-events-header')
  await expect(header.filter({ visible: true })).toHaveCount(1, { timeout: 15000 })
}

/**
 * Wait for a tab to become active after clicking
 * Uses polling to check for the active state
 */
export async function waitForTabActive(page: Page, tabLocator: Locator): Promise<void> {
  await expect(tabLocator).toHaveAttribute('data-state', 'active', { timeout: 5000 })
}

/**
 * Wait for an accordion item to expand
 * Checks for the content to become visible
 */
export async function waitForAccordionExpand(accordionContent: Locator): Promise<void> {
  await expect(accordionContent).toBeVisible({ timeout: 5000 })
}

/**
 * Wait for a modal/dialog to open
 */
export async function waitForModalOpen(page: Page): Promise<void> {
  await expect(page.locator('[role="dialog"]')).toBeVisible({ timeout: 5000 })
}

/**
 * Wait for a modal/dialog to close
 */
export async function waitForModalClose(page: Page): Promise<void> {
  await expect(page.locator('[role="dialog"]')).toBeHidden({ timeout: 5000 })
}

/**
 * Wait for a form submission to complete by watching for a success indicator
 */
export async function waitForFormSuccess(page: Page, successText: RegExp | string): Promise<void> {
  await expect(page.locator(`text=${successText}`).first()).toBeVisible({ timeout: 10000 })
}

/**
 * Wait for network idle after an action
 * More reliable than waitForTimeout
 */
export async function waitForNetworkSettle(page: Page): Promise<void> {
  await page.waitForLoadState('networkidle', { timeout: 10000 })
}

/**
 * Wait for an element to be stable (not animating)
 * Useful after accordion or tab transitions
 */
export async function waitForElementStable(locator: Locator): Promise<void> {
  // Wait for the element to be visible first
  await expect(locator).toBeVisible({ timeout: 5000 })
  // Then wait for it to be enabled (not disabled/animating)
  await expect(locator).toBeEnabled({ timeout: 5000 })
}

/**
 * Wait for a button click to have an effect
 * Uses polling to verify the expected state change
 */
export async function waitForClickEffect(
  page: Page,
  expectedCondition: () => Promise<boolean>,
  options: { timeout?: number; interval?: number } = {}
): Promise<void> {
  const { timeout = 5000, interval = 100 } = options

  await expect.poll(expectedCondition, {
    timeout,
    intervals: [interval, interval * 2, interval * 5]
  }).toBe(true)
}

/**
 * Wait for API response after triggering an action
 */
export async function waitForApiResponse(
  page: Page,
  urlPattern: string | RegExp,
  action: () => Promise<void>
): Promise<void> {
  const responsePromise = page.waitForResponse(
    response => {
      const url = response.url()
      if (typeof urlPattern === 'string') {
        return url.includes(urlPattern)
      }
      return urlPattern.test(url)
    },
    { timeout: 10000 }
  )

  await action()
  await responsePromise
}

/**
 * Wait for content to update after an action
 * Uses polling to check for new content
 */
export async function waitForContentUpdate(
  locator: Locator,
  expectedContent: RegExp | string
): Promise<void> {
  if (typeof expectedContent === 'string') {
    await expect(locator).toContainText(expectedContent, { timeout: 5000 })
  } else {
    await expect(locator).toHaveText(expectedContent, { timeout: 5000 })
  }
}

/**
 * Wait for a select/dropdown to be ready for interaction
 */
export async function waitForSelectReady(selectTrigger: Locator): Promise<void> {
  await expect(selectTrigger).toBeVisible({ timeout: 5000 })
  await expect(selectTrigger).toBeEnabled({ timeout: 5000 })
}

/**
 * Click and wait for navigation
 */
export async function clickAndWaitForNavigation(
  page: Page,
  locator: Locator,
  expectedUrl?: string | RegExp
): Promise<void> {
  await Promise.all([
    page.waitForURL(expectedUrl || /.*/, { timeout: 10000 }),
    locator.click()
  ])
}

/**
 * Wait for a toast/notification to appear
 */
export async function waitForToast(page: Page, messagePattern?: RegExp | string): Promise<void> {
  const toastLocator = page.locator('[data-sonner-toast], .toast, [role="alert"]')
  await expect(toastLocator.first()).toBeVisible({ timeout: 5000 })

  if (messagePattern) {
    if (typeof messagePattern === 'string') {
      await expect(toastLocator.first()).toContainText(messagePattern, { timeout: 5000 })
    } else {
      await expect(toastLocator.first()).toHaveText(messagePattern, { timeout: 5000 })
    }
  }
}

/**
 * Wait for a loading state to complete
 */
export async function waitForLoadingComplete(page: Page): Promise<void> {
  // Wait for any loading spinners to disappear
  const loadingIndicators = page.locator('[data-loading="true"], .loading, .spinner, [aria-busy="true"]')
  await expect(loadingIndicators).toHaveCount(0, { timeout: 10000 })
}

/**
 * Retry an action until it succeeds or times out
 * Useful for flaky interactions
 */
export async function retryAction<T>(
  action: () => Promise<T>,
  options: { maxRetries?: number; delay?: number } = {}
): Promise<T> {
  const { maxRetries = 3, delay = 500 } = options
  let lastError: Error | undefined

  for (let i = 0; i < maxRetries; i++) {
    try {
      return await action()
    } catch (error) {
      lastError = error as Error
      if (i < maxRetries - 1) {
        await new Promise(resolve => setTimeout(resolve, delay))
      }
    }
  }

  throw lastError
}
