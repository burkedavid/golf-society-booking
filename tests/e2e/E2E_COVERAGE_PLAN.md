# E2E Test Coverage Plan

Target: 100% coverage of all user-facing flows. Each section maps to a spec file.

Status key: [x] = exists, [ ] = needs creating, [~] = exists but incomplete

---

## Phase 1: Authentication & Profile — `auth/flows.spec.ts` [~]

### Registration
- [x] Display registration form when enabled
- [x] Validation errors for empty fields
- [x] Error for duplicate email
- [x] Register new member successfully (with phone, handicap)
- [x] Hide registration form when disabled (admin toggle)
- [ ] Registration via invite link (`/auth/join?token=...`)
- [ ] Invite link expired / already used

### Login
- [x] Display login form
- [x] Invalid credentials error
- [x] Login as member → dashboard
- [x] Login as admin → dashboard → admin dashboard
- [x] Session persists across refresh
- [ ] Rate limiting after multiple failed attempts (captcha appears)
- [ ] Turnstile captcha blocks bot-like logins

### Logout
- [x] Logout redirects to signin

### Password Reset
- [x] Forgot password link visible
- [x] Navigate to forgot password page
- [x] Submit password reset request
- [ ] Reset password with valid token (`/auth/reset-password?token=...`)
- [ ] Reset password with expired/invalid token

### Profile
- [x] Display profile page with member details
- [x] Edit profile (name)
- [x] Navigate to My Golf
- [x] Profile photo section visible
- [ ] Upload profile photo (JPEG/PNG)
- [ ] Change password from profile page
- [ ] View handicap cuts on profile

### Protected Routes
- [x] Unauthenticated → redirect to signin
- [x] Member cannot access admin routes
- [x] Admin can access admin routes

---

## Phase 2: Member Booking Flows — `member/booking.spec.ts` [~]

### Dashboard
- [x] Display dashboard with upcoming outings
- [x] Display My Bookings section (tab click)
- [x] Draft outings show as "Coming Soon"
- [ ] Capacity progress bar (green/yellow/red)
- [ ] Who's Going section shows attendees
- [ ] Active outing banner on event day (Enter Scores / Leaderboard buttons)
- [ ] Live leaderboard card on dashboard

### Book Golf Outing
- [x] Navigate to booking page
- [x] Display outing details
- [x] Pricing for member only
- [x] Price updates when adding guests
- [x] Guest name required
- [x] Complete booking → bank transfer modal
- [ ] Copy payment reference to clipboard
- [ ] Booking with 1-5 guests
- [ ] Guest handicap field

### Book with Meals
- [x] Display meal selection options
- [x] Require meal selection before booking
- [x] Complete booking with meal selections
- [ ] Meal selection cards with descriptions and allergens
- [ ] Guest meal selections (per guest)
- [ ] Dietary requirements field

### Book AGM
- [x] No guest selection for AGM
- [x] AGM-specific messaging

### Book Christmas Dinner
- [x] Christmas dinner styling
- [x] Starter selection (additional course)
- [ ] Christmas-themed UI elements (red/green)

### Manage Existing Booking
- [x] Show existing booking on dashboard
- [x] Prevent duplicate booking
- [ ] Cancel/modify booking via Manage Booking page (`/manage-booking/[id]`)
- [ ] View booking details (meals, guests, payment reference)

### Booking Validation
- [x] Closed registration message

---

## Phase 3: Admin Outing Management — `admin/outings.spec.ts` [x]

- [x] Navigate to create outing page
- [x] Display creation form
- [x] Validate required fields
- [x] Create golf outing
- [x] Create outing as draft
- [x] Create AGM event
- [x] Navigate to outing management
- [x] Open edit modal
- [x] Update outing name
- [x] Change outing status
- [x] Show delete confirmation
- [x] Delete outing → redirect
- [x] Menu management modal
- [x] Add menu items (quick add)
- [x] Course setup for golf outings
- [ ] Create Christmas Dinner event
- [ ] Enable/disable meal ordering toggle
- [ ] Set registration deadline
- [ ] Event announcement email
- [ ] Guests enabled/disabled toggle

---

## Phase 4: Admin Booking Management — `admin/bookings.spec.ts` [~]

- [x] Display bookings list
- [x] Booking count
- [x] Expand booking details
- [x] Filter by payment status
- [x] Mark booking as paid
- [x] Display payment reference
- [x] Open create booking modal
- [x] Search for member by name
- [x] Open edit booking modal
- [x] Edit booking notes
- [x] Delete confirmation dialog
- [x] Meal edit modal
- [x] Payment reminder
- [x] Export options
- [ ] Create booking for member (full flow with meals + guests)
- [ ] Send payment reminder email
- [ ] Booking export to PDF
- [ ] Booking export to Excel
- [ ] Guest reminder email

---

## Phase 5: Scores & Leaderboard — `scores/leaderboard.spec.ts` [~]

### Admin Score Entry
- [x] Scores tab visible for past golf outings
- [x] Switch to scores tab
- [x] Show players to score
- [x] Enter total points (quick entry)
- [x] Enter countback data
- [x] Mark player as DNS

### Leaderboard
- [x] Display leaderboard view
- [x] Positions correctly ordered

### Prize Assignment
- [x] Display prizes view
- [x] Assign 1st place
- [x] Assign special prizes (longest drive, nearest pin)
- [ ] Assign best guest prize
- [ ] Toggle guests eligible for podium
- [ ] Prize overrides re-sort leaderboard

### Member Scorecard Entry
- [x] Scorecard entry button on My Golf page
- [x] Navigate to scorecard entry page
- [x] Handicap confirmation modal
- [x] Display hole-by-hole entry form
- [x] Calculate points automatically
- [x] Submit scorecard for approval
- [ ] Quick score buttons (par-1 to par+4)
- [ ] Blob button (picked up = 0 points)
- [ ] Front 9 / Back 9 tab switching
- [ ] Running total sticky header
- [ ] Auto-save after completing each nine
- [ ] Withdraw and re-enter scorecard

### Admin Verification
- [x] Show pending scorecards
- [x] Approve submitted scorecard
- [ ] Return scorecard to member for corrections
- [ ] View hole-by-hole breakdown
- [ ] Edit member-submitted scores

### Finalization
- [ ] Toggle finalize scores
- [ ] Auto-submit unsubmitted cards
- [ ] Auto-verify all scores
- [ ] Mark unscored players as DNS
- [ ] Pending scorecards removed from members
- [ ] Leaderboard shows Final badge
- [ ] Un-finalize to make corrections

### Handicap Cuts (from Scores tab)
- [ ] Winner auto-detected from prize assignments
- [ ] Select cut amount (+1 to +3)
- [ ] Apply cut → member's playing handicap updates
- [ ] View existing cuts on member

---

## NEW: Phase 5b: Scoring Group & Live Leaderboard — `scores/scoring-group.spec.ts` [ ]

- [ ] Scoring Hub shows member card + guest cards
- [ ] Guest scorecards have blue header
- [ ] Enter scores for guest via hub
- [ ] Live leaderboard polls and updates
- [ ] Members / Best Guest tabs on leaderboard
- [ ] Notable scores ticker (birdies, eagles)
- [ ] Tap player to see hole-by-hole scorecard
- [ ] Prize badges on finalized leaderboard

---

## Phase 6: Matchplay Competitions — `matchplay/competitions.spec.ts` [x]

### Admin
- [x] Create competition page
- [x] Create with all fields
- [x] Validation for required fields
- [x] Display competitions list
- [x] Show test competition
- [x] Filter by status
- [x] Navigate to detail
- [x] Display entries tab
- [x] Add entry button
- [x] Add entry for member
- [x] Show entries count
- [x] Generate draw button
- [x] Display bracket tab
- [x] Display bracket view
- [x] Show match result entry
- [ ] Edit competition details
- [ ] Delete competition
- [ ] Announce competition (email)
- [ ] Manual draw / swap players
- [ ] Replace BYE with late entry

### Member
- [x] Display competitions page
- [x] Show open competitions
- [x] Enter button for open competition
- [x] Enter competition
- [x] Withdraw option after entering
- [x] Navigate to competition detail
- [x] Display bracket
- [x] Match result submission
- [x] Competition winner display

---

## Phase 7: Admin Member Management — `admin/members.spec.ts` [~]

- [x] Display members list
- [x] Display member cards
- [x] Search by name
- [x] Search by email
- [x] Search by member number
- [x] Member details on click
- [x] Add member button
- [x] Open create member modal
- [x] Create member with required fields
- [x] Auto-generate member number
- [x] Edit button
- [x] Open edit modal
- [x] Update handicap
- [x] Update role
- [x] Delete button
- [x] Delete confirmation dialog
- [x] Subscription status
- [x] Toggle subscription payment
- [x] Send reminder option
- [x] Reset subscriptions option
- [x] Handicap cut section in edit
- [x] Apply cut button
- [x] Cut history
- [x] Total member count
- [x] Subscription statistics
- [ ] Invite new member (modal + email)
- [ ] Manage invites page (`/admin/invites`)
- [ ] Export members to Excel
- [ ] Send bulk subscription email
- [ ] Advanced filters (handicap range, membership type, sort)
- [ ] Pagination (next/prev page)
- [ ] Reset current year button
- [ ] Promote member to admin
- [ ] Password reset for member

---

## Phase 8: Admin Course Library — `admin/courses.spec.ts` [~]

- [x] Display courses page
- [x] Display course cards
- [x] Search courses
- [x] Add course button
- [x] Open create course modal
- [x] Create course with required fields
- [x] Edit button
- [x] Open edit modal
- [x] Update course name
- [x] Delete button
- [x] Delete confirmation
- [x] Show tee sets
- [x] Add tee button
- [x] Create new tee set
- [x] Hole-by-hole data entry (par + stroke index per hole)
- [x] Edit tee information
- [x] Delete tee set
- [ ] Course rating and slope rating display
- [ ] Multiple tees per course (White, Yellow, Red)

---

## Phase 9: System Settings & Edge Cases — `admin/settings.spec.ts` [~]

### System Settings
- [x] Admin help page
- [x] Registration toggle
- [ ] Admin settings page (`/admin/settings`) — change email, password

### Member Directory
- [x] Display directory page
- [x] Show member entries
- [x] Search directory
- [x] Phone numbers displayed

### Protected Routes
- [x] Unauthenticated → redirect
- [x] Member → admin redirect
- [x] Admin can access member routes

### Error Handling
- [x] 404 for invalid routes
- [x] Invalid outing ID handled gracefully

### Session Handling
- [x] Session persists across navigation
- [x] Session persists across refresh

### Mobile Responsiveness
- [x] Booking page on mobile
- [x] Profile page on mobile
- [x] Matchplay page on mobile

### Bottom Navigation
- [x] Member bottom nav items
- [x] Admin bottom nav items
- [x] Active route highlighted

---

## NEW: Phase 10: Admin Dashboard — `admin/dashboard.spec.ts` [ ]

- [ ] Display admin dashboard with stats cards
- [ ] Quick action buttons (Create Outing, Members, Competitions, Courses)
- [ ] Upcoming events list
- [ ] Recent bookings summary
- [ ] Navigate to each admin page from dashboard

---

## NEW: Phase 11: Login Activity — `admin/logins.spec.ts` [ ]

- [ ] Display login events page (`/admin/logins`)
- [ ] Show recent login entries (member, email, device, browser, status)
- [ ] PWA detection badge
- [ ] Filter by status (success/failed)
- [ ] Purge old events dialog

---

## NEW: Phase 12: Admin Menu Options — `admin/menu-options.spec.ts` [ ]

- [ ] Display menu options page (`/admin/menu-options`)
- [ ] Show starters, main courses, desserts sections
- [ ] Add new menu option (name, description, allergens)
- [ ] Edit existing menu option
- [ ] Delete menu option
- [ ] Sort order for menu items

---

## NEW: Phase 13: Admin Handicap Cuts — `admin/cuts.spec.ts` [ ]

- [ ] Display cuts overview page (`/admin/cuts`)
- [ ] Show all active cuts across members
- [ ] Apply cut from member edit modal
- [ ] Cut amount selection (+1, +2, +3)
- [ ] Cut expiry date display (1 year from application)
- [ ] Delete individual cut
- [ ] Multiple cuts accumulate for same member

---

## NEW: Phase 14: Manage Booking (Member) — `member/manage-booking.spec.ts` [ ]

- [ ] Navigate to manage booking page (`/manage-booking/[id]`)
- [ ] Display booking details (outing, guests, meals)
- [ ] Edit meal selections
- [ ] Cancel booking confirmation
- [ ] Payment reference display

---

## NEW: Phase 15: My Golf (Member) — `member/my-golf.spec.ts` [ ]

- [ ] Display My Golf page
- [ ] Performance stats strip (rounds, avg points, best score, wins)
- [ ] Achievement badges (wins, runner-ups, longest drives)
- [ ] Score history cards with position and points
- [ ] View past scorecard (hole-by-hole with golf notation)
- [ ] View past leaderboard
- [ ] Pending scorecards section
- [ ] Handicap cuts display

---

## NEW: Phase 16: 4-Ball Playing Groups — `scores/four-ball-ui.spec.ts` [ ]

- [ ] Groups tab visible on admin booking page
- [ ] Generate 4-ball groups button
- [ ] Groups display with player names and handicaps
- [ ] Tee time assignment per group
- [ ] Drag-and-drop rearrange players between groups
- [ ] Re-generate new random groups
- [ ] Save groups
- [ ] Delete all groups
- [ ] Ungrouped players detection after new booking

---

## NEW: Phase 17: Email Previews & Announcements — `admin/emails.spec.ts` [ ]

- [ ] Event announcement email preview
- [ ] Competition announcement email preview
- [ ] Booking confirmation email
- [ ] Payment reminder email
- [ ] Subscription reminder email (bulk)
- [ ] Invite member email

---

## Existing Integration Test (Vitest, not Playwright)

### `integration/scores/competition-e2e.test.ts` [x]
- 50-player competition via API — all scoring pathways
- Covers: member submit, admin full card, admin total only, DNS, guests, ties
- Run separately: `npx vitest run tests/integration/scores/competition-e2e.test.ts`

---

## Existing Regression Tests

### `member/stray-zeros.spec.ts` [x]
- No stray "0" text on booking cards (React `{0 && <JSX>}` bug)

### `member/booking-persistence.spec.ts` [x]
- Booking persists across browser sessions
- Score entry accessible after booking

### `admin/console-errors.spec.ts` [x]
- No console errors on admin pages during navigation

### `bookings/late-menu-addition.spec.ts` [x]
- Adding meals to outing after bookings exist

---

## Summary

| Phase | Spec File | Exists | Tests | Gap |
|-------|-----------|--------|-------|-----|
| 1. Auth & Profile | `auth/flows.spec.ts` | Yes | 21 | +7 (invite, reset, photo, password) |
| 2. Member Booking | `member/booking.spec.ts` | Yes | 18 | +9 (capacity, who's going, manage) |
| 3. Admin Outings | `admin/outings.spec.ts` | Yes | 15 | +5 (xmas dinner, announce, deadline) |
| 4. Admin Bookings | `admin/bookings.spec.ts` | Yes | 14 | +4 (create full, export PDF/Excel) |
| 5. Scores & LB | `scores/leaderboard.spec.ts` | Yes | 18 | +14 (finalize, cuts, UI buttons) |
| 5b. Scoring Group | `scores/scoring-group.spec.ts` | No | 0 | +8 |
| 6. Matchplay | `matchplay/competitions.spec.ts` | Yes | 22 | +5 (edit, delete, announce, BYE) |
| 7. Admin Members | `admin/members.spec.ts` | Yes | 25 | +9 (invite, export, filters, pagination) |
| 8. Admin Courses | `admin/courses.spec.ts` | Yes | 17 | +2 (rating display, multi-tee) |
| 9. Settings | `admin/settings.spec.ts` | Yes | 18 | +1 (settings page) |
| 10. Admin Dashboard | `admin/dashboard.spec.ts` | No | 0 | +5 |
| 11. Login Activity | `admin/logins.spec.ts` | No | 0 | +5 |
| 12. Menu Options | `admin/menu-options.spec.ts` | No | 0 | +6 |
| 13. Handicap Cuts | `admin/cuts.spec.ts` | No | 0 | +7 |
| 14. Manage Booking | `member/manage-booking.spec.ts` | No | 0 | +5 |
| 15. My Golf | `member/my-golf.spec.ts` | No | 0 | +8 |
| 16. 4-Ball Groups | `scores/four-ball-ui.spec.ts` | No | 0 | +9 |
| 17. Emails | `admin/emails.spec.ts` | No | 0 | +6 |
| **Total** | | | **168** | **+108 new tests** |
