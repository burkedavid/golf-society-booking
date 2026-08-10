# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Mobile-First Design (IMPORTANT)

**This is a mobile-first PWA. ALWAYS consider how changes will look on a phone.**

Before implementing any UI changes:
1. **Think mobile first** - Design for small screens (375px width) before desktop
2. **Test touch targets** - Buttons should be minimum 44px height for easy tapping
3. **Check text wrapping** - Long text, references, and titles must not overflow or wrap awkwardly
4. **Responsive patterns** - Use Tailwind's `sm:`, `md:`, `lg:` prefixes appropriately
5. **Match existing buttons** - New buttons should match sibling button styling (icon size, text visibility, spacing)

Common mobile issues to avoid:
- Font sizes too large for mobile (emails especially - keep under 18px for headers)
- Letter-spacing causing text to wrap unnecessarily
- Hidden text on mobile that should be visible for consistency
- Fixed elements not staying fixed on iOS Safari
- Touch events passing through overlays 
- **iOS input zoom**: Inputs with font-size < 16px cause iOS Safari to zoom in when focused. ALWAYS add `style={{ fontSize: '16px' }}` to Input components, especially on mobile forms

When adding new UI elements, check similar existing components for patterns.

## Essential Development Commands

```bash
# Development
npm run dev          # Start development server (http://localhost:3000)
npm run build        # Production build: prisma generate + migrate deploy (with Neon cold-start retry) + next build. No seeding.
npm run start        # Start production server

# Database Management
npm run db:push      # Update database schema from Prisma
npm run db:seed      # Seed database with sample data and menu options
npm run db:studio    # Open Prisma Studio database GUI
npm run db:backup    # Interactive backup - prompts for DATABASE_URL

# Code Quality
npm run lint         # Run ESLint checks
npm run type-check   # TypeScript type checking (not in package.json - check if available)
```

### Local Development Environment (IMPORTANT)

**Run Node tooling on Windows, keep only PostgreSQL in WSL Docker.** `node_modules` contains win32-only native binaries (SWC/rollup/esbuild), so `next build` and `vitest` FAIL in WSL, and running `next dev` from WSL against `/mnt/c` is extremely slow with broken hot reload.

- `start-dev.bat` / `stop-dev.bat` (repo root): start the WSL Docker DB + Windows `npm run dev` on port 3000. Preferred. (`start-dev.sh`/`stop-dev.sh` are the slow WSL fallback.)
- `.env.local` `DATABASE_URL` must use `127.0.0.1:5434`, NOT `localhost:5434` — Windows Node resolves localhost to `::1` first and WSL port forwarding is IPv4-only, giving Prisma "Can't reach database server".
- Unit tests: `npx vitest run` from PowerShell. E2E: `npx playwright test --project=chromium` from PowerShell (or WSL, which can reach the Windows dev server on localhost:3000).

## Architecture Overview

### Tech Stack
- **Framework**: Next.js 15 with App Router
- **Database**: PostgreSQL with Prisma ORM
- **Authentication**: NextAuth.js with credentials provider
- **UI**: Tailwind CSS + Radix UI components
- **Forms**: React Hook Form with Zod validation
- **Password Security**: bcryptjs encryption

### Core Database Models
- **Users**: Member profiles, roles (admin/member), auto-generated member numbers (IGS001, IGS002, etc.)
- **Outings**: Multi-event system (Golf Outings, AGMs, Christmas Dinners, Captain's Pick) with event-specific features and simplified meal ordering
- **Bookings**: Member reservations with guest information and individual meal selections
- **Menus**: Event-specific menus with starter (Christmas Dinner), main courses and desserts
- **CommonStarter/CommonMainCourse/CommonDessert**: Seeded menu options for reuse across outings
- **Scores**: Stableford scoring with countback tiebreakers, prizes (1st/2nd/3rd, Best Guest, Longest Drive, Nearest Pin)

### Application Structure
- **Root Pages**: Landing, auth, member dashboard, profile management
- **Admin Pages**: `/admin/*` - Full system management (bookings, members, outings, menu options)
- **Booking Flow**: `/book/[outingId]` - Individual meal selection for members and guests
- **API Routes**: `/api/*` - RESTful endpoints with role-based authorization
- **Components**: Reusable UI components in `/components`, organized by feature

### Authentication & Authorization
- **Session Management**: JWT-based sessions via NextAuth.js
- **Role System**: Admin vs Member access levels
- **API Protection**: Most API routes require authentication
- **Self-Registration**: New members can register via `/auth/signin` (Sign Up tab)

### Key Features
- **Mobile-First Design**: PWA-ready with Irish Golf Society app icons
- **Simplified Meal Ordering**: When enabled, members must pre-select meals (no "pick on day" option)
- **Multi-Event System**: Support for Golf Outings, AGMs, Christmas Dinners, and Captain's Pick team events with event-specific styling
- **Starter Support**: Optional starter course for Christmas Dinners and special events
- **Bank Transfer Integration**: Automated payment details with copy-to-clipboard
- **Real-time Capacity Tracking**: Color-coded progress indicators (green/yellow/red)
- **Guest Capacity**: Up to 5 guests per member booking
- **Professional Admin Interface**: Complete member and booking management
- **Meal Selection Validation**: Pre-booking validation ensures all required meal selections are complete
- **Enhanced Meal UI**: Beautiful card-based meal selection with descriptions, dietary info, and allergen warnings

### Environment Variables Required
```env
DATABASE_URL="postgresql://..."     # PostgreSQL connection string (.env.local; use 127.0.0.1:5434 for local Docker)
NEXTAUTH_URL="http://localhost:3000" # App URL
NEXTAUTH_SECRET="..."               # JWT signing secret
```

Optional (features degrade gracefully without them):
```env
RESEND_API_KEY="..."                 # Email sending (announce/reminders return "not configured" without it)
REPLY_TO_EMAIL="..."                 # Reply-to + service-account exclusion (default igss1994@yahoo.co.uk)
SECRETARY_EMAIL="..."                # Fallback reply-to / registration notifications
NEXT_PUBLIC_TURNSTILE_SITE_KEY="..." # Cloudflare Turnstile captcha on signup (blocks headless E2E unless test keys)
TURNSTILE_SECRET_KEY="..."
```

### Development Workflow
1. **Database Changes**: Update `prisma/schema.prisma` → `npx prisma migrate dev --name your_change`
2. **New Features**: Follow existing patterns in `/app` and `/components`
3. **API Development**: Create routes in `/app/api` with proper authentication
4. **Styling**: Use Tailwind classes, follow golf-themed green/blue color scheme
5. **Testing**: Check both admin and member user flows

### API Documentation (IMPORTANT)

**Location**: `/admin/api-docs` (admin-only, no menu link)

**When to Update**: You MUST update the API documentation at `app/admin/api-docs/page.tsx` whenever you:
- Add a new API endpoint
- Remove an API endpoint
- Change HTTP methods on an endpoint (GET, POST, PUT, PATCH, DELETE)
- Change request body schema
- Change authentication requirements

**How to Update**:
1. Find the relevant `ApiSection` in the `apiSections` array
2. Add/modify the endpoint object with accurate:
   - `method`: GET, POST, PUT, PATCH, or DELETE
   - `path`: Full path including parameters like `[id]`
   - `description`: Brief description of what it does
   - `auth`: 'public', 'authenticated', or 'admin'
   - `requestBody`: JSON structure for POST/PUT/PATCH (optional)
   - `responseExample`: Sample response (optional)

**Verification**: After updating, visit `/admin/api-docs` to verify the documentation looks correct.

### Database Migrations & Automatic Deployment

**Automatic Vercel Deployment Process:**

The build script (`package.json:7`) automatically handles database migrations:
```json
"build": "prisma generate && (prisma migrate deploy || (echo 'Retry after Neon cold start...' && sleep 5 && prisma migrate deploy)) && next build"
```

**Local Development Workflow:**

When you need to change the database schema:

```bash
# 1. Edit prisma/schema.prisma
# Example: Add a new field like phoneNumber2 String?

# 2. Create migration - ALWAYS use migrate dev, NEVER use db push
npx prisma migrate dev --name add_phone_number_2
# This will:
# - Create a new migration file in prisma/migrations/
# - Apply it to your local database
# - Regenerate the Prisma Client

# 3. Test locally
npm run dev

# 4. Commit and push
git add prisma/migrations/
git commit -m "feat: add secondary phone number field"
git push

# 5. Vercel automatically:
# - Detects push
# - Runs build: prisma migrate deploy (applies migration)
# - Deploys updated app
```

**What `prisma migrate deploy` Does:**
- Checks which migrations have been applied to the production database
- Applies any **pending** migrations that haven't been run yet
- **Non-destructive** - only runs new migrations, doesn't re-run old ones
- Safe for production - won't wipe data

**Automatic vs Manual Operations:**

✅ **Automatic** (handled by Vercel build):
- Schema changes (new tables, fields, etc.)
- Migration application to production
- Prisma Client regeneration

❌ **Manual** (one-time tasks):
- Initial production seed: `npm run db:seed:production` (only run once)
- Data cleanup: `node scripts/manual-cleanup.js`
- Development seed data doesn't run in production

**Safety Features:**
1. **Production blocking**: The safety system prevents dangerous operations like `db:reset` from running in production
2. **Migration-based**: Uses proper migrations instead of `db push` (which bypasses migration tracking)
3. **Rollback support**: You can roll back migrations if needed using `prisma migrate resolve`

**⚠️ NEVER use `prisma db push` for schema changes:**
- `db push` updates the database directly WITHOUT creating a migration file
- This causes `prisma migrate deploy` to fail on Vercel because the column already exists but no migration exists
- If you accidentally used `db push`, fix it with: `npx prisma migrate resolve --applied <migration_name>`
- ALWAYS use `npx prisma migrate dev --name your_change` instead

**Verifying Deployment:**

Check your Vercel deployment logs for:
```
✓ Running "prisma generate"
✓ Running "prisma migrate deploy"
  Applying migration `20250102000000_initial_schema`
  Database schema is up to date!
✓ Running "next build"
```

**Key Point**: Just create migrations locally, commit them, and Vercel handles applying them to production automatically!

### Important Conventions
- **Path Aliases**: Use `@/` for absolute imports from project root
- **Component Structure**: UI components in `/components/ui`, feature components in `/components`
- **API Responses**: Consistent error handling with HTTP status codes
- **Form Validation**: Zod schemas for all user inputs
- **Database Access**: Use `prisma` instance from `/lib/db.ts`
- **Authentication**: Check session with NextAuth's `getServerSession` in API routes

### Meal Ordering System
- **Simplified Logic**: Either enabled (meals required) or disabled (no meals)
- **Event-Specific**: Christmas Dinners auto-enable meal ordering with starters
- **No "Pick on Day"**: Removed confusing dual-choice system for simpler UX
- **Starter Support**: Optional starter course for special events like Christmas Dinners
- **Kitchen-Friendly**: Clear meal requirements for catering preparation
- **Validation**: Pre-booking checks ensure all member and guest meals are selected
- **Rich UI**: Card-based selection with food descriptions, allergens, and visual feedback

### Admin Meal Management Features
- **Menu Management Modal** (`/components/menu-management-modal.tsx`):
  - Add, edit, or remove menu items for any outing
  - Separate sections for starters, main courses, and desserts
  - Located next to "Edit Outing" button on admin booking management pages
  - API Endpoint: `PUT /api/admin/outings/[id]/menu`

- **Meal Edit Modal** (`/components/meal-edit-modal.tsx`):
  - Focused interface for editing meal selections only (separate from booking edits)
  - Edit member and guest meal choices without affecting other booking details
  - Includes special dietary requirements field
  - Located before "Edit Booking" button on booking cards

- **Enhanced Member Booking UI** (`/components/meal-selection-card.tsx`):
  - Beautiful card-based radio button interface
  - Shows menu item name, description, and allergen warnings
  - Mobile-optimized with large touch targets
  - Green highlight on selection with check icon
  - Defensive rendering to prevent React object errors

### Key Component Files
- **`/components/meal-edit-modal.tsx`**: Admin-only meal selection editor
- **`/components/menu-management-modal.tsx`**: Admin interface for managing menu items
- **`/components/meal-selection-card.tsx`**: Reusable meal selection UI component
- **`/components/admin-booking-page-client.tsx`**: Admin booking management with meal tools
- **`/app/book/[outingId]/page.tsx`**: Member booking flow with meal validation

### Important API Endpoints
- **`PUT /api/admin/outings/[id]/menu`**: Update menu items for an outing
  - Validates menu data with Zod schema
  - Automatically enables meal ordering when menu is added
  - Creates or updates menu in database transaction

- **`GET /api/outings/[outingId]`**: Fetch outing with full menu objects
  - Returns parsed menu items with all properties (id, name, description, allergens)
  - Used by booking page to display meal options

### Booking Validation System
The booking flow includes comprehensive pre-submission validation to ensure meal completeness:

**Validation Function** (`validateMealSelections()` in `/app/book/[outingId]/page.tsx`):
```typescript
const validateMealSelections = (): { isValid: boolean; errors: string[] }
```

**Validation Rules**:
- Only validates when `mealOrderingEnabled` is true
- Checks member meal selections (starter if available, main course, dessert)
- Checks all guest meal selections with personalized error messages
- AGM events skip guest validation (no guests allowed)
- Returns detailed error array with person-specific messages

**User Experience**:
- Validation runs before form submission
- Alert dialog shows all missing selections with bullet points
- Clear messaging: "You need to select a starter for yourself"
- Guest names included in messages: "John Smith needs to select a main course"

**Technical Implementation**:
- Uses state arrays for guest meals: `guestStarters[]`, `guestMainCourses[]`, `guestDesserts[]`
- Conditionally requires starters based on `outing.menu.starter.length > 0`
- Prevents submission if validation fails (`validation.isValid === false`)

### Seeded Test Data
- **Admin**: `admin@irishgolfsocietyscotland.com` / `admin123`
- **Member**: `seamus@email.com` / `member123`
- **Menu Options**: 7 starters, 7 main courses, and 7 desserts with Scottish golf club themes

### Best Practices for Meal System Development

**Menu Data Structure**:
```typescript
interface MenuItem {
  id?: string
  name: string
  description?: string
  dietary?: string[]
  allergens?: string[]
}
```

**Defensive Rendering** (Lesson Learned):
- Always validate menu objects before rendering
- Use `String()` conversion for names to prevent React object errors
- Type-check descriptions and allergens arrays
- Filter allergens to ensure only strings are included
- See `/components/meal-selection-card.tsx` for defensive pattern

**Menu Storage**:
- Menus stored as JSON strings in PostgreSQL
- Parse with `safeJsonParse()` utility from `/lib/utils.ts`
- Menu options generated with kebab-case IDs: `name.toLowerCase().replace(/[^a-z0-9]/g, '-')`

**Common Gotchas**:
1. **React Invalid Object Error**: Menu item objects rendered directly instead of properties
   - Solution: Always render `option.name`, not `option`
   - Use defensive checks in MealSelectionCard component

2. **Allergens Not Array**: Allergens might be undefined or not an array
   - Solution: Check `Array.isArray(option.allergens)` before `.join()`

3. **Guest Count Limit**: Schema allows max 5 guests
   - Update both Prisma schema and Zod validation when changing
   - Create a migration with `npx prisma migrate dev` (never `db push` - see Migrations section)

### Deployment Notes
- **Platform**: Vercel with automatic builds
- **Database**: Neon PostgreSQL hosting
- **Build Process**: Automatically runs database migrations (no seeding in production)
- **PWA Support**: Configured with custom app icons and manifest

### Payment Reference System

**Purpose**: Enable admins to match bank transfers to specific bookings

**Reference Format**: `SSSS-ET-MMDD-###` (max 16 chars, bank-safe)

**Example References**:
- `MURP-GO-0315-042` (Golf Outing on Mar 15, member IGS042)
- `OSUL-XM-1225-007` (Christmas Dinner on Dec 25)
- `BURK-CP-0915-046` (Captain's Pick on Sep 15)

**Components**:
- **SSSS**: First 4 letters of surname (uppercase, X-padded)
- **ET**: Event type code - `GO` (golf), `XM` (Christmas), `AG` (AGM), `CP` (Captain's Pick), `EV` (fallback)
- **MMDD**: Event date
- **###**: Last 3 digits of member number

**Implementation**: canonical generator is `generatePaymentReference()` in `lib/booking.ts`; the same map is duplicated inline in `app/api/bookings/route.ts` (member bookings) and `app/api/admin/bookings/create-for-member/route.ts` (admin bookings) - keep all three in sync when adding event types. Reference is written to `Booking.paymentReference` after creation, shown in the bank transfer modal (tap-to-copy) and on admin booking cards at `/admin/bookings/[outingId]`.

### Scores Tracking System (Golf Events Only)

**Overview**: Admins can record Stableford scores for golf outings, view leaderboards with auto-calculated positions, and assign prizes.

**Access**: Scores tab appears on `/admin/bookings/[outingId]` for golf events (`isGolfEvent()`: golf outings AND Captain's Pick), regardless of date.

**Features**:
- **Score Entry**: Card-based interface to enter total points and countback data (Back 9, Back 6, Back 3, Last Hole)
- **Leaderboard**: Auto-calculated positions with tie detection using countback comparison
- **Prize Assignment**: 1st/2nd/3rd auto-suggested from leaderboard, Best Guest auto-selects highest scoring guest
- **Special Prizes**: Manual dropdowns for Longest Drive and Nearest Pin

**Key Components**:
- `components/scores-tab.tsx`: Main scores UI with entry, leaderboard, and prizes views
- `app/api/admin/outings/[id]/scores/route.ts`: GET/POST/DELETE for score data
- `app/api/admin/outings/[id]/leaderboard/route.ts`: GET leaderboard with positions
- `app/api/admin/outings/[id]/prizes/route.ts`: GET/POST prize assignments

**Score Model Fields**:
- `totalPoints`: Total Stableford points (0-50)
- `back9Points`, `back6Points`, `back3Points`, `lastHolePoints`: Countback tiebreaker data
- `isWinner`, `isRunnerUp`, `isThird`, `isBestGuest`, `isLongestDrive`, `isNearestPin`: Prize flags
- `didNotPlay`: DNS marker for players who booked but didn't play

**Outing Fields Added**:
- `scoresStatus`: 'no_scores' | 'partial' | 'complete' (auto-updated based on entries)
- `scoresFinalized`: Timestamp when scores are locked
- `guestsEligibleForPodium`: Whether guests can win 1st/2nd/3rd prizes

### Stableford & Handicap Calculations (IMPORTANT)

**ALWAYS use the shared functions in `lib/stableford.ts`** for golf calculations. NEVER duplicate formulas inline.

**Playing Handicap Calculation**:
```typescript
import { calculatePlayingHandicap } from '@/lib/stableford'

// Full WHS formula: Handicap Index × (Slope / 113) + (Course Rating - Par)
const playingHandicap = calculatePlayingHandicap(
  handicapIndex,    // Cut-adjusted handicap (official - cuts)
  courseRating,     // e.g., 74
  slopeRating,      // e.g., 135
  par               // e.g., 72
)
```

**Why this matters**: The simplified formula `handicapIndex × slope / 113` is WRONG - it ignores the `(courseRating - par)` adjustment which can be +2 or more shots.

**Other shared functions**:
- `calculateStrokesReceived(playingHandicap, strokeIndex, holeCount?)` - Strokes per hole
- `calculateStablefordPoints(grossScore, par, strokesReceived)` - Points per hole
- `calculateCountback(holeScores)` - Tiebreaker data (back9, back6, back3, lastHole; accepts 9 or 18 entries)

**9-hole courses (2026)**: hole count is derived from `tee.holes.length` everywhere (no schema field) - use `getHoleCount(tee)` from `lib/stableford.ts`. WHS 9-hole playing handicap = **half the handicap index** × (9-hole slope ÷ 113) + (9-hole CR − 9-hole par); pass `holeCount` as the 5th arg to `calculatePlayingHandicap`/`calculateCourseHandicap` and 3rd arg to `calculateStrokesReceived` wherever a 9-hole tee can occur. 9-hole countback is back 6 → back 3 → last hole with `back9Points = null` (comparators use `?? 0` so nulls fall through). Tee create/edit accepts 9 or 18 holes (par 25-45 for 9, 60-80 for 18). Scorecard APIs validate the submitted card length against the tee.

### Casual Rounds (friendly games vs non-members)

**Overview**: A user scores a friendly game **on their own or** against up to 3 non-society players — pick a course + tee from the library and choose a format: **Stableford** (1–4 players, allowance toggle 100%/95%/85%), **Strokeplay/medal** (`strokeplay`, 1–4 players, same allowance toggle; gross + net, a pickup scores **net double bogey** via `getMaxScore`), **Singles Matchplay** (exactly 2; 100% of the PH difference, lower plays off scratch), **Fourball Match Play** (`fourball_matchplay`, exactly 4 in two teams of 2; WHS 90% allowance then everyone reduced to the lowest, team's better NET ball per hole, same up/down machinery) or **Fourball Better-Ball Stableford** (`fourball_stableford`, 85% allowance, no reduction, team takes the better of the pair's points). All allowances are applied to the RAW course handicap BEFORE rounding. **Open to ALL members (phase 2, 2026-08-05)** — gate is `canUseCasualRounds()` in `lib/casual-rounds.ts` (`!!session?.user`); routes at `/api/casual-rounds` are ownership-checked by `createdById` so users only ever see their own rounds. Pages live at `/casual-rounds` (+ `[roundId]`) with plain signed-in checks; the old `/admin/casual-rounds` paths redirect there. Course picker uses the thin authenticated `GET /api/courses`; the wizard prefills the user's handicap FRESH from `GET /api/profile` (the JWT session copy can be up to 5 min stale). Nav: "Casual" item in the member bottom nav + desktop user-menu button + admin dashboard header button.

**Key design**:
- `CasualRound` model snapshots course/tee metadata + `holes` JSON at creation (soft `teeId` `SetNull` ref) — rounds are immune to tee edits/deletion. Players live in a `players` JSON blob (`CasualPlayer[]` — position, name, userId (creator only), handicapIndex, `courseHandicap` (100% snapshot for the workings panel), playingHandicap (allowance-applied), `team?: 1|2` (fourball), grossScores). Casual rounds NEVER feed leaderboards/cuts/handicaps. The two fourball formats needed **no migration** — format is a String column, allowance an Int (stores 100/95/90/85), team lives in the JSON.
- Engine is pure functions in `lib/casual-scoring.ts` (shared client+server, no drift): `calculateAllowedPlayingHandicap`, `calculateMatchplayStrokes`, `walkMatch` (the shared thru/dormie/close-out/result walker used by BOTH singles and fourball match states), `calculateMatchState`, `calculateFourballStrokes` (stored 90% PHs minus lowest), `calculateFourballMatchState` (hole decided only when ALL FOUR grosses entered; pickup contributes nothing, partner's ball carries; team with no ball loses, neither → half; counting ball(s) flagged per hole), `calculateFourballStandings` (team = max of pair's points, countback tiebreak, `countingPositions` per hole), `calculateStablefordStandings`, `buildHandicapWorkings` (the "no arguments" chain HI → CH → ×allowance → PH → reduction → strokes; MUST share `effectiveRatings()` Quick-Setup fallback with creation), `buildResultSummary` (teams "win", singles "wins"). Server helpers + zod (fourball ⇒ exactly 4, two teams of 2) + `allowanceForFormat` in `lib/casual-rounds.ts`.
- Match closes out when lead > holes remaining; result string frozen thereafter.
- **Strokeplay + solo (2026-08-07)**: `calculateStrokeplayStandings` ranks by NET (lower wins) with medal countback — deduct `PH × n / holeCount` from the gross of the last n holes (back 9 → back 6 → back 3 → last), compared with a `1e-9` epsilon because those fractions aren't exact in binary. Deliberately NOT `calculateCountback` (points-polarity, throws on partial cards). `strokeplayHoleScore` is the ONE place the net-double-bogey cap is applied; the cap is **derived, never persisted** — `gross === 0` stays the pickup sentinel, or reopen+recomplete would double-apply it. **Solo dual standings are gated on `players.length === 1`, not format** (`buildDerivedState` + the scoring client's memos): a solo round shows points AND gross/net whichever format it was started as. WHS note: 95% is the recommended individual allowance for both stableford and strokeplay; 85% is officially the fourball allowance, offered as a society choice (labelled as such in the UI).
- **Adding a format**: `allowanceForFormat` (lib/casual-rounds.ts) is an exhaustive switch and the ONLY compile-time tripwire — every other branch (`buildResultSummary`, `buildDerivedState`, the UI ternaries) silently falls through to Stableford. `formatLabel()` in lib/casual-scoring.ts is the single source of format copy for all four components.
- UI transparency: `components/casual-handicap-workings.tsx` (collapsible workings table, rendered on the scoring screen AND completed rounds), per-hole COUNTS badge on the counting ball, team summary rows on the result scorecard.

**Admin usage reporting (2026-08-07)**: `/admin/casual-rounds/usage` (admin user menu → "Casual Rounds Usage") backed by `GET /api/admin/casual-rounds/stats?days=`. Shaping is pure in `lib/casual-usage.ts` (`summariseCasualRounds`) so it's unit-testable. **Deliberately metadata-only** — the route never selects `resultSummary` and only reads `players` to take its length; no scores/opponents/handicaps leave the server, and the per-round ownership checks are untouched (an admin still cannot open someone else's card). A unit test asserts the serialised summary contains no score-ish keys. Monthly gap-fill must build the cursor from `new Date(y, m, 1)` — `setDate(1)` keeps the clock time and silently produced an empty chart when all rounds sat in one month.

**Routes** (all gated by `canUseCasualRounds`, 403 unless own round): `GET/POST /api/casual-rounds` (list includes `teamNames` for fourball), `GET/PATCH(complete|reopen)/DELETE /api/casual-rounds/[roundId]` (complete uses `isMatchFormat` + `matchState/fourballState.result`), `PUT /api/casual-rounds/[roundId]/scores` (autosave partial merge; 400 once completed).

**UI**: `/admin/casual-rounds` list (components/casual-rounds-client.tsx) → 4-step wizard (casual-round-wizard.tsx, live PH preview) → one-hole-at-a-time scoring screen (casual-round-scoring-client.tsx — all players in one grid, +/− steppers, pickup button, "+N shots" chip per player per hole plus an expandable shot-allocation map showing which holes carry shots, debounced autosave, sticky matchplay status/stableford totals bar) → result view (casual-round-result.tsx, reopen/delete). Nav: 7th bottom-nav item "Casual" + `hidden lg:block` dashboard header button.

**Tests**: `tests/unit/scoring/casual-scoring.test.ts` (engine matrix) and `tests/e2e/admin/casual-rounds.spec.ts` (wizard, browser matchplay to 10&8 close-out, resume, phase-1 gate).

**Note**: the live-leaderboard in-memory cache lives in `lib/leaderboard-cache.ts` — Next 15 route files must export ONLY HTTP handlers, so never export helpers from a route file.

### Member Course Management, Audit Trail & Locking (2026-08-05)

Members can **add courses/tees** from the casual-round wizard and **edit unlocked ones** (never delete). Safeguards:
- **`CourseAuditLog`** records every course/tee add/update by ANYONE (member and admin) with `userName`/`userRole` snapshots and a `changes` JSON diff — tee hole edits are itemised per hole ("hole 7: SI 9 → 2") via `diffTee()` in `lib/course-audit.ts` (`logCourseActivity` never throws). Admin viewer at `/admin/courses/activity` (Activity button on the course library; purge endpoint keeps Neon lean).
- **`Course.locked`** (admin padlock toggle on the course library, logged as `course_locked`/`course_unlocked`): members get 403 + "contact the secretary" on the course and all its tees. `Course.createdById` records who added it.
- **HARD RULE**: member tee edits are 403-blocked when the tee has any `CourseSetup` (in use by an outing), independent of the lock — editing such a tee triggers `recalculateScoresForTee` and would rewrite official outing scores. Only the admin route can edit in-use tees. `GET /api/courses` exposes `locked` + per-tee `inUse` for the wizard UI.
- Shared zod lives in `lib/course-schemas.ts` (admin + member routes import the same schemas); the tee create/edit form is the shared `components/tee-form.tsx` (used by the admin course library modal AND the wizard — don't fork it).
- Member routes: `POST /api/courses`, `PUT /api/courses/[id]`, `POST /api/courses/[id]/tees`, `PUT /api/courses/[id]/tees/[teeId]`. No member DELETE routes exist by design.

### Matchplay Competition System

**Overview**: Full knockout-style matchplay tournament system where members compete head-to-head in bracket format.

**Member Pages**:
- `/matchplay` - List all competitions (open, in progress, completed) with entry/withdraw actions
- `/matchplay/[id]` - Competition detail with bracket view, entry status, and winner celebration

**Admin Pages**:
- `/admin/competitions` - Manage all competitions with status filters
- `/admin/competitions/create` - Create new competition with dates and entry limits
- `/admin/competitions/[id]` - Full competition management with entries, bracket, and results

**Key Features**:
- **Entry Management**: Members can enter/withdraw before deadline; admins can add/remove entries anytime before draw
- **Draw Generation**: Auto-generates seeded bracket with BYEs for non-power-of-2 entries
- **Result Reporting**: Both admins and match participants can submit results
- **Winner Advancement**: Winners auto-advance to next round; final match completion marks competition complete
- **Winner Display**: Prominent celebration card on completed competitions showing champion and runner-up

**Database Models** (in `prisma/schema.prisma`):
- **Competition**: Tournament metadata (name, dates, status, maxEntries, entryDeadline)
- **CompetitionEntry**: Member entries with timestamps and withdrawal tracking
- **Match**: Individual matches with players, results, round/match numbers, and deadlines

**Competition Statuses**:
- `open` - Accepting entries (green badge, pulsing)
- `draw_made` - Bracket generated, matches can begin (blue badge)
- `in_progress` - At least one match completed (purple badge, pulsing)
- `completed` - Final match played, winner determined (gray badge)
- `cancelled` / `archived` - Inactive states

**Key Components**:
- `components/admin-competition-detail-client.tsx` - Admin management with tabs (Entries/Bracket), edit modal, draw generation
- `components/admin-competitions-client.tsx` - Admin list with status filters and quick actions
- `components/matchplay-detail-client.tsx` - Member view with winner celebration card
- `components/matchplay-list-client.tsx` - Member competition list with entry actions
- `components/competition-bracket.tsx` - Visual bracket display with result submission dialog

**API Endpoints**:
- `GET/POST /api/admin/competitions` - List/create competitions
- `GET/PUT/DELETE /api/admin/competitions/[id]` - Manage single competition
- `POST/DELETE /api/admin/competitions/[id]/entries` - Admin entry management
- `POST /api/admin/competitions/[id]/generate-draw` - Generate bracket
- `PUT /api/matchplay/[id]/matches/[matchId]` - Submit match result (admin or participants)
- `POST/DELETE /api/matchplay/[id]/enter` - Member entry/withdrawal

**Bracket Algorithm** (`/api/admin/competitions/[id]/generate-draw`):
1. Calculates bracket size (next power of 2)
2. Seeds entries by entry date (first = seed 1)
3. Positions seeds to avoid early clashes (1v8, 4v5, 2v7, 3v6 pattern)
4. Assigns BYEs to fill empty slots
5. Creates all rounds with proper match linking
6. BYE winners auto-advance to next round

**URL Hash Navigation**:
- Admin detail page uses URL hash (`#entries`, `#bracket`) to preserve tab state on refresh
- After submitting match result, page reloads with `#bracket` to stay on bracket view

**Status Badge Styling**:
All status badges use consistent styling with `whitespace-nowrap` to prevent text wrapping:
```tsx
<span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800 border border-green-200 whitespace-nowrap">
  <span className="w-1.5 h-1.5 bg-green-500 rounded-full animate-pulse"></span>
  Open
</span>
```

### Captain's Pick System (Team Selection Events)

**Overview**: A 4th outing eventType (`captains_pick`) where members **register interest** by a deadline, the admin/captain **picks the team** on the admin Team tab, picked members are **emailed to complete the normal booking + payment**, and everyone else forms an ordered **reserve list** with manual promotion.

**Lifecycle** (derived, never stored — `getCaptainsPickPhase()` in `lib/captains-pick.ts`):
`interest_open` (status=open, before deadline) → `picking` (deadline passed) → `team_announced` (set automatically by the first real announce send) → booking for picked members only. **The outing status stays `open` for the whole lifecycle** — `closed` locks everything; only close after the event.

**Key rules**:
- Members only (`guestsEnabled=false`, `maxGuests=0`); full golf features apply (`isGolfEvent()` in `lib/booking.ts` covers `golf_outing | captains_pick` — Scores/Groups tabs, handicaps, course setup)
- `registrationDeadline` doubles as the **Interest Deadline** (relabeled in UI); it gates interest, NOT booking — POST /api/bookings skips the deadline check for this type and instead requires `teamAnnouncedAt` + a picked interest row
- **Member price may be TBC (null) during the interest phase** — create form/edit modal/PUT relax the requirement; a real announce is blocked (400 + disabled button) until the price is set
- Picks are private until **Announce Team** (sends "you're in" emails with booking CTA + reserve emails without positions, deduped once-per-member via `OutingTeamEmailLog` unique key); promoting a reserve after announcement emails them inline
- **Interested NAMES are public to members** pre-announce (Who's Interested on dashboard card + status screens); post-announce members see the picked team only - reserves/positions never shown to members
- The outing **Remind** flow is phase-aware for captains_pick: pre-announce it targets members WITHOUT interest (copy includes interest deadline + who/how many are in), post-announce it targets PICKED members without a booking (reuses the picked template with a reminder subject); see `getCaptainsPickContext()` in the remind route
- Payment reference event code: `CP`; capacity = team size ("Picked 8 of 12", warning if over)

**Key files**: `lib/captains-pick.ts` (phase + reserve ordering), `lib/captains-pick-email.ts` (picked/reserve templates), `app/api/outings/[outingId]/interest/route.ts` (member register/withdraw, soft-withdraw + reactivate pattern copied from matchplay), `app/api/admin/outings/[id]/team/route.ts` (pick/unpick/promote/reorder/add/remove), `app/api/admin/outings/[id]/team-announce/route.ts` (preview/test/send/reset-logs), `components/team-pick-tab.tsx`, `components/team-announce-button.tsx`, `components/captains-pick-status.tsx` (member phase screens), models `OutingInterest` + `OutingTeamEmailLog` + `Outing.teamAnnouncedAt`.

### Adding a New Event Type (checklist)

There is NO central event-type registry — config is duplicated across many files. A new eventType must touch:
1. Zod allow-list: `app/api/admin/outings/route.ts` (the only hard constraint)
2. Create form: SelectItem + `handleSelectChange` auto-config + `getEventTypeConfig()` in `app/admin/outings/create/create-outing-client.tsx`
3. Icon/color maps: `app/admin/dashboard/page.tsx` `getEventConfig`, `components/dashboard-tabs-client.tsx` `getEventConfig`, `components/past-outing-card-link.tsx` `getEventIcon`
4. Payment event-code maps (×3): `lib/booking.ts` `generatePaymentReference`, `app/api/bookings/route.ts`, `app/api/admin/bookings/create-for-member/route.ts`
5. Email theme maps (×4): `lib/event-announcement-email.ts`, `lib/booking-reminder-email.ts`, `lib/guest-reminder-email.ts`, `app/api/admin/bookings/[id]/send-reminder/route.ts`
6. Button color maps (×2): `components/event-announce-button.tsx`, `components/event-remind-button.tsx`
7. `lib/booking.ts` `getMaxGuestsForEventType`; golf-feature gates use `isGolfEvent()` if the type is a golf event
8. Admin help (`app/admin/help/help-client.tsx`) and API docs (`app/admin/api-docs/page.tsx`)

### E2E Testing Notes (Playwright)

- Auth storage states live in `tests/.auth/` (written by `tests/e2e/setup/auth.setup.ts`); specs reference them via `../../.auth/` from a spec subdirectory
- **Parallel-run caveat**: `cleanupOrphanedTest*` helpers delete anything matching test-name patterns while OTHER specs are mid-flight, so full parallel runs show false failures. Triage by re-running failed specs with `--workers=1`
- **Email-sending tests**: use Resend's blackhole test inbox `delivered+<label>@resend.dev` for member emails — real API sends, nothing delivered, no bounces
- Registration E2E tests require Cloudflare Turnstile TEST keys in `.env` (site `1x00000000000000000000AA`) — with real keys the signup form blocks headless submission
- Same-day outing dates in tests: build the date string from local components, never `toISOString().split('T')[0]` (BST shifts it to yesterday)
- `page.goto()` to the same URL with only a `#hash` change does NOT remount the page — add `page.reload()` when a self-fetching tab must refetch

### Login Activity Tracking

**Admin Page**: `/admin/logins` (accessed via "Activity" button on admin dashboard)

**Why It's Useful**:
- See which members are actively using the system
- Identify if members prefer the installed PWA vs browser
- Detect failed login attempts (wrong password, unknown email)
- Understand device usage patterns (mobile vs desktop)
- Support troubleshooting when members report login issues

**What's Tracked**:
| Field | Description | Example |
|-------|-------------|---------|
| Member | Who logged in | John Smith (IGS042) |
| Email | Email used | john@example.com |
| Device | Mobile/Desktop/Tablet | mobile |
| Browser | Browser and version | Chrome 120 |
| OS | Operating system | iOS 17, Windows 11 |
| PWA | Installed app vs browser | Yes/No badge |
| Status | Success or failure | Failed: Invalid password |
| Time | When it happened | 2 hours ago |

**PWA Detection**:
- Detects if member used the installed "Add to Home Screen" app
- Works on iOS Safari (`navigator.standalone`) and Android/Desktop (`display-mode: standalone`)
- Passed from signin page as credential field for reliability

**Key Files**:
- `lib/login-tracking.ts` - Helper functions for logging events
- `lib/auth.ts` - Calls logging in NextAuth authorize callback
- `app/api/admin/login-events/route.ts` - GET list, DELETE purge old events
- `app/admin/logins/page.tsx` - Admin page
- `components/admin-logins-client.tsx` - Filters, table, stats, purge dialog

**Data Purge**: Admin can delete old events via "Purge Old" button (keeps database lean on Neon free tier)

### Recent Updates (2025)
- **Captain's Pick Events (2026)**: Interest registration → captain picks team → email-driven booking with reserve list (see Captain's Pick System section)
- **Member number generation fixed (2026)**: numeric MAX instead of string sort — string ordering breaks past IGS999 (`'IGS999' > 'IGS1000'` lexicographically); never reintroduce `orderBy: { memberNumber: 'desc' }`
- **Login Activity Tracking**: Track member logins with device type, browser, OS, and PWA detection (see below)
- **Matchplay Competitions**: Full knockout tournament system with brackets, seeding, and result tracking
- **Scores Tracking**: Full Stableford scoring with leaderboard and prize management for golf outings
- **Payment Reference System**: Bank transfer references with member name, event type, and date
- **Guest Limit Increased**: From 3 to 5 guests per booking (schema + validation)
- **Meal Management Tools**: Admin can edit menus and meal selections separately
- **Enhanced UX**: Card-based meal selection with descriptions and allergen warnings
- **Validation Improvements**: Pre-booking validation with detailed error messages
- **Defensive Rendering**: Robust error handling for menu item display
- The Vercel build runs prisma migrate deploy which only applies migrations from the prisma/migrations/ folder so if we update the database we need a migrations script