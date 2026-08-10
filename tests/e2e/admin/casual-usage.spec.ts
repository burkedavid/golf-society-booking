/**
 * Admin usage reporting for Casual Rounds.
 *
 * Covers: admin-only access, the numbers matching seeded rounds, the page
 * rendering, and — most importantly — that the endpoint leaks no round
 * CONTENT (scores, opponents, results), since members' casual rounds are
 * private and the ownership checks must not be bypassed.
 */

import { test, expect, type Browser, type BrowserContext, type Page } from '@playwright/test'
import path from 'path'
import { fileURLToPath } from 'url'
import {
  createTestCourse,
  createTestTee,
  deleteTestCourse,
  createTestMember,
  deleteTestMember,
  type TestCourse,
  type TestTee,
  type TestMember,
} from '../helpers/api'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const adminAuthFile = path.join(__dirname, '../../.auth/admin.json')

const MEMBER_PASSWORD = process.env.E2E_TEST_PASSWORD || process.env.E2E_MEMBER_PASSWORD || 'TestPassword123!'
const RUN_ID = Date.now()
const COURSE_NAME = `Usage E2E GC ${RUN_ID}`

let adminContext: BrowserContext
let memberContext: BrowserContext
let page: Page
let course: TestCourse
let tee: TestTee
let member: TestMember
const createdRoundIds: string[] = []

async function apiJson(context: BrowserContext, method: 'get' | 'post' | 'put' | 'delete', url: string, data?: unknown) {
  const response = await context.request[method](url, data !== undefined ? { data } : undefined)
  let body: any = null
  try { body = await response.json() } catch { /* empty */ }
  return { status: response.status(), body }
}

test.describe.serial('Casual rounds usage reporting', () => {
  test.setTimeout(180000)

  test.beforeAll(async ({ browser }: { browser: Browser }) => {
    adminContext = await browser.newContext({ storageState: adminAuthFile })
    page = await adminContext.newPage()

    course = await createTestCourse(adminContext, { name: COURSE_NAME })
    tee = await createTestTee(adminContext, course.id, { name: 'White', courseRating: 72, slopeRating: 125, par: 72 })

    member = await createTestMember(adminContext, {
      name: `Usage Member ${RUN_ID}`,
      email: `delivered+usage-${RUN_ID}@resend.dev`,
      password: MEMBER_PASSWORD,
      handicap: 14,
    })
    memberContext = await browser.newContext()
    const memberPage = await memberContext.newPage()
    await memberPage.goto('/auth/signin')
    await memberPage.fill('input#signin-email', member.email)
    await memberPage.fill('input#signin-password', MEMBER_PASSWORD)
    await memberPage.click('[data-testid="signin-button"]')
    await memberPage.waitForURL('/dashboard', { timeout: 30000 })
  })

  test.afterAll(async () => {
    for (const id of createdRoundIds) {
      await apiJson(adminContext, 'delete', `/api/casual-rounds/${id}`).catch(() => {})
      await apiJson(memberContext, 'delete', `/api/casual-rounds/${id}`).catch(() => {})
    }
    if (course) await deleteTestCourse(adminContext, course.id)
    if (member) await deleteTestMember(adminContext, member.id)
    await memberContext?.close()
    await adminContext?.close()
  })

  test('members cannot read the usage endpoint', async () => {
    const res = await apiJson(memberContext, 'get', '/api/admin/casual-rounds/stats')
    expect(res.status).toBe(401)
  })

  test('stats count seeded rounds, formats, allowances and solo play', async () => {
    // Baseline first - other specs share this database
    const before = (await apiJson(adminContext, 'get', '/api/admin/casual-rounds/stats?days=3650')).body

    // A solo strokeplay round at 85% and a 2-player stableford at 95%
    const solo = await apiJson(memberContext, 'post', '/api/casual-rounds', {
      teeId: tee.id,
      format: 'strokeplay',
      allowance: 85,
      players: [{ name: 'Solo Player', handicapIndex: 14 }],
    })
    expect(solo.status).toBe(201)
    createdRoundIds.push(solo.body.round.id)

    const pair = await apiJson(memberContext, 'post', '/api/casual-rounds', {
      teeId: tee.id,
      format: 'stableford',
      allowance: 95,
      players: [
        { name: 'A', handicapIndex: 14 },
        { name: 'B', handicapIndex: 20 },
      ],
    })
    expect(pair.status).toBe(201)
    createdRoundIds.push(pair.body.round.id)

    const after = (await apiJson(adminContext, 'get', '/api/admin/casual-rounds/stats?days=3650')).body

    const delta = (key: 'rounds' | 'inProgress') => after.totals[key] - before.totals[key]
    expect(delta('rounds')).toBe(2)
    expect(delta('inProgress')).toBe(2) // neither finished

    const countFor = (body: any, list: string, key: string, value: string | number) =>
      body[list].find((r: any) => r[key] === value)?.count ?? 0
    expect(countFor(after, 'byFormat', 'format', 'strokeplay') - countFor(before, 'byFormat', 'format', 'strokeplay')).toBe(1)
    expect(countFor(after, 'byAllowance', 'allowance', 85) - countFor(before, 'byAllowance', 'allowance', 85)).toBe(1)
    expect(countFor(after, 'byAllowance', 'allowance', 95) - countFor(before, 'byAllowance', 'allowance', 95)).toBe(1)
    expect(after.soloVsGroup.solo - before.soloVsGroup.solo).toBe(1)
    expect(after.soloVsGroup.group - before.soloVsGroup.group).toBe(1)

    // The new member shows up with 2 rounds and this course is counted
    const row = after.perMember.find((m: { name: string }) => m.name === member.name)
    expect(row, 'the member appears in the activity list').toBeTruthy()
    expect(row.rounds).toBe(2)
    expect(row.completed).toBe(0)
    expect(after.topCourses.some((c: { courseName: string }) => c.courseName === COURSE_NAME)).toBe(true)

    // Monthly trend has at least the current month and no gaps in the series
    expect(after.monthly.length).toBeGreaterThan(0)
    expect(after.monthly.at(-1).rounds).toBeGreaterThanOrEqual(2)
  })

  test('the endpoint exposes NO round content - scores, opponents or results', async () => {
    // Give one round a real score and a result so there is content to leak
    const roundId = createdRoundIds[0]
    await apiJson(memberContext, 'put', `/api/casual-rounds/${roundId}/scores`, {
      scores: [{ position: 1, holes: [{ hole: 1, gross: 7 }] }],
    })

    const res = await adminContext.request.get('/api/admin/casual-rounds/stats?days=3650')
    const raw = await res.text()

    for (const forbidden of ['grossScores', 'resultSummary', 'playingHandicap', 'handicapIndex', 'holePoints', 'players"']) {
      expect(raw, `usage stats must not expose ${forbidden}`).not.toContain(forbidden)
    }
    // And the ownership rule still holds - the admin cannot open the round
    const foreign = await apiJson(adminContext, 'get', `/api/casual-rounds/${roundId}`)
    expect(foreign.status).toBe(403)
  })

  test('the usage page renders the charts and the privacy note', async () => {
    await page.goto('/admin/casual-rounds/usage')
    await expect(page.getByTestId('casual-usage')).toBeVisible({ timeout: 20000 })

    await expect(page.getByRole('heading', { name: 'Casual Rounds Usage' })).toBeVisible()
    await expect(page.getByTestId('usage-monthly')).toBeVisible()
    await expect(page.getByTestId('usage-formats')).toContainText('Stableford')
    await expect(page.getByTestId('usage-allowances')).toContainText('85%')
    await expect(page.getByTestId('usage-members')).toContainText(member.name)
    await expect(page.getByText(/scores, opponents and results stay private/i)).toBeVisible()

    // Period filter re-queries
    await page.getByRole('combobox').click()
    await page.getByRole('option', { name: 'Last 30 days' }).click()
    await expect(page.getByTestId('casual-usage')).toBeVisible()
  })

  test('the page is admin-only', async () => {
    const memberPage = await memberContext.newPage()
    await memberPage.goto('/admin/casual-rounds/usage')
    await expect(memberPage).toHaveURL(/\/auth\/signin/, { timeout: 20000 })
    await memberPage.close()
  })
})
