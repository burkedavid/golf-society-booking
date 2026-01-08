const { chromium } = require('@playwright/test')
const fs = require('fs')
const path = require('path')

const authPath = path.join(__dirname, '../tests/.auth/admin.json')

async function checkConsoleErrors() {
  console.log('Starting console error check...')
  console.log('Auth path:', authPath)
  console.log('File exists:', fs.existsSync(authPath))

  if (!fs.existsSync(authPath)) {
    console.log('Auth file not found at:', authPath)
    return
  }

  console.log('Launching browser...')
  const browser = await chromium.launch()
  const context = await browser.newContext({ storageState: authPath })
  const page = await context.newPage()

  const errors = []
  const warnings = []

  page.on('console', msg => {
    if (msg.type() === 'error') errors.push(msg.text())
    else if (msg.type() === 'warning') warnings.push(msg.text())
  })
  page.on('pageerror', err => errors.push('PAGE ERROR: ' + err.message))

  console.log('Fetching outings...')
  const api = context.request
  const outingsRes = await api.get('http://localhost:3000/api/admin/outings')
  const outings = await outingsRes.json()
  console.log('Found', outings.length, 'outings')

  if (outings.length > 0) {
    console.log('Checking:', outings[0].name)
    await page.goto('http://localhost:3000/admin/bookings/' + outings[0].id)
    await page.waitForLoadState('networkidle')
    console.log('Page loaded, waiting for errors...')
    await page.waitForTimeout(3000)

    console.log('\n=== ERRORS (' + errors.length + ') ===')
    errors.forEach((e, i) => console.log((i+1) + '. ' + e.substring(0, 500)))
    console.log('\n=== WARNINGS (' + warnings.length + ') ===')
    warnings.forEach((w, i) => console.log((i+1) + '. ' + w.substring(0, 500)))
  } else {
    console.log('No outings found')
  }

  await browser.close()
  console.log('Done!')
}

checkConsoleErrors().catch(console.error)
