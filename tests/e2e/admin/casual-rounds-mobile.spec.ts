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

  await page.goto(`/admin/casual-rounds/${round.id}`)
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

  await page.goto(`/admin/casual-rounds/${round.id}`)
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
