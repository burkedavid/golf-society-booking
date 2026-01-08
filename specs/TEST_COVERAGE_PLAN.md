# Test Coverage Plan

This document outlines the comprehensive test coverage improvements needed for the golf society booking application.

## Current State

- **Total Tests**: 1014 (as of Jan 2026)
- **Test Framework**: Vitest
- **E2E Framework**: Playwright

## Completed ✅

### 1. Handicap Cuts System (118 tests)
- [x] `handicap-cuts.test.ts` - Core library functions (49 tests)
- [x] `handicap-confirmation.test.ts` - Bug fix verification (9 tests)
- [x] `handicap-cuts-api.test.ts` - API validation & formats (60 tests)

### 2. API Authorization Tests (131 tests)
- [x] `authorization.test.ts` - All endpoint authorization checks

### 3. Scorecard Submission Tests (77 tests)
- [x] `scorecard-submission.test.ts` - Schema validation, handicap confirmation, hole scoring

### 4. Prize Assignment Tests (42 tests)
- [x] `prize-assignment.test.ts` - Guest eligibility, podium rules, leaderboard suggestions

### 5. Member Management Tests (43 tests)
- [x] `member-management.test.ts` - CRUD validation, member numbers, subscriptions

### 6. Competition Entry Tests (23 tests)
- [x] `competition-entries.test.ts` - Entry validation, withdrawals, seeding

### 7. Booking API Validation Tests (28 tests)
- [x] `booking-api.test.ts` - Capacity, guests, meals, payment references

### 8. Capacity Management Tests (19 tests)
- [x] `capacity.test.ts` - Capacity calculation, color coding, updates

### 9. Match Result Tests (22 tests)
- [x] `match-results.test.ts` - Result format, authorization, advancement

### 10. Draw Generation Tests (20 tests)
- [x] `draw-generation.test.ts` - Bracket sizing, seeding, BYEs, match linking

### 11. Leaderboard Edge Cases Tests (19 tests)
- [x] `leaderboard-edge-cases.test.ts` - Complex ties, DNS, large fields

### 12. Course Management Tests (21 tests)
- [x] `course-management.test.ts` - Schema validation, ratings, stroke indexes

### 13. Menu Management Tests (25 tests)
- [x] `menu-management.test.ts` - Menu items, allergens, dietary tags

---

## Phase 1: Critical Security & Data Integrity

### 2. API Authorization Tests
**Priority**: 🔴 CRITICAL
**File**: `tests/unit/api/authorization.test.ts`

Tests to verify all endpoints properly check authentication and authorization:

- [ ] Admin endpoints reject unauthenticated requests (401)
- [ ] Admin endpoints reject member role (401)
- [ ] Member endpoints reject unauthenticated requests (401)
- [ ] Member endpoints only allow access to own data
- [ ] Profile endpoints use session user ID correctly

**Endpoints to cover**:
```
Admin Only:
- /api/admin/members/*
- /api/admin/outings/*
- /api/admin/competitions/*
- /api/admin/courses/*

Authenticated (own data):
- /api/profile/*
- /api/bookings (POST - own bookings)
- /api/matchplay/[id]/enter (own entry)

Public:
- /api/outings (GET - list)
- /api/outings/[id] (GET - details)
```

### 3. Scorecard Submission Tests
**Priority**: 🔴 CRITICAL
**File**: `tests/unit/scoring/scorecard-submission.test.ts`

The scorecard submission flow has complex logic that needs thorough testing:

- [ ] Handicap confirmation with no changes
- [ ] Handicap confirmation with updated value
- [ ] Handicap cuts applied correctly to new handicap
- [ ] Playing handicap calculation with course data
- [ ] Score creation with all hole data
- [ ] Score update (editing existing scorecard)
- [ ] Validation of hole-by-hole scores
- [ ] Stableford points calculation per hole
- [ ] Total points aggregation
- [ ] Countback data calculation (back 9, back 6, back 3, last hole)

---

## Phase 2: Core Business Logic

### 4. Prize Assignment Tests
**Priority**: 🟡 HIGH
**File**: `tests/unit/scoring/prize-assignment.test.ts`

Prize assignment logic for golf outings:

- [ ] Auto-suggest 1st/2nd/3rd from leaderboard
- [ ] Handle ties with countback comparison
- [ ] Best Guest selection (highest scoring guest)
- [ ] Guests eligible/ineligible for podium setting
- [ ] Longest Drive assignment
- [ ] Nearest Pin assignment
- [ ] Prize flags update correctly on Score model
- [ ] Cannot assign same person to multiple podium positions
- [ ] Winner handicap cuts triggered on 1st place

### 5. Member Management Tests
**Priority**: 🟡 HIGH
**File**: `tests/unit/api/member-management.test.ts`

Admin member CRUD operations:

- [ ] Create member with valid data
- [ ] Create member - duplicate email rejection
- [ ] Create member - auto-generate member number (IGS format)
- [ ] Update member details
- [ ] Update member handicap
- [ ] Delete member (soft delete considerations)
- [ ] Member search by name/email/number
- [ ] Subscription status management
- [ ] Role changes (member <-> admin)

### 6. Competition Entry Tests
**Priority**: 🟡 HIGH
**File**: `tests/unit/matchplay/competition-entries.test.ts`

Matchplay competition entry logic:

- [ ] Member can enter open competition
- [ ] Member cannot enter after deadline
- [ ] Member cannot enter if max entries reached
- [ ] Member can withdraw before draw
- [ ] Member cannot withdraw after draw
- [ ] Admin can add entry anytime before draw
- [ ] Admin can remove entry before draw
- [ ] Duplicate entry prevention
- [ ] Entry timestamp recorded correctly

---

## Phase 3: Booking & Capacity

### 7. Booking API Validation Tests
**Priority**: 🟠 MEDIUM
**File**: `tests/unit/bookings/booking-api.test.ts`

Booking creation and validation at API level:

- [ ] Create booking with valid data
- [ ] Reject booking when capacity full
- [ ] Reject booking with too many guests (max 5)
- [ ] Validate meal selections when required
- [ ] Validate all guests have meals when required
- [ ] Payment reference generation format
- [ ] Booking for past events rejected
- [ ] Duplicate booking prevention
- [ ] Guest count validation
- [ ] Special dietary requirements handling

### 8. Capacity Management Tests
**Priority**: 🟠 MEDIUM
**File**: `tests/unit/bookings/capacity.test.ts`

Capacity tracking and enforcement:

- [ ] Capacity calculation (members + guests)
- [ ] Capacity color coding (green/yellow/red)
- [ ] Waitlist logic (if implemented)
- [ ] Capacity updates on booking changes
- [ ] Capacity updates on booking cancellation
- [ ] Reserved spots handling

---

## Phase 4: Competition & Scoring

### 9. Match Result Tests
**Priority**: 🟠 MEDIUM
**File**: `tests/unit/matchplay/match-results.test.ts`

Match result submission and bracket advancement:

- [ ] Submit result as participant
- [ ] Submit result as admin
- [ ] Winner advances to next round
- [ ] BYE handling (auto-advance)
- [ ] Final match completion marks competition complete
- [ ] Result format validation (e.g., "3&2", "1 up")
- [ ] Cannot submit result for completed match
- [ ] Both players must be set before result

### 10. Draw Generation Tests
**Priority**: 🟠 MEDIUM
**File**: `tests/unit/matchplay/draw-generation.test.ts`

Bracket generation algorithm:

- [ ] Power of 2 bracket sizing
- [ ] Seeding by entry date
- [ ] BYE placement for odd numbers
- [ ] Seed positioning to avoid early clashes
- [ ] All rounds created correctly
- [ ] Match linking (winner_to references)
- [ ] Minimum entries requirement

### 11. Leaderboard Edge Cases
**Priority**: 🟠 MEDIUM
**File**: `tests/unit/leaderboard/leaderboard-edge-cases.test.ts`

Additional leaderboard scenarios:

- [ ] All players tied (same points, same countback)
- [ ] Partial countback data
- [ ] DNS (Did Not Start) players
- [ ] Zero points scored
- [ ] Maximum possible points
- [ ] Large field (50+ players)

---

## Phase 5: Course & Menu Management

### 12. Course Management Tests
**Priority**: 🟢 LOW
**File**: `tests/unit/api/course-management.test.ts`

Course and tee CRUD operations:

- [ ] Create course with valid data
- [ ] Create tee set for course
- [ ] Update course details
- [ ] Update tee ratings (slope, course rating)
- [ ] Delete course (cascade considerations)
- [ ] Course search
- [ ] Par validation per hole

### 13. Menu Management Tests
**Priority**: 🟢 LOW
**File**: `tests/unit/api/menu-management.test.ts`

Menu and meal option handling:

- [ ] Create menu for outing
- [ ] Add starter/main/dessert options
- [ ] Update menu items
- [ ] Remove menu items
- [ ] Menu enables meal ordering flag
- [ ] Allergen information handling
- [ ] Dietary tags handling

---

## Implementation Order

1. ✅ Handicap Cuts (DONE)
2. 🔄 API Authorization
3. 🔄 Scorecard Submission
4. 🔄 Prize Assignment
5. 🔄 Member Management
6. 🔄 Competition Entries
7. 🔄 Booking API Validation
8. 🔄 Capacity Management
9. 🔄 Match Results
10. 🔄 Draw Generation
11. 🔄 Leaderboard Edge Cases
12. 🔄 Course Management
13. 🔄 Menu Management

---

## Estimated Test Counts

| Area | Estimated Tests |
|------|-----------------|
| API Authorization | ~40 |
| Scorecard Submission | ~30 |
| Prize Assignment | ~25 |
| Member Management | ~20 |
| Competition Entries | ~20 |
| Booking API Validation | ~25 |
| Capacity Management | ~15 |
| Match Results | ~20 |
| Draw Generation | ~15 |
| Leaderboard Edge Cases | ~15 |
| Course Management | ~15 |
| Menu Management | ~15 |
| **Total New** | **~255** |

**Target Total**: ~800 tests (544 current + 255 new)

---

## Progress Tracking

Last Updated: 2026-01-06

| Phase | Status | Tests Added |
|-------|--------|-------------|
| Phase 1 | ✅ Complete | 326 |
| Phase 2 | ✅ Complete | 136 |
| Phase 3 | ✅ Complete | 47 |
| Phase 4 | ✅ Complete | 61 |
| Phase 5 | ✅ Complete | 46 |

**Total New Tests Added: 470**
**Final Total: 1014 tests (up from 544)**
