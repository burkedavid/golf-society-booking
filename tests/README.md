# Test Suite

Tests for the Golf Society Booking application.

## Test Structure

```
tests/
├── e2e/                    # Playwright browser tests (*.spec.ts)
│   ├── setup/              # Auth setup (login, save state)
│   ├── admin/              # Admin pages (members, bookings, courses, outings, settings)
│   ├── auth/               # Login, registration, logout, password reset
│   ├── bookings/           # Late menu addition, edge cases
│   ├── matchplay/          # Bracket UI, competitions, tournaments
│   ├── member/             # Dashboard, booking flow, scorecard, stray-zeros
│   ├── scores/             # Leaderboard, scorecard flow, 4-ball groups, full round sim
│   ├── helpers/            # Shared API helpers, scoring client, DB cleanup, wait utils
│   ├── fixtures.ts         # Playwright fixtures
│   └── global-teardown.ts  # Cleans up orphaned test data after all tests
├── integration/            # Vitest API-level tests (*.test.ts) — need running server
│   └── scores/
│       └── competition-e2e.test.ts  # 50-player competition via API calls
├── unit/                   # Vitest unit tests (*.test.ts) — pure logic, no server
│   ├── api/                # API route logic, authorization, course/member management
│   ├── bookings/           # Booking validation, capacity, API
│   ├── emails/             # Email template rendering
│   ├── leaderboard/        # Position calculation, ties, edge cases
│   ├── matchplay/          # Bracket generation, draw, match results
│   ├── scoring/            # Stableford, handicaps, admin card entry, prizes
│   └── utils/              # Utilities, rate limiting, login tracking, captcha
└── load/                   # Load tests (standalone)
    └── scorecard-load-test.js
```

## Running Tests

```bash
# --- Unit tests (Vitest) ---
npx vitest run                # Run all unit + integration tests
npm run test                  # Watch mode
npx vitest run tests/unit/scoring/stableford.test.ts  # Single file

# --- E2E tests (Playwright) ---
npm run test:e2e:local        # Against local Docker DB (recommended)
npm run test:e2e              # Standard

# --- Integration tests (Vitest, needs running server + Docker DB) ---
npx vitest run tests/integration/scores/competition-e2e.test.ts
```

## Test Types

| Type | Runner | Location | What it tests |
|------|--------|----------|---------------|
| **Unit** | Vitest | `tests/unit/` | Pure functions — scoring, validation, brackets |
| **Integration** | Vitest | `tests/integration/` | Multi-endpoint API workflows against running server |
| **E2E** | Playwright | `tests/e2e/` | Full browser flows — login, booking, scorecard UI |
| **Load** | k6/custom | `tests/load/` | Concurrent scorecard submissions |

## File naming conventions

- `*.spec.ts` in `e2e/` = Playwright (browser-based)
- `*.test.ts` in `unit/` or `integration/` = Vitest (no browser)

**Important**: Never put Vitest imports (`from 'vitest'`) in `tests/e2e/` — Playwright will crash with `Symbol($$jest-matchers-object)` conflict.

## E2E Test Isolation Rules

Tests run in parallel (`fullyParallel: true` in `playwright.config.ts`). Each spec file's `beforeAll` creates its own test data and `afterAll` cleans it up.

**Critical**: Do NOT call `cleanupOrphanedTestOutings()` or `cleanupOrphanedTestCourses()` in `beforeAll`. These use broad patterns (`/E2E/i`, `/\d{10,13}/`) that delete other parallel workers' data. Orphan cleanup is handled by `global-teardown.ts` which runs after ALL tests complete.

```typescript
// WRONG — deletes other workers' data during parallel execution
test.beforeAll(async () => {
  await cleanupOrphanedTestOutings(adminContext) // DON'T DO THIS
})

// RIGHT — create unique data, clean up only your own in afterAll
test.beforeAll(async () => {
  testOuting = await createTestOuting(adminContext, {
    name: `MySpec-${Date.now()}`,  // Unique prefix
  })
})

test.afterAll(async () => {
  if (testOuting) await deleteTestOuting(adminContext, testOuting.id)
})
```

## E2E Auth Setup

The `setup/auth.setup.ts` project runs first and saves auth state to `tests/e2e/.auth/`:
- `admin.json` — admin session
- `member.json` — member session (testmember1@test.com)

Tests use stored auth via `storageState`:
```typescript
const context = await browser.newContext({
  storageState: path.join(authDir, 'admin.json')
})
```

## Adding New Tests

**Unit test**: Create `tests/unit/<feature>/<name>.test.ts`, import from `@/lib/...`

**E2E test**: Create `tests/e2e/<area>/<name>.spec.ts`, use stored auth, create/cleanup own test data

**Integration test**: Create `tests/integration/<feature>/<name>.test.ts`, import from `vitest`

## Configuration

- **Vitest**: `vitest.config.ts` — runs `tests/**/*.test.ts`
- **Playwright**: `playwright.config.ts` — runs `tests/e2e/**/*.spec.ts`
- **Playwright ignores**: `**/_archive/**`
