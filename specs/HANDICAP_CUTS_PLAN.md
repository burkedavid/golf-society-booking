# Handicap Cuts for Outing Winners

## Overview
Allow admin to manually deduct 1 point from a member's handicap when they win a golf outing. Track all winners for reference, and reset cuts annually on January 1st.

## Requirements Summary
- **Only 1st place winners** of golf outings get cuts (not 2nd/3rd, not matchplay)
- **1 point per win** deducted from handicap
- **Manual application** - admin applies cuts via UI
- **Yearly reset** - cuts reset to 0 on January 1st, member returns to official handicap
- **Winners page** - track all outing winners for cross-reference

## Database Changes

### User Model (add fields)
```prisma
handicapCuts      Int    @default(0)  // Total cuts applied this year
handicapCutsYear  Int?                // Year the cuts apply to (e.g. 2025)
```

**Logic:** Playing handicap = `handicap - handicapCuts`

### Migration
```sql
ALTER TABLE "users" ADD COLUMN "handicapCuts" INT NOT NULL DEFAULT 0;
ALTER TABLE "users" ADD COLUMN "handicapCutsYear" INT;
```

## Key Files to Modify

### 1. Schema & Migration
- `prisma/schema.prisma` - Add handicapCuts fields to User

### 2. New Admin Page: Winners History
- `app/admin/winners/page.tsx` - Server component
- `components/admin-winners-client.tsx` - Client component

**Features:**
- List all outing winners (Score.isWinner = true) with dates
- Show member name, outing name, date, current handicap, cuts applied
- Filter by year
- Button to apply cut (if not already applied for that outing)
- Show total cuts per member this year

### 3. Member Admin Edit
- `components/member-edit-modal.tsx` - Add handicap cuts display/edit
- Show: Official Handicap, Cuts This Year, Playing Handicap
- Allow manual adjustment of cuts

### 4. API Endpoints
- `GET /api/admin/winners` - Winners list with outing details
- `POST /api/admin/members/[id]/handicap-cut` - Apply/remove cut

### 5. Yearly Reset Logic
Check year on each relevant request. If `handicapCutsYear` !== current year, reset `handicapCuts` to 0.

## UI Design

### Winners Page (`/admin/winners`)
```
┌─────────────────────────────────────────────────────────┐
│ Outing Winners                           [2025 ▼]       │
├─────────────────────────────────────────────────────────┤
│ Spring Open - 15 Mar 2025                               │
│   🏆 John Murphy (IGS014) - H: 18 → 17 ✓ Cut Applied   │
│                                                         │
│ Summer Classic - 20 Jun 2025                            │
│   🏆 Mary Kelly (IGS008) - H: 24 [Apply Cut]           │
│                                                         │
│ Autumn Trophy - 12 Sep 2025                             │
│   🏆 John Murphy (IGS014) - H: 17 → 16 ✓ Cut Applied   │
└─────────────────────────────────────────────────────────┘

Member Cuts Summary (2025):
┌──────────────────┬─────────┬──────────────────┐
│ Member           │ Cuts    │ Playing Handicap │
├──────────────────┼─────────┼──────────────────┤
│ John Murphy      │ -2      │ 16 (was 18)      │
│ Mary Kelly       │ 0       │ 24               │
└──────────────────┴─────────┴──────────────────┘
```

### Member Edit Modal (addition)
```
Handicap Management
┌─────────────────────────────────────┐
│ Official Handicap: [18.0]           │
│ Cuts This Year:    [-2  ]           │
│ Playing Handicap:  16.0             │
│                                     │
│ [Reset Cuts to 0]                   │
└─────────────────────────────────────┘
```

## Implementation Steps

### Phase 1: Database
1. Add `handicapCuts` (Int, default 0) to User model
2. Add `handicapCutsYear` (Int, nullable) to User model
3. Create migration
4. Add year-reset logic utility function

### Phase 2: Winners API
1. Create `GET /api/admin/winners` endpoint
   - Query outings with finalized scores
   - Join Score where isWinner = true
   - Return winner info with outing details
2. Create `POST /api/admin/members/[id]/handicap-cut` endpoint
   - Increment/decrement handicapCuts
   - Update handicapCutsYear to current year

### Phase 3: Winners Page
1. Create `/admin/winners/page.tsx`
2. Create `AdminWinnersClient` component
3. Display winners list grouped by outing
4. Add "Apply Cut" button per winner
5. Add member summary table showing total cuts

### Phase 4: Member Edit Integration
1. Update `member-edit-modal.tsx`
2. Show official handicap, cuts, and calculated playing handicap
3. Allow manual cut adjustment
4. Add reset button

### Phase 5: Playing Handicap Usage
1. Update stableford calculations to use `handicap - handicapCuts`
2. Update any displays showing handicap to show playing handicap
3. Ensure yearly reset works correctly

## Edge Cases
- Member wins multiple outings in same year → cuts accumulate
- Year changes mid-season → auto-reset on first access in new year
- Admin removes a cut → decrement handicapCuts (min 0)
- Member has no handicap set → skip cut application

## Navigation
- Add "Winners" link to admin bottom nav
- Icon: Trophy 🏆
