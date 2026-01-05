# Handicap Cuts - Individual Expiry System

## Overview

Change the handicap cut system from calendar-year resets to individual 1-year expiry periods per cut.

**Current System:**
- Single `handicapCut` number on User model
- All cuts reset to 0 on January 1st each year
- No tracking of when cuts were applied

**New System:**
- Track each cut individually with its own expiry date
- Each cut expires exactly 1 year after it was applied
- A member can have multiple active cuts expiring at different times
- Total effective cut = sum of all non-expired cuts

---

## Confirmed Rules

- **Cut amount:** 1 stroke per win (e.g., handicap 36 becomes 35)
- **Who gets cuts:** Only 1st place winners (members only)
- **2nd/3rd place:** No cuts
- **Guests:** Do not receive cuts (skipped)
- **Manual cuts:** Admin can add manual cuts (also last 1 year)
- **Cancel cuts:** Admin can cancel/remove any cut at any time
- **Cut history:** Keep expired cuts forever (minimal DB space)
- **Notifications:** Not required

---

## Database Changes

### New Model: `HandicapCut`

```prisma
model HandicapCut {
  id        String   @id @default(cuid())
  userId    String
  amount    Int      @default(1) // The cut amount (always 1 stroke per win)
  appliedAt DateTime @default(now())
  expiresAt DateTime // appliedAt + 1 year
  reason    String?  // e.g., "1st Place - Spring Outing at Dundonald Links"
  outingId  String?  // Optional link to the outing where they won

  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  outing    Outing?  @relation(fields: [outingId], references: [id], onDelete: SetNull)

  @@index([userId, expiresAt])  // Compound index for efficient active cuts queries
  @@map("handicap_cuts")
}
```

### Update User Model

```prisma
model User {
  // ... existing fields ...

  // DEPRECATE: Keep for now but stop using
  handicapCut Float @default(0)

  // NEW: Relation to individual cuts
  handicapCuts HandicapCut[]
}
```

### Update Outing Model

```prisma
model Outing {
  // ... existing fields ...

  // NEW: Cuts awarded at this outing
  handicapCuts HandicapCut[]
}
```

### Migration Strategy

1. Create new `HandicapCut` table
2. Migrate existing `handicapCut` values to new table (with estimated dates)
3. Keep `handicapCut` field temporarily for backwards compatibility
4. Remove `handicapCut` field after full migration verified

---

## Helper Functions

### `lib/handicap-cuts.ts`

```typescript
import { prisma } from './db'

/**
 * Get all active (non-expired) cuts for a user
 */
export async function getActiveCuts(userId: string) {
  const now = new Date()
  return prisma.handicapCut.findMany({
    where: {
      userId,
      expiresAt: { gt: now }
    },
    orderBy: { expiresAt: 'asc' },
    include: { outing: true }
  })
}

/**
 * Get all cuts for a user (including expired) - for admin view
 */
export async function getAllCuts(userId: string) {
  return prisma.handicapCut.findMany({
    where: { userId },
    orderBy: { appliedAt: 'desc' },
    include: { outing: true }
  })
}

/**
 * Get total effective cut for a user (sum of active cuts)
 */
export async function getEffectiveCut(userId: string): Promise<number> {
  const activeCuts = await getActiveCuts(userId)
  return activeCuts.reduce((sum, cut) => sum + cut.amount, 0)
}

/**
 * Apply a new cut to a user (1 stroke per win)
 */
export async function applyCut(params: {
  userId: string
  reason: string
  outingId?: string
  amount?: number // defaults to 1
}) {
  const appliedAt = new Date()
  const expiresAt = new Date(appliedAt)
  expiresAt.setFullYear(expiresAt.getFullYear() + 1)

  return prisma.handicapCut.create({
    data: {
      userId: params.userId,
      amount: params.amount ?? 1,
      reason: params.reason,
      outingId: params.outingId,
      appliedAt,
      expiresAt
    }
  })
}

/**
 * Remove/cancel a specific cut (admin only)
 */
export async function removeCut(cutId: string) {
  return prisma.handicapCut.delete({
    where: { id: cutId }
  })
}
```

---

## API Changes

### Update Prize Assignment API

**File:** `app/api/admin/outings/[id]/prizes/route.ts`

When assigning winner (1st place), create a HandicapCut record:

```typescript
// After setting isWinner = true on Score
// Only apply cut if winner is a member (not a guest)
if (winnerScore.userId) {
  await applyCut({
    userId: winnerScore.userId,
    reason: `1st Place - ${outing.name}`,
    outingId: outing.id
  })
}
// Note: Guests (userId is null) are skipped - no cut applied
```

### New API: Member Cuts

**File:** `app/api/profile/handicap-cuts/route.ts`

```typescript
// GET - Get current user's active cuts
// Returns: { cuts: HandicapCut[], totalCut: number }
```

### New API: Admin Cuts Management

**File:** `app/api/admin/members/[id]/handicap-cuts/route.ts`

```typescript
// GET - Get member's cut history (including expired)
// POST - Manually add a cut
// DELETE - Remove a cut
```

---

## UI Changes (Mobile-First)

**IMPORTANT:** This is a mobile-first PWA. All UI must be designed for 375px width first.

### Mobile Design Guidelines

- **Touch targets:** All buttons minimum 44px height
- **Font sizes:** No smaller than 14px for body text, 16px for inputs (prevents iOS zoom)
- **Card layouts:** Full-width cards that stack vertically
- **Text truncation:** Long outing names truncate with ellipsis
- **Dates:** Use compact format (15 Apr 26) not full dates
- **Spacing:** Generous padding (p-4) for easy tapping

### 1. Member Profile - Handicap Cuts Section

**Location:** Profile page, below handicap info

Mobile layout (375px):

```
┌─────────────────────────────────┐
│ Handicap Cuts                   │
│                                 │
│ Playing: 14 → 12 (2 cuts)      │
│                                 │
│ ┌─────────────────────────────┐ │
│ │ -1  Spring Outing 2025      │ │
│ │     Expires: 15 Apr 26      │ │
│ │     (102 days remaining)    │ │
│ └─────────────────────────────┘ │
│ ┌─────────────────────────────┐ │
│ │ -1  Summer Outing 2025      │ │
│ │     Expires: 22 Jul 26      │ │
│ │     (200 days remaining)    │ │
│ └─────────────────────────────┘ │
│                                 │
│ No cuts? Show:                  │
│ "No active handicap cuts"       │
└─────────────────────────────────┘
```

**Implementation notes:**
- Cards use `rounded-lg border bg-card p-3`
- Cut amount badge: `bg-red-100 text-red-800 px-2 py-0.5 rounded text-sm font-medium`
- Expiry text: `text-sm text-muted-foreground`
- Days remaining in parentheses, smaller text

### 2. Admin Member Modal - Cuts Tab

**Location:** Member edit modal, new "Cuts" tab alongside existing tabs

Mobile layout (375px):

```
┌─────────────────────────────────┐
│ [Details] [Cuts]                │ ← Tab buttons
├─────────────────────────────────┤
│                                 │
│ Base: 14  Cut: -2  Play: 12    │
│                                 │
│ ┌─────────────────────────────┐ │
│ │ [+ Add Manual Cut]          │ │ ← Full-width button
│ └─────────────────────────────┘ │
│                                 │
│ Active (2)                      │
│ ┌─────────────────────────────┐ │
│ │ -1  Spring Outing           │ │
│ │ Applied: 15 Apr 25          │ │
│ │ Expires: 15 Apr 26          │ │
│ │            [Cancel]         │ │ ← 44px touch target
│ └─────────────────────────────┘ │
│ ┌─────────────────────────────┐ │
│ │ -1  Summer Outing           │ │
│ │ Applied: 22 Jul 25          │ │
│ │ Expires: 22 Jul 26          │ │
│ │            [Cancel]         │ │
│ └─────────────────────────────┘ │
│                                 │
│ ▼ Expired (2)                   │ ← Collapsible
│                                 │
└─────────────────────────────────┘
```

**Implementation notes:**
- Use existing tab pattern from other modals
- Cancel button: `variant="ghost" size="sm"` with red text
- Expired section uses Accordion component, collapsed by default
- Expired cuts show with muted/strikethrough styling

### 3. Add Manual Cut Dialog

**Location:** Opens from "Add Manual Cut" button

Mobile layout (375px):

```
┌─────────────────────────────────┐
│ Add Manual Cut            [X]   │
├─────────────────────────────────┤
│                                 │
│ Reason                          │
│ ┌─────────────────────────────┐ │
│ │ Committee decision          │ │ ← Input, 16px font
│ └─────────────────────────────┘ │
│                                 │
│ This will reduce Seamus's       │
│ handicap by 1 stroke for        │
│ one year.                       │
│                                 │
│ ┌─────────────────────────────┐ │
│ │        Add Cut              │ │ ← 44px height
│ └─────────────────────────────┘ │
│                                 │
└─────────────────────────────────┘
```

### 4. Dashboard Quick View

Keep existing handicap display simple, add tap interaction:

```
┌─────────────────────────────────┐
│ Your Handicap                   │
│                                 │
│     12                          │ ← Large number
│   ↓2 cuts                       │ ← Tap to go to profile
│                                 │
└─────────────────────────────────┘
```

Tapping navigates to profile page where full cut details are shown.

### 5. Booking Display

No change needed - continue showing playing handicap with cut indicator.

---

## Complete Code Audit

### Current Database Fields (User model)

```prisma
// prisma/schema.prisma - Lines 31-33
handicapCut         Int       @default(0)    // TO BE REMOVED
handicapCutReason   String?                  // TO BE REMOVED
handicapCutAt       DateTime?                // TO BE REMOVED
```

### All Files Requiring Changes

#### 1. DATABASE & SCHEMA

| File | Action | Details |
|------|--------|---------|
| `prisma/schema.prisma` | MODIFY | Add `HandicapCut` model, add relations to User & Outing, REMOVE `handicapCut`, `handicapCutReason`, `handicapCutAt` from User |
| `prisma/migrations/20260104000000_add_handicap_cuts/migration.sql` | DELETE | Old migration that added legacy fields |

#### 2. AUTHENTICATION & SESSION

| File | Lines | Action | Details |
|------|-------|--------|---------|
| `lib/auth.ts` | 45-46 | MODIFY | Remove `handicapCut`, `handicapCutReason` from authorize() |
| `lib/auth.ts` | 65-66 | MODIFY | Remove from JWT token initial values |
| `lib/auth.ts` | 74-79 | MODIFY | Calculate effective cut from HandicapCut table instead |
| `lib/auth.ts` | 94-95 | MODIFY | Keep `handicapCut` in session (calculated value) |
| `types/next-auth.d.ts` | 12-13, 27-28, 40-41 | MODIFY | Remove `handicapCutReason`, keep `handicapCut` (calculated) |

#### 3. API ROUTES - MODIFY

| File | Action | Details |
|------|--------|---------|
| `app/api/admin/members/[id]/handicap-cut/route.ts` | REWRITE | Use new HandicapCut table, create individual cut records |
| `app/api/admin/members/[id]/route.ts` | MODIFY | Lines 24, 37-39, 70-86: Remove direct handicapCut editing |
| `app/api/bookings/route.ts` | MODIFY | Line 148: Use calculated effective cut from session |
| `app/api/outings/[outingId]/scorecard/route.ts` | MODIFY | Lines 145, 149: Fetch effective cut differently |
| `app/api/admin/outings/[id]/scorecard/route.ts` | MODIFY | Lines 84, 113: Update cut fetching |

#### 4. API ROUTES - REMOVE YEAR RESET LOGIC

| File | Lines | Action | Details |
|------|-------|--------|---------|
| `app/api/admin/members/reset-subscriptions/route.ts` | 59-61 | REMOVE | Delete `handicapCut: 0, handicapCutReason: null, handicapCutAt: null` |
| `app/api/admin/members/regenerate-references/route.ts` | 67-69 | REMOVE | Delete `handicapCut: 0, handicapCutReason: null, handicapCutAt: null` |

#### 5. API ROUTES - NEW

| File | Action | Details |
|------|--------|---------|
| `app/api/profile/handicap-cuts/route.ts` | CREATE | GET member's active cuts with expiry dates |
| `app/api/admin/members/[id]/handicap-cuts/route.ts` | CREATE | GET all cuts (active+expired), POST add manual cut, DELETE cancel cut |

#### 6. COMPONENTS - MODIFY

| File | Lines | Action | Details |
|------|-------|--------|---------|
| `components/scores-tab.tsx` | 60-61 | MODIFY | Update Player interface, update cut application logic |
| `components/scorecard-entry-client.tsx` | 78, 605-623 | MODIFY | Use calculated effective cut |
| `components/admin-members-client.tsx` | 24-25, 52, 70, 77, 214-240, 365-371 | MODIFY | Update filter UI, display badges differently |
| `components/member-edit-modal.tsx` | 19-20, 38-39, 66-67, 186-248 | REWRITE | Replace cut editing with new Cuts tab showing individual cuts |
| `components/profile-page-client.tsx` | - | ADD | New section showing member's active cuts with expiry |

#### 7. HELPER LIBRARIES

| File | Action | Details |
|------|--------|---------|
| `lib/handicap.ts` | KEEP | Lines 42-74: Helper functions work with calculated value |
| `lib/handicap-cuts.ts` | CREATE | New helper functions: `getActiveCuts`, `getAllCuts`, `getEffectiveCut`, `applyCut`, `removeCut` |

#### 8. SPEC DOCUMENTS

| File | Action | Details |
|------|--------|---------|
| `specs/HANDICAP_CUTS_PLAN.md` | ARCHIVE | Old year-based reset plan |
| `specs/WINNER_HANDICAP_CUTS.md` | ARCHIVE | Old implementation details |
| `specs/HANDICAP_CUTS_EXPIRY.md` | CURRENT | This document - new system |

---

## Migration Plan

### Phase 1: Create New Table (Non-Breaking)

1. **Create migration for `HandicapCut` table**
   ```bash
   npx prisma migrate dev --name add_handicap_cuts_table
   ```

2. **Add to schema.prisma:**
   ```prisma
   model HandicapCut {
     id        String   @id @default(cuid())
     userId    String
     amount    Int      @default(1)
     appliedAt DateTime @default(now())
     expiresAt DateTime
     reason    String?
     outingId  String?

     user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
     outing    Outing?  @relation(fields: [outingId], references: [id], onDelete: SetNull)

     @@index([userId, expiresAt])  // Compound index for efficient queries
     @@map("handicap_cuts")
   }
   ```

3. **Add relations to User and Outing models:**
   ```prisma
   // In User model
   handicapCuts HandicapCut[]

   // In Outing model
   handicapCuts HandicapCut[]
   ```

### Phase 2: Data Migration Script

Create `scripts/migrate-handicap-cuts.cjs`:

```javascript
const { PrismaClient } = require('@prisma/client')
const prisma = new PrismaClient()

async function migrateHandicapCuts() {
  // Find all users with existing cuts
  const usersWithCuts = await prisma.user.findMany({
    where: { handicapCut: { gt: 0 } },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      handicapCut: true,
      handicapCutReason: true,
      handicapCutAt: true
    }
  })

  console.log(`Found ${usersWithCuts.length} users with cuts to migrate`)

  for (const user of usersWithCuts) {
    // Create individual cut records (1 per stroke)
    const cutCount = user.handicapCut
    const appliedAt = user.handicapCutAt || new Date()
    const expiresAt = new Date(appliedAt)
    expiresAt.setFullYear(expiresAt.getFullYear() + 1)

    // Parse existing reason to split if multiple wins
    const reasons = user.handicapCutReason?.split(', ') || []

    for (let i = 0; i < cutCount; i++) {
      await prisma.handicapCut.create({
        data: {
          userId: user.id,
          amount: 1,
          appliedAt,
          expiresAt,
          reason: reasons[i] || `Migrated from legacy system (cut ${i + 1})`
        }
      })
    }

    console.log(`Migrated ${cutCount} cuts for ${user.firstName} ${user.lastName}`)
  }

  console.log('Migration complete!')
}

migrateHandicapCuts()
  .catch(console.error)
  .finally(() => prisma.$disconnect())
```

### Phase 3: Update Application Code

**Order of changes (to avoid breaking):**

1. **Create `lib/handicap-cuts.ts`** - New helper functions
2. **Update `lib/auth.ts`** - Session calculates from new table (keep old fields temporarily)
3. **Create new API routes** - Profile and admin cut management
4. **Update components** - Use new APIs
5. **Update scores-tab.tsx** - Create cuts via new system when winner assigned
6. **Remove year reset logic** - From reset-subscriptions and regenerate-references routes

### Phase 4: Remove Legacy Fields

**Only after Phase 3 is deployed and verified:**

1. **Create final migration:**
   ```bash
   npx prisma migrate dev --name remove_legacy_handicap_cut_fields
   ```

2. **Remove from schema.prisma:**
   ```prisma
   // DELETE these lines from User model:
   handicapCut         Int       @default(0)
   handicapCutReason   String?
   handicapCutAt       DateTime?
   ```

3. **Clean up type definitions:**
   - Remove `handicapCutReason` from `types/next-auth.d.ts`

4. **Delete old migration file:**
   - `prisma/migrations/20260104000000_add_handicap_cuts/migration.sql`

---

## Session Changes

The session keeps `handicapCut` as a **calculated value** (sum of active cuts).

```typescript
// lib/auth.ts - Updated session callback
async session({ session, token }) {
  if (token.sub) {
    // Calculate effective cut from HandicapCut table
    const now = new Date()
    const activeCuts = await prisma.handicapCut.findMany({
      where: {
        userId: token.sub,
        expiresAt: { gt: now }
      }
    })
    const effectiveCut = activeCuts.reduce((sum, c) => sum + c.amount, 0)

    session.user.handicapCut = effectiveCut
    // Remove: session.user.handicapCutReason (no longer needed)
  }
  return session
}
```

**Performance note:** This adds one DB query per session refresh. If performance issues arise, consider caching the effective cut on the User model and updating it when cuts change.

---

## Testing Strategy

### Problem
Cuts expire after 1 year - can't wait that long to test expiry logic.

### Solution: Create cuts with backdated `appliedAt` and `expiresAt`

**1. Seed data with various states:**

```javascript
// scripts/seed-test-cuts.cjs
const testCuts = [
  // Active cut - expires in 6 months
  {
    userId: 'member1',
    amount: 1,
    appliedAt: new Date('2025-07-01'),
    expiresAt: new Date('2026-07-01'),
    reason: 'Test - Active 6 months'
  },
  // Expiring soon - expires in 7 days
  {
    userId: 'member1',
    amount: 1,
    appliedAt: new Date('2025-01-10'),
    expiresAt: new Date('2026-01-10'),  // 5 days from now if today is Jan 5
    reason: 'Test - Expiring soon'
  },
  // Already expired - expired yesterday
  {
    userId: 'member1',
    amount: 1,
    appliedAt: new Date('2025-01-04'),
    expiresAt: new Date('2026-01-04'),  // Yesterday
    reason: 'Test - Already expired'
  },
  // Expired 3 months ago
  {
    userId: 'member2',
    amount: 1,
    appliedAt: new Date('2024-10-01'),
    expiresAt: new Date('2025-10-01'),
    reason: 'Test - Expired 3 months ago'
  }
]
```

**2. Admin testing tool (dev only):**

Add to admin UI (only in development):
```
┌─────────────────────────────────┐
│ [DEV] Test Cut Expiry           │
│                                 │
│ Create cut expiring in:         │
│ [1 min] [1 hour] [1 day] [1 yr] │
│                                 │
└─────────────────────────────────┘
```

**3. Unit tests with mocked dates:**

```typescript
// tests/unit/handicap-cuts.test.ts
describe('getActiveCuts', () => {
  it('excludes expired cuts', async () => {
    // Create cut that expired yesterday
    await prisma.handicapCut.create({
      data: {
        userId: testUser.id,
        amount: 1,
        appliedAt: new Date('2025-01-01'),
        expiresAt: new Date('2025-01-04'), // Past date
        reason: 'Expired cut'
      }
    })

    const activeCuts = await getActiveCuts(testUser.id)
    expect(activeCuts).toHaveLength(0)
  })

  it('includes non-expired cuts', async () => {
    // Create cut that expires next year
    await prisma.handicapCut.create({
      data: {
        userId: testUser.id,
        amount: 1,
        appliedAt: new Date(),
        expiresAt: new Date('2027-01-01'), // Future date
        reason: 'Active cut'
      }
    })

    const activeCuts = await getActiveCuts(testUser.id)
    expect(activeCuts).toHaveLength(1)
  })
})
```

**4. E2E test scenarios:**

| Test | Setup | Expected |
|------|-------|----------|
| Member sees active cuts | Create cut expiring 2026 | Shows in profile |
| Member doesn't see expired | Create cut expired 2024 | Hidden from profile |
| Admin sees all cuts | Create mix | Active + Expired sections |
| Effective cut calculation | 2 active, 1 expired | handicapCut = 2 |
| Session has correct cut | 1 active, 2 expired | session.user.handicapCut = 1 |

### Manual Testing Checklist

Before deployment, manually verify:

- [ ] Create cut via scores tab (winner) - check expiry is +1 year
- [ ] Create cut via admin manual add - check expiry is +1 year
- [ ] Member profile shows active cuts with correct days remaining
- [ ] Admin sees both active and expired cuts
- [ ] Cancel cut removes it immediately
- [ ] Backdated cut (past expiresAt) doesn't show as active
- [ ] Playing handicap calculation uses only active cuts
- [ ] Year reset buttons NO LONGER clear cuts

---

## Timeline

1. **Schema + Migration:** 1-2 hours
2. **Helper functions + APIs:** 2-3 hours
3. **Prize assignment update:** 1 hour
4. **Member UI (profile):** 2 hours
5. **Admin UI (member management):** 2-3 hours
6. **Testing + edge cases:** 2 hours
7. **Data migration script:** 1 hour

**Total estimate:** 12-15 hours

---

## Risks & Mitigations

| Risk | Impact | Mitigation |
|------|--------|------------|
| Session performance with DB query | Slow page loads | Cache effective cut, update on changes |
| Data migration errors | Wrong cut amounts | Backup before migration, verify totals match |
| Expired cut shown as active | Confusing UI | Use `expiresAt > now()` in all queries |
| Guest assigned as winner | Cut creation fails | Check `userId` exists before applying cut |
| Orphaned code referencing old fields | Build errors | Complete code audit above identifies all files |
| Year reset still triggered | Cuts wrongly cleared | Remove from both reset-subscriptions AND regenerate-references |
| Legacy fields left in DB | Confusion | Phase 4 removes after verification |

---

## Summary

### Files to Change: 17 total

| Category | Files | Action |
|----------|-------|--------|
| Schema/Migrations | 2 | Modify + Delete old |
| Auth/Session | 2 | Modify |
| API Routes | 7 | 2 new, 3 modify, 2 remove reset logic |
| Components | 5 | Modify |
| Libraries | 2 | 1 keep, 1 new |

### Key Behavioral Changes

1. **No more year reset** - Cuts last exactly 1 year from application date
2. **Individual tracking** - Each cut is a separate record with its own expiry
3. **Admin flexibility** - Can add manual cuts and cancel any cut
4. **Transparent to members** - See exactly when each cut expires
5. **Backwards compatible** - Session still provides `handicapCut` as calculated value
