# E2E Tests - Golf Society Booking

End-to-end tests using Playwright for the Golf Society Booking application.

## Quick Start

```bash
# Run all tests
npx playwright test

# Run specific folder
npx playwright test tests/e2e/auth/
npx playwright test tests/e2e/admin/
npx playwright test tests/e2e/member/

# Run specific test file
npx playwright test tests/e2e/matchplay/tournaments.spec.ts

# UI Mode (interactive debugging)
npx playwright test --ui

# Headed mode (see browser)
npx playwright test --headed

# Run with verbose output
npx playwright test --reporter=list

# View test report
npx playwright show-report
```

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
    │   └── settings.spec.ts    # Admin settings tests
    ├── scores/
    │   └── leaderboard.spec.ts # Scores & leaderboard tests
    ├── matchplay/
    │   ├── competitions.spec.ts # Matchplay competition tests
    │   └── tournaments.spec.ts  # Full tournament integration tests
    ├── fixtures.ts             # Shared test fixtures
    └── README.md
```

## Test Coverage

| Area | File | Tests | Status |
|------|------|-------|--------|
| **Authentication** | `auth/flows.spec.ts` | 21 | ✅ Passing |
| **Member Booking** | `member/booking.spec.ts` | 21 | ✅ Passing |
| **Member Scorecard** | `member/scorecard.spec.ts` | 9 | ✅ Passing |
| **Admin Outings** | `admin/outings.spec.ts` | 14 | ✅ Passing |
| **Admin Bookings** | `admin/bookings.spec.ts` | 16 | ✅ Passing |
| **Admin Members** | `admin/members.spec.ts` | 27 | ✅ Passing |
| **Admin Courses** | `admin/courses.spec.ts` | 19 | ✅ Passing |
| **Admin Settings** | `admin/settings.spec.ts` | 26 | ✅ Passing |
| **Scores/Leaderboard** | `scores/leaderboard.spec.ts` | 23 | ✅ Passing |
| **Matchplay Competitions** | `matchplay/competitions.spec.ts` | 26 | ✅ Passing |
| **Matchplay Tournaments** | `matchplay/tournaments.spec.ts` | 8 | ✅ Passing |

**Total: 210 tests**

### All Tests Verified Passing
- **auth/flows.spec.ts** - Login, registration, profile management
- **member/booking.spec.ts** - Dashboard, booking flows, meal selection
- **member/scorecard.spec.ts** - Handicap confirmation, score entry, stableford calculation
- **admin/outings.spec.ts** - Create, edit, delete outings
- **admin/bookings.spec.ts** - View and manage bookings
- **admin/members.spec.ts** - Member CRUD, search, roles, subscriptions, handicap cuts
- **admin/courses.spec.ts** - Course CRUD, tee management, hole data
- **admin/settings.spec.ts** - System settings, member directory, protected routes, mobile responsiveness
- **scores/leaderboard.spec.ts** - Score entry, leaderboard, prizes
- **matchplay/competitions.spec.ts** - Competition CRUD, entries, brackets
- **matchplay/tournaments.spec.ts** - Full tournament flows (2-16 players)

## Environment Setup

Create `.env.test.local` in project root:

```env
E2E_MEMBER_EMAIL=<member-test-email>
E2E_MEMBER_PASSWORD=<member-test-password>
E2E_ADMIN_EMAIL=<admin-test-email>
E2E_ADMIN_PASSWORD=<admin-test-password>
```

### Reset Test Passwords

```bash
node scripts/reset-test-passwords.cjs
```

## Writing Tests

### Use API Helpers for Test Data

```typescript
import { createTestOuting, deleteTestOuting, uniqueName } from '../helpers/api'

test.beforeAll(async ({ browser }) => {
  adminContext = await browser.newContext({
    storageState: path.join(authDir, 'admin.json')
  })
  testOuting = await createTestOuting(adminContext, {
    name: uniqueName('Test Outing'),
    status: 'open'
  })
})

test.afterAll(async () => {
  await deleteTestOuting(adminContext, testOuting.id)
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

// Avoid - fragile selectors
await page.locator('button.green-btn').click()
```

### Handle Multiple Elements

```typescript
// Use .first() to avoid strict mode violations
const card = page.locator('[data-testid="player-card"]').first()

// Use .or() for fallback locators
const content = page.locator('[data-testid="header"]')
  .or(page.locator('h1'))
  .first()

// Safe visibility check
if (await element.isVisible({ timeout: 3000 }).catch(() => false)) {
  await element.click()
}
```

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

## Troubleshooting

### Tests timeout
```bash
npx playwright test --workers=1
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

### Debug a specific test
```bash
npx playwright test -g "should login" --debug
```
