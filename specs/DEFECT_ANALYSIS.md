# Codebase Defect Analysis

**Last Updated:** January 2026
**Total Issues:** 28 (6 fixed, 1 false positive, 21 remaining)

---

## Summary

| Priority | Count | Status |
|----------|-------|--------|
| Critical | 2 | Remaining |
| High | 6 | Remaining |
| Medium | 8 | Remaining |
| Low | 6 | Remaining |
| Fixed | 5 | Done |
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
All 37 `/api/admin/*` routes have proper role checks. Authorization uses two `if` statements (session check, then role check).

---

## Remaining Defects (Ordered by Priority)

---

### 1. Race Condition in Admin Booking Capacity Check
**Priority:** CRITICAL | **File:** `app/api/admin/bookings/create-for-member/route.ts:77-82`

The admin booking creation endpoint checks capacity using `count()` but does not use a transaction. Two simultaneous requests could both pass the capacity check and create bookings, exceeding capacity.

**Impact:** Outing capacity can be exceeded through race conditions.

**Fix:** Wrap capacity check and booking creation in `$transaction`.

---

### 2. Race Condition in Member Number Generation
**Priority:** CRITICAL | **File:** `app/api/admin/members/route.ts:99-122`

Member number generation has two problems:
1. **Lexicographic sorting**: `IGS9` sorts AFTER `IGS10` in string comparison
2. **Race condition**: Between finding last member and creating new one, another request could create the same number

**Impact:** Two members could end up with same member number.

**Fix:** Extract numeric portion and compare as integers, or use database sequence with retry logic.

---

### 3. Non-Unique Payment References
**Priority:** HIGH | **File:** `app/api/bookings/route.ts:172-192`

Payment reference format can produce duplicates:
- Members IGS001 and IGS101 both produce "001" suffix
- Same surname + same event + same date = collision

**Impact:** Cannot distinguish payments from different members with identical references.

**Fix:** Include booking ID (last 4 chars of CUID) in reference for uniqueness.

---

### 4. Competition Entry Race Condition
**Priority:** HIGH | **File:** `app/api/matchplay/[id]/enter/route.ts:54-76`

Entry limit check and entry creation are not in a transaction. Two concurrent requests could both pass the `maxEntries` check.

**Impact:** Competitions could exceed their maximum entry limit.

**Fix:** Wrap in `$transaction`.

---

### 5. Password Reset Minimum Length Inconsistency
**Priority:** HIGH | **Files:** Multiple auth routes

Password minimum length requirements are inconsistent:
- Reset password: 6 characters
- Registration: 8 characters
- Admin change: 6 characters
- Profile change: 8 characters

**Impact:** Users could set weak passwords through reset functionality.

**Fix:** Standardize all to 8 characters minimum.

---

### 6. Email Normalization Missing in Registration
**Priority:** HIGH | **File:** `app/api/auth/register/route.ts:32-35`

Registration doesn't normalize (lowercase) email before checking for existing users.

**Impact:** Duplicate accounts could be created with different email casing.

**Fix:** Add `.toLowerCase()` to email before checking and storing.

---

### 7. JSON Parsing Inconsistency
**Priority:** HIGH | **File:** Multiple files

`safeJsonParse()` helper exists in `lib/utils.ts` but isn't used consistently. Some places use raw `JSON.parse()` which can crash on malformed data.

**Fix:** Standardize on `safeJsonParse()` for all JSON parsing operations.

---

### 8. No Validation That Winner Is Actually a Player
**Priority:** HIGH | **File:** `app/api/matchplay/[id]/matches/[matchId]/route.ts:60-65`

The validation checks if winnerId matches player1Id or player2Id, but player IDs can be null (for BYE matches). A malicious request could set a winnerId on a match where both players are null.

**Impact:** Invalid match results could be recorded.

**Fix:** Add explicit null checks and BYE match handling.

---

### 9. totalCost Client-Side Manipulation
**Priority:** MEDIUM | **File:** `app/api/bookings/route.ts:28, 152`

The booking API accepts `totalCost` from the client and stores it directly without server-side recalculation.

**Impact:** Members could potentially pay less than the actual price.

**Fix:** Recalculate cost server-side using outing prices.

---

### 10. Missing Input Validation in Admin Member Update
**Priority:** MEDIUM | **File:** `app/api/admin/members/[id]/route.ts:22-27`

The PATCH endpoint doesn't use Zod schema. Name and email are only checked for existence, not format/length.

**Impact:** Invalid data could be saved to the database.

**Fix:** Add proper Zod validation schema.

---

### 11. Matchplay Draw Uses Poor Randomization
**Priority:** MEDIUM | **File:** `app/api/admin/competitions/[id]/generate-draw/route.ts:73-74`

Uses simple shuffle instead of proper tournament seeding:
```typescript
const shuffledEntries = [...entries].sort(() => Math.random() - 0.5)
```

**Problems:**
- Not true Fisher-Yates shuffle (biased)
- Ignores proper seeding logic in `lib/matchplay.ts`
- Top seeds could meet in round 1

**Fix:** Use `seedEntriesByDate()` and `generateSeedPositions()` from matchplay.ts

---

### 12. Date Comparison Without Timezone Handling
**Priority:** MEDIUM | **File:** `app/api/bookings/[id]/route.ts:124, 215`

Date comparisons use `new Date()` without timezone consideration. For UK-based golf society, this could cause issues around midnight BST/GMT transitions.

**Impact:** Bookings might be incorrectly allowed/blocked near midnight.

---

### 13. No Audit Trail for Handicap Cuts
**Priority:** MEDIUM | **File:** `app/api/admin/members/[id]/handicap-cut/route.ts`

Handicap cuts are applied but there's no record of:
- Who authorized the cut
- Complete history of all cuts
- Verification that cut was justified

**Fix:** Create audit log table for handicap changes.

---

### 14. Match BYE Validation Is Fragile
**Priority:** MEDIUM | **File:** `app/api/admin/competitions/[id]/matches/[matchId]/route.ts:41-45`

Winner validation doesn't explicitly handle BYE matches where player2Id is null.

**Fix:** Explicitly check for BYE matches and enforce player1 as winner.

---

### 15. Unsafe `any` Type Usage Throughout Codebase
**Priority:** MEDIUM | **Files:** Multiple

Examples:
- `app/api/admin/outings/route.ts` line 47: `async (tx: any)`
- `app/api/admin/competitions/[id]/generate-draw/route.ts` line 85: `async (tx: any)`

**Impact:** Runtime type errors could occur that TypeScript would normally catch.

---

### 16. DNS Players Have Unstable Ordering
**Priority:** MEDIUM | **File:** `lib/leaderboard.ts:228-245`

DNS (Did Not Play) players appended in arbitrary order, causing inconsistent leaderboard display.

**Fix:** Sort DNS players by name before appending.

---

### 17. Missing Database Indexes
**Priority:** LOW | **File:** `prisma/schema.prisma`

**Missing indexes:**
- `Booking` model: `userId`, `outingId` individually
- `Score` model: `playerId`, `bookingId`

**Impact:** Slower query performance as data grows.

---

### 18. Inconsistent Error Response Structure
**Priority:** LOW | **Multiple files**

Error responses use different structures:
- Some use `{ error: 'message' }`
- Some use `{ message: 'message' }`
- Some include `{ error: '...', details: [...] }`

**Impact:** Inconsistent API makes client-side error handling more complex.

---

### 19. Hardcoded Default Handicap Values
**Priority:** LOW | **Multiple files**

Default handicap of 28 is hardcoded in multiple places.

**Impact:** Changing the default requires modifications in multiple locations.

---

### 20. Duplicate Competition Entry Placeholders Possible
**Priority:** LOW | **File:** `prisma/schema.prisma:314`

Unique constraint only covers userId, not placeholderName:
```prisma
@@unique([competitionId, userId])  // Doesn't prevent duplicate placeholders
```

**Fix:** Add `@@unique([competitionId, placeholderName])` index.

---

### 21. Deprecated Fields Still In Use
**Priority:** LOW | **File:** `prisma/schema.prisma`

Fields marked as "Legacy" are still actively used (e.g., `subscriptionPaid`).

**Fix:** Complete migration to new fields or remove legacy comments.

---

### 22. Error Boundary Missing for Meal Selection
**Priority:** LOW | **File:** `app/book/[outingId]/page.tsx:233-237`

No error handling if meal API returns malformed menu data.

**Fix:** Validate menu object before rendering, show user-friendly error.

---

## Quick Wins (< 15 mins each)

1. **Sort DNS players** - Add `.sort((a, b) => a.name.localeCompare(b.name))` before leaderboard append (#16)
2. **Normalize email** - Add `.toLowerCase()` to registration (#6)
3. **Password consistency** - Change 6 to 8 in reset-password and admin-change-password (#5)

---

*End of Defect Analysis*
