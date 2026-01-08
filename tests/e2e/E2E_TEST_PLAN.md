# E2E Test Plan - Golf Society Booking Application

## Overview
This document outlines the comprehensive end-to-end test coverage for the Golf Society Booking application.
Tests are organized into phases to allow incremental implementation.

## Test Philosophy
- **Atomic Tests**: Each test is independent and can run in any order
- **API Setup/Teardown**: Use API calls to set up test data and clean up after tests
- **Assertions Throughout**: Verify state at each step, not just the end result
- **Test IDs**: Use `data-testid` attributes for reliable element selection
- **Real User Flows**: Tests should mirror actual user journeys

---

## Phase 1: Authentication & Profile (auth-flows.spec.ts)
**Priority: Critical**
**Status: Partially Complete**

### Member Registration
- [ ] Register new member with valid details
- [ ] Registration validation - missing required fields
- [ ] Registration validation - invalid email format
- [ ] Registration validation - password too short
- [ ] Registration validation - duplicate email error
- [ ] Registration disabled when system setting is off

### Member Login
- [x] Login with valid credentials → redirected to dashboard
- [x] Login with invalid credentials → error message
- [ ] Login with unregistered email
- [ ] Login session persists across page refresh
- [ ] Logout clears session

### Admin Login
- [x] Login as admin → redirected to admin dashboard
- [ ] Admin can access admin routes
- [ ] Member cannot access admin routes (redirect)

### Password Reset
- [ ] Request password reset with valid email
- [ ] Request password reset with unknown email (no error revealed)
- [ ] Reset password with valid token
- [ ] Reset password with expired token → error

### Profile Management
- [ ] View profile page with current details
- [ ] Update profile name
- [ ] Update phone number
- [ ] Update home golf club
- [ ] Update handicap
- [ ] Change password (correct current password)
- [ ] Change password (incorrect current password → error)
- [ ] Upload profile photo
- [ ] Delete profile photo

---

## Phase 2: Member Booking Flows (member-booking.spec.ts)
**Priority: Critical**
**Status: Partially Complete**

### Dashboard & Outings
- [x] Dashboard shows upcoming open outings
- [ ] Dashboard shows "My Event Bookings" section
- [ ] Dashboard shows member statistics (handicap, member number)
- [ ] Closed/Draft outings not shown to members
- [ ] Registration closed outings show appropriate status

### Booking - Golf Outing
- [ ] Book outing with no guests, no meals
- [x] Book outing with meal selections (main + dessert)
- [ ] Book outing with guest (includes guest handicap)
- [ ] Book outing with multiple guests (up to 5)
- [ ] Book outing with guest meal selections
- [ ] Booking shows correct price calculation
- [ ] Booking shows bank transfer modal with reference
- [ ] Copy bank details functionality works

### Booking - AGM
- [ ] Book AGM (no guests allowed)
- [ ] AGM shows "Member Only" messaging
- [ ] AGM meal selection (if enabled)

### Booking - Christmas Dinner
- [ ] Book Christmas dinner with partner
- [ ] Christmas dinner includes starters
- [ ] Christmas dinner styling (festive theme)

### Booking Validation
- [ ] Cannot book if already booked (shows existing booking)
- [ ] Cannot book past registration deadline
- [ ] Meal validation - required selections before submit
- [ ] Guest validation - name required for each guest

### Manage Existing Booking
- [ ] View booking details from dashboard
- [ ] Update meal selections
- [ ] Cancel booking (confirmation required)
- [ ] Cannot cancel after certain deadline (if applicable)

---

## Phase 3: Admin Outing Management (admin-outing.spec.ts)
**Priority: High**
**Status: Partially Complete**

### Create Outing
- [ ] Create golf outing with all fields
- [x] Create outing with meal ordering enabled
- [ ] Create AGM event type
- [ ] Create Christmas dinner event type
- [ ] Create outing as draft (no price/venue required)
- [ ] Validation - required fields
- [ ] Quick add menu options from library

### Edit Outing
- [ ] Edit outing name, description
- [ ] Edit outing date, time, venue
- [ ] Edit pricing
- [ ] Edit capacity
- [ ] Change status (draft → open → closed)
- [ ] Enable/disable guest bookings
- [ ] Enable/disable meal ordering

### Delete Outing
- [ ] Delete outing with confirmation
- [ ] Delete cascades bookings (warning shown)
- [ ] Cannot delete outing with paid bookings (optional safety)

### Menu Management
- [ ] Add menu items via modal
- [ ] Edit menu items
- [ ] Remove menu items
- [ ] Add starters (Christmas dinner)
- [ ] Menu shows on booking page

### Course Setup (Golf Outings)
- [ ] Select course from library
- [ ] Select tee set
- [ ] Course setup reflects in scorecard entry

---

## Phase 4: Admin Booking Management (admin-booking.spec.ts)
**Priority: High**
**Status: Partially Started**

### View Bookings
- [ ] Bookings list shows all bookings for outing
- [ ] Filter by payment status (all/pending/paid)
- [ ] Expand booking to see guest details
- [ ] Expand booking to see meal selections
- [ ] Booking count updates correctly

### Create Booking for Member
- [ ] Search for member by name/email
- [ ] Create booking for member
- [ ] Create booking with guests
- [ ] Create booking with meal selections
- [ ] Admin notes field saved

### Edit Booking
- [ ] Edit guest information
- [ ] Edit meal selections (via meal edit modal)
- [ ] Edit booking notes

### Payment Management
- [ ] Mark booking as paid (toggle button)
- [ ] Mark booking as pending (undo paid)
- [ ] Payment received date recorded
- [ ] Send payment reminder email
- [ ] Payment reminder confirmation dialog

### Delete Booking
- [ ] Delete booking with confirmation
- [ ] Booking removed from list
- [ ] Capacity updates after deletion

### Export Functions
- [ ] Export to PDF
- [ ] Export to Excel
- [ ] Export includes all booking details

---

## Phase 5: Scores & Leaderboard (scores.spec.ts)
**Priority: High**
**Status: Not Started**

### Admin Score Entry
- [ ] Scores tab visible for past golf outings
- [ ] Enter score for member (total points)
- [ ] Enter countback data (back 9, 6, 3, last)
- [ ] Mark player as "Did Not Play"
- [ ] Edit existing score
- [ ] Delete score

### Leaderboard
- [ ] Leaderboard calculates positions correctly
- [ ] Ties show countback comparison
- [ ] Leaderboard updates on score changes
- [ ] View leaderboard in different formats

### Prize Assignment
- [ ] Auto-suggest 1st/2nd/3rd from leaderboard
- [ ] Assign best guest prize
- [ ] Assign longest drive (manual selection)
- [ ] Assign nearest pin (manual selection)
- [ ] Prize badges show on leaderboard

### Member Scorecard Entry
- [ ] Member sees "Enter Scorecard" button for eligible outings
- [ ] Handicap confirmation modal on first access
- [ ] Update handicap if changed
- [ ] Enter hole-by-hole scores
- [ ] Points calculated automatically
- [ ] Submit scorecard for admin approval
- [ ] View pending scorecards on dashboard

### Admin Scorecard Verification
- [ ] View scorecards pending approval
- [ ] Approve scorecard (mark verified)
- [ ] Reject/edit scorecard
- [ ] Verification note added

---

## Phase 6: Matchplay Competitions (matchplay.spec.ts)
**Priority: Medium**
**Status: Not Started**

### Admin - Create Competition
- [ ] Create new competition with all fields
- [ ] Set entry deadline
- [ ] Set max entries (optional)
- [ ] Competition appears in list

### Admin - Manage Entries
- [ ] View entries list
- [ ] Add entry for member
- [ ] Add placeholder entry (non-registered player)
- [ ] Remove entry
- [ ] Link placeholder to registered member
- [ ] Entries count updates

### Admin - Generate Draw
- [ ] Generate draw button visible after deadline
- [ ] Generate draw creates bracket
- [ ] BYEs assigned correctly for non-power-of-2
- [ ] Seeding based on entry date
- [ ] View bracket after generation

### Admin - Match Management
- [ ] View all matches in bracket
- [ ] Enter match result
- [ ] Result notes (e.g., "3&2")
- [ ] Winner advances to next round
- [ ] Walkover option
- [ ] Swap players in bracket

### Member - Competition Flow
- [ ] View open competitions list
- [ ] Enter competition before deadline
- [ ] Withdraw from competition
- [ ] Cannot enter after deadline
- [ ] View bracket for entered competition
- [ ] Report match result (as participant)
- [ ] View competition winner

---

## Phase 7: Admin Member Management (admin-members.spec.ts)
**Priority: Medium**
**Status: Not Started**

### View Members
- [ ] Members list shows all members
- [ ] Search by name
- [ ] Search by email
- [ ] Search by member number
- [ ] Sort by various fields
- [ ] Pagination (if many members)

### Create Member
- [ ] Create new member with required fields
- [ ] Member number auto-generated
- [ ] Set initial handicap
- [ ] Set subscription status

### Edit Member
- [ ] Edit member name, email
- [ ] Edit phone number
- [ ] Edit handicap
- [ ] Edit home golf club
- [ ] Change role (member/admin)

### Delete Member
- [ ] Delete member with confirmation
- [ ] Warning about cascading deletions
- [ ] Member removed from list

### Subscription Management
- [ ] Mark subscription as paid
- [ ] Mark subscription as pending
- [ ] Mark subscription as unpaid
- [ ] Send subscription reminder email
- [ ] Reset all subscriptions (yearly)

### Handicap Cuts
- [ ] View member's active cuts
- [ ] Apply handicap cut (manual)
- [ ] View cut history
- [ ] Cuts expire after 1 year

---

## Phase 8: Admin Course Library (admin-courses.spec.ts)
**Priority: Low**
**Status: Not Started**

### Manage Courses
- [ ] View course library
- [ ] Create new course
- [ ] Edit course name/location
- [ ] Delete course

### Manage Tees
- [ ] Add tee set to course
- [ ] Set course/slope rating
- [ ] Set par
- [ ] Enter hole-by-hole data (par + SI)
- [ ] Edit tee information
- [ ] Delete tee set

---

## Phase 9: System Settings & Edge Cases (admin-settings.spec.ts)
**Priority: Low**
**Status: Not Started**

### System Settings
- [ ] Toggle registration enabled/disabled
- [ ] Registration toggle affects signup page

### Member Directory
- [ ] Member can view directory
- [ ] Directory shows contact info
- [ ] Search in directory

### Edge Cases
- [ ] Handle network errors gracefully
- [ ] Concurrent booking attempts (capacity)
- [ ] Session expiry handling
- [ ] Mobile responsiveness spot checks

---

## Test Data Strategy

### API Helpers (tests/e2e/helpers/api.ts)
```typescript
// Setup helpers
createTestOuting(adminContext, options)
createTestBooking(memberContext, outingId, options)
createTestCompetition(adminContext, options)
createTestMember(adminContext, options)

// Teardown helpers
deleteOuting(adminContext, outingId)
deleteBooking(adminContext, bookingId)
deleteCompetition(adminContext, competitionId)
deleteMember(adminContext, memberId)

// Query helpers
getOutings(context)
getBookings(context, outingId)
getMembers(adminContext)
```

### Test Isolation
- Each test creates its own data via API
- Cleanup in afterEach/afterAll hooks
- Use unique names with timestamps
- Never depend on seed data for critical assertions

---

## Implementation Priority

1. **Phase 1-2**: Complete core member flows (most used paths)
2. **Phase 3-4**: Admin booking/outing management (critical for operations)
3. **Phase 5**: Scores (used at every event)
4. **Phase 6**: Matchplay (annual competition)
5. **Phase 7-9**: Lower priority admin features

---

## Coverage Goals

| Phase | Tests | Priority | Est. Hours |
|-------|-------|----------|------------|
| 1 | 20 | Critical | 4 |
| 2 | 25 | Critical | 6 |
| 3 | 20 | High | 5 |
| 4 | 20 | High | 5 |
| 5 | 20 | High | 6 |
| 6 | 20 | Medium | 6 |
| 7 | 15 | Medium | 4 |
| 8 | 10 | Low | 3 |
| 9 | 10 | Low | 2 |
| **Total** | **160** | | **41** |
