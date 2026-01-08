/**
 * Script to detect console errors on admin booking pages
 * Helps identify the "4 Issues" shown in the React dev overlay
 */
import { chromium } from 'playwright'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const authPath = path.join(__dirname, '../tests/.auth/admin.json')

async function detectConsoleErrors() {
  console.log('=== Console Error Detection Script ===\n')

  if (!fs.existsSync(authPath)) {
    console.log('Auth file not found. Run "npx playwright test auth.setup.ts" first.')
    return
  }

  const browser = await chromium.launch({ headless: true })
  const context = await browser.newContext({ storageState: authPath })
  const page = await context.newPage()

  const errors = []
  const warnings = []

  // Capture console messages
  page.on('console', msg => {
    const type = msg.type()
    const text = msg.text()

    if (type === 'error') {
      errors.push({ type: 'console.error', text })
    } else if (type === 'warning') {
      warnings.push({ type: 'console.warn', text })
    }
  })

  // Capture page errors (unhandled exceptions)
  page.on('pageerror', err => {
    errors.push({ type: 'pageerror', text: err.message, stack: err.stack })
  })

  // Get outings to test
  console.log('Fetching outings...')
  const api = context.request

  try {
    const outingsRes = await api.get('http://localhost:3000/api/admin/outings')
    if (!outingsRes.ok()) {
      console.log('Failed to fetch outings:', outingsRes.status())
      await browser.close()
      return
    }

    const outings = await outingsRes.json()
    console.log(`Found ${outings.length} outings\n`)

    if (outings.length === 0) {
      console.log('No outings found. Create some test data first.')
      await browser.close()
      return
    }

    // Test each outing page
    for (const outing of outings.slice(0, 3)) {
      console.log(`Testing: ${outing.name}`)
      console.log(`URL: /admin/bookings/${outing.id}\n`)

      errors.length = 0
      warnings.length = 0

      await page.goto(`http://localhost:3000/admin/bookings/${outing.id}`)
      await page.waitForLoadState('networkidle')
      await page.waitForTimeout(2000) // Wait for any async errors

      if (errors.length > 0) {
        console.log(`  ❌ ERRORS (${errors.length}):`)
        errors.forEach((err, i) => {
          console.log(`    ${i + 1}. [${err.type}] ${err.text.substring(0, 200)}`)
          if (err.stack) {
            console.log(`       Stack: ${err.stack.split('\n')[0]}`)
          }
        })
      } else {
        console.log('  ✅ No errors')
      }

      if (warnings.length > 0) {
        console.log(`  ⚠️  WARNINGS (${warnings.length}):`)
        warnings.forEach((warn, i) => {
          console.log(`    ${i + 1}. ${warn.text.substring(0, 200)}`)
        })
      } else {
        console.log('  ✅ No warnings')
      }

      console.log('')
    }

  } catch (err) {
    console.error('Error during testing:', err.message)
  }

  await browser.close()
  console.log('Done!')
}

detectConsoleErrors().catch(console.error)
