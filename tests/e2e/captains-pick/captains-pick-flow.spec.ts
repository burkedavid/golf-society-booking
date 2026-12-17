/**
 * Captain's Pick — full lifecycle E2E
 *
 * Covers, end to end, with four member actors + admin:
 *  - Admin create form specifics (event type option, Interest Deadline label,
 *    members-only guest panel)
 *  - Member interest register / withdraw / re-register (UI + API)
 *  - Dashboard card states per phase (Interest Open → Picking → Team Selected)
 *  - Deadline enforcement (interest blocked after deadline via outing update)
 *  - Admin Team tab: pick, unpick, add member, reorder reserves, remove reserve
 *  - Announce (real send to Resend's safe test inbox), send-once dedup,
 *    teamAnnouncedAt stamping
 *  - Booking gate: pre-announce blocked, reserves blocked, picked can book
 *  - Picked member booking via UI: no guest section, meals, -CP- payment ref
 *  - Manage-booking page: guest section hidden for captains_pick
 *  - Team visibility to reserves (The Team card / Who's Going)
 *  - Drop-out: unpick + promote (promotion email logged once)
 *  - Admin create-for-member override (upserts a picked interest row)
 *  - Golf treatment: Scores/Groups tabs present on admin page
 *
 * Announce emails go to Resend's official test addresses
 * (delivered+...@resend.dev) so nothing real is ever mailed.
 */

import { test, expect, type Browser, type BrowserContext, type Page } from '@playwright/test'
import { expectDashboardReady } from '../helpers/wait-utils'
import path from 'path'
import { fileURLToPath } from 'url'
import {
  createTestOuting,
  deleteTestOuting,
  updateTestOuting,
  createTestMember,
  deleteTestMember,
  updateOutingMenu,
  type TestOuting,
  type TestMember
} from '../helpers/api'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const adminAuthFile = path.join(__dirname, '../../.auth/admin.json')

const MEMBER_PASSWORD = process.env.E2E_TEST_PASSWORD || process.env.E2E_MEMBER_PASSWORD || 'TestPassword123!'
const RUN_ID = Date.now()
const OUTING_NAME = `E2E Captains Pick ${RUN_ID}`

// Resend's official blackhole test inbox — deliveries succeed but go nowhere
const testEmail = (label: string) => `delivered+cp-${label}-${RUN_ID}@resend.dev`

interface Actor {
  member: TestMember
  context: BrowserContext
  page: Page
}

let adminContext: BrowserContext
let adminPage: Page
let outing: TestOuting
let alice: Actor // picked, books via UI
let bob: Actor   // picked, drops out
let carol: Actor // reserve, promoted, books via API
let dave: Actor  // admin-added, removed, later admin-booked

async function loginActor(browser: Browser, member: TestMember): Promise<Actor> {
  const context = await browser.newContext()
  const page = await context.newPage()
  await page.goto('/auth/signin')
  await page.fill('input#signin-email', member.email)
  await page.fill('input#signin-password', MEMBER_PASSWORD)
  const authResponse = page.waitForResponse(r => r.url().includes('/api/auth/callback/credentials'), { timeout: 30000 })
  await page.click('[data-testid="signin-button"]')
  expect((await authResponse).status()).toBeLessThan(400)
  await page.waitForURL('/dashboard', { timeout: 30000 })
  return { member, context, page }
}

function outingCard(page: Page) {
  return page.getByTestId('outing-card').filter({ hasText: OUTING_NAME }).first()
}

test.describe.serial("Captain's Pick full lifecycle", () => {
  test.setTimeout(120000)

  test.beforeAll(async ({ browser }) => {
    adminContext = await browser.newContext({ storageState: adminAuthFile })
    adminPage = await adminContext.newPage()

    // Cast of members (safe Resend test inbox addresses).
    // Created sequentially: member-number generation races under parallel
    // load when other specs are creating members at the same time.
    const a = await createTestMember(adminContext, { name: `CP Alice ${RUN_ID}`, email: testEmail('alice'), password: MEMBER_PASSWORD, handicap: 12 })
    const b = await createTestMember(adminContext, { name: `CP Bob ${RUN_ID}`, email: testEmail('bob'), password: MEMBER_PASSWORD, handicap: 18 })
    const c = await createTestMember(adminContext, { name: `CP Carol ${RUN_ID}`, email: testEmail('carol'), password: MEMBER_PASSWORD, handicap: 24 })
    const d = await createTestMember(adminContext, { name: `CP Dave ${RUN_ID}`, email: testEmail('dave'), password: MEMBER_PASSWORD, handicap: 9 })
    alice = await loginActor(browser, a)
    bob = await loginActor(browser, b)
    carol = await loginActor(browser, c)
    dave = await loginActor(browser, d)
  })

  test.afterAll(async () => {
    // Cleanup: outing first (cascades interests/bookings/logs), then members
    if (outing?.id) await deleteTestOuting(adminContext, outing.id)
    for (const actor of [alice, bob, carol, dave]) {
      if (actor?.member?.id) await deleteTestMember(adminContext, actor.member.id)
      await actor?.context.close()
    }
    await adminContext?.close()
  })

  test('admin create form has Captain\'s Pick specifics', async () => {
    await adminPage.goto('/admin/outings/create')

    // Select the event type via the Select trigger
    await adminPage.getByText('Event Type *').locator('..').getByRole('combobox').click()
    await adminPage.getByRole('option', { name: /Captain's Pick/ }).click()

    // Members-only panel replaces the guest toggle
    await expect(adminPage.getByText('Members only', { exact: true })).toBeVisible()
    await expect(adminPage.getByText('Allow guest bookings')).toHaveCount(0)
    // Deadline is relabeled
    await expect(adminPage.getByText(/Interest Deadline/)).toBeVisible()
    // Golf-style time label
    await expect(adminPage.getByText(/Meet Time/)).toBeVisible()
  })

  test('admin creates the outing (API) with meals menu and TBC price', async () => {
    // The admin subscriptions dialog counts only events in this calendar year.
    const deadline = new Date()
    deadline.setDate(deadline.getDate() + 7)
    const yearEnd = Date.UTC(new Date().getUTCFullYear(), 11, 31)
    const date = new Date(Math.min(deadline.getTime() + 7 * 86400000, yearEnd))
    outing = await createTestOuting(adminContext, {
      name: OUTING_NAME,
      date,
      eventType: 'captains_pick',
      capacity: 3,
      memberPriceOverride: null, // price not known during the interest phase
      guestPrice: 0,
      status: 'open',
      mealOrderingEnabled: true,
      guestsEnabled: false,
      maxGuests: 0,
      registrationDeadline: deadline
    })
    expect(outing.id).toBeTruthy()
    expect(outing.memberPrice).toBeNull()

    await updateOutingMenu(adminContext, {
      outingId: outing.id,
      mainCourses: [{ name: 'Steak Pie' }, { name: 'Salmon' }],
      desserts: [{ name: 'Sticky Toffee' }, { name: 'Cheesecake' }]
    })
  })

  test('member registers, withdraws, and re-registers interest via UI', async () => {
    const { page } = alice
    await page.goto('/dashboard')
    await expectDashboardReady(page, 'member')
    await page.getByRole('link', { name: 'All outings' }).click()

    // Dashboard card: Interest Open state with amber CTA
    const card = outingCard(page)
    await expect(card.getByText('Interest Open')).toBeVisible()
    await expect(card.getByText(/^\d+ interested$/)).toBeVisible() // "0 interested" bar
    await card.getByTestId('register-interest-link').click()

    // Interest screen
    await expect(page.getByTestId('register-interest-button')).toBeVisible({ timeout: 30000 })
    await page.getByTestId('register-interest-button').click()
    await expect(page.getByText("You're interested")).toBeVisible({ timeout: 15000 })

    // Withdraw (confirm dialog), then re-register
    await page.getByTestId('withdraw-interest-button').click()
    await page.getByRole('button', { name: 'Withdraw', exact: true }).click()
    await expect(page.getByTestId('register-interest-button')).toBeVisible({ timeout: 15000 })
    await page.getByTestId('register-interest-button').click()
    await expect(page.getByText("You're interested")).toBeVisible({ timeout: 15000 })

    // Interested members are visible to everyone during the interest phase
    await expect(page.getByText(/Who's Interested \(1\)/)).toBeVisible()
    await expect(page.getByText(alice.member.name)).toBeVisible()

    // Dashboard now shows Interested state + Who's Interested list
    await page.goto('/dashboard')
    await expectDashboardReady(page, 'member')
    await page.getByRole('link', { name: 'All outings' }).click()
    await expect(outingCard(page).getByTestId('captains-pick-interested-link')).toBeVisible()
    await expect(outingCard(page).getByText("Who's Interested")).toBeVisible()
  })

  test('two more members register interest via API', async () => {
    for (const actor of [bob, carol]) {
      const res = await actor.context.request.post(`/api/outings/${outing.id}/interest`)
      expect(res.ok()).toBeTruthy()
    }
    // Duplicate registration is rejected
    const dup = await bob.context.request.post(`/api/outings/${outing.id}/interest`)
    expect(dup.status()).toBe(409)
  })

  test("admin dashboard shows who's interested (parity with the member view)", async () => {
    await adminPage.goto('/admin/dashboard')
    await expectDashboardReady(adminPage, 'admin')
    const card = adminPage.getByTestId('admin-outing-card').filter({ hasText: OUTING_NAME }).first()
    await expect(card).toBeVisible({ timeout: 20000 })

    // The people tile counts interest while there are no bookings yet
    await expect(card.getByText('interested', { exact: true })).toBeVisible()

    // Expand the collapsible list: all three registered members are named
    await card.getByText('3 interested').click()
    const list = card.getByTestId('interested-list')
    await expect(list.getByText(`CP Alice ${RUN_ID}`)).toBeVisible()
    await expect(list.getByText(`CP Bob ${RUN_ID}`)).toBeVisible()
    await expect(list.getByText(`CP Carol ${RUN_ID}`)).toBeVisible()
    // Nobody has been picked yet
    await expect(list.getByText('Picked')).toHaveCount(0)
  })

  test('subs breakdown flags unpaid members who registered CP interest', async () => {
    await adminPage.goto('/admin/dashboard')
    await expectDashboardReady(adminPage, 'admin')
    await adminPage.getByTestId('subs-stat').click()

    // All three interested members have unpaid subs -> they're in the chase list
    const unpaidActive = adminPage.getByTestId('unpaid-active-list')
    await expect(unpaidActive).toBeVisible({ timeout: 15000 })
    for (const actor of [alice, bob, carol]) {
      await expect(unpaidActive.getByText(actor.member.name)).toBeVisible()
    }
    // Each row names the event they're interested in
    await expect(unpaidActive.getByText(`${OUTING_NAME} (interested)`).first()).toBeVisible()
    // Dave hasn't registered interest - not in the active list
    await expect(unpaidActive.getByText(dave.member.name)).toHaveCount(0)

    await adminPage.keyboard.press('Escape')
  })

  test('interest-phase reminder targets members without interest', async () => {
    const res = await adminContext.request.get(`/api/admin/outings/${outing.id}/remind`)
    expect(res.ok()).toBeTruthy()
    const preview = await res.json()
    expect(preview.captainsPick?.phase).toBe('interest')
    expect(preview.captainsPick?.interestedCount).toBe(3)
    // Recipients = members without interest (never the 3 who registered)
    expect(preview.unbookedCount).toBe(preview.totalMembers - 3)
    // The preview email is the interest-phase copy with live status
    expect(preview.emailPreview.subject).toContain('Register Your Interest')
    expect(preview.emailPreview.html).toContain('registered interest so far')

    // Test-mode send works (goes to the Resend blackhole inbox, no logs)
    const testSend = await adminContext.request.post(`/api/admin/outings/${outing.id}/remind`, {
      data: { testEmail: testEmail('remind-test') }
    })
    expect(testSend.ok()).toBeTruthy()
    expect((await testSend.json()).isTest).toBeTruthy()
  })

  test('booking is blocked before the team is announced', async () => {
    const res = await alice.context.request.post('/api/bookings', {
      data: { outingId: outing.id, guestCount: 0, totalCost: 60 }
    })
    expect(res.status()).toBe(400)
    expect((await res.json()).error).toContain('not been announced')
  })

  test('admin picks the team on the Team tab', async () => {
    await adminPage.goto(`/admin/bookings/${outing.id}`, { waitUntil: 'networkidle' })

    // Lands on Team tab by default; golf tabs present (Scores + Groups)
    await expect(adminPage.getByTestId('team-tab')).toBeVisible({ timeout: 30000 })
    await expect(adminPage.getByTestId('scores-tab')).toBeVisible()

    // Three interested members listed
    await expect(adminPage.getByTestId('reserve-member-card')).toHaveCount(3, { timeout: 30000 })

    // Pick Alice and Bob
    for (const name of [alice.member.name, bob.member.name]) {
      await adminPage
        .getByTestId('reserve-member-card')
        .filter({ hasText: name })
        .getByTestId('pick-member-button')
        .click()
      await expect(adminPage.getByTestId('team-member-card').filter({ hasText: name })).toBeVisible({ timeout: 15000 })
    }
    await expect(adminPage.getByText('2 / 3 picked')).toBeVisible()

    // Unpick Bob, then re-pick him (exercises unpick)
    await adminPage.getByTestId('team-member-card').filter({ hasText: bob.member.name }).getByRole('button', { name: 'Unpick' }).click()
    await adminPage.getByRole('button', { name: 'Unpick', exact: true }).last().click()
    await expect(adminPage.getByText('1 / 3 picked')).toBeVisible({ timeout: 15000 })
    await adminPage
      .getByTestId('reserve-member-card')
      .filter({ hasText: bob.member.name })
      .getByTestId('pick-member-button')
      .click()
    await expect(adminPage.getByText('2 / 3 picked')).toBeVisible({ timeout: 15000 })
  })

  test('admin adds a member, reorders reserves, and removes one', async () => {
    // Add Dave via the Add Member dialog
    await adminPage.getByRole('button', { name: 'Add Member' }).click()
    await adminPage.getByPlaceholder('Search by name or member number...').fill(`CP Dave ${RUN_ID}`)
    await adminPage.getByRole('button', { name: new RegExp(dave.member.name) }).click()
    await expect(adminPage.getByTestId('reserve-member-card').filter({ hasText: dave.member.name })).toBeVisible({ timeout: 15000 })

    // Reserves are Carol (1) then Dave (2) — move Dave up
    const daveCard = adminPage.getByTestId('reserve-member-card').filter({ hasText: dave.member.name })
    await daveCard.getByRole('button', { name: 'Move up' }).click()
    await expect(adminPage.getByTestId('reserve-member-card').first()).toContainText(dave.member.name, { timeout: 15000 })

    // Remove Dave (he can no longer play) — Carol back to #1
    await daveCard.getByRole('button', { name: 'Remove from list' }).click()
    await adminPage.getByRole('button', { name: 'Remove', exact: true }).click()
    await expect(adminPage.getByTestId('reserve-member-card')).toHaveCount(1, { timeout: 15000 })
    await expect(adminPage.getByText(/Withdrawn \(1\)/)).toBeVisible()
  })

  test('interest is blocked after the deadline passes (picking phase)', async () => {
    const yesterday = new Date()
    yesterday.setDate(yesterday.getDate() - 1)
    // Price stays TBC here - also covers the PUT relaxation that allows
    // updating an open captains_pick outing without a member price
    await updateTestOuting(adminContext, {
      id: outing.id, name: OUTING_NAME, date: outing.date,
      venue: 'Test Golf Club', capacity: 3, memberPrice: null, guestPrice: 0
    }, {
      registrationDeadline: yesterday.toISOString().split('T')[0],
      mealOrderingEnabled: true,
      guestsEnabled: false
    })

    // New interest attempts now 409
    const res = await dave.context.request.post(`/api/outings/${outing.id}/interest`)
    expect(res.status()).toBe(409)

    // Member without interest sees the "picking" screen
    await dave.page.goto(`/book/${outing.id}`)
    await expect(dave.page.getByRole('heading', { name: 'Team Being Selected' })).toBeVisible({ timeout: 30000 })
    await expect(dave.page.getByText(/registration has closed/i)).toBeVisible()

    // Dashboard shows the picking state
    await dave.page.goto('/dashboard')
    await expectDashboardReady(dave.page, 'member')
    await dave.page.getByRole('link', { name: 'All outings' }).click()
    await expect(outingCard(dave.page).getByText('Team Being Selected')).toBeVisible()
  })

  test('announcing is blocked while the price is TBC, then admin sets the price', async () => {
    // Real announce must be rejected while memberPrice is null
    const blocked = await adminContext.request.post(`/api/admin/outings/${outing.id}/team-announce`, { data: {} })
    expect(blocked.status()).toBe(400)
    expect((await blocked.json()).error).toContain('member price')

    // Preview surfaces the missing price to the dialog
    const preview = await adminContext.request.get(`/api/admin/outings/${outing.id}/team-announce`)
    expect((await preview.json()).outing.priceMissing).toBeTruthy()

    // Nothing was announced by the blocked attempt
    const team = await (await adminContext.request.get(`/api/admin/outings/${outing.id}/team`)).json()
    expect(team.outing.teamAnnouncedAt).toBeNull()

    // Admin now sets the price via the outing update (Edit Outing)
    const yesterday = new Date()
    yesterday.setDate(yesterday.getDate() - 1)
    await updateTestOuting(adminContext, {
      id: outing.id, name: OUTING_NAME, date: outing.date,
      venue: 'Test Golf Club', capacity: 3, memberPrice: 60, guestPrice: 0
    }, {
      registrationDeadline: yesterday.toISOString().split('T')[0],
      mealOrderingEnabled: true,
      guestsEnabled: false
    })
  })

  test('admin announces the team and can share the picked players', async () => {
    await adminPage.goto(`/admin/bookings/${outing.id}#team`, { waitUntil: 'networkidle' })
    await adminPage.getByTestId('announce-team-button').click()

    // Preview: 2 picked, 1 reserve (note: UI renders curly quotes)
    await expect(adminPage.getByText(/You.re in.*emails/).locator('..')).toContainText('2', { timeout: 30000 })
    await expect(adminPage.getByText('Reserve list emails').locator('..')).toContainText('1')

    await adminPage.getByLabel(/Optional message from the captain/).fill('E2E test announcement - meet at 8:30am')
    await adminPage.getByRole('button', { name: /Announce to 3 Members/ }).click()
    await expect(adminPage.getByText('Team Announced!')).toBeVisible({ timeout: 30000 })

    // teamAnnouncedAt is stamped; email logs deduped per member
    const teamRes = await adminContext.request.get(`/api/admin/outings/${outing.id}/team`)
    const teamData = await teamRes.json()
    expect(teamData.outing.teamAnnouncedAt).toBeTruthy()
    expect(teamData.outing.phase).toBe('team_announced')
    expect(teamData.team.every((m: any) => m.emailSent)).toBeTruthy()

    // Once announced, the captain can post the picked team to WhatsApp. The message
    // names every pick and no reserve.
    await adminPage.goto(`/admin/bookings/${outing.id}#team`, { waitUntil: 'networkidle' })
    const whatsapp = adminPage.getByTestId('share-team-whatsapp')
    await expect(whatsapp).toBeVisible({ timeout: 20000 })
    // Inspect the browser's handoff without sending any team details to WhatsApp.
    await adminContext.route('https://wa.me/**', route => route.fulfill({
      status: 200, contentType: 'text/html', body: '<title>Test share target</title>',
    }), { times: 1 })
    const [popup] = await Promise.all([
      adminPage.waitForEvent('popup', { timeout: 15000 }),
      whatsapp.click(),
    ])
    await expect(popup).toHaveURL(/^https:\/\/wa\.me\/\?text=/)
    const shared = new URL(popup.url()).searchParams.get('text') || ''
    await popup.close()
    for (const m of teamData.team) expect(shared).toContain(m.user.name)
    for (const r of teamData.reserves) expect(shared).not.toContain(r.user.name)
    expect(shared).toContain(OUTING_NAME)
  })

  test('post-announce reminder targets picked members without a booking', async () => {
    const res = await adminContext.request.get(`/api/admin/outings/${outing.id}/remind`)
    const preview = await res.json()
    expect(preview.captainsPick?.phase).toBe('picked_unbooked')
    // Alice + Bob picked, neither has booked yet
    expect(preview.unbookedCount).toBe(2)
    expect(preview.emailPreview.subject).toContain('complete your booking')
  })

  test('re-announcing skips everyone already notified', async () => {
    const res = await adminContext.request.post(`/api/admin/outings/${outing.id}/team-announce`, { data: {} })
    const body = await res.json()
    expect(body.results.sent).toBe(0)
    expect(body.results.skipped).toBeGreaterThanOrEqual(3)
  })

  test('reserve cannot book; reserve sees team list; late interest blocked', async () => {
    // Carol (reserve) blocked from booking
    const res = await carol.context.request.post('/api/bookings', {
      data: { outingId: outing.id, guestCount: 0, totalCost: 60 }
    })
    expect(res.status()).toBe(400)
    expect((await res.json()).error).toContain('Only selected team members')

    // Carol's reserve screen shows The Team (visible to all members)
    await carol.page.goto(`/book/${outing.id}`)
    await expect(carol.page.getByText("You're on the reserve list")).toBeVisible({ timeout: 30000 })
    await expect(carol.page.getByText(`The Team (2)`)).toBeVisible()
    await expect(carol.page.getByText(alice.member.name)).toBeVisible()

    // No reserve position is revealed anywhere on the page
    await expect(carol.page.getByText(/position/i)).toHaveCount(0)

    // Carol cannot withdraw post-announce
    const wres = await carol.context.request.delete(`/api/outings/${outing.id}/interest`)
    expect(wres.status()).toBe(409)

    // Never-interested member (Dave) sees team-selected screen with the team
    await dave.page.goto(`/book/${outing.id}`)
    await expect(dave.page.getByText('The team for this event has been selected')).toBeVisible({ timeout: 30000 })

    // Dashboard states: Carol → Reserve List chip; Dave → Team Selected disabled
    await carol.page.goto('/dashboard')
    await expectDashboardReady(carol.page, 'member')
    await carol.page.getByRole('link', { name: 'All outings' }).click()
    await expect(outingCard(carol.page).getByRole('button', { name: 'Reserve List' })).toBeVisible()
    await dave.page.goto('/dashboard')
    await expectDashboardReady(dave.page, 'member')
    await dave.page.getByRole('link', { name: 'All outings' }).click()
    await expect(outingCard(dave.page).getByRole('button', { name: 'Team Selected' })).toBeDisabled()
  })

  test('picked member books via UI with meals and gets a -CP- reference', async () => {
    const { page } = alice
    await page.goto('/dashboard')
    await expectDashboardReady(page, 'member')
    await page.getByRole('link', { name: 'All outings' }).click()

    // The money button
    await outingCard(page).getByTestId('complete-booking-link').click()

    // Picked banner + booking form; guest section must be absent
    await expect(page.getByText("You've been picked for the team!")).toBeVisible({ timeout: 60000 })
    await expect(page.getByTestId('guest-count-select')).toHaveCount(0)
    await expect(page.getByText('Number of Guests')).toHaveCount(0)

    // Meal selection (member only)
    await page.getByText('Steak Pie').first().click()
    await page.getByText('Sticky Toffee').first().click()

    await page.getByRole('button', { name: /Confirm Booking|Book Now|Complete Booking/ }).click()

    // Bank transfer modal with CP payment reference
    await expect(page.getByText('Booking Confirmed!')).toBeVisible({ timeout: 30000 })
    await expect(page.getByText(/-CP-/)).toBeVisible()
  })

  test("owed breakdown lists Alice's pending CP booking", async () => {
    await adminPage.goto('/admin/dashboard')
    await expectDashboardReady(adminPage, 'admin')
    await adminPage.getByTestId('owed-stat').click()

    const breakdown = adminPage.getByTestId('owed-breakdown')
    await expect(breakdown).toBeVisible({ timeout: 15000 })
    // Grouped under the outing, naming the member and the £60 member price
    const group = breakdown.locator('div', { has: adminPage.getByRole('link', { name: OUTING_NAME }) }).first()
    await expect(group.getByText(alice.member.name)).toBeVisible()
    await expect(group.getByText('£60.00').first()).toBeVisible()

    // The report downloads as a PDF
    const downloadPromise = adminPage.waitForEvent('download', { timeout: 30000 })
    await adminPage.getByTestId('owed-pdf-button').click()
    const download = await downloadPromise
    expect(download.suggestedFilename()).toMatch(/^money-owed-\d{4}-\d{2}-\d{2}\.pdf$/)

    await adminPage.keyboard.press('Escape')
  })

  test('manage-booking hides all guest UI for captains pick', async () => {
    const { page, context } = alice
    const check = await context.request.get(`/api/bookings/check?outingId=${outing.id}&userId=${alice.member.id}`)
    const { booking } = await check.json()
    expect(booking?.id).toBeTruthy()

    await page.goto(`/manage-booking/${booking.id}`)
    await expect(page.getByText('Update your meal choices or cancel your booking')).toBeVisible({ timeout: 60000 })
    await expect(page.getByText('Guest bookings not yet open')).toHaveCount(0)
    await expect(page.getByText(/how many might you bring/)).toHaveCount(0)
  })

  test('admin sees booking status chips on the Team tab', async () => {
    // goto to the same URL with a hash is a hash-change (no remount), so
    // force a reload to make the Team tab refetch
    await adminPage.goto(`/admin/bookings/${outing.id}#team`, { waitUntil: 'networkidle' })
    await adminPage.reload()
    const aliceCard = adminPage.getByTestId('team-member-card').filter({ hasText: alice.member.name })
    await expect(aliceCard.getByText('Booked')).toBeVisible({ timeout: 30000 })
    await expect(aliceCard.getByText('Payment pending')).toBeVisible()
    await expect(aliceCard.getByText('Emailed')).toBeVisible()
    const bobCard = adminPage.getByTestId('team-member-card').filter({ hasText: bob.member.name })
    await expect(bobCard.getByText('Awaiting booking')).toBeVisible()
  })

  test('drop-out: unpick Bob, promote Carol (promotion email sent once)', async () => {
    // Unpick Bob (not booked, so allowed)
    await adminPage.getByTestId('team-member-card').filter({ hasText: bob.member.name }).getByRole('button', { name: 'Unpick' }).click()
    await adminPage.getByRole('button', { name: 'Unpick', exact: true }).last().click()
    await expect(adminPage.getByText('1 / 3 picked')).toBeVisible({ timeout: 15000 })

    // Promote Carol — sends her the picked email immediately
    await adminPage.getByTestId('reserve-member-card').filter({ hasText: carol.member.name }).getByRole('button', { name: 'Promote' }).click()
    await adminPage.getByRole('button', { name: /Promote & Email/ }).click()
    await expect(adminPage.getByTestId('team-member-card').filter({ hasText: carol.member.name })).toBeVisible({ timeout: 15000 })

    // Verify via API: carol picked + promoted + emailed exactly once
    const teamRes = await adminContext.request.get(`/api/admin/outings/${outing.id}/team`)
    const teamData = await teamRes.json()
    const carolRow = teamData.team.find((m: any) => m.userId === carol.member.id)
    expect(carolRow.picked).toBeTruthy()
    expect(carolRow.promotedAt).toBeTruthy()
    expect(carolRow.emailSent).toBeTruthy()

    // Carol can now book (via API)
    const bookRes = await carol.context.request.post('/api/bookings', {
      data: {
        outingId: outing.id,
        guestCount: 0,
        memberMeals: { mainCourse: 'Salmon', dessert: 'Cheesecake' },
        totalCost: 60
      }
    })
    expect(bookRes.status()).toBe(201)
    const carolBooking = await bookRes.json()
    expect(carolBooking.paymentReference).toContain('-CP-')

    // Bob (now reserve) is blocked again
    const bobRes = await bob.context.request.post('/api/bookings', {
      data: { outingId: outing.id, guestCount: 0, totalCost: 60 }
    })
    expect(bobRes.status()).toBe(400)
  })

  test('admin create-for-member overrides the pick gate and upserts interest', async () => {
    const res = await adminContext.request.post('/api/admin/bookings/create-for-member', {
      data: {
        userId: dave.member.id,
        outingId: outing.id,
        guests: [],
        memberMeals: { mainCourse: 'Steak Pie', dessert: 'Cheesecake' },
        totalCost: 60,
        paymentStatus: 'pending'
      }
    })
    expect(res.status()).toBe(201)
    const booking = await res.json()
    expect(booking.paymentReference).toContain('-CP-')

    // Dave now appears in the team, picked, with a booking
    const teamRes = await adminContext.request.get(`/api/admin/outings/${outing.id}/team`)
    const teamData = await teamRes.json()
    const daveRow = teamData.team.find((m: any) => m.userId === dave.member.id)
    expect(daveRow).toBeTruthy()
    expect(daveRow.hasBooked).toBeTruthy()
  })
})
