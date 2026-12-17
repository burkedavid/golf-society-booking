/**
 * Casual Rounds — friendly games vs non-members (open to all members)
 *
 * Covers:
 *  - New Round wizard: course → tee → format (Stableford allowance toggle) → players,
 *    with live playing-handicap preview (95% applied before rounding)
 *  - Stableford scoring in the browser: per-hole points chips + running totals
 *  - Full singles matchplay through the UI: strokes from the PH difference,
 *    live status banner, close-out at 10&8, finish + result view + history card
 *  - Resume: partially scored round (via API) reopens at the first missing hole
 *  - Reopen a completed round
 *  - Member access + ownership: members create/score their own rounds only
 *
 * Tee: CR 72.0 / slope 125 / par 72 (helper default; SI odd on the front 9, hole 1 = SI 1)
 *  - HI 20 → PH 22 (100%) or 21 (95%: 22.12 × 0.95 = 21.02)
 *  - HI 0  → PH 0;  HI 10 → PH 11 (100%) / 11 (95%: 10.51)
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
const COURSE_NAME = `Casual E2E GC ${RUN_ID}`

let adminContext: BrowserContext
let page: Page
let course: TestCourse
let tee: TestTee
let member: TestMember
const createdRoundIds: string[] = []
let completedMatchplayRoundId = '' // set by the singles matchplay test, reused by the reopen test

async function apiJson(context: BrowserContext, method: 'get' | 'post' | 'put' | 'patch' | 'delete', url: string, data?: unknown) {
  const api = context.request
  const response = await api[method](url, data !== undefined ? { data } : undefined)
  let body: any = null
  try { body = await response.json() } catch { /* empty body */ }
  return { status: response.status(), body }
}

/** Wizard steps 1-3 (course, tee, format) from the list page. */
async function startWizard(
  format: 'stableford' | 'strokeplay' | 'matchplay' | 'fourball',
  opts: { allowance?: 95 | 85; fourballMode?: 'matchplay' | 'stableford' } = {}
) {
  await page.goto('/casual-rounds')
  await page.getByRole('button', { name: 'New Round' }).click({ timeout: 15000 })
  await page.getByText(COURSE_NAME).first().click({ timeout: 15000 })
  await page.getByText('White', { exact: true }).first().click({ timeout: 15000 })
  if (format === 'matchplay') {
    await page.getByText('Singles Matchplay').click()
  } else if (format === 'fourball') {
    await page.getByTestId('format-fourball').click()
    if (opts.fourballMode === 'stableford') {
      await page.getByTestId('fourball-mode-stableford').click()
    }
  } else {
    if (format === 'strokeplay') {
      await page.getByTestId('format-strokeplay').click()
    } else {
      await page.getByText('Stableford', { exact: true }).click()
    }
    if (opts.allowance) {
      await page.getByTestId(`allowance-${opts.allowance}`).click()
    }
  }
  await page.getByRole('button', { name: 'Continue' }).click()
}

/**
 * Set players' scores to par on the current hole by tapping the empty score box.
 * Retries via toPass - a click can be swallowed if React re-renders the row
 * between hit-test and dispatch (e.g. right after the initial data load).
 */
async function scoreParForPositions(positions: number[]) {
  for (const pos of positions) {
    const box = page.getByTestId(`gross-${pos}`)
    await expect(async () => {
      if ((await box.textContent())?.trim() === '·') {
        await box.click()
      }
      expect((await box.textContent())?.trim()).not.toBe('·')
    }).toPass({ timeout: 10000 })
  }
}

test.describe.serial('Casual Rounds', () => {
  test.setTimeout(180000)
  test.use({ storageState: adminAuthFile })

  // Share the course and rounds, but give each journey a fresh browser context.
  // The previous round's navigation and pending saves must not affect the next wizard.
  test.beforeEach(async ({ page: currentPage }) => {
    page = currentPage
  })

  test.beforeAll(async ({ browser }: { browser: Browser }) => {
    adminContext = await browser.newContext({ storageState: adminAuthFile })

    course = await createTestCourse(adminContext, { name: COURSE_NAME })
    tee = await createTestTee(adminContext, course.id, {
      name: 'White',
      courseRating: 72.0,
      slopeRating: 125,
      par: 72,
    })

    member = await createTestMember(adminContext, {
      name: `Casual Gate Tester ${RUN_ID}`,
      email: `delivered+casualgate-${RUN_ID}@resend.dev`,
      password: MEMBER_PASSWORD,
      handicap: 12,
    })
  })

  test.afterAll(async () => {
    for (const id of createdRoundIds) {
      await apiJson(adminContext, 'delete', `/api/casual-rounds/${id}`).catch(() => {})
    }
    if (course) await deleteTestCourse(adminContext, course.id)
    if (member) await deleteTestMember(adminContext, member.id)
    await adminContext.close()
  })

  test('members can create and score their OWN rounds, but never see anyone else\'s', async ({ browser }) => {
    const memberContext = await browser.newContext()
    const memberPage = await memberContext.newPage()
    await memberPage.goto('/auth/signin')
    await memberPage.fill('input#signin-email', member.email)
    await memberPage.fill('input#signin-password', MEMBER_PASSWORD)
    await memberPage.click('[data-testid="signin-button"]')
    await memberPage.waitForURL('/dashboard', { timeout: 30000 })

    // Members can use the feature (phase-2 gate open)
    const create = await apiJson(memberContext, 'post', '/api/casual-rounds', {
      teeId: tee.id,
      format: 'stableford',
      players: [
        { name: 'A', handicapIndex: 10 },
        { name: 'B', handicapIndex: 12 },
      ],
    })
    expect(create.status).toBe(201)
    const memberRoundId = create.body.round.id

    // Their round is listed and scorable
    const list = await apiJson(memberContext, 'get', '/api/casual-rounds')
    expect(list.status).toBe(200)
    expect(list.body.rounds.some((r: { id: string }) => r.id === memberRoundId)).toBe(true)
    const save = await apiJson(memberContext, 'put', `/api/casual-rounds/${memberRoundId}/scores`, {
      scores: [{ position: 1, holes: [{ hole: 1, gross: 4 }] }],
    })
    expect(save.status).toBe(200)

    // Ownership: an ADMIN-owned round is invisible to the member (403), and
    // the member's round doesn't leak into the admin's list
    const adminRound = await apiJson(adminContext, 'post', '/api/casual-rounds', {
      teeId: tee.id,
      format: 'stableford',
      players: [
        { name: 'C', handicapIndex: 8 },
        { name: 'D', handicapIndex: 14 },
      ],
    })
    expect(adminRound.status).toBe(201)
    createdRoundIds.push(adminRound.body.round.id)

    const foreignGet = await apiJson(memberContext, 'get', `/api/casual-rounds/${adminRound.body.round.id}`)
    expect(foreignGet.status).toBe(403)
    const foreignSave = await apiJson(memberContext, 'put', `/api/casual-rounds/${adminRound.body.round.id}/scores`, {
      scores: [{ position: 1, holes: [{ hole: 1, gross: 4 }] }],
    })
    expect(foreignSave.status).toBe(403)
    const foreignDelete = await apiJson(memberContext, 'delete', `/api/casual-rounds/${adminRound.body.round.id}`)
    expect(foreignDelete.status).toBe(403)

    const adminList = await apiJson(adminContext, 'get', '/api/casual-rounds')
    expect(adminList.body.rounds.some((r: { id: string }) => r.id === memberRoundId)).toBe(false)

    // Member cleans up their own round
    const ownDelete = await apiJson(memberContext, 'delete', `/api/casual-rounds/${memberRoundId}`)
    expect(ownDelete.status).toBe(200)

    await memberContext.close()
  })

  test('wizard creates a Stableford round with the 95% allowance applied before rounding', async () => {
    await startWizard('stableford', { allowance: 95 })

    // Player 1 (you): name locked, set HI to 20 → PH badge 21 at 95%
    await page.locator('#player-hi-0').fill('20')
    await expect(page.getByText('Playing handicap 21')).toBeVisible({ timeout: 10000 })

    // Opponent 2: HI 0 → PH 0
    await page.getByRole('button', { name: /Add a player/ }).click()
    await page.locator('#player-name-1').fill('Rory Test')
    await page.locator('#player-hi-1').fill('0')
    await expect(page.getByText('Playing handicap 0')).toBeVisible()

    // Opponent 3: HI 10 → 11.06 × 0.95 = 10.51 → PH 11
    await page.getByRole('button', { name: /Add another player/ }).click()
    await page.locator('#player-name-2').fill('Shane Test')
    await page.locator('#player-hi-2').fill('10')
    await expect(page.getByText('Playing handicap 11')).toBeVisible()

    await page.getByRole('button', { name: 'Start Round' }).click()
    await page.waitForURL(/\/casual-rounds\/[a-z0-9]+/, { timeout: 20000 })
    createdRoundIds.push(page.url().split('/').pop()!)

    // Hole 1 (par 4, SI 1). Tap each score box once = par for everyone.
    await expect(page.getByTestId('hole-title')).toHaveText('Hole 1', { timeout: 15000 })
    await scoreParForPositions([1, 2, 3])

    // PH 21 → 2 strokes on SI 1 → net 2 = 4 pts; PH 0 → 2 pts; PH 11 → 1 stroke → 3 pts
    const totals = page.getByTestId('stableford-totals')
    await expect(totals).toContainText('4 pts', { timeout: 10000 })
    await expect(totals).toContainText('2 pts')
    await expect(totals).toContainText('3 pts')

    // Finish is blocked while holes are missing
    await expect(page.getByTestId('finish-round')).toBeDisabled()
  })

  test('full singles matchplay through the browser: strokes, live status, 10&8 close-out', async () => {
    await startWizard('matchplay')

    // Matchplay allows exactly 2 players
    await page.locator('#player-hi-0').fill('20') // PH 22
    await page.getByRole('button', { name: /Add a player/ }).click()
    await page.locator('#player-name-1').fill('Scratch Steve')
    await page.locator('#player-hi-1').fill('0') // PH 0
    await expect(page.getByRole('button', { name: /Add another player/ })).toHaveCount(0)

    await page.getByRole('button', { name: 'Start Round' }).click()
    await page.waitForURL(/\/casual-rounds\/[a-z0-9]+/, { timeout: 20000 })
    completedMatchplayRoundId = page.url().split('/').pop()!
    createdRoundIds.push(completedMatchplayRoundId)

    await expect(page.getByTestId('hole-title')).toHaveText('Hole 1', { timeout: 15000 })

    // Shots are explicit in the UI: hole 1 is SI 1, PH difference 22 → "+2 shots"
    // chip on player 1's row, nothing on the scratch player
    await expect(page.getByTestId('shots-chip-1')).toHaveText('+2 shots')
    await expect(page.getByTestId('shots-chip-2')).toHaveCount(0)

    // The shot-allocation map shows which holes carry shots (2s on SI 1-4, 1s elsewhere)
    await page.getByTestId('toggle-shots-map').click()
    const shotsMap = page.getByTestId('shots-map')
    await expect(shotsMap).toBeVisible()
    expect(await shotsMap.locator('td span').filter({ hasText: '2' }).count()).toBe(4)
    expect(await shotsMap.locator('td span').filter({ hasText: '1' }).count()).toBe(14)
    await page.getByTestId('toggle-shots-map').click()

    // PH difference = 22 → player 1 receives strokes on every hole (2 on SI 1-4).
    // All-par golf → player 1 wins every hole net → closed out 10&8 after hole 10.
    for (let hole = 1; hole <= 10; hole++) {
      await expect(page.getByTestId('hole-title')).toHaveText(`Hole ${hole}`)
      await scoreParForPositions([1, 2])
      const status = page.getByTestId('match-status')
      if (hole < 10) {
        await expect(status).toContainText(`${hole} UP`, { timeout: 10000 })
        await expect(status).toContainText(`thru ${hole}`)
        await page.getByTestId('next-hole').click()
      } else {
        await expect(status).toContainText('wins 10&8', { timeout: 10000 })
      }
    }

    // Hole 1 shows WON for player 1
    await page.getByTestId('prev-hole').click({ clickCount: 9 })
    await expect(page.getByTestId('hole-title')).toHaveText('Hole 1')
    await expect(page.getByTestId('player-row-1').getByText('WON')).toBeVisible()

    // Finish → result view
    await page.getByTestId('finish-round').click()
    await page.getByTestId('confirm-finish').click()
    await expect(page.getByTestId('result-summary')).toContainText('wins 10&8', { timeout: 15000 })

    // History card shows the result
    await page.goto('/casual-rounds')
    const card = page.locator('div').filter({ hasText: COURSE_NAME }).getByText('wins 10&8').first()
    await expect(card).toBeVisible({ timeout: 15000 })
  })

  test('a partially scored round resumes at the first missing hole with saved scores', async () => {
    const create = await apiJson(adminContext, 'post', '/api/casual-rounds', {
      teeId: tee.id,
      format: 'stableford',
      allowance: 100,
      players: [
        { name: 'ignored', handicapIndex: 18 },
        { name: 'Resume Rory', handicapIndex: 18 },
      ],
    })
    expect(create.status).toBe(201)
    const roundId = create.body.round.id
    createdRoundIds.push(roundId)

    // Enter holes 1-3 for both players via the autosave API
    const holes = (gross: number) => [1, 2, 3].map(hole => ({ hole, gross }))
    const save = await apiJson(adminContext, 'put', `/api/casual-rounds/${roundId}/scores`, {
      scores: [
        { position: 1, holes: holes(4) },
        { position: 2, holes: holes(4) },
      ],
    })
    expect(save.status).toBe(200)

    await page.goto(`/casual-rounds/${roundId}`)
    await expect(page.getByTestId('hole-title')).toHaveText('Hole 4', { timeout: 15000 })

    // Saved scores survive the reload: back on hole 1 the gross boxes show 4
    await page.getByTestId('prev-hole').click({ clickCount: 3 })
    await expect(page.getByTestId('gross-1')).toHaveText('4')
    await expect(page.getByTestId('gross-2')).toHaveText('4')
  })

  test('concurrent autosaves do not clobber each other (lost-update guard)', async () => {
    const create = await apiJson(adminContext, 'post', '/api/casual-rounds', {
      teeId: tee.id,
      format: 'stableford',
      allowance: 100,
      players: [
        { name: 'ignored', handicapIndex: 10 },
        { name: 'Race Rory', handicapIndex: 10 },
        { name: 'Race Shane', handicapIndex: 10 },
      ],
    })
    expect(create.status).toBe(201)
    const roundId = create.body.round.id
    createdRoundIds.push(roundId)

    // Fire one PUT per player SIMULTANEOUSLY, each carrying all 18 holes.
    // Without row locking, whichever request read the blob last would wipe
    // the other players' scores (this is the bug found in real use).
    const allHoles = Array.from({ length: 18 }, (_, i) => ({ hole: i + 1, gross: 4 }))
    const results = await Promise.all([1, 2, 3].map(position =>
      apiJson(adminContext, 'put', `/api/casual-rounds/${roundId}/scores`, {
        scores: [{ position, holes: allHoles }],
      })
    ))
    results.forEach(r => expect(r.status).toBe(200))

    // Every player must still have every hole - and completion must succeed
    const after = await apiJson(adminContext, 'get', `/api/casual-rounds/${roundId}`)
    for (const player of after.body.round.players) {
      const entered = player.grossScores.filter((s: number | null) => s !== null).length
      expect(entered, `${player.name} lost scores to a concurrent save`).toBe(18)
    }
    const done = await apiJson(adminContext, 'patch', `/api/casual-rounds/${roundId}`, { action: 'complete' })
    expect(done.status).toBe(200)
  })

  test('fourball wizard: team assignment, 90% handicaps and strokes preview', async () => {
    await startWizard('fourball')

    // Exactly 4 rows, no add button
    await expect(page.locator('#player-hi-3')).toBeVisible({ timeout: 15000 })
    await expect(page.getByRole('button', { name: /Add a player|Add another player/ })).toHaveCount(0)

    // HI 20 at CR 72 / slope 125: raw 22.12 → 90% = 19.91 → PH 20
    await page.locator('#player-hi-0').fill('20')
    await expect(page.getByText('Playing handicap 20')).toBeVisible()

    await page.locator('#player-name-1').fill('Joe Partner')
    await page.locator('#player-hi-1').fill('0')
    await page.locator('#player-name-2').fill('Bob Opp')
    await page.locator('#player-hi-2').fill('0')
    await page.locator('#player-name-3').fill('Pat Opp')
    await page.locator('#player-hi-3').fill('0')

    // Strokes preview: lowest plays off scratch, I get +20
    await expect(page.getByTestId('strokes-preview')).toContainText('plays off scratch')
    await expect(page.getByTestId('strokes-preview')).toContainText('+20')

    // Unbalance the teams (3v1) → Start blocked with a message
    await page.getByTestId('team-toggle-1-2').click()
    await expect(page.getByTestId('teams-unbalanced')).toContainText('Teams must be 2 v 2')
    await expect(page.getByRole('button', { name: 'Start Round' })).toBeDisabled()
    await page.getByTestId('team-toggle-1-1').click()
    await expect(page.getByTestId('teams-unbalanced')).toHaveCount(0)

    await page.getByRole('button', { name: 'Start Round' }).click()
    await page.waitForURL(/\/casual-rounds\/[a-z0-9]+/, { timeout: 20000 })
    createdRoundIds.push(page.url().split('/').pop()!)

    // Scoring screen: two team cards with the four players grouped
    await expect(page.getByTestId('hole-title')).toHaveText('Hole 1', { timeout: 15000 })
    await expect(page.getByText('Team 1', { exact: true })).toBeVisible()
    await expect(page.getByText('Team 2', { exact: true })).toBeVisible()

    // Hole 1 = SI 1: my 20 strokes give +2 here; scratch players get no chip
    await expect(page.getByTestId('shots-chip-1')).toHaveText('+2 shots')
    await expect(page.getByTestId('shots-chip-2')).toHaveCount(0)

    // The workings panel spells out the whole chain
    await page.getByTestId('toggle-handicap-workings').click()
    const workings = page.getByTestId('handicap-workings')
    await expect(workings).toBeVisible()
    await expect(workings).toContainText('scratch')
    await expect(workings).toContainText('90%')
    await page.getByTestId('toggle-handicap-workings').click()

    // Play holes 1-10 all-par: my net wins every hole → Team 1 closes out 10&8
    for (let hole = 1; hole <= 10; hole++) {
      await expect(page.getByTestId('hole-title')).toHaveText(`Hole ${hole}`)
      await scoreParForPositions([1, 2, 3, 4])
      const status = page.getByTestId('match-status')
      if (hole < 10) {
        await expect(status).toContainText(`${hole} UP`, { timeout: 10000 })
        // My ball counts for Team 1 once the hole is decided
        await expect(page.getByTestId('counting-1')).toBeVisible()
        await expect(page.getByTestId('team-hole-badge-1')).toContainText('WON')
        await page.getByTestId('next-hole').click()
      } else {
        await expect(status).toContainText('win 10&8', { timeout: 10000 })
      }
    }

    // Finish → result view with team scorecard + workings recap
    await page.getByTestId('finish-round').click()
    await page.getByTestId('confirm-finish').click()
    await expect(page.getByTestId('result-summary')).toContainText('win 10&8', { timeout: 15000 })
    await expect(page.getByText('Team 1 net').first()).toBeVisible()
    await expect(page.getByTestId('toggle-handicap-workings')).toBeVisible()

    // History card shows the pairings
    await page.goto('/casual-rounds')
    await expect(page.getByText(/Joe Partner|IGSS & Joe/).first()).toBeVisible({ timeout: 15000 })
  })

  test('fourball stableford through the BROWSER: wizard toggle, team points bar, counting highlight, result standings', async () => {
    await startWizard('fourball', { fourballMode: 'stableford' })

    // 85%: HI 20 at CR 72 / slope 125: raw 22.12 → ×0.85 = 18.80 → PH 19
    await page.locator('#player-hi-0').fill('20')
    await expect(page.getByText('Playing handicap 19')).toBeVisible({ timeout: 15000 })
    await page.locator('#player-name-1').fill('Joe Sb')
    await page.locator('#player-hi-1').fill('0')
    await page.locator('#player-name-2').fill('Bob Sb')
    await page.locator('#player-hi-2').fill('0')
    await page.locator('#player-name-3').fill('Pat Sb')
    await page.locator('#player-hi-3').fill('0')
    // No strokes preview in stableford mode (no reduction to lowest)
    await expect(page.getByTestId('strokes-preview')).toHaveCount(0)

    const created = page.waitForResponse(response =>
      response.request().method() === 'POST' && new URL(response.url()).pathname === '/api/casual-rounds'
    )
    await page.getByRole('button', { name: 'Start Round' }).click()
    const response = await created
    expect(response.status()).toBe(201)
    const roundId = (await response.json()).round.id
    createdRoundIds.push(roundId)
    await expect(page).toHaveURL(`/casual-rounds/${roundId}`, { timeout: 20000 })

    // Hole 1 (par 4, SI 1): my PH 19 gives 2 strokes → gross 4 = 4 pts; partners 2 pts
    await expect(page.getByTestId('hole-title')).toHaveText('Hole 1', { timeout: 15000 })
    await scoreParForPositions([1, 2, 3, 4])

    // My ball counts for Team 1 (4 pts beats Joe's 2) and both team cards show points
    await expect(page.getByTestId('counting-1')).toBeVisible({ timeout: 10000 })
    await expect(page.getByTestId('team-hole-badge-1')).toContainText('4 pts this hole')
    await expect(page.getByTestId('team-hole-badge-2')).toContainText('2 pts this hole')

    // Sticky bar shows the two team totals with compact initials labels
    // (IGSS Administrator & Joe Sb → IA & JS; Bob Sb & Pat Sb → BS & PS)
    const totals = page.getByTestId('team-totals')
    await expect(totals).toContainText('IA & JS')
    await expect(totals).toContainText('4 pts')
    await expect(totals).toContainText('BS & PS')
    await expect(totals).toContainText('2 pts')

    // Finish blocked until every hole is in; wait for hole 1's autosave to
    // flush before filling 2-18 via the API (reload would discard a pending save)
    await expect(page.getByTestId('finish-round')).toBeDisabled()
    await expect(page.getByTestId('save-state')).toContainText('Saved', { timeout: 10000 })
    const rest = Array.from({ length: 17 }, (_, i) => ({ hole: i + 2, gross: 4 }))
    const fill = await apiJson(adminContext, 'put', `/api/casual-rounds/${roundId}/scores`, {
      scores: [1, 2, 3, 4].map(position => ({ position, holes: rest })),
    })
    expect(fill.status).toBe(200)
    await page.reload()
    await expect(page.getByTestId('finish-round')).toBeEnabled({ timeout: 15000 })

    await page.getByTestId('finish-round').click()
    await page.getByTestId('confirm-finish').click()

    // Result view: team result, team standings card with individual points, workings recap
    await expect(page.getByTestId('result-summary')).toContainText(/IGSS & Joe win · \d+ pts/, { timeout: 15000 })
    await expect(page.getByTestId('team-standing-1')).toBeVisible()
    await expect(page.getByTestId('team-standing-2')).toBeVisible()
    await expect(page.getByText(/own pts/).first()).toBeVisible()
    await expect(page.getByText('Team 1 pts').first()).toBeVisible()
    await expect(page.getByTestId('toggle-handicap-workings')).toBeVisible()
  })

  test('fourball stableford via API: 85% handicaps, team better-ball points, counting balls', async () => {
    const create = await apiJson(adminContext, 'post', '/api/casual-rounds', {
      teeId: tee.id,
      format: 'fourball_stableford',
      players: [
        { name: 'ignored', handicapIndex: 20, team: 1 }, // 85%: raw 22.12 → 18.80 → PH 19
        { name: 'Joe', handicapIndex: 0, team: 1 },
        { name: 'Bob', handicapIndex: 0, team: 2 },
        { name: 'Pat', handicapIndex: 0, team: 2 },
      ],
    })
    expect(create.status).toBe(201)
    const round = create.body.round
    createdRoundIds.push(round.id)
    expect(round.allowance).toBe(85)
    expect(round.players[0].playingHandicap).toBe(19)
    expect(round.players[0].courseHandicap).toBe(22)

    // Flat gross 4s on the helper tee (mixed pars 3/4/5): my PH 19 gives
    // 1 stroke everywhere + 2 on SI 1 → per-hole points 4/3/2 by par = 54 total,
    // and my ball always beats or ties the scratch partner's, so team = 54
    const allHoles = Array.from({ length: 18 }, (_, i) => ({ hole: i + 1, gross: 4 }))
    const save = await apiJson(adminContext, 'put', `/api/casual-rounds/${round.id}/scores`, {
      scores: [1, 2, 3, 4].map(position => ({ position, holes: allHoles })),
    })
    expect(save.status).toBe(200)
    const teams = save.body.derived.teamStandings
    expect(teams).toHaveLength(2)
    const team1 = teams.find((t: { team: number }) => t.team === 1)
    expect(team1.totalPoints).toBe(54)
    expect(team1.countingPositions[0]).toEqual([1])
    // Individual standings also returned for transparency
    expect(save.body.derived.standings).toHaveLength(4)

    const done = await apiJson(adminContext, 'patch', `/api/casual-rounds/${round.id}`, { action: 'complete' })
    expect(done.status).toBe(200)
    expect(done.body.round.resultSummary).toContain('win · 54 pts')
  })

  test('changing your handicap on the profile immediately updates the wizard prefill', async () => {
    // The JWT session only refreshes every 5 minutes, so the wizard must read
    // the handicap fresh from the server, not from the session
    const before = await apiJson(adminContext, 'get', '/api/profile')
    expect(before.status).toBe(200)
    const original = before.body.user.handicap

    const changed = await apiJson(adminContext, 'put', '/api/profile', {
      email: before.body.user.email,
      phone: before.body.user.phone || undefined,
      homeGolfClub: before.body.user.homeGolfClub || undefined,
      handicap: 7.4,
    })
    expect(changed.status).toBe(200)

    try {
      await startWizard('stableford')
      await expect(page.locator('#player-hi-0')).toHaveValue('7.4', { timeout: 15000 })
    } finally {
      // Restore the original handicap regardless of the assertion outcome
      await apiJson(adminContext, 'put', '/api/profile', {
        email: before.body.user.email,
        phone: before.body.user.phone || undefined,
        homeGolfClub: before.body.user.homeGolfClub || undefined,
        handicap: original,
      })
    }
  })

  test('fourball validation: wrong player count and unbalanced teams are rejected', async () => {
    const three = await apiJson(adminContext, 'post', '/api/casual-rounds', {
      teeId: tee.id,
      format: 'fourball_matchplay',
      players: [
        { name: 'A', handicapIndex: 5, team: 1 },
        { name: 'B', handicapIndex: 10, team: 1 },
        { name: 'C', handicapIndex: 12, team: 2 },
      ],
    })
    expect(three.status).toBe(400)

    const unbalanced = await apiJson(adminContext, 'post', '/api/casual-rounds', {
      teeId: tee.id,
      format: 'fourball_matchplay',
      players: [
        { name: 'A', handicapIndex: 5, team: 1 },
        { name: 'B', handicapIndex: 10, team: 1 },
        { name: 'C', handicapIndex: 12, team: 1 },
        { name: 'D', handicapIndex: 8, team: 2 },
      ],
    })
    expect(unbalanced.status).toBe(400)
  })

  test('wizard creates a Strokeplay round at 85%, applied before rounding', async () => {
    await startWizard('strokeplay', { allowance: 85 })

    // HI 20 → raw CH 22.12 → ×0.85 = 18.80 → PH 19
    await page.locator('#player-hi-0').fill('20')
    await expect(page.getByText('Playing handicap 19')).toBeVisible({ timeout: 10000 })

    // HI 5 → 5.53 → 4.70 → PH 5
    await page.getByRole('button', { name: /Add a player/ }).click()
    await page.locator('#player-name-1').fill('Bravo Medal')
    await page.locator('#player-hi-1').fill('5')
    await expect(page.getByText('Playing handicap 5')).toBeVisible()

    await page.getByRole('button', { name: 'Start Round' }).click()
    await page.waitForURL(/\/casual-rounds\/[a-z0-9]+/, { timeout: 20000 })
    const roundId = page.url().split('/').pop()!
    createdRoundIds.push(roundId)

    // Stored as a strokeplay round at 85%
    const round = await apiJson(adminContext, 'get', `/api/casual-rounds/${roundId}`)
    expect(round.body.round.format).toBe('strokeplay')
    expect(round.body.round.allowance).toBe(85)

    // Hole 1 (par 4, SI 1): PH 19 gets 2 shots → net 2; PH 5 gets 1 → net 3
    await expect(page.getByTestId('hole-title')).toHaveText('Hole 1', { timeout: 15000 })
    await scoreParForPositions([1, 2])
    const totals = page.getByTestId('strokeplay-totals')
    await expect(totals).toContainText('net 2', { timeout: 10000 })
    await expect(totals).toContainText('net 3')
    // No Stableford points chip on a multi-player medal round
    await expect(page.getByTestId('stableford-totals')).toHaveCount(0)
  })

  test('a solo round needs no opponent and shows points AND gross/net', async () => {
    await startWizard('strokeplay')

    // One row is enough - no "add an opponent" gate
    await page.locator('#player-hi-0').fill('20') // PH 22 at 100%
    await expect(page.getByText('Playing on your own? Just tap Start Round.')).toBeVisible()
    const startButton = page.getByRole('button', { name: 'Start Round' })
    await expect(startButton).toBeEnabled()
    await startButton.click()

    await page.waitForURL(/\/casual-rounds\/[a-z0-9]+/, { timeout: 20000 })
    const roundId = page.url().split('/').pop()!
    createdRoundIds.push(roundId)

    // Hole 1 (par 4, SI 1): PH 22 → 2 shots → net 2 AND 4 points, both shown
    await expect(page.getByTestId('hole-title')).toHaveText('Hole 1', { timeout: 15000 })
    await scoreParForPositions([1])
    const solo = page.getByTestId('solo-totals')
    await expect(solo).toContainText('net 2', { timeout: 10000 })
    await expect(solo).toContainText('4 pts')
    await expect(solo).toContainText('(4)') // gross so far
  })

  test('strokeplay pickup: tapping the blob button in the UI caps the hole at net double bogey', async () => {
    // Drives the actual pickup BUTTON rather than seeding gross 0 via the API,
    // so the button, the per-hole CAP chip, the toggle-off and the ringed
    // scorecard cell are all exercised in the browser.
    const create = await apiJson(adminContext, 'post', '/api/casual-rounds', {
      teeId: tee.id,
      format: 'strokeplay',
      allowance: 100,
      players: [{ name: 'Blob Clicker', handicapIndex: 20 }], // PH 22
    })
    expect(create.status).toBe(201)
    const roundId = create.body.round.id
    createdRoundIds.push(roundId)

    await page.goto(`/casual-rounds/${roundId}`)
    await expect(page.getByTestId('hole-title')).toHaveText('Hole 1', { timeout: 20000 })

    // Hole 1 is par 4 / SI 1; PH 22 gives 2 shots there
    await expect(page.getByTestId('shots-chip-1')).toHaveText('+2 shots')

    await page.screenshot({ path: 'test-results/pickup-1-before.png' })

    // Tap the pickup (blob) button — no score entered first
    await page.getByTestId('pickup-1').click()
    await page.screenshot({ path: 'test-results/pickup-2-after-tap.png' })

    // The score box shows the blob dash, and the chip shows the capped net + CAP.
    // Cap = par 4 + 2 + 2 shots = 8, so net = 8 - 2 = 6.
    await expect(page.getByTestId('gross-1')).toHaveText('–')
    const chip = page.getByTestId('hole-chip-1')
    await expect(chip).toContainText('net 6')
    await expect(chip).toContainText('CAP')
    // Solo, so the points half of the chip shows the 0 a blob earns
    await expect(chip).toContainText('0 pts')

    // Running totals pick the capped hole up straight away
    await expect(page.getByTestId('solo-totals')).toContainText('net 6 (8)')
    await expect(page.getByTestId('solo-totals')).toContainText('1 capped')

    // Tapping it again clears the hole (the button toggles)
    await page.getByTestId('pickup-1').click()
    await expect(page.getByTestId('gross-1')).toHaveText('·')
    await expect(page.getByTestId('solo-totals')).not.toContainText('capped')
    await page.screenshot({ path: 'test-results/pickup-3-toggled-off.png' })

    // Put the blob back, then par the remaining 17 holes via the API and finish
    await page.getByTestId('pickup-1').click()
    await expect(page.getByTestId('gross-1')).toHaveText('–')
    await expect(page.getByTestId('save-state')).toContainText('Saved', { timeout: 15000 })

    const holes = create.body.round.holes as { hole: number; par: number }[]
    await apiJson(adminContext, 'put', `/api/casual-rounds/${roundId}/scores`, {
      scores: [{ position: 1, holes: holes.filter(h => h.hole > 1).map(h => ({ hole: h.hole, gross: h.par })) }],
    })

    await page.reload()
    // gross 71 - 4 + 8 = 75, net 75 - 22 = 53
    await expect(page.getByTestId('solo-totals')).toContainText('net 53 (75)', { timeout: 20000 })
    await page.getByTestId('finish-round').click()
    await page.getByTestId('confirm-finish').click()
    await expect(page.getByTestId('result-summary')).toBeVisible({ timeout: 20000 })

    // The scorecard cell prints the 8 it was capped at, ringed as capped
    const cell = page.getByTestId('card-cell-1-1')
    await expect(cell).toHaveText('8')
    await expect(cell).toHaveAttribute('data-capped', 'true')
    await expect(cell).toHaveClass(/ring-amber-400/)
    // A hole that was actually played carries no cap marker
    await expect(page.getByTestId('card-cell-1-2')).not.toHaveAttribute('data-capped', 'true')
    await page.screenshot({ path: 'test-results/pickup-4-result-card.png', fullPage: true })
  })

  test('strokeplay pickup scores net double bogey and is flagged on the card', async () => {
    // Solo medal round, all pars except a pickup on hole 1 (par 4, SI 1).
    // PH 22 gives 2 shots there, so the cap is 4 + 2 + 2 = 8, net 6.
    // NB the helper's 18 hole pars sum to 71 (the tee's par field says 72),
    // so an all-pars card with one capped hole is gross 71 - 4 + 8 = 75.
    const create = await apiJson(adminContext, 'post', '/api/casual-rounds', {
      teeId: tee.id,
      format: 'strokeplay',
      allowance: 100,
      players: [{ name: 'Blob Tester', handicapIndex: 20 }],
    })
    expect(create.status).toBe(201)
    const roundId = create.body.round.id
    createdRoundIds.push(roundId)

    const holes = create.body.round.holes as { hole: number; par: number }[]
    await apiJson(adminContext, 'put', `/api/casual-rounds/${roundId}/scores`, {
      scores: [{
        position: 1,
        holes: holes.map(h => ({ hole: h.hole, gross: h.hole === 1 ? 0 : h.par })),
      }],
    })

    await page.goto(`/casual-rounds/${roundId}`)
    await expect(page.getByTestId('solo-totals')).toContainText('1 capped', { timeout: 20000 })
    // Gross 71 - 4 + 8 = 75; net 75 - 22 = 53
    await expect(page.getByTestId('solo-totals')).toContainText('net 53 (75)')

    // Finish: a pickup does NOT block completion in medal play
    await page.getByTestId('finish-round').click()
    await page.getByTestId('confirm-finish').click()
    await expect(page.getByTestId('result-summary')).toBeVisible({ timeout: 20000 })
    await expect(page.getByTestId('result-summary')).toContainText('net 53 (gross 75)')

    // The capped hole prints its 8 (not a dash) and the legend explains why
    await expect(page.getByTestId('strokeplay-standings')).toContainText('1 capped')
    await expect(page.getByText(/capped at net double bogey/)).toBeVisible()
    // Both tables render for a solo round
    await expect(page.getByTestId('stableford-standings')).toBeVisible()
  })

  /**
   * Real card, real numbers: Bearsden GC (9 holes, par 35), White tee
   * CR 34.7 / slope 122, played 13/07/26 off the 95% allowance.
   *
   *   D Burke    HI 40   -> half 20 x (122/113) - 0.3 = 21.29 -> 100%: 21, 95%: 20
   *   D McIlroy  HI 17.6 -> half 8.8 x (122/113) - 0.3 =  9.20 -> 100%:  9, 95%:  9
   *
   * PH 20 over 9 holes = 2 shots a hole + a 3rd on SI 1-2; PH 9 = 1 shot a hole.
   * Hand-checked and cross-checked against the API before this test was written.
   */
  test('Bearsden 9-hole card at 95%: Burke scores 12 points, McIlroy 17', async () => {
    const PARS = [4, 3, 4, 4, 4, 5, 3, 4, 4] // par 35
    const SIS = [2, 8, 1, 7, 5, 3, 9, 6, 4]
    const BURKE = [6, 4, 9, 7, 8, 7, 8, 7, 6] // gross 62
    const MCILROY = [5, 3, 6, 4, 5, 7, 4, 6, 5] // gross 45
    const EXPECTED_BURKE_POINTS = [3, 3, 0, 1, 0, 2, 0, 1, 2] // = 12
    const EXPECTED_MCILROY_POINTS = [2, 3, 1, 3, 2, 1, 2, 1, 2] // = 17

    const bearsden = await createTestCourse(adminContext, { name: `Bearsden E2E ${RUN_ID}` })
    const whiteTee = await apiJson(adminContext, 'post', `/api/admin/courses/${bearsden.id}/tees`, {
      name: 'White',
      colour: 'white',
      gender: 'mens',
      par: 35,
      courseRating: 34.7,
      slopeRating: 122,
      holes: PARS.map((par, i) => ({ hole: i + 1, par, strokeIndex: SIS[i] })),
    })
    expect(whiteTee.status, JSON.stringify(whiteTee.body)).toBe(201)

    const create = await apiJson(adminContext, 'post', '/api/casual-rounds', {
      teeId: whiteTee.body.tee.id,
      format: 'stableford',
      allowance: 95,
      players: [
        // Position 1 is always the signed-in user, so this is Burke's card
        { name: 'David Burke', handicapIndex: 40 },
        { name: 'David McIlroy', handicapIndex: 17.6 },
      ],
    })
    expect(create.status, JSON.stringify(create.body)).toBe(201)
    const roundId = create.body.round.id
    createdRoundIds.push(roundId)

    // 95% applied to the raw 9-hole handicap before rounding
    expect(create.body.round.players[0].playingHandicap).toBe(20)
    expect(create.body.round.players[1].playingHandicap).toBe(9)

    await page.goto(`/casual-rounds/${roundId}`)
    await expect(page.getByTestId('hole-title')).toHaveText('Hole 1', { timeout: 20000 })

    // Enter both cards through the UI: tapping the box sets par, then step to the score
    for (let h = 0; h < 9; h++) {
      await expect(page.getByTestId('hole-title')).toHaveText(`Hole ${h + 1}`)
      for (const [pos, card] of [[1, BURKE], [2, MCILROY]] as const) {
        const box = page.getByTestId(`gross-${pos}`)
        await expect(async () => {
          if ((await box.textContent())?.trim() === '·') await box.click()
          expect((await box.textContent())?.trim()).not.toBe('·')
        }).toPass({ timeout: 10000 })
        const target = card[h]
        let current = Number((await box.textContent())!.trim())
        const stepper = target > current ? `plus-${pos}` : `minus-${pos}`
        while (current !== target) {
          await page.getByTestId(stepper).click()
          current = Number((await box.textContent())!.trim())
        }
        await expect(box).toHaveText(String(target))
      }
      // Per-hole points chips match the hand-computed card
      await expect(page.getByTestId('player-row-1'), `Burke hole ${h + 1}`)
        .toContainText(`${EXPECTED_BURKE_POINTS[h]} pt`)
      await expect(page.getByTestId('player-row-2'), `McIlroy hole ${h + 1}`)
        .toContainText(`${EXPECTED_MCILROY_POINTS[h]} pt`)
      if (h < 8) await page.getByTestId('next-hole').click()
    }

    // Running totals in the sticky bar: 12 and 17
    const totals = page.getByTestId('stableford-totals')
    await expect(totals).toContainText('12 pts', { timeout: 10000 })
    await expect(totals).toContainText('17 pts')

    // Finish and confirm the stored result names McIlroy the winner
    await page.getByTestId('finish-round').click()
    await page.getByTestId('confirm-finish').click()
    await expect(page.getByTestId('result-summary')).toBeVisible({ timeout: 20000 })
    await expect(page.getByTestId('result-summary')).toContainText('17 pts')

    // And the server agrees, hole for hole
    const done = await apiJson(adminContext, 'get', `/api/casual-rounds/${roundId}`)
    const burke = done.body.derived.standings.find((s: { position: number }) => s.position === 1)
    const mcilroy = done.body.derived.standings.find((s: { position: number }) => s.position === 2)
    expect(burke.holePoints).toEqual(EXPECTED_BURKE_POINTS)
    expect(mcilroy.holePoints).toEqual(EXPECTED_MCILROY_POINTS)
    expect(burke.totalPoints).toBe(12)
    expect(mcilroy.totalPoints).toBe(17)
    expect(mcilroy.rank).toBe(1)

    await deleteTestCourse(adminContext, bearsden.id)
  })

  test('a completed round can be reopened for edits', async () => {
    const roundId = completedMatchplayRoundId
    await page.goto(`/casual-rounds/${roundId}`)
    await expect(page.getByTestId('result-summary')).toBeVisible({ timeout: 15000 })

    await page.getByTestId('reopen-round').click()
    await expect(page.getByTestId('match-status')).toContainText('wins 10&8', { timeout: 15000 })
    await expect(page.getByTestId('finish-round')).toBeEnabled()
  })

// ============================================
// UI MATHS MATRIX - every format's handicap chain and points asserted
// on-screen. Expected values hand-computed from WHS formulas for the
// spec tee (CR 72.0, slope 125 -> x1.10619, par 72) and the 9-hole tee
// (CR 35.0, slope 125, par 35, hole 1 = par 4 SI 3).
// Workings row text = name + (team) + HI + rawCH + xAllowance + PH + shots.
// Nested inside the main describe so it shares its course/context setup.
// ============================================

test.describe.serial('UI maths matrix', () => {
  test.setTimeout(180000)
  let nineTee: TestTee

  test.beforeAll(async () => {
    nineTee = await createTestTee(adminContext, course.id, { name: 'Nine', holeCount: 9 })
  })

  interface Scenario {
    label: string
    format: string
    allowance?: number
    teeId?: () => string
    holeCount?: number
    players: { name: string; handicapIndex: number; team?: 1 | 2 }[]
    workings: string[][] // per player: substrings that must appear in their workings row
    chips: Record<number, string | null> // shots chip text on hole 1 (null = no chip)
    rowChecks?: Record<number, string | string[]> // text expected within the player row (points/net)
    teamBadges?: Record<number, string>
    counting?: number[]
    wonRow?: number
  }

  const scenarios: Scenario[] = [
    {
      label: 'stableford 100%',
      format: 'stableford',
      allowance: 100,
      players: [
        { name: 'x', handicapIndex: 20 },
        { name: 'Bravo B', handicapIndex: 5 },
      ],
      workings: [['22.1', '22.1', '22'], ['5.5', '5.5', '6']],
      chips: { 1: '+2 shots', 2: '+1 shot' },
      rowChecks: { 1: '4 pts', 2: '3 pts' },
    },
    {
      label: 'stableford 95%',
      format: 'stableford',
      allowance: 95,
      players: [
        { name: 'x', handicapIndex: 20 },
        { name: 'Bravo B', handicapIndex: 5 },
      ],
      workings: [['22.1', '21.0', '21'], ['5.5', '5.3', '5']],
      chips: { 1: '+2 shots', 2: '+1 shot' },
      rowChecks: { 1: '4 pts', 2: '3 pts' },
    },
    {
      // Hole 1 is par 4 / SI 1. PH 19 = a shot everywhere + a 2nd on SI 1;
      // PH 5 = shots on SI 1-5. Gross 4 -> net 2 and net 3.
      label: 'strokeplay 85%',
      format: 'strokeplay',
      allowance: 85,
      players: [
        { name: 'x', handicapIndex: 20 },
        { name: 'Bravo B', handicapIndex: 5 },
      ],
      workings: [['22.1', '18.8', '19'], ['5.5', '4.7', '5']],
      chips: { 1: '+2 shots', 2: '+1 shot' },
      rowChecks: { 1: 'net 2', 2: 'net 3' },
    },
    {
      // Solo shows BOTH numbers from the one card: PH 22 with 2 shots on
      // hole 1 -> net 2 and 4 points
      label: 'solo strokeplay',
      format: 'strokeplay',
      allowance: 100,
      players: [{ name: 'x', handicapIndex: 20 }],
      workings: [['22.1', '22.1', '22']],
      chips: { 1: '+2 shots' },
      rowChecks: { 1: ['net 2', '4 pts'] },
    },
    {
      label: 'solo stableford',
      format: 'stableford',
      allowance: 100,
      players: [{ name: 'x', handicapIndex: 20 }],
      workings: [['22.1', '22.1', '22']],
      chips: { 1: '+2 shots' },
      rowChecks: { 1: ['net 2', '4 pts'] },
    },
    {
      label: 'singles matchplay',
      format: 'matchplay',
      players: [
        { name: 'x', handicapIndex: 10 },
        { name: 'Bravo B', handicapIndex: 20 },
      ],
      workings: [['11.1', '11.1', '11', 'scratch'], ['22.1', '22.1', '22', '11']],
      chips: { 1: null, 2: '+1 shot' },
      wonRow: 2, // p2's stroke wins hole 1
    },
    {
      label: 'fourball matchplay 90% (R&A handicaps)',
      format: 'fourball_matchplay',
      players: [
        { name: 'x', handicapIndex: 10, team: 1 },
        { name: 'Bravo B', handicapIndex: 28, team: 1 },
        { name: 'Charlie C', handicapIndex: 21, team: 2 },
        { name: 'Delta D', handicapIndex: 40, team: 2 },
      ],
      workings: [
        ['11.1', '10.0', '10', 'scratch'],
        ['31.0', '27.9', '28', '18'],
        ['23.2', '20.9', '21', '11'],
        ['44.2', '39.8', '40', '30'],
      ],
      chips: { 1: null, 2: '+1 shot', 3: '+1 shot', 4: '+2 shots' },
      teamBadges: { 2: 'WON' }, // Delta's 2 strokes: team2 net 2 beats team1 net 3
      counting: [4],
    },
    {
      label: 'fourball stableford 85%',
      format: 'fourball_stableford',
      players: [
        { name: 'x', handicapIndex: 20, team: 1 },
        { name: 'Bravo B', handicapIndex: 0, team: 1 },
        { name: 'Charlie C', handicapIndex: 5, team: 2 },
        { name: 'Delta D', handicapIndex: 30, team: 2 },
      ],
      workings: [
        ['22.1', '18.8', '19'],
        ['0.0', '0.0', '0'],
        ['5.5', '4.7', '5'],
        ['33.2', '28.2', '28'],
      ],
      chips: { 1: '+2 shots', 2: null, 3: '+1 shot', 4: '+2 shots' },
      teamBadges: { 1: '4 pts this hole', 2: '4 pts this hole' },
      counting: [1, 4],
    },
    {
      label: '9-hole stableford (half the index)',
      format: 'stableford',
      allowance: 100,
      teeId: () => nineTee.id,
      holeCount: 9,
      players: [
        { name: 'x', handicapIndex: 20 },
        { name: 'Bravo B', handicapIndex: 8 },
      ],
      workings: [['11.1', '11.1', '11'], ['4.4', '4.4', '4']],
      chips: { 1: '+1 shot', 2: '+1 shot' }, // hole 1 = SI 3: PH 11 -> 1 there; PH 4 -> 1
      rowChecks: { 1: '3 pts', 2: '3 pts' },
    },
  ]

  for (const s of scenarios) {
    test(`UI shows the exact workings, shots and points: ${s.label}`, async () => {
      const create = await apiJson(adminContext, 'post', '/api/casual-rounds', {
        teeId: s.teeId ? s.teeId() : tee.id,
        format: s.format,
        ...(s.allowance ? { allowance: s.allowance } : {}),
        players: s.players,
      })
      expect(create.status, JSON.stringify(create.body)).toBe(201)
      const roundId = create.body.round.id
      createdRoundIds.push(roundId)

      // Score hole 1 (gross 4 for everyone) so points/badges render
      const save = await apiJson(adminContext, 'put', `/api/casual-rounds/${roundId}/scores`, {
        scores: s.players.map((_, i) => ({ position: i + 1, holes: [{ hole: 1, gross: 4 }] })),
      })
      expect(save.status).toBe(200)

      await page.goto(`/casual-rounds/${roundId}`)
      // Hole 1 is pre-scored, so resume lands on hole 2 - step back to hole 1
      await expect(page.getByTestId('hole-title')).toHaveText('Hole 2', { timeout: 20000 })
      await page.getByTestId('prev-hole').click()
      await expect(page.getByTestId('hole-title')).toHaveText('Hole 1')

      // Workings panel: every player's chain
      await page.getByTestId('toggle-handicap-workings').click()
      for (let i = 0; i < s.players.length; i++) {
        const row = page.getByTestId(`workings-row-${i + 1}`)
        for (const value of s.workings[i]) {
          await expect(row, `${s.label} player ${i + 1} workings`).toContainText(value)
        }
      }
      if (s.holeCount === 9) {
        await expect(page.getByTestId('handicap-workings')).toContainText('half the index')
      }
      await page.getByTestId('toggle-handicap-workings').click()

      // Shots chips on hole 1
      for (const [pos, expected] of Object.entries(s.chips)) {
        const chip = page.getByTestId(`shots-chip-${pos}`)
        if (expected === null) {
          await expect(chip, `${s.label} chip ${pos}`).toHaveCount(0)
        } else {
          await expect(chip, `${s.label} chip ${pos}`).toHaveText(expected)
        }
      }

      // Points / match outcomes rendered from the entered hole
      for (const [pos, text] of Object.entries(s.rowChecks ?? {})) {
        for (const part of Array.isArray(text) ? text : [text]) {
          await expect(page.getByTestId(`player-row-${pos}`), `${s.label} points ${pos}`).toContainText(part)
        }
      }
      for (const [team, text] of Object.entries(s.teamBadges ?? {})) {
        await expect(page.getByTestId(`team-hole-badge-${team}`), `${s.label} team ${team}`).toContainText(text)
      }
      for (const pos of s.counting ?? []) {
        await expect(page.getByTestId(`counting-${pos}`), `${s.label} counting ${pos}`).toBeVisible()
      }
      if (s.wonRow) {
        await expect(page.getByTestId(`player-row-${s.wonRow}`).getByText('WON')).toBeVisible()
      }
      if (s.holeCount === 9) {
        // 9-hole round renders a 9-dot hole strip and no hole 10
        await expect(page.getByRole('button', { name: '9', exact: true })).toBeVisible()
        await expect(page.getByRole('button', { name: '10', exact: true })).toHaveCount(0)
      }
    })
  }
})
})
