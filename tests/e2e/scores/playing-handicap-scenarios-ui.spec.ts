/**
 * Playing Handicap — Additional UI Scenarios
 *
 * Companion to playing-handicap-recalc-ui.spec.ts. These tests cover the
 * cut-scoping edge cases (this-outing vs other-outing vs unscoped cuts) and
 * submission-freeze behaviour via the browser UI.
 *
 * Why these matter: a NULL-handling bug in the cut-filter SQL caused unscoped
 * cuts (outingId IS NULL) to be silently dropped. These scenarios pin down each
 * scoping rule so the fix doesn't regress and accidentally swing the other way.
 *
 * Run: npx playwright test scores/playing-handicap-scenarios-ui.spec.ts
 */

import { test, expect, BrowserContext, Page } from '@playwright/test'
import path from 'path'
import { fileURLToPath } from 'url'
import {
  createTestOuting,
  createTestCourse,
  createTestMember,
  setupOutingCourse,
  deleteTestOuting,
  deleteTestCourse,
  deleteTestMember,
  uniqueName,
  TestOuting,
  TestCourse,
  TestMember,
} from '../helpers/api'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const authDir = path.join(__dirname, '../../.auth')

const MEMBER_EMAIL = process.env.E2E_MEMBER_EMAIL || 'testmember1@test.com'

// Par-72 hole template
const PAR_72_HOLES = [
  { hole: 1, par: 4, strokeIndex: 7, yards: 380 },
  { hole: 2, par: 5, strokeIndex: 11, yards: 510 },
  { hole: 3, par: 3, strokeIndex: 17, yards: 165 },
  { hole: 4, par: 4, strokeIndex: 3, yards: 420 },
  { hole: 5, par: 4, strokeIndex: 13, yards: 395 },
  { hole: 6, par: 5, strokeIndex: 1, yards: 525 },
  { hole: 7, par: 3, strokeIndex: 15, yards: 175 },
  { hole: 8, par: 4, strokeIndex: 5, yards: 405 },
  { hole: 9, par: 4, strokeIndex: 9, yards: 410 },
  { hole: 10, par: 4, strokeIndex: 4, yards: 405 },
  { hole: 11, par: 3, strokeIndex: 18, yards: 150 },
  { hole: 12, par: 5, strokeIndex: 10, yards: 535 },
  { hole: 13, par: 4, strokeIndex: 14, yards: 370 },
  { hole: 14, par: 4, strokeIndex: 2, yards: 430 },
  { hole: 15, par: 3, strokeIndex: 16, yards: 180 },
  { hole: 16, par: 4, strokeIndex: 8, yards: 400 },
  { hole: 17, par: 5, strokeIndex: 12, yards: 535 },
  { hole: 18, par: 4, strokeIndex: 6, yards: 400 },
]

function expectedPH(hi: number, slope: number, cr: number, par: number): number {
  return Math.round(hi * (slope / 113) + (cr - par))
}

async function readAdminCardPH(page: Page, playerName: string): Promise<number | null> {
  const slug = playerName.replace(/\s+/g, '-').toLowerCase()
  const card = page.locator(`[data-testid="player-score-card-${slug}"]`)
  await card.waitFor({ state: 'visible', timeout: 10000 })
  const raw = await card.getAttribute('data-score-ph')
  if (raw === null || raw === '') return null
  return parseInt(raw, 10)
}

async function readMemberPH(page: Page): Promise<number> {
  const el = page.getByTestId('member-playing-handicap')
  await el.waitFor({ state: 'visible', timeout: 10000 })
  const text = await el.textContent()
  const match = (text || '').match(/-?\d+/)
  if (!match) throw new Error(`Could not parse PH: "${text}"`)
  return parseInt(match[0], 10)
}

async function openAdminScoresTab(page: Page, outingId: string) {
  await page.goto(`/admin/bookings/${outingId}`)
  await page.waitForLoadState('networkidle')
  await page.locator('[data-testid="scores-tab"]').click()
}

test.describe('Playing handicap — cut scoping + submission freeze (UI)', () => {
  test.describe.configure({ mode: 'serial' })
  test.setTimeout(180000)

  let adminContext: BrowserContext
  let memberContext: BrowserContext
  let adminPage: Page
  let memberPage: Page

  let testCourse: TestCourse | null = null
  let thisOuting: TestOuting | null = null
  let otherOuting: TestOuting | null = null
  let teeId: string

  let loggedInMemberId: string
  let loggedInMemberName: string
  let loggedInMemberHandicap: number

  // Two extra members so we can test multi-member behavior and scope different cuts
  const EXTRA_MEMBERS: { handicap: number; label: string }[] = [
    { handicap: 14, label: 'A' },
    { handicap: 20, label: 'B' },
  ]
  let extra: TestMember[] = []

  const SLOPE = 113
  const CR = 72.0
  const PAR = 72

  test.beforeAll(async ({ browser }) => {
    test.setTimeout(120000)
    adminContext = await browser.newContext({ storageState: path.join(authDir, 'admin.json') })
    memberContext = await browser.newContext({ storageState: path.join(authDir, 'member.json') })
    const api = adminContext.request

    // Find logged-in member
    const membersRes = await api.get('/api/admin/members')
    const members = await membersRes.json()
    const me = members.find((m: any) => m.email === MEMBER_EMAIL)
    if (!me) throw new Error(`Test member ${MEMBER_EMAIL} not found`)
    loggedInMemberId = me.id
    loggedInMemberName = me.name
    loggedInMemberHandicap = me.handicap

    // Clear active cuts
    const cutsRes = await api.get(`/api/admin/members/${loggedInMemberId}/handicap-cuts`)
    const cutsData = await cutsRes.json()
    for (const cut of (cutsData.activeCuts || [])) {
      await api.delete(`/api/admin/members/${loggedInMemberId}/handicap-cuts?cutId=${cut.id}`)
    }

    // Create extra members
    for (const m of EXTRA_MEMBERS) {
      extra.push(
        await createTestMember(adminContext, {
          name: uniqueName(`PHR-Scope ${m.label}`),
          handicap: m.handicap,
        })
      )
    }

    // Course + neutral tee
    testCourse = await createTestCourse(adminContext, {
      name: uniqueName('PHR-Scope Course'),
      location: 'Test Location'
    })
    const teeRes = await api.post(`/api/admin/courses/${testCourse.id}/tees`, {
      data: {
        name: 'White',
        colour: 'white',
        gender: 'mens',
        par: PAR,
        courseRating: CR,
        slopeRating: SLOPE,
        holes: PAR_72_HOLES,
      }
    })
    teeId = (await teeRes.json()).tee.id

    // "This" outing — the one we're playing
    thisOuting = await createTestOuting(adminContext, {
      name: uniqueName('PHR-Scope This'),
      eventType: 'golf_outing',
      date: new Date(),
      status: 'open',
      allowMemberScoreEntry: true,
    })
    await setupOutingCourse(adminContext, thisOuting.id, teeId)

    // "Other" outing — used as a cut-link target. Date in the past so it's a separate event.
    const past = new Date()
    past.setDate(past.getDate() - 30)
    otherOuting = await createTestOuting(adminContext, {
      name: uniqueName('PHR-Scope Other'),
      eventType: 'golf_outing',
      date: past,
      status: 'open',
    })

    // Book everyone in "this" outing
    const allMembers = [{ id: loggedInMemberId }, ...extra.map(m => ({ id: m.id }))]
    for (const m of allMembers) {
      await api.post('/api/admin/bookings/create-for-member', {
        data: {
          userId: m.id,
          outingId: thisOuting.id,
          guests: [],
          totalCost: 0,
          paymentStatus: 'paid',
        }
      })
    }

    // Logged-in member confirms via own session — creates score record
    await memberContext.request.post(`/api/outings/${thisOuting.id}/scorecard`, {
      data: { confirmed: true }
    })

    // Create empty score records for extras
    for (const m of extra) {
      const hi = EXTRA_MEMBERS[extra.indexOf(m)].handicap
      await api.post(`/api/admin/outings/${thisOuting.id}/scorecard`, {
        data: {
          playerId: m.id,
          playerName: m.name,
          playingHandicap: expectedPH(hi, SLOPE, CR, PAR),
          holes: Array.from({ length: 18 }, (_, i) => ({ holeNumber: i + 1, grossScore: null }))
        }
      })
    }

    adminPage = await adminContext.newPage()
    memberPage = await memberContext.newPage()
  })

  test.afterAll(async () => {
    const api = adminContext.request
    // Clean up any cuts we added
    for (const m of [{ id: loggedInMemberId }, ...extra]) {
      try {
        const r = await api.get(`/api/admin/members/${m.id}/handicap-cuts`)
        const d = await r.json()
        for (const c of (d.activeCuts || [])) {
          await api.delete(`/api/admin/members/${m.id}/handicap-cuts?cutId=${c.id}`)
        }
      } catch {}
    }
    if (thisOuting) {
      try {
        await api.put(`/api/admin/outings/${thisOuting.id}`, { data: { scoresFinalized: false } }).catch(() => {})
        await deleteTestOuting(adminContext, thisOuting.id)
      } catch {}
    }
    if (otherOuting) await deleteTestOuting(adminContext, otherOuting.id)
    if (testCourse) await deleteTestCourse(adminContext, testCourse.id)
    for (const m of extra) await deleteTestMember(adminContext, m.id)
    if (adminPage) await adminPage.close()
    if (memberPage) await memberPage.close()
    await adminContext.close()
    await memberContext.close()
  })

  test('cut linked to a DIFFERENT outing reduces this outing\'s PH', async () => {
    const api = adminContext.request
    const member = extra[0]  // handicap 14
    const hi = EXTRA_MEMBERS[0].handicap

    // Apply a 2-shot cut linked to OTHER outing (not this one)
    const cutRes = await api.post(`/api/admin/members/${member.id}/handicap-cuts`, {
      data: {
        reason: 'Cut linked to other outing',
        amount: 2,
        outingId: otherOuting!.id,
        expiresAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
      }
    })
    expect(cutRes.ok()).toBeTruthy()

    // Both admin and member views should reflect HI − 2 for this outing
    await openAdminScoresTab(adminPage, thisOuting!.id)
    expect(await readAdminCardPH(adminPage, member.name)).toBe(expectedPH(hi - 2, SLOPE, CR, PAR))

    // Cleanup
    const list = await (await api.get(`/api/admin/members/${member.id}/handicap-cuts`)).json()
    for (const c of (list.activeCuts || [])) {
      await api.delete(`/api/admin/members/${member.id}/handicap-cuts?cutId=${c.id}`)
    }
  })

  test('cut linked to THIS outing does NOT reduce this outing\'s PH', async () => {
    const api = adminContext.request
    const member = extra[0]  // handicap 14
    const hi = EXTRA_MEMBERS[0].handicap

    // Apply a 2-shot cut linked to THIS outing — should apply to FUTURE outings only
    const cutRes = await api.post(`/api/admin/members/${member.id}/handicap-cuts`, {
      data: {
        reason: 'Cut earned at this outing',
        amount: 2,
        outingId: thisOuting!.id,
        expiresAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
      }
    })
    expect(cutRes.ok()).toBeTruthy()

    // Admin scores tab should show un-cut PH (cut doesn't apply to its own outing)
    await openAdminScoresTab(adminPage, thisOuting!.id)
    expect(await readAdminCardPH(adminPage, member.name)).toBe(expectedPH(hi, SLOPE, CR, PAR))

    // Cleanup
    const list = await (await api.get(`/api/admin/members/${member.id}/handicap-cuts`)).json()
    for (const c of (list.activeCuts || [])) {
      await api.delete(`/api/admin/members/${member.id}/handicap-cuts?cutId=${c.id}`)
    }
  })

  test('mixed cuts (unscoped + other-outing) sum additively; this-outing cut excluded', async () => {
    const api = adminContext.request
    const member = extra[1]  // handicap 20
    const hi = EXTRA_MEMBERS[1].handicap

    // 1 unscoped (null outingId)
    await api.post(`/api/admin/members/${member.id}/handicap-cuts`, {
      data: {
        reason: 'Unscoped cut',
        amount: 1,
        expiresAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
      }
    })
    // 2 linked to OTHER outing
    await api.post(`/api/admin/members/${member.id}/handicap-cuts`, {
      data: {
        reason: 'Other outing cut',
        amount: 2,
        outingId: otherOuting!.id,
        expiresAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
      }
    })
    // 1 linked to THIS outing — should NOT apply here
    await api.post(`/api/admin/members/${member.id}/handicap-cuts`, {
      data: {
        reason: 'This outing cut',
        amount: 1,
        outingId: thisOuting!.id,
        expiresAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
      }
    })

    // Effective for this outing: HI − (1 + 2) = HI − 3
    await openAdminScoresTab(adminPage, thisOuting!.id)
    expect(await readAdminCardPH(adminPage, member.name)).toBe(expectedPH(hi - 3, SLOPE, CR, PAR))

    // Cleanup
    const list = await (await api.get(`/api/admin/members/${member.id}/handicap-cuts`)).json()
    for (const c of (list.activeCuts || [])) {
      await api.delete(`/api/admin/members/${member.id}/handicap-cuts?cutId=${c.id}`)
    }
  })

  test('expired cuts are ignored', async () => {
    const api = adminContext.request
    const member = extra[0]
    const hi = EXTRA_MEMBERS[0].handicap

    // Apply a cut that already expired
    const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().split('T')[0]
    await api.post(`/api/admin/members/${member.id}/handicap-cuts`, {
      data: {
        reason: 'Expired cut',
        amount: 3,
        appliedAt: new Date(Date.now() - 365 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        expiresAt: yesterday,
      }
    })

    // PH should NOT reflect the expired cut
    await openAdminScoresTab(adminPage, thisOuting!.id)
    expect(await readAdminCardPH(adminPage, member.name)).toBe(expectedPH(hi, SLOPE, CR, PAR))
  })

  test('removing a cut restores the original PH in both views', async () => {
    const api = adminContext.request
    const hi = loggedInMemberHandicap

    // Apply a cut
    const cutRes = await api.post(`/api/admin/members/${loggedInMemberId}/handicap-cuts`, {
      data: {
        reason: 'Temporary cut',
        amount: 2,
        expiresAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
      }
    })
    expect(cutRes.ok()).toBeTruthy()
    const cutId = (await cutRes.json()).cut.id

    // Member view sees the cut
    await memberPage.goto(`/member/scorecard/${thisOuting!.id}`)
    await memberPage.waitForLoadState('networkidle')
    expect(await readMemberPH(memberPage)).toBe(expectedPH(hi - 2, SLOPE, CR, PAR))

    // Remove it
    await api.delete(`/api/admin/members/${loggedInMemberId}/handicap-cuts?cutId=${cutId}`)

    // Reload member view — PH should be back
    await memberPage.reload()
    await memberPage.waitForLoadState('networkidle')
    expect(await readMemberPH(memberPage)).toBe(expectedPH(hi, SLOPE, CR, PAR))

    // Admin view also reflects the restored PH
    await openAdminScoresTab(adminPage, thisOuting!.id)
    expect(await readAdminCardPH(adminPage, loggedInMemberName)).toBe(expectedPH(hi, SLOPE, CR, PAR))
  })

  test('submitted scorecard PH is frozen — admin cut after submit does not change it', async () => {
    // Run last because it modifies the logged-in member's state.
    const api = adminContext.request
    const memberApi = memberContext.request
    const hi = loggedInMemberHandicap

    // Member fills all 18 holes (PUT) — read current version to avoid optimistic-lock conflict
    const stateRes = await api.get(`/api/admin/outings/${thisOuting!.id}/scorecard`)
    const stateData = await stateRes.json()
    const myScore = stateData.scores.find((s: any) => s.playerId === loggedInMemberId)
    const version = myScore?.version ?? 0
    const scoreId = myScore?.id

    const holes = Array.from({ length: 18 }, (_, i) => ({ holeNumber: i + 1, grossScore: 5 }))
    const putRes = await memberApi.put(`/api/outings/${thisOuting!.id}/scorecard`, {
      data: { holes, version, isComplete: true }
    })
    expect(putRes.ok()).toBeTruthy()

    // Member submits (isSubmitted=true)
    const patchRes = await memberApi.patch(`/api/outings/${thisOuting!.id}/scorecard?scoreId=${scoreId}`, {
      data: { action: 'submit' }
    })
    expect(patchRes.ok()).toBeTruthy()

    // Capture frozen PH via admin UI
    await openAdminScoresTab(adminPage, thisOuting!.id)
    const lockedPH = await readAdminCardPH(adminPage, loggedInMemberName)
    expect(lockedPH).toBe(expectedPH(hi, SLOPE, CR, PAR))

    // Apply an unscoped cut — submitted score must NOT change
    await api.post(`/api/admin/members/${loggedInMemberId}/handicap-cuts`, {
      data: {
        reason: 'After-submit cut',
        amount: 3,
        expiresAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
      }
    })

    await openAdminScoresTab(adminPage, thisOuting!.id)
    expect(await readAdminCardPH(adminPage, loggedInMemberName)).toBe(lockedPH)
  })
})
