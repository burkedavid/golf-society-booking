# E2E Tests - Golf Society Booking

End-to-end tests using Playwright for the Golf Society Booking application.

## Quick Start

```bash
# Run ALL E2E tests
npx playwright test

# Run specific test file
npx playwright test tests/e2e/scores/scorecard-flow.spec.ts

# UI Mode (interactive debugging)
npx playwright test --ui

# Headed mode (see browser)
npx playwright test --headed

# Run with verbose output
npx playwright test --reporter=list

# View test report
npx playwright show-report
```

## Test server and database

Use a disposable test database. The suite creates and removes bookings, changes member profiles and society settings, and exercises email announcements. Keep real member data and live delivery credentials out of test runs.

- By default Playwright starts or reuses the app on `http://localhost:3000`. Check the database of any server already running on that port. The runner reads `.env.local` and then `.env`. Existing environment variables take precedence.
- To use an already running isolated server, set `PLAYWRIGHT_BASE_URL` to its origin before starting Playwright. This disables the automatic dev server. Configure that server with its own test database, matching `NEXTAUTH_URL`, and a test email transport. The browser, scoring helpers and cleanup requests use the same origin.
- The setup project signs in through the UI and writes fresh session files under `tests/.auth`. Run it again whenever you change the test database.
- Each spec should remove its own records by ID. The fallback cleanup uses name patterns and only runs when both the app and database use loopback addresses.

## Member UI checks

```bash
npx playwright test member-ui.spec.ts auth/flows.spec.ts member/booking.spec.ts member/scorecard.spec.ts member/outing-detail.spec.ts --project=chromium
npx playwright test ipad-shell.spec.ts --project=iphone --project=ipad --project=ipad-landscape --project=chromium
```

The phone and tablet projects emulate touch devices in Chromium. The layout checks run across platforms. Two pixel comparisons use Windows Chromium baselines for the sign-in masthead and the single row of mobile links. They exclude names, prices and changing event data.

For an intentional visual change, inspect the expected, actual and diff images in `test-results`. On Windows, update just these baselines with `npx playwright test member-ui.spec.ts --project=chromium --update-snapshots`, review the two PNGs in `member/member-ui.spec.ts-snapshots`, then rerun without the update flag.

## Folder Structure

```
tests/
├── .auth/                      # Stored authentication states
│   ├── admin.json
│   └── member.json
└── e2e/
    ├── setup/
    │   └── auth.setup.ts       # Authentication setup (runs before all tests)
    ├── helpers/
    │   └── api.ts              # API helpers for test data management
    ├── auth/
    │   └── flows.spec.ts       # Authentication & profile tests
    ├── member/
    │   ├── booking.spec.ts     # Member booking flow tests
    │   └── scorecard.spec.ts   # Member scorecard entry tests
    ├── admin/
    │   ├── outings.spec.ts     # Admin outing CRUD tests
    │   ├── bookings.spec.ts    # Admin booking management tests
    │   ├── members.spec.ts     # Admin member management tests
    │   ├── courses.spec.ts     # Admin course management tests
    │   ├── settings.spec.ts    # Admin settings tests
    │   └── console-errors.spec.ts # Console error detection
    ├── scores/
    │   ├── leaderboard.spec.ts # Scores & leaderboard tests
    │   └── scorecard-flow.spec.ts # Comprehensive scorecard flow (exact point verification)
    ├── matchplay/
    │   ├── competitions.spec.ts # Matchplay competition tests
    │   ├── tournaments.spec.ts  # Full tournament integration tests
    │   └── bracket-ui.spec.ts   # Bracket UI tests
    ├── fixtures.ts             # Shared test fixtures
    ├── global-teardown.ts      # Cleanup after all tests
    └── README.md
```

## Test Coverage

| Area | File | Description |
|------|------|-------------|
| **Authentication** | `auth/flows.spec.ts` | Login, registration, profile management |
| **Member layout** | `member/member-ui.spec.ts` | Sign-in, small screens, Profile, navigation and visual comparisons |
| **Event day** | `member/outing-detail.spec.ts` | Live leaderboard on Home, dashboard tabs and browser Back |
| **Transfer reference** | `member/manage-booking.spec.ts`, `member/guest-add-refresh.spec.ts` | Member reference visibility and private organiser payment status |
| **Member Booking** | `member/booking.spec.ts` | Dashboard, booking flows, meal selection |
| **Member Scorecard** | `member/scorecard.spec.ts` | Handicap confirmation, score entry |
| **Scorecard Flow** | `scores/scorecard-flow.spec.ts` | **Comprehensive test with exact Stableford point verification** |
| **Leaderboard** | `scores/leaderboard.spec.ts` | Admin score entry, leaderboard, prizes |
| **Admin Outings** | `admin/outings.spec.ts` | Create, edit, delete outings |
| **Admin Bookings** | `admin/bookings.spec.ts` | View and manage bookings |
| **Admin Members** | `admin/members.spec.ts` | Member CRUD, handicap cuts |
| **Admin Courses** | `admin/courses.spec.ts` | Course CRUD, tee management |
| **Admin Settings** | `admin/settings.spec.ts` | System settings, protected routes |
| **Console Errors** | `admin/console-errors.spec.ts` | Detect JavaScript console errors |
| **Matchplay** | `matchplay/competitions.spec.ts` | Competition CRUD, entries, brackets |
| **Tournaments** | `matchplay/tournaments.spec.ts` | Full tournament flows (2-16 players) |
| **Bracket UI** | `matchplay/bracket-ui.spec.ts` | Bracket display and navigation |

## Test accounts

Set `E2E_ADMIN_EMAIL`, `E2E_ADMIN_PASSWORD`, `E2E_MEMBER_EMAIL`, `E2E_MEMBER_PASSWORD` and `E2E_TEST_PASSWORD` for the isolated database. The scoring scenarios use the numbered accounts from `prisma/seed-test.cjs`. Use the first numbered member for the shared member session and match its password to the numbered accounts. Keep these settings out of version control.

## Writing Tests

### Important: Parallel Test Execution

Tests run in parallel by default (`fullyParallel: true`). This has important implications:

**DO NOT run cleanup in `beforeAll`** - it can delete data from parallel test workers:

```typescript
// BAD - This can delete data from other parallel tests!
test.beforeAll(async ({ browser }) => {
  await cleanupOrphanedTestOutings(adminContext) // DON'T DO THIS
})

// GOOD - Only clean up your own data in afterAll
test.afterAll(async () => {
  if (testOuting) {
    await deleteTestOuting(adminContext, testOuting.id)
  }
})
```

### Complex Setup: Use `test.setTimeout()`

For tests with complex `beforeAll` (creating courses, tees, members, etc.), increase the timeout:

```typescript
test.beforeAll(async ({ browser }) => {
  test.setTimeout(120000) // 2 minutes for complex setup

  // Create course, tees, outing, bookings...
})
```

### Use API Helpers for Test Data

```typescript
import {
  createTestOuting,
  deleteTestOuting,
  createTestCourse,
  createTestTee,
  setupOutingCourse,
  uniqueName
} from '../helpers/api'

test.beforeAll(async ({ browser }) => {
  test.setTimeout(120000)

  adminContext = await browser.newContext({
    storageState: path.join(authDir, 'admin.json')
  })

  // Create course with tee for scorecard tests
  testCourse = await createTestCourse(adminContext, {
    name: uniqueName('E2E Course'),
    location: 'Test Location'
  })

  testTee = await createTestTee(adminContext, testCourse.id, {
    name: 'White',
    par: 72,
    courseRating: 72.0,
    slopeRating: 125
  })

  testOuting = await createTestOuting(adminContext, {
    name: uniqueName('E2E Outing'),
    status: 'open',
    allowMemberScoreEntry: true
  })

  // Link course/tee to outing for scorecard functionality
  await setupOutingCourse(adminContext, testOuting.id, testTee.id)
})

test.afterAll(async () => {
  if (testOuting) await deleteTestOuting(adminContext, testOuting.id)
  if (testCourse) await deleteTestCourse(adminContext, testCourse.id)
  await adminContext.close()
})
```

### Use Reliable Locators

```typescript
// Good - data-testid
await page.locator('[data-testid="complete-booking-button"]').click()

// Good - Playwright locators with fallbacks
const button = page.locator('[data-testid="submit"]')
  .or(page.locator('button:has-text("Submit")'))
  .first()

// Good - getByRole for accessible elements
await page.getByRole('button', { name: 'Yes, Continue' }).click()

// Avoid - fragile selectors
await page.locator('button.green-btn').click()
```

### Handle Multiple Elements (Strict Mode)

```typescript
// Use .first() BEFORE isVisible() to avoid strict mode violations
const handicapModal = page.locator('[data-testid="handicap-modal"]')
  .or(page.locator('text=/confirm.*handicap/i'))
  .first() // Add .first() here!

if (await handicapModal.isVisible({ timeout: 5000 })) {
  await expect(handicapModal).toBeVisible()
}

// For buttons with nested text
await page.locator('button:has-text("Front 9")').first().click()
```

### Serial Tests for Shared State

When tests share state and must run in order:

```typescript
test.describe('My Feature', () => {
  test.describe.configure({ mode: 'serial' })

  let sharedData: TestData | null = null

  test.beforeAll(async ({ browser }) => {
    test.setTimeout(120000)
    // Setup shared data...
  })

  test('first test uses shared data', async ({ browser }) => {
    // Uses sharedData
  })

  test('second test also uses shared data', async ({ browser }) => {
    // Uses sharedData
  })
})
```

## Comprehensive Scorecard Flow Test

The `scores/scorecard-flow.spec.ts` test verifies **exact Stableford point calculations**:

- Creates 5 test players with different handicaps and cuts
- Uses WHS formula: `(HI × Slope/113) + (CR - Par)`
- Verifies stroke distribution based on stroke index
- Asserts exact total points for each player
- Verifies leaderboard ordering with countback tiebreakers

Example expected values (Dundonald Links: Slope 135, CR 74, Par 72):
| Player | Handicap | Cuts | Playing H/cap | Expected Points |
|--------|----------|------|---------------|-----------------|
| Alpha | 24.4 | 0 | 29 | 44 |
| Beta | 20 | 2 | 22 | 58 |
| Gamma | 12 | 1 | 14 | 32 |
| Delta | 0 | 0 | 1 | 37 |
| Epsilon | 36 | 0 | 43 | 43 |

## Available Test IDs

| Test ID | Component | Description |
|---------|-----------|-------------|
| `signin-button` | Sign-in page | Submit login form |
| `signup-tab-button` | Sign-in page | Switch to registration |
| `upcoming-events-header` | Dashboard | Main header |
| `book-now-button` | Dashboard | Book outing button |
| `complete-booking-button` | Booking page | Submit booking |
| `bank-transfer-modal` | Booking page | Payment modal |
| `admin-dashboard-header` | Admin dashboard | Main header |
| `player-score-card` | Scores tab | Player score entry card |
| `competitions-header` | Competitions | Main header |
| `handicap-confirmation` | Scorecard | Handicap confirmation modal |
| `pending-scorecards` | My Golf | Pending scorecards section |

## Troubleshooting

### Tests timeout
```bash
# Run with single worker
npx playwright test --workers=1

# Increase global timeout in playwright.config.ts
timeout: 120000
```

### Authentication fails
```bash
rm -rf tests/.auth/*.json
node scripts/reset-test-passwords.cjs
npx playwright test
```

### View failed screenshots
```
test-results/<test-name>-chromium/test-failed-1.png
```

### View error context (page snapshot)
```
test-results/<test-name>-chromium/error-context.md
```

### Debug a specific test
```bash
npx playwright test -g "should login" --debug
```

### Parallel test conflicts
If you see errors like "Outing not found" or "Course not found" during parallel execution:
1. Remove `cleanupOrphaned*` calls from `beforeAll` hooks
2. Only clean up your own test data in `afterAll`
3. Use unique names with timestamps: `uniqueName('E2E Test')`

### Flaky tests under parallel execution
Some tests pass individually but fail when run in parallel due to resource contention:
```bash
# Run with retries for flaky tests
npx playwright test --retries=1

# Run single worker to avoid parallel conflicts
npx playwright test --workers=1

# Run specific flaky test file in isolation
npx playwright test tests/e2e/scores/leaderboard.spec.ts
```

### beforeAll timeout exceeded
Add `test.setTimeout()` at the start of `beforeAll`:
```typescript
test.beforeAll(async ({ browser }) => {
  test.setTimeout(180000) // 3 minutes
  // Complex setup...
})
```
