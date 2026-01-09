import { defineConfig, devices } from '@playwright/test'
import dotenv from 'dotenv'
import path from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

// Load test environment variables
// .env.test.local contains Docker DATABASE_URL and test credentials
// .env.docker is fallback with same values
// NEXTAUTH_SECRET must match across all envs for auth state to work
dotenv.config({ path: path.resolve(__dirname, '.env.test.local') })
dotenv.config({ path: path.resolve(__dirname, '.env.docker') })

/**
 * Playwright configuration for Golf Society Booking App
 * @see https://playwright.dev/docs/test-configuration
 */
export default defineConfig({
  testDir: './tests/e2e',

  /* Global teardown - cleans up orphaned test data after all tests */
  globalTeardown: './tests/e2e/global-teardown.ts',

  /* Ignore archived tests */
  testIgnore: ['**/_archive/**'],

  /* Run tests in files in parallel */
  fullyParallel: true,

  /* Fail the build on CI if you accidentally left test.only in the source code */
  forbidOnly: !!process.env.CI,

  /* Retry on CI only */
  retries: process.env.CI ? 2 : 0,

  /* Opt out of parallel tests on CI */
  workers: process.env.CI ? 1 : undefined,

  /* Reporter to use */
  reporter: [
    ['html', { open: 'never' }],
    ['list']
  ],

  /* Global timeout for each test */
  timeout: 60000,

  /* Shared settings for all the projects below */
  use: {
    /* Base URL to use in actions like `await page.goto('/')` */
    baseURL: process.env.PLAYWRIGHT_BASE_URL || 'http://localhost:3000',

    /* Collect trace when retrying the failed test */
    trace: 'on-first-retry',

    /* Screenshot on failure */
    screenshot: 'only-on-failure',

    /* Video on failure */
    video: 'on-first-retry',
  },

  /* Configure projects for major browsers */
  projects: [
    /* Setup project - runs auth before tests */
    {
      name: 'setup',
      testMatch: /.*\.setup\.ts/,
    },

    /* Desktop Chrome */
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
      },
      dependencies: ['setup'],
    },

    /* Mobile viewport - disabled until webkit is installed */
    // {
    //   name: 'mobile',
    //   use: {
    //     ...devices['iPhone 14'],
    //   },
    //   dependencies: ['setup'],
    // },
  ],

  /* Run your local dev server before starting the tests */
  /* Webserver uses DATABASE_URL from .env.test.local (loaded above) */
  webServer: {
    command: 'npm run dev',
    url: 'http://localhost:3000',
    reuseExistingServer: !process.env.CI,
    timeout: 120 * 1000,
    env: {
      ...process.env,
    },
  },
})
