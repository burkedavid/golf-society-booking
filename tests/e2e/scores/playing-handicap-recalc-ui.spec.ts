/**
 * Playing Handicap Recalculation — UI Regression Test
 *
 * Browser-based companion to playing-handicap-recalc.spec.ts.
 *
 * Scenario: 3 members have booked a golf outing and started their scorecards.
 * Admin changes the tee data mid-round. Both the admin's scores tab and the
 * member's scorecard page should reflect the new playing handicap.
 *
 * Switches between admin and member browser contexts to verify both views.
 *
 * Run: npx playwright test scores/playing-handicap-recalc-ui.spec.ts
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

// Hole template summing to par 72 — used to avoid the UI form recalculating par from holes.
// Standard 18-hole layout: 4 par-3s, 10 par-4s, 4 par-5s (4*3 + 10*4 + 4*5 = 72).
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

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const authDir = path.join(__dirname, '../../.auth')

const MEMBER_EMAIL = process.env.E2E_MEMBER_EMAIL || 'testmember1@test.com'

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
  // Element may contain a Trophy icon and "↓N" badge as siblings — first number is PH
  const match = (text || '').match(/-?\d+/)
  if (!match) throw new Error(`Could not parse PH from member view: "${text}"`)
  return parseInt(match[0], 10)
}

/**
 * Update tee slope/CR through the admin Courses UI — navigates to /admin/courses,
 * expands the course accordion, clicks Edit on the tee, fills inputs, saves.
 */
async function updateTeeViaAdminUI(
  page: Page,
  opts: { courseName: string; teeName: string; slopeRating?: number; courseRating?: number }
) {
  await page.goto('/admin/courses')
  await page.waitForLoadState('networkidle')

  // Expand the course accordion (button has h3 with course name)
  const courseTrigger = page.locator('button', { hasText: opts.courseName }).first()
  await courseTrigger.click()

  // Find the tee row by its name span and click the Edit (pencil) button — first button in the row's action area
  const teeRow = page.locator('div.p-3.bg-gray-50', { hasText: opts.teeName })
  await teeRow.waitFor({ state: 'visible', timeout: 10000 })
  // The edit button is the first ghost icon button on the tee row
  await teeRow.locator('button').first().click()

  // Modal opens — wait for the inputs
  const dialog = page.locator('[role="dialog"]', { hasText: 'Edit Tee' })
  await dialog.waitFor({ state: 'visible', timeout: 10000 })

  if (opts.slopeRating !== undefined) {
    await dialog.locator('#teeSlopeRating').fill(String(opts.slopeRating))
  }
  if (opts.courseRating !== undefined) {
    await dialog.locator('#teeCourseRating').fill(String(opts.courseRating))
  }

  // Wait for the PUT to complete before moving on
  const responsePromise = page.waitForResponse(
    resp => resp.url().includes('/api/admin/courses/') && resp.url().includes('/tees/') && resp.request().method() === 'PUT',
    { timeout: 15000 }
  )
  await dialog.locator('button:has-text("Save Changes")').click()
  const response = await responsePromise
  if (!response.ok()) {
    throw new Error(`Tee update failed: ${response.status()} ${await response.text()}`)
  }
  // Modal should close on success
  await dialog.waitFor({ state: 'hidden', timeout: 10000 })
  return await response.json()
}

test.describe('Playing handicap recalculation — UI', () => {
  test.describe.configure({ mode: 'serial' })
  test.setTimeout(180000)

  let adminContext: BrowserContext
  let memberContext: BrowserContext
  let adminPage: Page
  let memberPage: Page

  let testOuting: TestOuting | null = null
  let testCourse: TestCourse | null = null
  let teeId: string
  let createdMembers: TestMember[] = []

  // The currently-logged-in member (from auth setup) — handicap is whatever's in DB
  let loggedInMemberId: string
  let loggedInMemberName: string
  let loggedInMemberHandicap: number

  // Extra members created just for this test
  const EXTRA_MEMBERS = [
    { handicap: 12.0, label: 'low' },
    { handicap: 22.5, label: 'mid' },
  ]

  test.beforeAll(async ({ browser }) => {
    test.setTimeout(120000)

    adminContext = await browser.newContext({ storageState: path.join(authDir, 'admin.json') })
    memberContext = await browser.newContext({ storageState: path.join(authDir, 'member.json') })
    const api = adminContext.request

    // Look up the existing logged-in member
    const membersRes = await api.get('/api/admin/members')
    const members = await membersRes.json()
    const me = members.find((m: any) => m.email === MEMBER_EMAIL)
    if (!me) throw new Error(`Logged-in test member ${MEMBER_EMAIL} not found`)
    loggedInMemberId = me.id
    loggedInMemberName = me.name
    loggedInMemberHandicap = me.handicap

    // Clear any active cuts on the logged-in member that would skew expectations
    const cutsRes = await api.get(`/api/admin/members/${loggedInMemberId}/handicap-cuts`)
    const cutsData = await cutsRes.json()
    for (const cut of (cutsData.activeCuts || [])) {
      await api.delete(`/api/admin/members/${loggedInMemberId}/handicap-cuts?cutId=${cut.id}`)
    }

    // Create extra test members
    for (const m of EXTRA_MEMBERS) {
      const created = await createTestMember(adminContext, {
        name: uniqueName(`PHR-UI ${m.label}`),
        handicap: m.handicap,
      })
      createdMembers.push(created)
    }

    // Course + tee with neutral values so initial PH == round(HI).
    // Custom par-72 hole template ensures the UI save (which recomputes par from holes) stays at 72.
    testCourse = await createTestCourse(adminContext, {
      name: uniqueName('PHR-UI Course'),
      location: 'Test Location'
    })
    const teeRes = await api.post(`/api/admin/courses/${testCourse.id}/tees`, {
      data: {
        name: 'White',
        colour: 'white',
        gender: 'mens',
        par: 72,
        courseRating: 72.0,
        slopeRating: 113,
        holes: PAR_72_HOLES,
      }
    })
    if (!teeRes.ok()) throw new Error(`Tee create failed: ${await teeRes.text()}`)
    teeId = (await teeRes.json()).tee.id

    // Outing today, score entry enabled, leaderboard visible
    testOuting = await createTestOuting(adminContext, {
      name: uniqueName('PHR-UI Test'),
      eventType: 'golf_outing',
      date: new Date(),
      status: 'open',
      allowMemberScoreEntry: true,
    })
    await setupOutingCourse(adminContext, testOuting.id, teeId)
    await api.put(`/api/admin/outings/${testOuting.id}`, { data: { showLiveLeaderboard: true } })

    // Book all members
    const allBookingMembers = [
      { id: loggedInMemberId },
      ...createdMembers.map(m => ({ id: m.id })),
    ]
    for (const m of allBookingMembers) {
      await api.post('/api/admin/bookings/create-for-member', {
        data: {
          userId: m.id,
          outingId: testOuting.id,
          guests: [],
          totalCost: 0,
          paymentStatus: 'paid',
        }
      })
    }

    // Confirm handicap for each member — this creates the score record
    // Logged-in member uses their own session; the others use admin auto-create via direct DB? No.
    // Easiest: hit the member confirm endpoint for the logged-in member; for the others,
    // start their scorecard via admin by writing an initial PUT (admin endpoint creates score on first write).
    // Simpler still: directly call the member scorecard POST (confirm) with admin context — it requires the user's own session.
    // So instead, for the extra members, we use the admin scorecard PUT which creates the score record.

    // 1) Logged-in member confirms via their own session
    await memberContext.request.post(`/api/outings/${testOuting.id}/scorecard`, {
      data: { confirmed: true }
    })

    // 2) For the extra members, create empty score records via admin endpoint so they show up in the scores tab
    for (const m of createdMembers) {
      await api.post(`/api/admin/outings/${testOuting.id}/scorecard`, {
        data: {
          playerId: m.id,
          playerName: m.name,
          playingHandicap: expectedPH(m.handicap, 113, 72.0, 72),
          holes: Array.from({ length: 18 }, (_, i) => ({ holeNumber: i + 1, grossScore: null }))
        }
      })
    }

    adminPage = await adminContext.newPage()
    memberPage = await memberContext.newPage()
  })

  test.afterAll(async () => {
    const api = adminContext.request
    if (testOuting) {
      try {
        await api.put(`/api/admin/outings/${testOuting.id}`, { data: { scoresFinalized: false } }).catch(() => {})
        await deleteTestOuting(adminContext, testOuting.id)
      } catch {}
    }
    if (testCourse) await deleteTestCourse(adminContext, testCourse.id)
    for (const m of createdMembers) {
      await deleteTestMember(adminContext, m.id)
    }
    if (adminPage) await adminPage.close()
    if (memberPage) await memberPage.close()
    await adminContext.close()
    await memberContext.close()
  })

  test('admin scores tab shows initial PH for all 3 booked members', async () => {
    await adminPage.goto(`/admin/bookings/${testOuting!.id}`)
    await adminPage.waitForLoadState('networkidle')

    // Click into the Scores tab
    await adminPage.locator('[data-testid="scores-tab"]').click()

    // Each member's data-score-ph reflects the stored playingHandicap
    const loggedInPH = await readAdminCardPH(adminPage, loggedInMemberName)
    expect(loggedInPH).toBe(expectedPH(loggedInMemberHandicap, 113, 72.0, 72))

    for (let i = 0; i < createdMembers.length; i++) {
      const m = createdMembers[i]
      const hi = EXTRA_MEMBERS[i].handicap
      const ph = await readAdminCardPH(adminPage, m.name)
      expect(ph, `${m.name} initial PH`).toBe(expectedPH(hi, 113, 72.0, 72))
    }
  })

  test('member scorecard page shows initial PH', async () => {
    await memberPage.goto(`/member/scorecard/${testOuting!.id}`)
    await memberPage.waitForLoadState('networkidle')

    const ph = await readMemberPH(memberPage)
    expect(ph).toBe(expectedPH(loggedInMemberHandicap, 113, 72.0, 72))
  })

  test('admin changes tee in /admin/courses UI — admin scores tab updates PH for every booked member', async () => {
    // Admin updates tee via the UI (slope 113→130, CR 72→73)
    const body = await updateTeeViaAdminUI(adminPage, {
      courseName: testCourse!.name,
      teeName: 'White',
      slopeRating: 130,
      courseRating: 73.0,
    })
    // 3 in-progress scores should have been recalculated proactively
    expect(body.recalculated).toBeGreaterThanOrEqual(3)

    // Navigate to admin scores tab — the stored values should now reflect the new tee
    await adminPage.goto(`/admin/bookings/${testOuting!.id}`)
    await adminPage.waitForLoadState('networkidle')
    await adminPage.locator('[data-testid="scores-tab"]').click()

    const loggedInPH = await readAdminCardPH(adminPage, loggedInMemberName)
    expect(loggedInPH).toBe(expectedPH(loggedInMemberHandicap, 130, 73.0, 72))

    for (let i = 0; i < createdMembers.length; i++) {
      const m = createdMembers[i]
      const hi = EXTRA_MEMBERS[i].handicap
      const ph = await readAdminCardPH(adminPage, m.name)
      expect(ph, `${m.name} PH after tee change`).toBe(expectedPH(hi, 130, 73.0, 72))
    }
  })

  test('member scorecard page reflects new PH after tee change (no member action needed)', async () => {
    // Member just reloads — no need to save a hole; proactive recalc handled it
    await memberPage.reload()
    await memberPage.waitForLoadState('networkidle')

    const ph = await readMemberPH(memberPage)
    expect(ph).toBe(expectedPH(loggedInMemberHandicap, 130, 73.0, 72))
  })

  test('admin applies handicap cut to a booked member — both views update', async () => {
    const api = adminContext.request
    const cutMember = createdMembers[0]
    const cutMemberHI = EXTRA_MEMBERS[0].handicap

    const cutRes = await api.post(`/api/admin/members/${cutMember.id}/handicap-cuts`, {
      data: {
        reason: 'PHR-UI test cut',
        amount: 2,
        expiresAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
      }
    })
    expect(cutRes.ok()).toBeTruthy()

    // Reload admin — cut member's PH should drop
    await adminPage.reload()
    await adminPage.waitForLoadState('networkidle')
    await adminPage.locator('[data-testid="scores-tab"]').click()

    const cutMemberPH = await readAdminCardPH(adminPage, cutMember.name)
    expect(cutMemberPH).toBe(expectedPH(cutMemberHI - 2, 130, 73.0, 72))

    // Other members unaffected
    const loggedInPH = await readAdminCardPH(adminPage, loggedInMemberName)
    expect(loggedInPH).toBe(expectedPH(loggedInMemberHandicap, 130, 73.0, 72))

    // Clean up cut so afterAll member deletion doesn't choke
    const listRes = await api.get(`/api/admin/members/${cutMember.id}/handicap-cuts`)
    const listData = await listRes.json()
    for (const c of (listData.activeCuts || [])) {
      await api.delete(`/api/admin/members/${cutMember.id}/handicap-cuts?cutId=${c.id}`)
    }
  })
})
