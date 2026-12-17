import { test, expect } from '@playwright/test'
import path from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const adminAuthFile = path.join(__dirname, '../../.auth/admin.json')

test('mobile scoring screen: finish bar visible above bottom nav', async ({ browser }) => {
  const context = await browser.newContext({
    storageState: adminAuthFile,
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  })
  const page = await context.newPage()

  // Create a fresh matchplay round via API
  const courseRes = await context.request.post('/api/admin/courses', {
    data: { name: `Mobile Check GC ${Date.now()}`, location: 'Test' },
  })
  const course = (await courseRes.json()).course
  const holes = Array.from({ length: 18 }, (_, i) => ({ hole: i + 1, par: 4, strokeIndex: i + 1 }))
  const teeRes = await context.request.post(`/api/admin/courses/${course.id}/tees`, {
    data: { name: 'White', gender: 'mens', par: 72, courseRating: 72, slopeRating: 125, holes },
  })
  const tee = (await teeRes.json()).tee
  const roundRes = await context.request.post('/api/casual-rounds', {
    data: {
      teeId: tee.id,
      format: 'matchplay',
      players: [
        { name: 'x', handicapIndex: 15 },
        { name: 'Longname McOpponentface', handicapIndex: 2 },
      ],
    },
  })
  const round = (await roundRes.json()).round

  await page.goto(`/casual-rounds/${round.id}`)
  await expect(page.getByTestId('hole-title')).toHaveText('Hole 1', { timeout: 15000 })

  // Finish button must be genuinely clickable (not buried under the bottom nav)
  const finish = page.getByTestId('finish-round')
  await expect(finish).toBeVisible()
  const box = await finish.boundingBox()
  const viewportHeight = 844
  expect(box, 'finish button has a bounding box').toBeTruthy()
  expect(box!.y + box!.height, 'finish button fully on screen').toBeLessThan(viewportHeight)
  // The admin bottom nav occupies the last 64px - the button must clear it
  expect(box!.y + box!.height, 'finish button clears the bottom nav').toBeLessThanOrEqual(viewportHeight - 64)

  // Player name and the shots chip both visible on the stacked mobile row
  await expect(page.getByTestId('player-row-1').getByText('IGSS Administrator')).toBeVisible()
  await expect(page.getByTestId('shots-chip-1')).toBeVisible()

  await page.screenshot({ path: 'test-results/mobile-scoring-check.png', fullPage: false })

  // Cleanup
  await context.request.delete(`/api/casual-rounds/${round.id}`)
  await context.request.delete(`/api/admin/courses/${course.id}`)
  await context.close()
})

test('mobile fourball: team cards and sticky scoreboard fit a 390px screen', async ({ browser }) => {
  const context = await browser.newContext({
    storageState: adminAuthFile,
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  })
  const page = await context.newPage()

  const courseRes = await context.request.post('/api/admin/courses', {
    data: { name: `Mobile Fourball GC ${Date.now()}`, location: 'Test' },
  })
  const course = (await courseRes.json()).course
  const holes = Array.from({ length: 18 }, (_, i) => ({ hole: i + 1, par: 4, strokeIndex: i + 1 }))
  const teeRes = await context.request.post(`/api/admin/courses/${course.id}/tees`, {
    data: { name: 'White', gender: 'mens', par: 72, courseRating: 72, slopeRating: 125, holes },
  })
  const tee = (await teeRes.json()).tee
  const roundRes = await context.request.post('/api/casual-rounds', {
    data: {
      teeId: tee.id,
      format: 'fourball_matchplay',
      players: [
        { name: 'x', handicapIndex: 15, team: 1 },
        { name: 'Longname Partnerface', handicapIndex: 8, team: 1 },
        { name: 'Opponent One', handicapIndex: 4, team: 2 },
        { name: 'Opponent McTwo', handicapIndex: 22, team: 2 },
      ],
    },
  })
  const round = (await roundRes.json()).round

  await page.goto(`/casual-rounds/${round.id}`)
  await expect(page.getByTestId('hole-title')).toHaveText('Hole 1', { timeout: 15000 })

  // Finish button clears the bottom nav (last 64px of the screen)
  const finish = page.getByTestId('finish-round')
  await expect(finish).toBeVisible()
  const box = await finish.boundingBox()
  expect(box).toBeTruthy()
  expect(box!.y + box!.height).toBeLessThanOrEqual(844 - 64)

  // The two-team scoreboard fits the viewport width (no horizontal overflow)
  const statusBox = await page.getByTestId('match-status').boundingBox()
  expect(statusBox).toBeTruthy()
  expect(statusBox!.width).toBeLessThanOrEqual(390)
  const bodyOverflow = await page.evaluate(() => document.body.scrollWidth > document.body.clientWidth)
  expect(bodyOverflow).toBe(false)

  // Both team cards render
  await expect(page.getByText('Team 1', { exact: true })).toBeVisible()
  await expect(page.getByText('Team 2', { exact: true })).toBeVisible()

  await context.request.delete(`/api/casual-rounds/${round.id}`)
  await context.request.delete(`/api/admin/courses/${course.id}`)
  await context.close()
})

/**
 * Solo strokeplay on a 375px iPhone (SE / mini width - the tightest case).
 * The solo sticky bar carries two chips plus a capped badge, and the per-hole
 * chip combines "net N · N pts", so this is where the layout is most at risk.
 */
test('mobile solo strokeplay: 375px layout fits with no horizontal overflow', async ({ browser }) => {
  const context = await browser.newContext({
    storageState: adminAuthFile,
    viewport: { width: 375, height: 812 },
    isMobile: true,
    hasTouch: true,
  })
  const page = await context.newPage()

  const courseRes = await context.request.post('/api/admin/courses', {
    data: { name: `Mobile Solo GC ${Date.now()}`, location: 'Test' },
  })
  const course = (await courseRes.json()).course
  const holes = Array.from({ length: 18 }, (_, i) => ({ hole: i + 1, par: 4, strokeIndex: i + 1 }))
  const teeRes = await context.request.post(`/api/admin/courses/${course.id}/tees`, {
    data: { name: 'White', gender: 'mens', par: 72, courseRating: 72, slopeRating: 125, holes },
  })
  const tee = (await teeRes.json()).tee
  const roundRes = await context.request.post('/api/casual-rounds', {
    data: {
      teeId: tee.id,
      format: 'strokeplay',
      allowance: 100,
      players: [{ name: 'x', handicapIndex: 24 }],
    },
  })
  const round = (await roundRes.json()).round

  // A pickup on hole 1 so the "capped" badge is present in the worst case
  await context.request.put(`/api/casual-rounds/${round.id}/scores`, {
    data: { scores: [{ position: 1, holes: [{ hole: 1, gross: 0 }, { hole: 2, gross: 4 }] }] },
  })

  await page.goto(`/casual-rounds/${round.id}`)
  await expect(page.getByTestId('solo-totals')).toBeVisible({ timeout: 20000 })

  // Nothing overflows the viewport horizontally
  const overflow = await page.evaluate(() => ({
    scrollWidth: document.body.scrollWidth,
    clientWidth: document.body.clientWidth,
  }))
  expect(overflow.scrollWidth, 'no horizontal scroll').toBeLessThanOrEqual(overflow.clientWidth)

  // The solo bar shows both numbers plus the capped badge, and fits the width
  const solo = page.getByTestId('solo-totals')
  await expect(solo).toContainText('pts')
  await expect(solo).toContainText('net')
  await expect(solo).toContainText('capped')
  const soloBox = await solo.boundingBox()
  expect(soloBox!.width, 'solo totals fit the viewport').toBeLessThanOrEqual(375)

  // Finish button still clears the bottom nav
  const finish = page.getByTestId('finish-round')
  const finishBox = await finish.boundingBox()
  expect(finishBox!.y + finishBox!.height, 'finish clears the bottom nav').toBeLessThanOrEqual(812 - 64)

  // The last player card is not buried under the sticky bar
  const rowBox = await page.getByTestId('player-row-1').boundingBox()
  expect(rowBox!.y + rowBox!.height, 'player row above the sticky bar').toBeLessThan(finishBox!.y)

  await page.screenshot({ path: 'test-results/mobile-solo-strokeplay.png', fullPage: false })

  await context.request.delete(`/api/casual-rounds/${round.id}`)
  await context.request.delete(`/api/admin/courses/${course.id}`)
  await context.close()
})

test('mobile wizard: 375px format step with the 3-button allowance toggle', async ({ browser }) => {
  const context = await browser.newContext({
    storageState: adminAuthFile,
    viewport: { width: 375, height: 812 },
    isMobile: true,
    hasTouch: true,
  })
  const page = await context.newPage()

  const courseRes = await context.request.post('/api/admin/courses', {
    data: { name: `Mobile Wizard GC ${Date.now()}`, location: 'Test' },
  })
  const course = (await courseRes.json()).course
  const holes = Array.from({ length: 18 }, (_, i) => ({ hole: i + 1, par: 4, strokeIndex: i + 1 }))
  await context.request.post(`/api/admin/courses/${course.id}/tees`, {
    data: { name: 'White', gender: 'mens', par: 72, courseRating: 72, slopeRating: 125, holes },
  })

  await page.goto('/casual-rounds')
  await page.getByRole('button', { name: 'New Round' }).click({ timeout: 20000 })
  const search = page.getByTestId('course-search')
  if (await search.isVisible().catch(() => false)) await search.fill(course.name)
  await page.getByText(course.name).first().click()
  await page.getByText('White', { exact: true }).first().click()

  // Strokeplay card opens the shared 3-button allowance toggle
  await page.getByTestId('format-strokeplay').click()
  for (const a of [100, 95, 85]) {
    await expect(page.getByTestId(`allowance-${a}`)).toBeVisible()
  }
  // All three buttons share one row and each keeps a 44px touch target
  const boxes = await Promise.all(
    [100, 95, 85].map(a => page.getByTestId(`allowance-${a}`).boundingBox())
  )
  expect(boxes[0]!.y, 'allowance buttons share a row').toBeCloseTo(boxes[2]!.y, 0)
  for (const box of boxes) {
    expect(box!.height, 'touch target at least 44px').toBeGreaterThanOrEqual(44)
  }
  // Selecting 85% marks that button (and only that button) as chosen
  const selected = page.getByTestId('allowance-100')
  const colour = await selected.evaluate(button => getComputedStyle(button).backgroundColor)
  await page.getByTestId('allowance-85').click()
  await expect(page.getByTestId('allowance-85')).toHaveCSS('background-color', colour)
  await expect(selected).not.toHaveCSS('background-color', colour)
  await expect(page.getByTestId('allowance-95')).not.toHaveCSS('background-color', colour)
  await expect(page.getByText('Tighter allowance')).toBeVisible()

  const overflow = await page.evaluate(() => ({
    scrollWidth: document.body.scrollWidth,
    clientWidth: document.body.clientWidth,
  }))
  expect(overflow.scrollWidth, 'no horizontal scroll on the format step').toBeLessThanOrEqual(overflow.clientWidth)

  await page.screenshot({ path: 'test-results/mobile-wizard-formats.png', fullPage: false })

  await context.request.delete(`/api/admin/courses/${course.id}`)
  await context.close()
})
