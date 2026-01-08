# Winner Handicap Cuts Feature

## Overview

Allow admins to **manually** apply handicap reductions (cuts) to members who win competitions. These cuts only affect **outings** (Stableford scoring), NOT matchplay competitions.

## Business Requirements

1. **Win = 1 shot cut** (standard rule from AGM)
2. **2nd/3rd place = no cut**
3. **Cuts last 12 months** - cleared at year reset
4. **Committee discretion for "bandits"** - repeat winners or consistently high finishers can get bigger cuts
5. **Members see adjusted handicap** when they log in (e.g., "18.5 (Cut: 1)")
6. **Cuts apply to outings only** - matchplay uses official handicap

## Simplified Approach

Unlike complex auto-tracking systems, this is **admin-controlled**:

| Feature | Our Approach |
|---------|--------------|
| Who decides cut amount? | Admin (manual) |
| When is cut applied? | When admin sets it |
| Tracking history? | Simple - just current cut + reason |
| Year reset | Both reset buttons clear cuts |

---

## Data Model

### New Fields on User Model

```prisma
model User {
  // ... existing fields ...

  // Handicap cut fields
  handicapCut       Int       @default(0)  // Positive = reduction (2 means play off handicap-2)
  handicapCutReason String?                // Optional: "Won Spring Open 2026"
  handicapCutAt     DateTime?              // When the cut was last updated
}
```

### Effective Handicap Calculation

```typescript
// For outings (Stableford scoring)
const effectiveHandicap = Math.max(0, member.handicap - member.handicapCut)

// For matchplay (use official handicap - NO cut applied)
const matchplayHandicap = member.handicap
```

---

## Files to Update

### 1. Database Schema
| File | Change |
|------|--------|
| `prisma/schema.prisma` | Add `handicapCut`, `handicapCutReason`, `handicapCutAt` to User |

### 2. Auth/Session (Include cut in user session)
| File | Change |
|------|--------|
| `lib/auth.ts` | Include `handicapCut` and `handicapCutReason` in authorize(), jwt callback (initial + fresh fetch), and session callback |
| `types/next-auth.d.ts` | Add `handicapCut: number` and `handicapCutReason: string \| null` to Session.user, User, and JWT interfaces |

### 3. Member Display (Celebratory cut display)
| File | Change |
|------|--------|
| `app/dashboard/page.tsx` | Add celebratory "Winner's Cut" card with trophy, playing handicap, and reason |
| `components/user-menu.tsx` | Show adjusted handicap with trophy icon if cut exists |
| `components/profile-client.tsx` | Display cut info with gold styling on profile |

### 4. Admin - Primary: Scores Tab (Apply cuts after competition)
| File | Change |
|------|--------|
| `components/scores-tab.tsx` | Add "Handicap Cuts" section after Prizes |
| `app/api/admin/members/[id]/handicap-cut/route.ts` | NEW: POST endpoint to apply/update cuts |

### 5. Admin - Secondary: Member Edit Modal (Corrections/adjustments)
| File | Change |
|------|--------|
| `components/member-edit-modal.tsx` | Add handicap cut section with clear button |
| `app/api/admin/members/[id]/route.ts` | Handle `handicapCut` and `handicapCutReason` in PATCH |
| `components/admin-members-client.tsx` | Show trophy badge (🏆↓2) + add Handicap Cut filter dropdown |
| `app/admin/members/page.tsx` | Include `handicapCut` in query + add `handicapCut` filter to whereClause |

### 6. Stableford Scoring (Apply cuts to outings)
| File | Change |
|------|--------|
| `lib/handicap.ts` | Add `getEffectiveHandicap()`, `formatHandicapWithCut()`, `formatHandicapCompact()` helpers (file exists) |
| `app/api/admin/outings/[id]/scores/route.ts` | Use effective handicap |
| `components/scorecard-entry-client.tsx` | Display effective handicap with cut indicator |
| `app/api/outings/[outingId]/scorecard/route.ts` | Use effective handicap for member entry |

### 7. Booking Flow
| File | Change |
|------|--------|
| `app/api/bookings/route.ts` | Store effective handicap on booking (for outings) |

### 8. Year Reset (Clear cuts)
| File | Change |
|------|--------|
| `app/api/admin/members/reset-subscriptions/route.ts` | Add: `handicapCut: 0, handicapCutReason: null, handicapCutAt: null` |
| `app/api/admin/members/regenerate-references/route.ts` | Add: `handicapCut: 0, handicapCutReason: null, handicapCutAt: null` |

### 9. Matchplay (Verify NO cuts applied)
| File | Verify |
|------|--------|
| `app/matchplay/*` | Uses `member.handicap` directly (no change) |
| `components/competition-bracket.tsx` | Uses official handicap |
| `app/api/matchplay/*` | Uses official handicap |

---

## UI Design

### Member Dashboard - Celebratory Cut Display (Mobile-First)

A handicap cut is a badge of honor - it means they WON! Show it proudly.

**MOBILE (375px) - Primary Design:**
```
┌───────────────────────────────────┐
│ 🏆 Winner's Cut                   │
│                                   │
│ Playing off: 16.5  ↓2            │
│ Won Spring Open 2026              │
└───────────────────────────────────┘
```

**Mobile styling:**
- Compact inline card below handicap display
- Single line for playing handicap + cut amount
- Reason on second line (truncated if long)
- Min height 44px for touch targets
- `text-sm` for reason text

**DESKTOP (sm: and up) - Expanded:**
```
┌─────────────────────────────────────────────────────────┐
│  🏆 WINNER'S CUT APPLIED                                │
│                                                         │
│  Playing Handicap: 16.5  (↓2 strokes)                  │
│                                                         │
│  Won Spring Open 2026                                   │
└─────────────────────────────────────────────────────────┘
```

**Styling notes:**
- Gold/amber gradient: `bg-gradient-to-r from-amber-50 to-yellow-50`
- Trophy icon: `text-amber-500` (lucide `Trophy` icon)
- Border: `border border-amber-200 rounded-lg`
- Padding: `p-3` mobile, `p-4` desktop
- Text: `text-amber-800` for main, `text-amber-600` for reason

### Admin Members List - Filter & Visual Badge (Mobile-First)

**MOBILE - Filter in collapsible section:**
The existing "Filters" button pattern works well. Add Handicap Cut to the collapsible filter section:

```
┌─────────────────────────────────┐
│ [Search...        ] [Filters ▼]│
└─────────────────────────────────┘

(When Filters expanded:)
┌─────────────────────────────────┐
│ Subscription: [All         ▼]  │
│ Handicap Cut: [All         ▼]  │
│               ├─────────────┤   │
│               │ All         │   │
│               │ 🏆 With Cut │   │
│               │ No Cut      │   │
│               └─────────────┘   │
└─────────────────────────────────┘
```

**MOBILE - Member card with cut badge:**
```
┌─────────────────────────────────┐
│ 👤 John Murphy         🏆↓2    │
│    IGS005 • H: 18.5   ✓ Paid   │
└─────────────────────────────────┘
```

**Badge styling (mobile):**
- Compact badge: `🏆↓2` in single element
- Badge classes: `inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-xs font-medium bg-amber-100 text-amber-700`
- Trophy icon: 12px (`w-3 h-3`)
- Positioned top-right of card or inline with name

**DESKTOP - Table view with badge:**
```
│ NAME              │ HANDICAP          │ STATUS    │
│ John Murphy       │ 18.5 🏆↓2         │ ✓ Paid    │
│ Mary Kelly        │ 24.0              │ ✓ Paid    │
```

**Filter query params:**
- `?handicapCut=with` - members with active cuts
- `?handicapCut=none` - members with no cuts
- No param = all members

### Admin Member Edit Modal (Mobile-First)

Add new section below handicap field. Modal already uses responsive design.

**MOBILE layout:**
```
┌─────────────────────────────────┐
│ 🏆 Handicap Cut                 │
│                                 │
│ Cut strokes                     │
│ [    2    ▼]  (0 = no cut)     │
│                                 │
│ Reason (optional)               │
│ [Won Spring Open 2026      ]    │
│                                 │
│ [    Clear Cut    ]             │
│                                 │
│ ℹ️ Cuts reduce playing handicap │
│ for outings only. Matchplay     │
│ uses official handicap.         │
└─────────────────────────────────┘
```

**Mobile considerations:**
- Full-width inputs on mobile
- Select dropdown for cut strokes (0-10) - easier than number input on mobile
- Clear Cut button: full width, outline style
- Info text wraps naturally
- Touch-friendly button heights (min 44px)

---

## Helper Functions

### lib/handicap.ts (ADD to existing file - already contains updateFutureBookingHandicaps)

```typescript
/**
 * Calculate effective handicap for outings (with cut applied)
 * @param handicap Official handicap index
 * @param cut Number of strokes to reduce (positive number)
 * @returns Effective handicap (floored at 0)
 */
export function getEffectiveHandicap(handicap: number, cut: number): number {
  return Math.max(0, handicap - cut)
}

/**
 * Format handicap display with cut indicator
 * @param handicap Official handicap
 * @param cut Cut amount (0 = no cut)
 * @returns Formatted string e.g., "16.5 (Cut: 2)" or "18.5"
 */
export function formatHandicapWithCut(handicap: number, cut: number): string {
  if (!cut || cut === 0) return handicap.toFixed(1)
  const effective = getEffectiveHandicap(handicap, cut)
  return `${effective.toFixed(1)} (Cut: ${cut})`
}

/**
 * Format handicap for compact display (admin list)
 * @returns e.g., "18.5 (↓2)" or "18.5"
 */
export function formatHandicapCompact(handicap: number, cut: number): string {
  if (!cut || cut === 0) return handicap.toFixed(1)
  return `${handicap.toFixed(1)} (↓${cut})`
}
```

---

## Implementation Order

### Phase 1: Database
1. Add fields to User model in `prisma/schema.prisma`
2. Create migration: `npx prisma migrate dev --name add_handicap_cuts`

### Phase 2: Auth/Session
3. Update `lib/auth.ts` to include `handicapCut` in session user

### Phase 3: Member Display
4. Update `app/dashboard/page.tsx` to show cut
5. Update `components/profile-client.tsx` to show cut info

### Phase 4: Admin Management
6. Update `components/member-edit-modal.tsx` with cut input
7. Update `app/api/admin/members/[id]/route.ts` to save cuts
8. Update `components/admin-members-client.tsx` to show cut indicator

### Phase 5: Stableford Scoring
9. Add helper functions to `lib/handicap.ts` (or `lib/stableford.ts`)
10. Update score calculation APIs to use effective handicap
11. Update scorecard components to display effective handicap

### Phase 6: Reset Buttons
12. Update `reset-subscriptions` API to clear cuts
13. Update `regenerate-references` API to clear cuts

### Phase 7: Testing
14. Verify matchplay still uses official handicap
15. Test year reset clears all cuts
16. Test effective handicap in Stableford calculations

---

## API Changes

### POST /api/admin/members/[id]/handicap-cut (NEW - Scores Tab)

Used by Scores Tab to apply additive cuts with auto-generated reason.

**Request:**
```json
{
  "addStrokes": 1,
  "outingId": "outing_abc123"
}
```

**Behaviour:**
- Fetches outing name from `outingId`
- Adds `addStrokes` to existing `handicapCut`
- Appends `"Won [Outing Name]"` to existing reason
- Updates `handicapCutAt` timestamp

**Response:**
```json
{
  "success": true,
  "member": {
    "id": "user_xyz",
    "name": "John Murphy",
    "previousCut": 1,
    "newCut": 2,
    "handicapCutReason": "Won Spring Open 2026, Won Summer Classic 2026"
  }
}
```

---

### PATCH /api/admin/members/[id] (Member Edit Modal)

For manual edits - sets absolute values (not additive).

**Add to request body:**
```json
{
  "handicapCut": 2,
  "handicapCutReason": "Won Spring Open 2026"
}
```

**Add to response:**
```json
{
  "success": true,
  "member": {
    "id": "...",
    "handicapCut": 2,
    "handicapCutReason": "Won Spring Open 2026"
  }
}
```

---

### Session User Object

**Include in session callbacks:**
```json
{
  "user": {
    "id": "...",
    "name": "John Murphy",
    "handicap": 18.5,
    "handicapCut": 2
  }
}
```

---

## Edge Cases

### Maximum Cut
- UI should limit to 0-10 strokes
- Validation in API: `handicapCut >= 0 && handicapCut <= 10`

### Effective Handicap Floor
- Cannot go below 0: `Math.max(0, handicap - cut)`
- Example: Handicap 1.5, Cut 3 → Effective 0 (not -1.5)

### Guest Handicaps
- Guests don't have cuts (stored on User model only)
- Guest handicaps entered during booking are unaffected

### Mid-Competition Cut Changes
- Cuts apply from **next** outing, not current
- Scores already entered use handicap at time of entry

### Cumulative Cuts
- Admin controls total cut amount
- To add another cut: Admin edits and increases the number
- Example: Cut is 1, member wins again, admin changes to 3

---

## Testing Checklist

- [ ] Member sees adjusted handicap on dashboard
- [ ] Member profile shows cut with reason
- [ ] Admin can set cut (0-10) via edit modal
- [ ] Admin can add optional reason
- [ ] Admin list shows cut indicator (↓2)
- [ ] Stableford calculations use effective handicap
- [ ] Scorecard entry shows effective handicap
- [ ] Matchplay shows official handicap (no cut)
- [ ] Reset Current Year clears all cuts
- [ ] Start New Year clears all cuts
- [ ] Effective handicap floors at 0
- [ ] Cut validation (0-10 range)

---

## Notes

- This is a **society-level** cut system, not WHS official
- Simpler than automatic tracking - admin has full control
- Members can still update their official handicap separately
- Cuts are informational for society competitions only

---

## Design Decisions

### 1. Timing & Bookings

**Question**: If a member books an outing then receives a cut before the outing date, should their booking update?

**Decision**: Use **current effective handicap at time of play**, not booking snapshot.

| Approach | Behaviour |
|----------|-----------|
| Snapshot at booking | Handicap locked when booked - could be outdated |
| **Current effective (recommended)** | Always uses latest handicap - cut applied even if booked before |

**Rationale**: Cuts are meant to affect future play. A member who wins on Saturday should play off the reduced handicap at Sunday's outing, even if they booked weeks ago.

**Implementation**: Don't store handicap on booking for scoring purposes. Fetch member's current effective handicap when calculating scores.

---

### 2. Leaderboard Display

**Question**: Should completed results show that a cut was applied?

**Decision**: Show **effective handicap only** (no marker).

| Approach | Display |
|----------|---------|
| With marker | 16.5* (footnote: *playing with 2-stroke cut) |
| **Effective only (recommended)** | 16.5 |

**Rationale**: The effective handicap is what they played off - that's the relevant number. Keeps leaderboards clean. Admin can see cuts in member management if needed.

---

### 3. Reason Field Visibility

**Question**: Is the cut reason visible to members or admin-only?

**Decision**: **Visible to members** on their profile.

| Approach | Visibility |
|----------|------------|
| Admin-only | Internal reference, members just see the number |
| **Member-visible (recommended)** | Members see why they have a cut |

**Rationale**: Transparency - members should know why their playing handicap is reduced. Shows recognition for winning.

**Display on member profile**:
```
Handicap: 16.5 (Cut: 2)
Reason: Won Spring Open 2026
```

---

### 4. Session Scope

**Question**: Should `handicapCutReason` be included in the session?

**Decision**: **Yes** - include both `handicapCut` and `handicapCutReason` in session.

```typescript
// In session user object
{
  handicap: 18.5,
  handicapCut: 2,
  handicapCutReason: "Won Spring Open 2026"
}
```

**Rationale**: Avoids extra API call to display reason on member dashboard/profile.

---

### 5. Display Format Functions

**Question**: The two format functions show different things - intentional?

**Decision**: **Yes** - different formats for different contexts.

| Function | Output | Use Case |
|----------|--------|----------|
| `formatHandicapCompact` | `18.5 (↓2)` | Admin list - shows official handicap + cut indicator |
| `formatHandicapWithCut` | `16.5 (Cut: 2)` | Member view - shows what they play off |

**Rationale**:
- **Admin needs to see official handicap** - to know the base number and how much was cut
- **Member needs to see effective handicap** - what they actually play off

**Examples**:
```
Admin Members List:    John Murphy    18.5 🏆↓2    ← Admin sees official + trophy badge
Member Dashboard:      🏆 Playing off: 16.5 ↓2    ← Member sees celebratory card
```

---

## UI Location: Option C (Both)

### Primary: Scores Tab

The main place to apply cuts - natural workflow after scoring a competition.

**Why Scores Tab:**
- Admin is already there after scoring
- They've just identified who won
- Natural flow: enter scores → see winner → apply cut
- Can show prompt: "John Murphy won with 42 pts. Apply handicap cut?"

**Scores Tab UI (Mobile-First):**

**MOBILE layout:**
```
┌─────────────────────────────────┐
│ 🏆 Handicap Cut                 │
│                                 │
│ Winner: John Murphy             │
│ 42 pts • Current cut: 0        │
│                                 │
│ Apply cut:                      │
│ [+1 ✓]  [+2]  [+3]  [Custom]   │
│                                 │
│ [     Apply Cut     ]           │
│                                 │
│ ℹ️ +1 is standard for a win    │
└─────────────────────────────────┘
```

**DESKTOP layout:**
```
┌─────────────────────────────────────────────────────────────────┐
│ 🏆 Handicap Cut                                                 │
│                                                                 │
│ Winner: John Murphy (42 pts)              Current cut: 0       │
│                                                                 │
│ Apply cut:  [+1 ✓]  [+2]  [+3]   Custom: [  ]  [Apply Cut]     │
│                                                                 │
│ ℹ️ Standard: +1 for a win. Committee may apply larger cuts     │
│    for repeat winners. Cuts are cleared on year reset.         │
└─────────────────────────────────────────────────────────────────┘
```

**Mobile considerations:**
- Stacked layout on mobile (winner info above buttons)
- Toggle-style buttons for +1/+2/+3 (min 44px touch targets)
- +1 pre-selected by default
- Full-width Apply button on mobile
- Compact info text

**Key features:**
- **Only shows for member winners** (guests ineligible, 2nd/3rd get no cut per AGM rules)
- **+1 pre-selected** as default (standard cut for a win)
- +2/+3 and custom available for committee discretion ("bandits")
- Shows current cut to prevent double-cutting
- Buttons are **additive** to existing cut

---

### Scores Tab Workflow Details

#### 1. How is "winner" determined?

The winner comes from the **prize assignment** (not just highest points):

| Condition | Cut Section Shown? |
|-----------|-------------------|
| Scores entered but no prizes assigned | ❌ No |
| 1st place prize assigned | ✅ Yes - shows assigned winner |
| Tie for 1st (same points) | Admin picks winner when assigning prize |

**Flow:**
1. Admin enters scores
2. Admin assigns prizes (1st, 2nd, 3rd) on Prizes section
3. **After 1st place is assigned**, Handicap Cut section appears
4. Winner shown is whoever has `isWinner: true` on their Score

**Technical: Score → User Resolution**
- Prize assignments use Score IDs (not User IDs)
- To apply cut: find Score with `isWinner: true`, get its `playerId` (User ID)
- If `isGuest: true` on Score, skip cut section (guests can't have cuts)
- API endpoint uses User ID: `POST /api/admin/members/[userId]/handicap-cut`

#### 2. Reason field on additive cuts

**Decision: Auto-generate and append**

When cut is applied from Scores Tab:
- Automatically use outing name: `"Won [Outing Name]"`
- Append to existing reason with comma separator

**Example:**
```
Initial state:     Cut: 0, Reason: null
After Spring Open: Cut: 1, Reason: "Won Spring Open 2026"
After Summer Classic: Cut: 2, Reason: "Won Spring Open 2026, Won Summer Classic 2026"
```

**Member Edit Modal** allows manual editing of reason if needed (e.g., to add "Committee decision" notes).

#### 3. Bandit handling (2nd/3rd place cuts)

**Decision: Use Member Edit Modal for non-winners**

Scores Tab only shows winner because:
- Standard rule is winner-only cuts
- Bandit handling is committee discretion, not automatic
- Keeps Scores Tab simple

**For bandits:**
1. Admin notices member frequently placing 2nd/3rd
2. Committee discusses and decides on cut
3. Admin goes to Members → Edit → applies cut manually
4. Sets custom reason: "Committee decision - consistent top 3 finishes"

**Future option:** Could add expandable "Apply cut to other finishers" section if this becomes common.

### Secondary: Member Edit Modal

For corrections and adjustments outside competition context.

**Use cases:**
- Corrections: "I set it to 3, should have been 2"
- Late adjustments: "Committee decided to add another stroke"
- Viewing/clearing cuts
- Adjusting cuts from competitions where Scores Tab wasn't used

(See "Admin Member Edit Modal (Mobile-First)" section above for UI details)

**Key features:**
- Shows/edits total cut (not additive like Scores Tab)
- Can clear cut entirely
- Reason field for context

---

## Implementation Notes (Codebase Analysis)

### Verified Against Codebase (2026-01-04)

#### ✅ Confirmed Working Patterns

1. **lib/handicap.ts exists** - Already contains `updateFutureBookingHandicaps()`. New helper functions will be added here.

2. **Session refresh works** - `lib/auth.ts` jwt callback (lines 66-78) fetches fresh data from DB on each request. Just need to add `handicapCut` and `handicapCutReason` to the select.

3. **Prize assignment flow** - `app/api/admin/outings/[id]/prizes/route.ts` confirms:
   - Prizes are assigned by Score ID
   - Score has `playerId` linking to User
   - Score has `isGuest` boolean
   - Winner flag: `isWinner: true`

4. **Reset endpoints** - Both `reset-subscriptions` and `regenerate-references` use transactions and can add cut clearing.

#### ⚠️ Implementation Considerations

1. **Member Edit Modal interface** - Current `Member` interface in `member-edit-modal.tsx` (lines 11-18) needs `handicapCut` and `handicapCutReason` added.

2. **Admin members query** - `app/admin/members/page.tsx` Prisma query needs to include `handicapCut` in select.

3. **Scores Tab guest handling** - If winner is a guest (`isGuest: true`), the Handicap Cut section should either:
   - Not appear at all, OR
   - Show "Guest winners are not eligible for handicap cuts"

4. **PATCH validation** - Add `handicapCut` range validation (0-10) to `app/api/admin/members/[id]/route.ts`.

5. **Admin filter implementation** - `admin-members-client.tsx` already has filter pattern for subscription. Copy pattern for handicap cut filter with values: `all`, `with`, `none`.

#### 🔧 Files to Create

- `app/api/admin/members/[id]/handicap-cut/route.ts` (NEW - additive POST endpoint)

#### 🔧 Files Already Exist (Modify)

- `lib/handicap.ts` - Add helper functions
- `lib/auth.ts` - Add cut fields to session
- `types/next-auth.d.ts` - Add TypeScript types
- `prisma/schema.prisma` - Add User fields
- `components/member-edit-modal.tsx` - Add cut UI
- `components/scores-tab.tsx` - Add Handicap Cut section
- `components/admin-members-client.tsx` - Show cut indicator
- `app/admin/members/page.tsx` - Include cut in query
- `app/api/admin/members/[id]/route.ts` - Handle cut in PATCH
- `app/api/admin/members/reset-subscriptions/route.ts` - Clear cuts
- `app/api/admin/members/regenerate-references/route.ts` - Clear cuts

---

## Bug Fixes

### 2026-01-04: Score ID vs User ID Bug

**Problem:** The Scores Tab was passing the Score ID to the `/api/admin/members/[id]/handicap-cut` endpoint, but this endpoint expects a User ID. This caused "Member not found" errors when trying to fetch or apply handicap cuts.

**Root Cause:**
- `prizes/route.ts` GET endpoint returned `id: winner.id` which is the **Score ID**
- `scores-tab.tsx` used this ID directly for the handicap-cut API which expects a **User ID**

**Fix:**
1. **`app/api/admin/outings/[id]/prizes/route.ts`:**
   - Added `playerId` to `allPlayers` mapping (line 164)
   - Added `playerId` and `isGuest` to `currentPrizes.winner` response (line 176)

2. **`components/scores-tab.tsx`:**
   - Added `winnerPlayerId` state to store the User ID (line 204)
   - Updated `fetchPrizes` to extract and store `playerId` from winner (line 541)
   - Updated `fetchWinnerCutInfo` call to use `playerId` instead of Score ID (line 542)
   - Updated `applyHandicapCut` to use `winnerPlayerId` (line 574)
   - Updated UI conditions to check `winnerPlayerId` instead of `winnerId` (lines 1527, 1614)

**Key Insight:** Prize assignments use **Score IDs** (for updating Score records), but handicap cuts use **User IDs** (for updating User records). The API must return both.

### 2026-01-04: Handicap Cut Not Applied to Playing Handicap

**Problem:** When a member with a handicap cut booked an outing or entered a scorecard, the playing handicap was calculated from their **official handicap** instead of their **cut-adjusted handicap**. A winner with a 1-stroke cut was playing off 38 instead of 37.

**Root Cause:**
- `bookings/route.ts` stored `session.user.handicap` (official) instead of cut-adjusted value
- `scorecard/route.ts` fetched only `handicap` from the database, not `handicapCut`
- Playing handicap calculation used official handicap directly

**Fix:**

1. **`app/api/bookings/route.ts` (line 148):**
   ```typescript
   // Before
   memberHandicap: session.user.handicap

   // After
   memberHandicap: session.user.handicap - (session.user.handicapCut || 0)
   ```

2. **`app/api/outings/[outingId]/scorecard/route.ts`:**
   - Added `handicapCut: true` to all user select statements (lines 145, 457, 597)
   - Calculate cut-adjusted handicap before passing to `calculatePlayingHandicap`:
   ```typescript
   const memberHandicapIndex = (member?.handicap || 0) - (member?.handicapCut || 0)
   ```

3. **`app/api/admin/outings/[id]/scorecard/route.ts`:**
   - Added `handicapCut: true` to player select statements (lines 84, 113)
   - UI can now show correct suggested playing handicap

**Key Insight:** The handicap cut must be applied at the point where the handicap index is used for calculations, not just for display. This affects:
- Booking creation (stores the playing handicap for the day)
- Member scorecard entry (calculates strokes received)
- Admin scorecard data (suggests correct handicap)
