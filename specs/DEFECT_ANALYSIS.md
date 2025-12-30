# Codebase Defect Analysis

**Date:** 2025-12-28
**Total Issues Found:** 23

---

## Summary by Severity

| Severity | Count |
|----------|-------|
| Critical | 3 |
| High | 7 |
| Medium | 8 |
| Low | 5 |

---

## Critical Severity (3)

### 1. Race Condition in Admin Booking Capacity Check

**File:** `app/api/admin/bookings/create-for-member/route.ts`
**Lines:** 77-82

**Description:** The admin booking creation endpoint checks capacity using `count()` but does not use a transaction for the capacity check and booking creation. Two simultaneous admin booking requests could both pass the capacity check and create bookings, exceeding capacity.

```typescript
// Line 77-82 - NOT in transaction with booking creation
const currentBookings = await prisma.booking.count({
  where: { outingId: validatedData.outingId }
})

if (currentBookings >= outing.capacity) {
  // ...
}
```

**Impact:** Outing capacity can be exceeded through race conditions.

---

### 2. Inconsistent Guest Count Validation Between Schemas

**File:** `app/api/bookings/route.ts` (line 22)
**File:** `app/api/bookings/[id]/route.ts` (lines 63-65)

**Description:** The booking creation schema allows max 3 guests, but the update schema allows max 20 guests. This inconsistency means:
- Members can book with max 3 guests
- But can update their booking to have up to 20 guests

```typescript
// Creation (route.ts:22):
guestCount: z.number().min(0).max(3),

// Update ([id]/route.ts:63-65):
guestCount: z.number().min(0).max(20),
guestNames: z.array(z.string().min(1, "Guest name cannot be empty")).max(20),
```

**Impact:** Members could bypass the guest limit through booking updates.

**Note:** CLAUDE.md states max guests should be 5.

---

### 3. Missing Transaction in Outing Deletion

**File:** `app/api/admin/outings/[id]/route.ts`
**Lines:** 156-168

**Description:** Outing deletion deletes bookings, menus, and then the outing in separate queries without a transaction. If deletion fails partway through, orphaned data could remain.

```typescript
// Line 156-168 - Not wrapped in transaction
await prisma.booking.deleteMany({ where: { outingId: id } })
await prisma.menu.deleteMany({ where: { outingId: id } })
await prisma.outing.delete({ where: { id: id } })
```

**Impact:** Database could be left in inconsistent state if deletion partially fails.

---

## High Severity (7)

### 4. No Validation That Winner Is Actually a Player

**File:** `app/api/matchplay/[id]/matches/[matchId]/route.ts`
**Lines:** 60-65

**Description:** The validation checks if winnerId matches player1Id or player2Id, but player IDs can be null (for BYE matches). A malicious request could set a winnerId on a match where both players are null.

```typescript
// Line 60-65
if (winnerId !== match.player1Id && winnerId !== match.player2Id) {
  // This passes if player1Id and player2Id are both null and winnerId is also null
}
```

**Impact:** Invalid match results could be recorded.

---

### 5. Password Reset Minimum Length Inconsistency

**Files:**
- `app/api/auth/reset-password/route.ts` (line 15) - 6 characters
- `app/api/auth/register/route.ts` (line 9) - 8 characters
- `app/api/admin/change-password/route.ts` (line 35) - 6 characters
- `app/api/profile/change-password/route.ts` (line 29) - 8 characters

**Description:** Password minimum length requirements are inconsistent:
- Reset password: 6 characters
- Registration: 8 characters
- Admin change password: 6 characters
- Profile change password: 8 characters

**Impact:** Users could set weak passwords through reset functionality, undermining security policy.

---

### 6. Email Normalization Missing in Registration

**File:** `app/api/auth/register/route.ts`
**Lines:** 32-35

**Description:** The registration endpoint checks for existing users but doesn't normalize (lowercase) the email before checking. Meanwhile, forgot-password does normalize. This could lead to duplicate accounts with different-cased emails.

```typescript
// Line 32-35 - email not lowercased
const existingUser = await prisma.user.findUnique({
  where: { email: validatedData.email }  // Should be .toLowerCase()
})
```

**Impact:** Duplicate accounts could be created with different email casing.

---

### 7. Competition Entry Race Condition

**File:** `app/api/matchplay/[id]/enter/route.ts`
**Lines:** 54-76

**Description:** Entry limit check and entry creation are not in a transaction. Two concurrent requests could both pass the `maxEntries` check and create entries, exceeding the limit.

```typescript
// Line 54-59 - Check outside transaction
if (competition.maxEntries && competition._count.entries >= competition.maxEntries) {
  return NextResponse.json({ error: 'Competition is full' }, { status: 409 })
}

// Line 91-96 - Entry creation not atomic with check
entry = await prisma.competitionEntry.create({ ... })
```

**Impact:** Competitions could exceed their maximum entry limit.

---

### 8. Missing Input Validation in Admin Member Update

**File:** `app/api/admin/members/[id]/route.ts`
**Lines:** 22-27

**Description:** The PATCH endpoint validates handicap range but doesn't use Zod schema. Name and email are only checked for existence, not format/length. This is inconsistent with other endpoints that use proper Zod validation.

```typescript
// Line 22-27 - Basic validation only
const { name, email, phone, handicap } = body

if (!name || !email || handicap === undefined) {
  return NextResponse.json({ error: 'Missing required fields' }, { status: 400 })
}
```

**Impact:** Invalid data could be saved to the database (e.g., extremely long names, malformed emails).

---

### 9. Unsafe `any` Type Usage Throughout Codebase

**Files:**
- `app/api/admin/outings/route.ts` line 47: `async (tx: any)`
- `app/api/admin/competitions/[id]/generate-draw/route.ts` line 85: `async (tx: any)`
- `app/api/matchplay/[id]/matches/[matchId]/route.ts` line 68: `async (tx: any)`
- `app/api/admin/members/route.ts` line 41: `members.map((member: any)`
- `app/api/admin/bookings/[id]/route.ts` line 57: `const updateData: any = {}`

**Impact:** Runtime type errors could occur that TypeScript would normally catch.

---

### 10. totalCost Client-Side Manipulation

**File:** `app/api/bookings/route.ts`
**Line:** 28, 152

**Description:** The booking API accepts `totalCost` from the client and stores it directly without server-side recalculation. A malicious client could submit a lower cost.

```typescript
// Line 28
totalCost: z.number().positive()
// ...
// Line 152 - Stored directly
totalCost: validatedData.totalCost,
```

**Impact:** Members could potentially pay less than the actual price.

---

## Medium Severity (8)

### 11. Date Comparison Without Timezone Handling

**File:** `app/api/bookings/[id]/route.ts`
**Lines:** 124, 215

**Description:** Date comparisons use `new Date()` without timezone consideration. For a UK-based golf society, this could cause issues around midnight BST/GMT transitions.

```typescript
// Line 124
if (new Date(existingBooking.outing.date) < new Date()) {
  return NextResponse.json({ error: 'Cannot modify bookings for past events' }, { status: 400 })
}
```

**Impact:** Bookings might be incorrectly allowed/blocked near midnight due to timezone issues.

---

### 12. Stableford Points Calculation Edge Case

**File:** `lib/stableford.ts`
**Lines:** 106-112

**Description:** The stableford calculation has unreachable code at line 112. The logic could be clearer and the dead code should be removed.

**Impact:** Confusing code that could lead to maintenance errors.

---

### 13. Member Number Generation - Potential Gaps

**File:** `app/api/auth/register/route.ts`
**Lines:** 58-69

**Description:** Member numbers are generated by finding the highest existing number and adding 1. If member IGS005 is deleted, the next member will still be IGS006. Also, if the member number format changes, `parseInt` could fail silently.

**Impact:** Member numbers may have gaps and format changes could break generation.

---

### 14. Missing Score Deletion Cascade Handling

**File:** `app/api/admin/outings/[id]/route.ts`
**Lines:** 155-168

**Description:** When deleting an outing, the code deletes bookings and menus but doesn't explicitly delete scores. While the schema has `onDelete: Cascade`, explicitly handling this would be safer.

**Impact:** If cascade fails, orphaned score records could remain.

---

### 15. Information Disclosure in Error Messages

**File:** `app/api/matchplay/[id]/enter/route.ts`
**Line:** 40

**Description:** Error messages include internal timestamps that could aid attackers:

```typescript
return NextResponse.json(
  { error: `Entry deadline has passed (was ${competition.entryDeadline.toISOString()})` },
  { status: 409 }
)
```

**Impact:** Internal information exposed to potential attackers.

---

### 16. Profile Photo Rate Limit Bypass

**File:** `app/api/profile/photo/route.ts`
**Lines:** 55-64

**Description:** The rate limiting checks `lastPhotoUpload` but the check and update are not atomic. Concurrent requests could all pass the rate limit check.

**Impact:** Rate limiting can be bypassed through concurrent requests.

---

### 17. Unchecked JSON Parse Silently Ignores Corruption

**File:** `app/api/bookings/route.ts`
**Line:** 104

**Description:** JSON parsing of the `guests` field uses a try-catch but falls back silently, potentially hiding data corruption:

```typescript
try {
  const guests = JSON.parse(booking.guests || '[]')
  return total + 1 + guests.length
} catch {
  return total + 1 // Silently ignores corruption
}
```

**Impact:** Corrupted booking data could go undetected, causing capacity calculation errors.

---

### 18. Missing Unique Constraint Error Handling

**File:** `app/api/matchplay/[id]/enter/route.ts`
**Lines:** 62-76

**Description:** The code checks for existing entry before creating one, but doesn't handle the case where unique constraint violation happens at the database level. Concurrent requests would get a generic 500 error.

**Impact:** Poor error messages for concurrent entry attempts.

---

## Low Severity (5)

### 19. Inconsistent Error Response Structure

**Multiple files**

**Description:** Error responses use different structures:
- Some use `{ error: 'message' }`
- Some use `{ message: 'message' }`
- Some include `{ error: '...', details: [...] }`

Examples:
- `app/api/profile/route.ts` uses `{ message: 'Unauthorized' }`
- `app/api/bookings/route.ts` uses `{ error: 'Unauthorized' }`

**Impact:** Inconsistent API makes client-side error handling more complex.

---

### 20. Hardcoded Default Handicap Values

**Multiple files**

**Description:** Default handicap of 28 is hardcoded in multiple places:
- `app/api/bookings/route.ts` line 132
- `app/api/bookings/[id]/route.ts` line 150
- `prisma/schema.prisma` line 20

**Impact:** Changing the default handicap requires modifications in multiple locations.

---

### 21. Missing Database Indexes

**File:** `prisma/schema.prisma`

**Description:** The `Booking` model doesn't have indexes on `userId` or `outingId` individually. Queries filtering by just one field won't benefit from indexes.

**Impact:** Slower query performance as data grows.

---

### 22. Dead Code in matchplay.ts

**File:** `lib/matchplay.ts`
**Lines:** 379-382

**Description:** The `determineCompetitionStatus` function has redundant logic:

```typescript
if (!hasDrawBeenGenerated) {
  return entryDeadlinePassed ? 'open' : 'open' // Both branches return 'open'
}
```

**Impact:** Confusing code that suggests incomplete implementation.

---

### 23. Unused Parameter in Function

**File:** `lib/matchplay.ts`
**Line:** 378

**Description:** The `entryDeadlinePassed` parameter is used in the function but the logic returns the same value regardless of its value (see issue #22).

**Impact:** Parameter exists but serves no purpose.

---

## Recommended Fix Priority

### Immediate (Critical)
1. Fix race conditions by wrapping capacity checks and bookings in database transactions (#1, #7)
2. Align guest count validation schemas to max 5 (#2)
3. Wrap outing deletion in transaction (#3)

### High Priority
4. Recalculate totalCost server-side (#10)
5. Standardize password requirements to 8 characters (#5)
6. Normalize email to lowercase on registration (#6)
7. Add proper Zod validation to admin member update (#8)

### Medium Priority
8. Add timezone handling for date comparisons (#11)
9. Remove information disclosure from error messages (#15)
10. Make rate limit check atomic (#16)

### Low Priority
11. Standardize error response format (#19)
12. Extract hardcoded values to config (#20)
13. Add database indexes (#21)
14. Remove dead code (#22, #23)
