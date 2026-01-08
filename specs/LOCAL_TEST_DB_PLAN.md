# Local Test Database Plan

## Objective
1. Set up local PostgreSQL in Docker for E2E tests
2. **Fix tests to be self-contained** - create own data via API, don't rely on existing data

---

## Part 1: Test Data Independence Audit

### Current Status

| File | Creates Own Data | Relies on Existing | Needs Fix |
|------|------------------|-------------------|-----------|
| auth/flows.spec.ts | Partial | Yes (seeded users) | No* |
| admin/bookings.spec.ts | ✅ API | No | No |
| admin/outings.spec.ts | ✅ API | No | No |
| admin/courses.spec.ts | ✅ API | No | ✅ FIXED |
| admin/members.spec.ts | ✅ API | Partial | No |
| admin/settings.spec.ts | ✅ API | No | ✅ FIXED |
| member/booking.spec.ts | ✅ API | No | No |
| member/scorecard.spec.ts | ✅ API | No | ✅ FIXED |
| scores/leaderboard.spec.ts | ✅ API | No | No |
| matchplay/competitions.spec.ts | ✅ API | No | No |
| matchplay/tournaments.spec.ts | ✅ API | No | No |
| matchplay/bracket-ui.spec.ts | ✅ API | No | No |

*auth tests can rely on seeded users since they test authentication

### Files Fixed (2025-01-08)

#### 1. `admin/courses.spec.ts` - ✅ FIXED
**Solution**: Added `createTestCourse()` helper. Tests now create 2 test courses in `beforeAll` and clean up in `afterAll`.

#### 2. `member/scorecard.spec.ts` - ✅ FIXED
**Solution**: Tests create a past outing with `allowMemberScoreEntry: true` and a booking for the test member in `beforeAll`.

#### 3. `admin/settings.spec.ts` - ✅ FIXED
**Solution**: Tests create 2 test members in `beforeAll` for directory tests, cleaned up in `afterAll`.

---

## Part 2: Local Database Setup

### Docker Configuration

**`docker-compose.test.yml`**:
```yaml
version: '3.8'
services:
  test-db:
    image: postgres:15-alpine
    container_name: golf-society-test-db
    environment:
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: postgres
      POSTGRES_DB: golf_society_test
    ports:
      - "5434:5432"
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U postgres"]
      interval: 5s
      timeout: 5s
      retries: 5
```

### Environment Files

**`.env.test.local`** (for Docker):
```env
DATABASE_URL="postgresql://postgres:postgres@localhost:5434/golf_society_test"
NEXTAUTH_URL="http://localhost:3000"
NEXTAUTH_SECRET="test-secret-for-e2e-tests"

# Test credentials (set your own secure passwords)
E2E_MEMBER_EMAIL=testmember1@test.com
E2E_MEMBER_PASSWORD=<your-test-password>
E2E_TEST_PASSWORD=<your-test-password>
E2E_ADMIN_EMAIL=admin@irishgolfsocietyscotland.com
E2E_ADMIN_PASSWORD=<your-admin-password>
```

**`.env.test.neon`** (backup for switching):
```env
DATABASE_URL="postgresql://neondb_owner:xxx@ep-xxx.neon.tech/neondb?sslmode=require"
# ... same credentials
```

---

## Part 3: API Helpers to Add

### New Helper Functions Needed

**`tests/e2e/helpers/api.ts`** - Add:

```typescript
// Course helpers
export async function createTestCourse(context: BrowserContext, config: {
  name: string
  location?: string
  par?: number
  slopeRating?: number
  courseRating?: number
}): Promise<TestCourse>

export async function deleteTestCourse(context: BrowserContext, id: string): Promise<void>

// Scorecard helpers
export async function createTestScorecard(context: BrowserContext, config: {
  outingId: string
  odingId: string
  userId: string
  scores?: number[]
}): Promise<TestScorecard>
```

---

## Part 4: NPM Scripts

```json
{
  "docker:test:up": "docker-compose -f docker-compose.test.yml up -d --wait",
  "docker:test:down": "docker-compose -f docker-compose.test.yml down",
  "docker:test:reset": "docker-compose -f docker-compose.test.yml down -v && docker-compose -f docker-compose.test.yml up -d --wait",
  "db:test:push": "dotenv -e .env.test.local -- npx prisma db push",
  "db:test:seed": "dotenv -e .env.test.local -- node prisma/seed-test.cjs",
  "db:test:setup": "npm run db:test:push && npm run db:test:seed",
  "test:e2e:local": "npm run docker:test:up && npm run db:test:setup && npx playwright test",
  "test:e2e:neon": "cp .env.test.neon .env.test.local && npx playwright test"
}
```

---

## Part 5: Seed Script

**`prisma/seed-test.cjs`** creates:
- Admin user (password from E2E_ADMIN_PASSWORD env var)
- 30 Test Members (testmember1-30@test.com, password from E2E_TEST_PASSWORD)
- Seamus demo member (seamus@email.com, password from E2E_MEMBER_PASSWORD)
- Common menu options

**Note**: Seed only creates users. Tests create their own outings/courses/bookings via API.

---

## Implementation Order

### Phase 1: Setup ✅ COMPLETED (2025-01-08)
1. ✅ Created `docker-compose.test.yml` - PostgreSQL 15 on port 5434
2. ✅ Created `.env.docker` - Local Docker PostgreSQL config
3. ✅ Created `prisma/seed-test.cjs` - Seeds 30 test members + admin
4. ✅ Added npm scripts to `package.json`:
   - `docker:up/down/reset` - Docker management
   - `dev:local` - Run dev server with local DB
   - `db:push:local`, `db:migrate:local`, `db:seed:local`, `db:studio:local`
   - `test:e2e:local` - Run E2E tests against local DB
   - `db:setup:local` - Full local setup in one command
5. ✅ Added `dotenv-cli` as dev dependency
6. ✅ Updated README with database switching instructions

### Phase 2: Fix Tests ✅ COMPLETED
8. ✅ Add `createTestCourse()` helper to `tests/e2e/helpers/api.ts`
9. ✅ Fix `admin/courses.spec.ts` - create courses via API
10. ✅ Fix `member/scorecard.spec.ts` - create scorecard data via API
11. ✅ Fix `admin/settings.spec.ts` - create test members for directory

### Phase 3: Verify
12. Run all E2E tests against local Docker DB
13. Verify tests pass
14. Switch to Neon and verify tests still pass

---

## Files to Create/Modify

| File | Action |
|------|--------|
| `docker-compose.test.yml` | Create |
| `.env.test.local` | Modify (add DATABASE_URL) |
| `.env.test.neon` | Create (backup) |
| `prisma/seed-test.cjs` | Create |
| `package.json` | Modify (add scripts) |
| `tests/e2e/helpers/api.ts` | Modify (add course helpers) |
| `tests/e2e/admin/courses.spec.ts` | Modify (fix data setup) |
| `tests/e2e/member/scorecard.spec.ts` | Modify (fix data setup) |
| `tests/e2e/admin/settings.spec.ts` | Modify (fix data setup) |

---

## Ready?

Confirm and I'll implement in order:
1. Docker + env setup
2. Seed script
3. Fix the 3 problematic test files
4. Run tests to verify
