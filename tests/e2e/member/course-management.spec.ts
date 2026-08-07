/**
 * Member course/tee management — add, edit, locking, in-use protection, audit trail
 *
 * Covers:
 *  - Member adds a COURSE + 18-hole TEE through the casual-round wizard (browser,
 *    mobile viewport) and the new tee's ratings drive the playing handicap
 *  - Member fixes a stroke index via the edit pencil; the admin activity trail
 *    records who and the exact before/after ("hole 1: SI 1 → 2")
 *  - Admin locks the course → member editing blocked (403 + secretary message,
 *    padlock in the wizard, no pencil / add button)
 *  - In-use protection: a tee linked to a society outing is member-uneditable
 *    even when unlocked (editing would rewrite official outing scores)
 *  - Members have no delete routes; activity page is admin-only; purge validates
 */

import { test, expect, type Browser, type BrowserContext, type Page } from '@playwright/test'
import path from 'path'
import { fileURLToPath } from 'url'
import {
  createTestMember,
  deleteTestMember,
  createTestOuting,
  deleteTestOuting,
  setupOutingCourse,
  type TestMember,
  type TestOuting,
} from '../helpers/api'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const adminAuthFile = path.join(__dirname, '../../.auth/admin.json')

const MEMBER_PASSWORD = process.env.E2E_TEST_PASSWORD || process.env.E2E_MEMBER_PASSWORD || 'TestPassword123!'
const RUN_ID = Date.now()
const COURSE_NAME = `Member Added GC ${RUN_ID}`

let adminContext: BrowserContext
let memberContext: BrowserContext
let page: Page // member's page (mobile viewport)
let member: TestMember
let courseId: string
let teeId: string
let emptyCourseId: string | null = null
let outing: TestOuting | null = null

async function apiJson(context: BrowserContext, method: 'get' | 'post' | 'put' | 'patch' | 'delete', url: string, data?: unknown) {
  const response = await context.request[method](url, data !== undefined ? { data } : undefined)
  let body: any = null
  try { body = await response.json() } catch { /* empty */ }
  return { status: response.status(), body }
}

test.describe.serial('Member course management', () => {
  test.setTimeout(180000)

  test.beforeAll(async ({ browser }: { browser: Browser }) => {
    adminContext = await browser.newContext({ storageState: adminAuthFile })

    member = await createTestMember(adminContext, {
      name: `Course Adder ${RUN_ID}`,
      email: `delivered+courseadd-${RUN_ID}@resend.dev`,
      password: MEMBER_PASSWORD,
      handicap: 12,
    })

    memberContext = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
    })
    page = await memberContext.newPage()
    await page.goto('/auth/signin')
    await page.fill('input#signin-email', member.email)
    await page.fill('input#signin-password', MEMBER_PASSWORD)
    await page.click('[data-testid="signin-button"]')
    await page.waitForURL('/dashboard', { timeout: 30000 })
  })

  test.afterAll(async () => {
    if (outing) await deleteTestOuting(adminContext, outing.id).catch(() => {})
    if (courseId) {
      // Unlock first in case a test left it locked
      await apiJson(adminContext, 'put', `/api/admin/courses/${courseId}`, { locked: false }).catch(() => {})
      await apiJson(adminContext, 'delete', `/api/admin/courses/${courseId}`).catch(() => {})
    }
    if (emptyCourseId) {
      await apiJson(adminContext, 'delete', `/api/admin/courses/${emptyCourseId}`).catch(() => {})
    }
    if (member) await deleteTestMember(adminContext, member.id).catch(() => {})
    await memberContext.close()
    await adminContext.close()
  })

  test('member adds a course and an 18-hole tee through the wizard', async () => {
    await page.goto('/casual-rounds')
    await page.getByRole('button', { name: 'New Round' }).click({ timeout: 20000 })

    // Add the course
    await page.getByTestId('add-course-button').click()
    await page.locator('#new-course-name').fill(COURSE_NAME)
    await page.locator('#new-course-location').fill('Testshire')
    await page.getByTestId('save-new-course').click()

    // Lands on the tee step with no tees - add one
    await expect(page.getByText('No tees on this course yet')).toBeVisible({ timeout: 15000 })
    await page.getByTestId('add-tee-button').click()

    await page.locator('#teeName').fill('Members White')
    await page.locator('#teeCourseRating').fill('71')
    await page.locator('#teeSlopeRating').fill('120')
    // Fill SI 1-18 (mobile card grid); pars stay at the default 4 → par 72
    for (let i = 1; i <= 18; i++) {
      await page.getByTestId(`si-input-${i}`).fill(String(i))
    }
    await page.getByTestId('save-tee').click()

    // Auto-selected → format step
    await expect(page.getByText('Pick a format')).toBeVisible({ timeout: 15000 })

    // The new tee's ratings drive the PH: HI 12 → 12×(120/113) − 1 = 11.74 → 12
    await page.getByText('Stableford', { exact: true }).click()
    await page.getByRole('button', { name: 'Continue' }).click()
    await expect(page.getByText('Playing handicap 12')).toBeVisible({ timeout: 15000 })

    // Record ids for later tests
    const list = await apiJson(memberContext, 'get', '/api/courses')
    const created = list.body.courses.find((c: { name: string }) => c.name === COURSE_NAME)
    expect(created).toBeTruthy()
    courseId = created.id
    teeId = created.tees[0].id
    expect(created.tees[0].slopeRating).toBe(120)
  })

  test('member fixes a stroke index and the audit trail shows exactly what changed', async () => {
    await page.goto('/casual-rounds')
    await page.getByRole('button', { name: 'New Round' }).click({ timeout: 20000 })
    await page.getByText(COURSE_NAME).first().click()

    // Edit pencil is available (unlocked, not in use)
    await page.getByTestId(`edit-tee-${teeId}`).click()
    // Swap SI on holes 1 and 2
    await page.getByTestId('si-input-1').fill('2')
    await page.getByTestId('si-input-2').fill('1')
    await page.getByTestId('save-tee').click()

    // Back on the tee list (edit does not auto-advance)
    await expect(page.getByTestId('add-tee-button')).toBeVisible({ timeout: 15000 })

    // The audit trail names the member and itemises the SI changes
    const activity = await apiJson(adminContext, 'get', `/api/admin/courses/activity?search=${encodeURIComponent(COURSE_NAME)}&days=1`)
    expect(activity.status).toBe(200)
    const teeUpdate = activity.body.events.find(
      (e: { action: string; userRole: string }) => e.action === 'tee_updated' && e.userRole === 'member'
    )
    expect(teeUpdate).toBeTruthy()
    expect(teeUpdate.userName).toContain('Course Adder')
    expect(teeUpdate.changes.holes.changed).toContain('hole 1: SI 1 → 2')
    expect(teeUpdate.changes.holes.changed).toContain('hole 2: SI 2 → 1')
    // The adds were logged too
    const actions = activity.body.events.map((e: { action: string }) => e.action)
    expect(actions).toContain('course_added')
    expect(actions).toContain('tee_added')
  })

  test('backing out of the add-tee form does not hide other courses\' tees', async () => {
    // Regression: after opening the add-tee form on a (new, empty) course and
    // pressing back, selecting a different course showed the add-tee form
    // instead of that course's tee list (stale teeFormOpen state).
    const created = await apiJson(memberContext, 'post', '/api/courses', {
      name: `Empty Course ${RUN_ID}`,
      location: 'Nowhere',
    })
    expect(created.status).toBe(201)
    emptyCourseId = created.body.course.id

    await page.goto('/casual-rounds')
    await page.getByRole('button', { name: 'New Round' }).click({ timeout: 20000 })

    // Open the empty course and start adding a tee, then change our mind
    await page.getByText(`Empty Course ${RUN_ID}`).first().click()
    await page.getByTestId('add-tee-button').click()
    await expect(page.getByTestId('save-tee')).toBeVisible({ timeout: 15000 })

    // First back press closes the form (still on the tee step)
    await page.getByTestId('wizard-back').click()
    await expect(page.getByTestId('save-tee')).toHaveCount(0)
    await expect(page.getByTestId('add-tee-button')).toBeVisible()

    // Second back press returns to the course list; pick the course WITH tees
    await page.getByTestId('wizard-back').click()
    await page.getByText(COURSE_NAME).first().click()

    // The existing tee list shows - NOT the add-tee form
    await expect(page.getByText('Members White')).toBeVisible({ timeout: 15000 })
    await expect(page.getByTestId('save-tee')).toHaveCount(0)
  })

  test('locking the course blocks member edits with the secretary message', async () => {
    const lock = await apiJson(adminContext, 'put', `/api/admin/courses/${courseId}`, { locked: true })
    expect(lock.status).toBe(200)

    // API enforcement
    const blocked = await apiJson(memberContext, 'put', `/api/courses/${courseId}/tees/${teeId}`, { slopeRating: 125 })
    expect(blocked.status).toBe(403)
    expect(blocked.body.error).toContain('secretary')

    // Wizard shows the padlock state: note visible, no pencil, no add button
    await page.goto('/casual-rounds')
    await page.getByRole('button', { name: 'New Round' }).click({ timeout: 20000 })
    await page.getByText(COURSE_NAME).first().click()
    await expect(page.getByTestId('locked-course-note')).toBeVisible({ timeout: 15000 })
    await expect(page.getByTestId(`edit-tee-${teeId}`)).toHaveCount(0)
    await expect(page.getByTestId('add-tee-button')).toHaveCount(0)
    await expect(page.getByTestId(`protected-tee-${teeId}`)).toBeVisible()

    // Playing off a locked course still works fine
    await page.getByText('Members White').click()
    await expect(page.getByText('Pick a format')).toBeVisible()

    // Unlock for the next test
    const unlock = await apiJson(adminContext, 'put', `/api/admin/courses/${courseId}`, { locked: false })
    expect(unlock.status).toBe(200)
  })

  test('a tee used by a society outing is protected even when unlocked', async () => {
    outing = await createTestOuting(adminContext, { name: `Course Mgmt Outing ${RUN_ID}` })
    await setupOutingCourse(adminContext, outing.id, teeId)

    const blocked = await apiJson(memberContext, 'put', `/api/courses/${courseId}/tees/${teeId}`, { slopeRating: 126 })
    expect(blocked.status).toBe(403)
    expect(blocked.body.error).toContain('secretary')

    // Wizard shows the protected icon instead of the pencil
    await page.goto('/casual-rounds')
    await page.getByRole('button', { name: 'New Round' }).click({ timeout: 20000 })
    await page.getByText(COURSE_NAME).first().click()
    await expect(page.getByTestId(`protected-tee-${teeId}`)).toBeVisible({ timeout: 15000 })
    await expect(page.getByTestId(`edit-tee-${teeId}`)).toHaveCount(0)

    // Admin can still edit it through the admin route (recalc path)
    const adminEdit = await apiJson(adminContext, 'put', `/api/admin/courses/${courseId}/tees/${teeId}`, { slopeRating: 127 })
    expect(adminEdit.status).toBe(200)
  })

  test('members cannot delete and cannot see the activity trail; purge validates', async () => {
    const delTee = await apiJson(memberContext, 'delete', `/api/courses/${courseId}/tees/${teeId}`)
    expect([404, 405]).toContain(delTee.status)
    const delCourse = await apiJson(memberContext, 'delete', `/api/courses/${courseId}`)
    expect([404, 405]).toContain(delCourse.status)

    const memberActivity = await apiJson(memberContext, 'get', '/api/admin/courses/activity')
    expect(memberActivity.status).toBe(401)

    const badPurge = await apiJson(adminContext, 'delete', '/api/admin/courses/activity?olderThanDays=5')
    expect(badPurge.status).toBe(400)
    const purge = await apiJson(adminContext, 'delete', '/api/admin/courses/activity?olderThanDays=365')
    expect(purge.status).toBe(200)
  })

  test('admin activity page renders the trail with role badges', async ({ browser }) => {
    const adminPageContext = await browser.newContext({ storageState: adminAuthFile })
    const adminPage = await adminPageContext.newPage()
    await adminPage.goto('/admin/courses/activity')
    await expect(adminPage.getByTestId('activity-list')).toBeVisible({ timeout: 20000 })
    await adminPage.getByPlaceholder('Search by person, course or tee…').fill(COURSE_NAME)
    await expect(adminPage.getByText('Tee updated').first()).toBeVisible({ timeout: 15000 })
    await expect(adminPage.getByText('MEMBER').first()).toBeVisible()
    await adminPageContext.close()
  })
})
