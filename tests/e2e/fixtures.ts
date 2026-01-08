import { test as base } from '@playwright/test'
import path from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const authDir = path.join(__dirname, '../.auth')

/**
 * Extended test fixtures with pre-authenticated contexts
 */
export const test = base.extend<{
  memberPage: typeof base
  adminPage: typeof base
}>({
  // Use stored member authentication
  storageState: path.join(authDir, 'member.json'),
})

/**
 * Test fixture for admin-only tests
 */
export const adminTest = base.extend({
  storageState: path.join(authDir, 'admin.json'),
})

/**
 * Test fixture for unauthenticated tests
 */
export const unauthenticatedTest = base.extend({
  storageState: { cookies: [], origins: [] },
})

export { expect } from '@playwright/test'
