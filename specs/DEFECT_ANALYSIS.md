# Codebase Defect Analysis

**Last Updated:** March 2026
**Total Issues:** 38 (15 fixed, 1 false positive, 22 remaining)

---

## Summary

| Priority | Count | Status |
|----------|-------|--------|
| Critical | 0 | — |
| High | 7 | Remaining |
| Medium | 11 | Remaining |
| Low | 4 | Remaining |
| Fixed | 15 | Done |
| False Positive | 1 | Verified OK |

---

## Fixed Issues

### ~~Guest Count Validation Mismatch~~ - FIXED
**File:** `app/api/bookings/route.ts:22`
**Fix:** Changed `max(3)` to `max(5)` to match schema and business requirements.

### ~~Missing Transaction in Outing Deletion~~ - FIXED
**File:** `app/api/admin/outings/[id]/route.ts`
**Fix:** Wrapped deletion in `$transaction` and explicitly deletes: HoleScores → Scores → CourseSetup → Bookings → Menu → Outing.

### ~~Missing Score Deletion Cascade Handling~~ - FIXED
**File:** `app/api/admin/outings/[id]/route.ts`
**Fix:** Now explicitly deletes scores and hole scores in the transaction.

### ~~Prize Validation Missing Edge Cases~~ - FIXED
**File:** `app/api/admin/outings/[id]/prizes/route.ts`
**Fix:** Added validation to prevent guests winning podium when not eligible, and members being assigned "Best Guest".

### ~~Incomplete Authorization Checks~~ - VERIFIED OK (False Positive)
All admin `/api/admin/*` routes have proper role checks. Authorization uses two `if` statements (session check, then role check).

### ~~Race Condition in Admin Booking Capacity Check~~ - FIXED
**File:** `app/api/admin/bookings/create-for-member/route.ts`
**Fix:** Capacity check and booking creation now wrapped in `$transaction`.

### ~~Race Condition in Member Number Generation~~ - FIXED
**File:** `app/api/admin/members/route.ts`
**Fix:** Now extracts numeric portion with `parseInt()` and compares as integers inside a transaction. Same fix applied to `app/api/auth/register/route.ts`.

### ~~Non-Unique Payment References~~ - FIXED
**File:** `app/api/bookings/route.ts`
**Fix:** Payment references now include last 3 digits of member number for uniqueness (e.g., `OSUL-GO-0315-042`).

### ~~Password Reset Minimum Length Inconsistency~~ - FIXED
**Files:** Multiple auth routes
**Fix:** All password routes now consistently enforce 8-character minimum.

### ~~Missing Database Indexes~~ - FIXED
**File:** `prisma/schema.prisma`
**Fix:** Added `@@index([userId])`, `@@index([outingId])`, `@@index([paymentStatus])` on Booking model and composite indexes on Score model.

### ~~Email Normalization Missing in Sign-In and Registration~~ - FIXED
**Files:** `lib/auth.ts:79`, `app/api/auth/register/route.ts:115`
**Fix:** Added `.toLowerCase()` to email before DB lookup in sign-in and before storing in registration.

### ~~DNS Players Have Unstable Ordering~~ - FIXED
**File:** `lib/leaderboard.ts:233`
**Fix:** DNS players now sorted by `playerName.localeCompare()` before appending to leaderboard.

### ~~Prize Assignment Accepts Scores From Different Outings~~ - FIXED
**File:** `app/api/admin/outings/[id]/prizes/route.ts:60-61`
**Fix:** Added `outingId` to `findMany` where clause and count validation to reject cross-outing score IDs.

### ~~Admin Scorecard Route Missing Finalization Check~~ - FIXED
**Files:** `app/api/admin/outings/[id]/scorecard/route.ts:195`, `app/api/admin/outings/[id]/scorecard/[scoreId]/route.ts:69`
**Fix:** Added `scoresFinalized` guard to both scorecard create/update and edit routes.

### ~~Competition Can Be Deleted While In Progress~~ - FIXED
**File:** `app/api/admin/competitions/[id]/route.ts:230-235`
**Fix:** Added status check blocking deletion of `in_progress` or `completed` competitions.

---

## Remaining Defects (Ordered by Priority)

---

### 1. Match Result Overwrite Race Condition
**Priority:** HIGH | **File:** `app/api/matchplay/[id]/matches/[matchId]/route.ts:57-146`

The match status check (`status !== 'ready' && status !== 'in_progress'`) is done outside the transaction. Two simultaneous result submissions can both pass this check. The transaction then overwrites the winnerId and tries to advance the winner to the next round.

**Exploit:** Player A and Player B both submit results claiming different winners. Both pass the status check. Both transactions execute — the second overwrites the first, but the first may have already advanced the wrong player.

**Impact:** Bracket corruption — wrong player advanced, or both players advanced to next round.

**Fix:** Move the status check inside the transaction and use `findFirst` with `status: { in: ['ready', 'in_progress'] }` as a guard.

---

### 2. Course Setup Changeable After Scores Exist
**Priority:** HIGH | **File:** `components/scores-tab.tsx:279-283`, course setup API

An admin can change the course setup (par values, stroke indexes, slope rating) after scores have been entered. All existing scores were calculated using the original course data and become mathematically inconsistent.

**Impact:** Complete invalidation of stored scoring data. Playing handicaps and Stableford points calculated from old course data don't match the new setup.

**Fix:** Prevent course setup changes if any scores exist for the outing.

---

### 3. Competition Entry Race Condition
**Priority:** HIGH | **File:** `app/api/matchplay/[id]/enter/route.ts:54-76`

Entry limit check and entry creation are not in a transaction. Two concurrent requests could both pass the `maxEntries` check. Additionally, the duplicate entry check is also outside the transaction, and the competition status is not validated (should check `status === 'open'`).

**Impact:** Competitions could exceed their maximum entry limit, and duplicate entries are possible under race conditions.

**Fix:** Wrap entry count check, duplicate check, and creation in `$transaction`. Add `status === 'open'` validation.

---

### 4. JSON Parsing Inconsistency
**Priority:** HIGH | **File:** Multiple (40+ locations)

`safeJsonParse()` helper exists in `lib/utils.ts` but isn't used consistently. Raw `JSON.parse()` without try-catch used across:
- `components/admin-booking-page-client.tsx` (lines 129, 145, 498, 510, 612, 789-791)
- `components/meal-edit-modal.tsx` (lines 23-25, 36-38)
- `components/booking-edit-modal.tsx` (lines 24-26, 42-44, 60-62)
- `components/dashboard-tabs-client.tsx` (lines 129, 290-292, 505)
- `components/excel-generator.tsx` (lines 91, 95, 123, 137-138, 226-228)
- `components/pdf-generator.tsx` (lines 164, 168, 184, 416-418)
- `app/auth/signin/page.tsx` (line 105 — localStorage parse)
- `app/api/profile/pending-scorecards/route.ts` (line 92)
- `app/api/bookings/[id]/route.ts` (lines 41-49)

**Impact:** App/page crashes if any JSON field contains malformed data. The signin page crash (localStorage) can make the login form unusable.

**Fix:** Replace all instances with `safeJsonParse()` from `lib/utils.ts`.

---

### 5. No Validation That Winner Is Actually a Player
**Priority:** HIGH | **File:** `app/api/matchplay/[id]/matches/[matchId]/route.ts:60-65`

The validation checks if winnerId matches player1Id or player2Id, but player IDs can be null (for BYE matches). A malicious request could set a winnerId on a match where both players are null.

**Impact:** Invalid match results could be recorded.

**Fix:** Add explicit null checks and BYE match handling.

---

### 6. totalCost Client-Side Manipulation
**Priority:** HIGH | **File:** `app/api/bookings/route.ts:28, 152`

The booking API accepts `totalCost` from the client and stores it directly without server-side recalculation.

**Impact:** Members could manipulate the request to pay less than the actual price.

**Fix:** Recalculate cost server-side: `outing.memberPrice + (guestCount * outing.guestPrice)`.

---

### 7. Competition Status Transitions Not Validated
**Priority:** MEDIUM | **File:** `app/api/admin/competitions/[id]/route.ts:139-196`

The PUT handler accepts any status value from the enum without validating the transition. No state machine — a completed competition can be set back to `open`, breaking bracket integrity.

**Impact:** Inconsistent competition state. Setting `completed` → `open` leaves the bracket and results in place, creating conflicting data.

**Fix:** Implement a state machine: `open → draw_made → in_progress → completed`. Only allow forward transitions (plus `cancelled`/`archived` from any state).

---

### 8. Draw Generation Race Condition
**Priority:** MEDIUM | **File:** `app/api/admin/competitions/[id]/generate-draw/route.ts:31-175`

The `drawGeneratedAt` null check is done before the transaction. Two admins clicking "Generate Draw" simultaneously can both pass the check and create duplicate match sets.

**Impact:** Corrupted bracket with duplicate matches.

**Fix:** Move the `drawGeneratedAt` check inside the transaction.

---

### 9. Admin Capacity Check Counts Bookings Not People
**Priority:** MEDIUM | **File:** `app/api/admin/bookings/create-for-member/route.ts:76-83`

Capacity is checked using `prisma.booking.count()` which counts booking records, not total attendees (members + guests). If capacity represents people, this check is wrong.

**Impact:** Outing capacity significantly exceeded. E.g., capacity=20, 20 bookings × 5 guests each = 120 people.

**Fix:** Count total people (`bookings + sum(guests.length)`) against capacity, or clarify that capacity means "booking slots".

---

### 10. Countback Values Not Cross-Validated
**Priority:** MEDIUM | **File:** `app/api/admin/outings/[id]/scores/route.ts:15-19`

Zod validates individual countback ranges (back9 max 27, back6 max 18, etc.) but doesn't validate consistency: `back9Points <= totalPoints`, `back6Points <= back9Points`, etc. Mathematically impossible combinations pass validation.

**Impact:** Leaderboard countback tiebreakers produce nonsensical results. E.g., `totalPoints: 10, back9Points: 27` passes validation.

**Fix:** Add `.refine()` to the Zod schema to validate countback consistency.

---

### 11. Scores Finalization Toggle Without Audit
**Priority:** MEDIUM | **File:** `app/api/admin/outings/[id]/route.ts:86`

`scoresFinalized` can be set back to `null` (unlocked) via the PUT endpoint with no logging, no confirmation, and no audit trail.

**Impact:** Score tampering after finalization with no evidence. Admin finalizes, un-finalizes to make changes, re-finalizes — no record of modification.

**Fix:** Log finalization/unfinalization events with timestamp and user ID, or prevent unfinalization entirely.

---

### 12. Missing Input Validation in Admin Member Update
**Priority:** MEDIUM | **File:** `app/api/admin/members/[id]/route.ts:22-27`

The PATCH endpoint doesn't use Zod schema. Name and email are only checked for existence, not format/length.

**Impact:** Invalid data could be saved to the database.

**Fix:** Add proper Zod validation schema.

---

### 13. Matchplay Draw Uses Poor Randomization
**Priority:** MEDIUM | **File:** `app/api/admin/competitions/[id]/generate-draw/route.ts:73-74`

Uses simple shuffle instead of proper tournament seeding:
```typescript
const shuffledEntries = [...entries].sort(() => Math.random() - 0.5)
```

**Problems:**
- Not true Fisher-Yates shuffle (biased)
- Ignores proper seeding logic in `lib/matchplay.ts`
- Top seeds could meet in round 1

**Fix:** Use `seedEntriesByDate()` and `generateSeedPositions()` from matchplay.ts.

---

### 14. Date Comparison Without Timezone Handling
**Priority:** MEDIUM | **File:** `app/api/bookings/[id]/route.ts:124, 215`

Date comparisons use `new Date()` without timezone consideration. For UK-based golf society, this could cause issues around midnight BST/GMT transitions.

**Impact:** Bookings might be incorrectly allowed/blocked near midnight.

---

### 15. Handicap Cuts Missing Authorizer Tracking
**Priority:** MEDIUM | **File:** `app/api/admin/members/[id]/handicap-cut/route.ts`

The `HandicapCut` model tracks the cut amount, reason, and timestamps, but does not record which admin authorized the cut.

**Impact:** No accountability for who applied handicap cuts.

**Fix:** Add `appliedBy` field (admin user ID) to the HandicapCut model.

---

### 16. Match BYE Validation Is Fragile
**Priority:** MEDIUM | **File:** `app/api/admin/competitions/[id]/matches/[matchId]/route.ts:41-45`

Winner validation doesn't explicitly handle BYE matches where player2Id is null.

**Fix:** Explicitly check for BYE matches and enforce player1 as winner.

---

### 17. Unsafe `any` Type Usage Throughout Codebase
**Priority:** MEDIUM | **Files:** Multiple

Examples:
- `app/api/admin/outings/route.ts` line 47: `async (tx: any)`
- `app/api/admin/competitions/[id]/generate-draw/route.ts` line 85: `async (tx: any)`

**Impact:** Runtime type errors could occur that TypeScript would normally catch.

---

### 18. Admin Competition Entry Ignores maxEntries
**Priority:** LOW | **File:** `app/api/admin/competitions/[id]/entries/route.ts:67-207`

When an admin manually adds entries, there's no check against `competition.maxEntries`. Only the member-facing entry route checks this.

**Impact:** Admin could accidentally exceed capacity limits, creating an oversized bracket.

**Fix:** Check current entry count against `maxEntries` in the admin entry endpoint.

---

### 19. Paid Booking Deletion Loses Financial Data
**Priority:** LOW | **File:** `app/api/admin/bookings/[id]/route.ts:116-161`

Bookings marked as `paid` can be deleted without warning, refund record, or audit trail. Payment information is permanently lost.

**Impact:** Financial reconciliation impossible for deleted paid bookings.

**Fix:** Prevent deletion of paid bookings, or require explicit confirmation and create a cancellation record.

---

### 20. Duplicate Competition Entry Placeholders Possible
**Priority:** LOW | **File:** `prisma/schema.prisma:314`

Unique constraint only covers userId, not placeholderName:
```prisma
@@unique([competitionId, userId])  // Doesn't prevent duplicate placeholders
```

**Fix:** Add `@@unique([competitionId, placeholderName])` index.

---

### 21. Inconsistent Error Response Structure
**Priority:** LOW | **Multiple files**

Error responses use different structures:
- Some use `{ error: 'message' }`
- Some use `{ message: 'message' }`
- Some include `{ error: '...', details: [...] }`

**Impact:** Inconsistent API makes client-side error handling more complex.

---

### 22. Deprecated Fields Still In Use
**Priority:** LOW | **File:** `prisma/schema.prisma`

Fields marked as "Legacy" are still actively used (e.g., `subscriptionPaid`).

**Fix:** Complete migration to new fields or remove legacy comments.

---

*End of Defect Analysis*
