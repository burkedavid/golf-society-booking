/**
 * Database cleanup utilities for E2E tests.
 * Runs against the local Docker PostgreSQL database.
 *
 * Usage:
 *   import { cleanupTestData, cleanupHandicapCuts } from '../helpers/db-cleanup'
 *   await cleanupTestData('PW-%')  // Clean outings/courses with prefix
 *   await cleanupHandicapCuts()     // Clear all test member cuts
 */

import { execSync } from 'child_process'

const DB_HOST = process.env.TEST_DB_HOST || 'localhost'
const DB_PORT = process.env.TEST_DB_PORT || '5434'
const DB_USER = process.env.TEST_DB_USER || 'postgres'
const DB_PASS = process.env.TEST_DB_PASS || 'postgres'
const DB_NAME = process.env.TEST_DB_NAME || 'golf_society_test'

function runSQL(sql: string): boolean {
  try {
    execSync(
      `PGPASSWORD=${DB_PASS} psql -h ${DB_HOST} -p ${DB_PORT} -U ${DB_USER} -d ${DB_NAME} -c "${sql.replace(/"/g, '\\"')}"`,
      { stdio: 'pipe' }
    )
    return true
  } catch {
    return false
  }
}

/**
 * Clean up outings and courses matching a name prefix.
 * Cascades to bookings, scores, hole_scores, etc.
 */
export function cleanupTestData(namePrefix: string): boolean {
  return runSQL(
    `DELETE FROM outings WHERE name LIKE '${namePrefix}'; DELETE FROM courses WHERE name LIKE '${namePrefix}';`
  )
}

/**
 * Clear all handicap cuts for test members (testmember*@test.com).
 * Ensures deterministic handicap calculations in tests.
 */
export function cleanupHandicapCuts(): boolean {
  return runSQL(
    `DELETE FROM handicap_cuts WHERE "userId" IN (SELECT id FROM users WHERE email LIKE 'testmember%');`
  )
}

/**
 * Full cleanup for competition E2E tests.
 * Cleans outings, courses, and handicap cuts.
 */
export function cleanupCompetitionTestData(prefix: string = 'PW-%'): void {
  cleanupTestData(prefix)
  cleanupHandicapCuts()
}

/**
 * Delete a specific outing by ID (with cascade).
 */
export function deleteOuting(outingId: string): boolean {
  return runSQL(`DELETE FROM outings WHERE id = '${outingId}';`)
}

/**
 * Delete a specific course by ID (with cascade).
 */
export function deleteCourse(courseId: string): boolean {
  return runSQL(`DELETE FROM courses WHERE id = '${courseId}';`)
}
