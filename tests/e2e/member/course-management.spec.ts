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
let fillerCourseIds: string[] = []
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
    for (const id of fillerCourseIds) {
      await apiJson(adminContext, 'delete', `/api/admin/courses/${id}`).catch(() => {})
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

  test("anyone can view a tee's pars and stroke indexes read-only (the eye)", async () => {
    await page.goto('/casual-rounds')
    await page.getByRole('button', { name: 'New Round' }).click({ timeout: 20000 })
    await page.getByText(COURSE_NAME).first().click()

    await page.getByTestId(`view-tee-${teeId}`).click()
    const card = page.getByTestId(`tee-scorecard-${teeId}`)
    await expect(card).toBeVisible()
    await expect(card.locator('tbody tr').first()).toContainText('Par')
    await expect(card.locator('tbody tr').nth(1)).toContainText('SI')
    // Reflects the SI fix from the previous test (holes 1 & 2 swapped)
    await expect(card.locator('tbody tr').nth(1).locator('td').nth(1)).toHaveText('2')
    await expect(card.locator('tbody tr').nth(1).locator('td').nth(2)).toHaveText('1')

    // Toggles closed again
    await page.getByTestId(`view-tee-${teeId}`).click()
    await expect(card).toHaveCount(0)
  })

  test('adding another tee prefills pars and SIs from an existing tee (with 9-hole support)', async () => {
    await page.goto('/casual-rounds')
    await page.getByRole('button', { name: 'New Round' }).click({ timeout: 20000 })
    await page.getByText(COURSE_NAME).first().click()
    await page.getByTestId('add-tee-button').click()

    // Prefilled from the only existing tee (Members White - SIs on holes 1 & 2
    // were swapped by the previous test, so prefill must reflect the edit)
    await expect(page.getByTestId('copy-holes-note')).toContainText('Members White')
    await expect(page.getByTestId('si-input-1')).toHaveValue('2')
    await expect(page.getByTestId('si-input-2')).toHaveValue('1')
    await expect(page.getByTestId('si-input-18')).toHaveValue('18')

    // Save a second tee without retyping the 36 numbers
    await page.locator('#teeName').fill('Members Yellow')
    await page.locator('#teeCourseRating').fill('69.5')
    await page.locator('#teeSlopeRating').fill('115')
    await page.getByTestId('save-tee').click()
    await expect(page.getByText('Pick a format')).toBeVisible({ timeout: 15000 })

    // The stored holes match the source tee exactly
    const list = await apiJson(memberContext, 'get', '/api/courses')
    const c = list.body.courses.find((x: { id: string }) => x.id === courseId)
    const white = c.tees.find((t: { name: string }) => t.name === 'Members White')
    const yellow = c.tees.find((t: { name: string }) => t.name === 'Members Yellow')
    expect(yellow).toBeTruthy()
    expect(yellow.holes).toEqual(white.holes)
    expect(yellow.par).toBe(white.par)
    expect(yellow.slopeRating).toBe(115)

    // "Start blank" + the 9-hole toggle still work for a different layout
    await page.getByTestId('wizard-back').click() // format -> tee list
    await page.getByTestId('add-tee-button').click()
    await page.getByTestId('copy-holes-select').click()
    await page.getByRole('option', { name: 'Start blank' }).click()
    await expect(page.getByTestId('si-input-1')).toHaveValue('')
    await page.getByRole('button', { name: '9 holes' }).click()
    for (let i = 1; i <= 9; i++) {
      await page.getByTestId(`si-input-${i}`).fill(String(i))
    }
    await page.locator('#teeName').fill('Members Red 9')
    await page.getByTestId('save-tee').click()
    await expect(page.getByText('Pick a format')).toBeVisible({ timeout: 15000 })

    const after = await apiJson(memberContext, 'get', '/api/courses')
    const red = after.body.courses
      .find((x: { id: string }) => x.id === courseId)
      .tees.find((t: { name: string }) => t.name === 'Members Red 9')
    expect(red.holes).toHaveLength(9)

    // Copying FROM a 9-hole tee resizes the grid to 9 holes
    await page.getByTestId('wizard-back').click()
    await page.getByTestId('add-tee-button').click()
    await page.getByTestId('copy-holes-select').click()
    await page.getByRole('option', { name: 'Members Red 9 tee (9 holes)' }).click()
    await expect(page.getByTestId('si-input-9')).toHaveValue('9')
    await expect(page.getByTestId('si-input-10')).toHaveCount(0)

    // Switching a complete nine to 18 holes doubles the loop: pars repeat and
    // SIs alternate (9-hole SI n -> front 2n-1, back 2n)
    await page.getByRole('button', { name: '18 holes' }).click()
    await expect(page.getByTestId('doubled-nine-note')).toBeVisible()
    await expect(page.getByTestId('si-input-1')).toHaveValue('1') // SI 1 -> 1
    await expect(page.getByTestId('si-input-2')).toHaveValue('3') // SI 2 -> 3
    await expect(page.getByTestId('si-input-9')).toHaveValue('17') // SI 9 -> 17
    await expect(page.getByTestId('si-input-10')).toHaveValue('2') // back 9: SI 1 -> 2
    await expect(page.getByTestId('si-input-11')).toHaveValue('4')
    await expect(page.getByTestId('si-input-18')).toHaveValue('18')

    // Saves as a valid 18-hole tee (unique SIs 1-18, doubled par)
    await page.locator('#teeName').fill('Red Twice Round')
    await page.getByTestId('save-tee').click()
    await expect(page.getByText('Pick a format')).toBeVisible({ timeout: 15000 })

    const doubled = await apiJson(memberContext, 'get', '/api/courses')
    const twiceRound = doubled.body.courses
      .find((x: { id: string }) => x.id === courseId)
      .tees.find((t: { name: string }) => t.name === 'Red Twice Round')
    expect(twiceRound.holes).toHaveLength(18)
    expect(twiceRound.par).toBe(72) // 9 x par 4 doubled
    const sis = twiceRound.holes.map((h: { strokeIndex: number }) => h.strokeIndex)
    expect([...sis].sort((a: number, b: number) => a - b)).toEqual(
      Array.from({ length: 18 }, (_, i) => i + 1)
    )
  })

  test('editing a tee with a legacy colour value keeps the colour populated', async () => {
    // Colour is a free string column - older data can hold values outside the
    // picker list (e.g. capitalised or custom). The edit form must still show
    // it and must not wipe it on save.
    const created = await apiJson(adminContext, 'post', `/api/admin/courses/${courseId}/tees`, {
      name: 'Rusty Tee',
      colour: 'Copper',
      gender: 'mens',
      courseRating: 70,
      slopeRating: 118,
      par: 72,
      holes: Array.from({ length: 18 }, (_, i) => ({ hole: i + 1, par: 4, strokeIndex: i + 1 })),
    })
    expect([200, 201]).toContain(created.status)
    const rustyId = created.body.tee.id

    await page.goto('/casual-rounds')
    await page.getByRole('button', { name: 'New Round' }).click({ timeout: 20000 })
    await page.getByText(COURSE_NAME).first().click()
    await page.getByTestId(`edit-tee-${rustyId}`).click()

    // The colour select shows the stored value instead of the empty placeholder
    await expect(page.getByRole('combobox').filter({ hasText: 'Copper' })).toBeVisible({ timeout: 15000 })

    // Saving without touching the colour keeps it
    await page.getByTestId('save-tee').click()
    await expect(page.getByTestId('add-tee-button')).toBeVisible({ timeout: 15000 })
    const after = await apiJson(memberContext, 'get', '/api/courses')
    const rusty = after.body.courses
      .find((c: { id: string }) => c.id === courseId)
      .tees.find((t: { id: string }) => t.id === rustyId)
    expect(rusty.colour).toBe('Copper')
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

  test('course step has a compact search that filters by name and location', async () => {
    // The search only renders once the library has 6+ courses - top up with fillers
    const list = await apiJson(memberContext, 'get', '/api/courses')
    const needed = Math.max(0, 6 - list.body.courses.length)
    for (let i = 0; i < needed; i++) {
      const res = await apiJson(memberContext, 'post', '/api/courses', {
        name: `Filler Course ${i + 1} ${RUN_ID}`,
      })
      expect(res.status).toBe(201)
      fillerCourseIds.push(res.body.course.id)
    }

    await page.goto('/casual-rounds')
    await page.getByRole('button', { name: 'New Round' }).click({ timeout: 20000 })
    await expect(page.getByTestId('course-search')).toBeVisible({ timeout: 15000 })

    // Filter by name
    await page.getByTestId('course-search').fill(COURSE_NAME)
    await expect(page.getByText(COURSE_NAME)).toBeVisible()
    await expect(page.getByText(`Empty Course ${RUN_ID}`)).toHaveCount(0)

    // Filter by location (the course was added with location "Testshire")
    await page.getByTestId('course-search').fill('Testshire')
    await expect(page.getByText(COURSE_NAME)).toBeVisible()

    // No matches shows a hint pointing at the add button
    await page.getByTestId('course-search').fill('zzz-no-such-course')
    await expect(page.getByText(/No courses match/)).toBeVisible()

    // Clearing restores the full list
    await page.getByRole('button', { name: 'Clear search' }).click()
    await expect(page.getByText(COURSE_NAME)).toBeVisible()
    await expect(page.getByText(`Empty Course ${RUN_ID}`)).toBeVisible()

    // Searching still lets you pick a course and carry on
    await page.getByTestId('course-search').fill(COURSE_NAME)
    await page.getByText(COURSE_NAME).first().click()
    await expect(page.getByTestId('add-tee-button')).toBeVisible({ timeout: 15000 })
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
    // The read-only scorecard viewer still works on a locked course
    await page.getByTestId(`view-tee-${teeId}`).click()
    await expect(page.getByTestId(`tee-scorecard-${teeId}`)).toBeVisible()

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

  test('an admin editing via the wizard goes through the admin route (in-use tees included)', async ({ browser }) => {
    // The outing from the previous test still links this tee (in use), which
    // 403s member edits - but an admin keeps the pencil in the wizard and the
    // save goes through the admin route (which handles outing-score recalc)
    const adminPageContext = await browser.newContext({ storageState: adminAuthFile })
    const adminPage = await adminPageContext.newPage()
    await adminPage.goto('/casual-rounds')
    await adminPage.getByRole('button', { name: 'New Round' }).click({ timeout: 20000 })
    await adminPage.getByText(COURSE_NAME).first().click()

    await adminPage.getByTestId(`edit-tee-${teeId}`).click()
    await adminPage.locator('#teeSlopeRating').fill('128')
    await adminPage.getByTestId('save-tee').click()
    await expect(adminPage.getByTestId('add-tee-button')).toBeVisible({ timeout: 15000 })

    const list = await apiJson(adminContext, 'get', '/api/courses')
    const tee = list.body.courses
      .find((c: { id: string }) => c.id === courseId)
      .tees.find((t: { id: string }) => t.id === teeId)
    expect(tee.slopeRating).toBe(128)
    await adminPageContext.close()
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
    await adminPage.goto('/admin/courses/activity', { waitUntil: 'networkidle' })
    await expect(adminPage.getByTestId('activity-list')).toBeVisible({ timeout: 20000 })
    await adminPage.getByPlaceholder('Search by person, course or tee…').filter({ visible: true }).fill(COURSE_NAME)
    await expect(adminPage.getByText('Tee updated').first()).toBeVisible({ timeout: 15000 })
    await expect(adminPage.getByText('MEMBER').first()).toBeVisible()
    await adminPageContext.close()
  })
})
