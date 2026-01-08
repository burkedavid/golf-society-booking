/**
 * Global Teardown - Runs after ALL tests complete
 *
 * This cleanup runs even if tests fail or timeout, providing
 * a safety net for orphaned test data.
 */

import { chromium } from '@playwright/test'
import path from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const authDir = path.join(__dirname, '.auth')

// Patterns that identify test data
const TEST_COMPETITION_PATTERNS = [
  /E2E/i,
  /Test Competition/i,
  /\d{10,13}/, // Timestamps
  /Bracket UI/i,
  /\d+-Player Tournament/i,
  /Player\d? Wins/i
]

const TEST_OUTING_PATTERNS = [
  /E2E/i,
  /Test Outing/i,
  /\d{10,13}/,
  /Scorecard Test/i,
  /Scorecard Course/i
]

const TEST_COURSE_PATTERNS = [
  /E2E/i,
  /Test Course/i,
  /\d{10,13}/,
  /Scorecard Course/i
]

async function globalTeardown() {
  console.log('\n🧹 Running global teardown cleanup...\n')

  const browser = await chromium.launch()

  try {
    // Try to use admin auth state if it exists
    const adminAuthPath = path.join(authDir, 'admin.json')
    let context

    try {
      // Check if auth file exists before using it
      const fs = await import('fs')
      if (fs.existsSync(adminAuthPath)) {
        context = await browser.newContext({
          storageState: adminAuthPath
        })
      } else {
        console.log('  ℹ️  No auth state found, skipping cleanup')
        await browser.close()
        return
      }
    } catch {
      console.log('  ℹ️  Could not load auth state, skipping cleanup')
      await browser.close()
      return
    }

    const api = context.request
    let totalCleaned = 0

    // Clean up test competitions
    try {
      const compResponse = await api.get('http://localhost:3000/api/admin/competitions')
      if (compResponse.ok()) {
        const competitions = await compResponse.json()
        for (const comp of competitions) {
          if (TEST_COMPETITION_PATTERNS.some(p => p.test(comp.name))) {
            const deleteRes = await api.delete(`http://localhost:3000/api/admin/competitions/${comp.id}`)
            if (deleteRes.ok()) {
              console.log(`  🗑️  Deleted competition: ${comp.name}`)
              totalCleaned++
            }
          }
        }
      }
    } catch (e) {
      console.log('  ⚠️  Could not clean competitions:', (e as Error).message)
    }

    // Clean up test outings
    try {
      const outingResponse = await api.get('http://localhost:3000/api/admin/outings')
      if (outingResponse.ok()) {
        const outings = await outingResponse.json()
        for (const outing of outings) {
          if (TEST_OUTING_PATTERNS.some(p => p.test(outing.name))) {
            const deleteRes = await api.delete(`http://localhost:3000/api/admin/outings/${outing.id}`)
            if (deleteRes.ok()) {
              console.log(`  🗑️  Deleted outing: ${outing.name}`)
              totalCleaned++
            }
          }
        }
      }
    } catch (e) {
      console.log('  ⚠️  Could not clean outings:', (e as Error).message)
    }

    // Clean up test courses
    try {
      const courseResponse = await api.get('http://localhost:3000/api/admin/courses')
      if (courseResponse.ok()) {
        const result = await courseResponse.json()
        const courses = result.courses || result
        for (const course of courses) {
          if (TEST_COURSE_PATTERNS.some(p => p.test(course.name))) {
            const deleteRes = await api.delete(`http://localhost:3000/api/admin/courses/${course.id}`)
            if (deleteRes.ok()) {
              console.log(`  🗑️  Deleted course: ${course.name}`)
              totalCleaned++
            }
          }
        }
      }
    } catch (e) {
      console.log('  ⚠️  Could not clean courses:', (e as Error).message)
    }

    await context.close()

    if (totalCleaned > 0) {
      console.log(`\n✅ Global teardown cleaned up ${totalCleaned} test item(s)\n`)
    } else {
      console.log('\n✅ No orphaned test data found\n')
    }
  } catch (error) {
    console.log('⚠️  Global teardown encountered an error:', (error as Error).message)
  } finally {
    await browser.close()
  }
}

export default globalTeardown
