# Winner & Runner-Up Handicap Cut Tracking

## Overview

When a member finishes on the podium at a golf outing, their handicap is reduced:
- **1st Place**: -2 strokes
- **2nd Place**: -1 stroke
- **3rd Place**: No cut

Cuts apply for the remainder of the calendar year (Jan-Dec) and reset on January 1st.

This spec outlines the system needed to track podium finishers and manage handicap cuts.

---

## Current State

### What Already Works

| Feature | Status |
|---------|--------|
| Prize assignment (1st/2nd/3rd) | ✅ Working |
| `isWinner` flag on Score | ✅ Stored |
| Guests excluded from podium | ✅ `guestsEligibleForPodium` field |
| Best Guest separate prize | ✅ Working |

### What's Missing

| Feature | Status |
|---------|--------|
| Admin view of yearly winners | ❌ |
| Track handicap at time of win | ❌ |
| Record handicap cuts applied | ❌ |
| Easy winner history lookup | ❌ |

---

## Business Rules

### Handicap Cut Rules

1. **1st Place**: -2 strokes from current handicap
2. **2nd Place**: -1 stroke from current handicap
3. **3rd Place**: No cut
4. **Year**: Calendar year (January 1 - December 31)
5. **Reset**: All cuts reset at start of new calendar year
6. **Guests**: Not applicable - guests don't have society handicaps

### Maximum Cut Per Year Rule

**Key Rule**: The maximum handicap cut per year is **-2 strokes total**. Once you reach -2, no more cuts for the rest of the year.

- WIN = -2 cut (done for the year)
- 2nd = -1 cut (doesn't stack with more 2nd places)
- 2nd then WIN = -2 total (done for the year)
- After reaching -2, all further results = NO CUT

**Examples**:

```
Example 1: Win once (done for year)
Member: John Murphy (Handicap 18)
- Wins Spring Open → -2 cut (18 → 16)
- Wins Summer Classic → NO CUT (already at -2 max for year)
- 2nd at Autumn Trophy → NO CUT (already at -2 max)
Total: -2 (max for year)

Example 2: 2nd place then win (done for year)
Member: Mary Kelly (Handicap 24)
- 2nd at Spring Open → -1 cut (24 → 23)
- Wins Summer Classic → -1 cut (23 → 22) (completes -2 max)
- Wins Autumn Trophy → NO CUT (already at -2 max)
Total: -2 (max for year)

Example 3: Multiple 2nd places (doesn't stack, need to win for -2)
Member: Pat O'Brien (Handicap 20)
- 2nd at Spring Open → -1 cut (20 → 19)
- 2nd at Summer Classic → NO CUT (2nd places don't stack)
- 2nd at Autumn Trophy → NO CUT (still just -1)
Total: -1 (needs to WIN to reach -2)

Example 4: Multiple 2nd places then win
Member: Pat O'Brien (Handicap 20)
- 2nd at Spring Open → -1 cut (20 → 19)
- 2nd at Summer Classic → NO CUT (doesn't stack)
- Wins Autumn Trophy → -1 cut (19 → 18) (completes -2 max)
Total: -2 (max for year)
```

### Cut Calculation Logic

| Cuts This Year | New Result | Cut Applied | Reason |
|----------------|------------|-------------|--------|
| 0 | 1st Place | -2 | Full winner cut, max reached |
| 0 | 2nd Place | -1 | Runner-up cut |
| -1 (from 2nd) | 1st Place | -1 | Completes -2 max |
| -1 (from 2nd) | 2nd Place | 0 | 2nd places don't stack |
| -2 (max) | 1st Place | 0 | Already at yearly max |
| -2 (max) | 2nd Place | 0 | Already at yearly max |

### Key Points

1. **-2 is the yearly maximum**: No member can be cut more than -2 in a calendar year
2. **Winning gives -2**: A single win reaches the max immediately
3. **2nd places don't stack**: You only get ONE -1 from 2nd places, need to WIN to reach -2
4. **Resets in January**: All cuts reset on January 1st for the new year

### Prize Eligibility (Already Implemented)

| Prize | Members | Guests |
|-------|---------|--------|
| 1st Place | ✅ | ❌ (unless `guestsEligibleForPodium`) |
| 2nd Place | ✅ | ❌ (unless `guestsEligibleForPodium`) |
| 3rd Place | ✅ | ❌ (unless `guestsEligibleForPodium`) |
| Best Guest | ❌ | ✅ |
| Longest Drive | ✅ | ✅ |
| Nearest Pin | ✅ | ✅ |

---

## Multi-Tenancy Configuration (Future)

> **Note**: For now (single-tenant), just build the feature - no toggle needed. Add this configuration later when serving multiple societies.

When the application serves multiple golf societies, not all will want handicap cuts. Add a simple feature toggle per society:

```prisma
model Society {
  handicapCutsEnabled  Boolean @default(false)
}
```

| Setting | Behaviour |
|---------|-----------|
| `false` | No cuts tracked. Scores tab shows leaderboard only. |
| `true` | Full handicap cut system as per this spec. |

**Future expansion**: If societies request custom rules, add presets:
`handicapCutPreset: 'none' | 'standard' | 'strict' | 'custom'`

---

## Database Changes

### Option A: Track on User Model (Recommended)

```prisma
model User {
  // Existing fields...
  handicap              Int?

  // NEW: Winner tracking
  handicapCutsThisYear  Int       @default(0)  // Total cuts applied this year
  cutsYearReset         Int?                   // Year the cuts were last reset (e.g., 2025)
}
```

### Option B: Separate HandicapAdjustment Table (More Detailed)

```prisma
model HandicapAdjustment {
  id              String   @id @default(cuid())
  userId          String
  user            User     @relation(fields: [userId], references: [id], onDelete: Cascade)

  // What triggered the adjustment
  reason          String   // 'outing_win' | 'manual' | 'year_reset'
  outingId        String?  // Link to outing if reason is 'outing_win'
  outing          Outing?  @relation(fields: [outingId], references: [id], onDelete: SetNull)

  // Adjustment details
  previousHandicap Int
  newHandicap      Int
  adjustment       Int     // e.g., -2

  // Metadata
  appliedAt       DateTime @default(now())
  appliedBy       String?  // Admin who applied it
  notes           String?

  @@map("handicap_adjustments")
}
```

### Score Model Enhancement

```prisma
model Score {
  // Existing fields...
  isWinner            Boolean  @default(false)
  isRunnerUp          Boolean  @default(false)  // Already exists

  // NEW: Record handicap at time of play
  playingHandicap     Int?     // Already exists
  handicapAtPodium    Int?     // NEW: Snapshot of base handicap when they finished 1st/2nd
  handicapCutApplied  Boolean  @default(false)  // NEW: Has the cut been applied?
  handicapCutAmount   Int?     // NEW: How much was cut (-2 for 1st, -1 for 2nd, or -1 for 1st if max rule)
}
```

---

## Admin Features

### 1. Winners Dashboard Card

**Location**: Admin Dashboard (`/admin/dashboard`)

```
┌─────────────────────────────────────────┐
│  🏆 Outing Winners 2025                 │
│                                         │
│  3 winners this year                    │
│  1 pending handicap cut                 │
│                                         │
│  [View All Winners]                     │
└─────────────────────────────────────────┘
```

### 2. Winners Report Page

**Location**: `/admin/winners` (new page)

```
┌──────────────────────────────────────────────────────────────────────────┐
│  🏆 Podium Finishers 2025                                 [Export PDF]  │
├──────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│  ┌──────────────────────────────────────────────────────────────────┐   │
│  │ Filter: [2025 ▼]  [All Outings ▼]  [Pending Cuts ☐]  [1st/2nd ▼]│   │
│  └──────────────────────────────────────────────────────────────────┘   │
│                                                                          │
│  ┌──────────────────────────────────────────────────────────────────┐   │
│  │ MEMBER       │ OUTING          │ DATE    │ POS │ H/CAP │ CUT    │   │
│  ├──────────────┼─────────────────┼─────────┼─────┼───────┼────────│   │
│  │ John Murphy  │ Spring Open     │ 15 Mar  │ 1st │ 18    │ ✅ -2  │   │
│  │ John Murphy  │ Autumn Trophy   │ 14 Sep  │ 1st │ 16    │ — MAX  │   │
│  │ Pat O'Brien  │ Spring Open     │ 15 Mar  │ 2nd │ 14    │ ✅ -1  │   │
│  │ Sean O'Brien │ Summer Classic  │ 22 Jun  │ 1st │ 12    │ ⏳ -2  │   │
│  │ Mary Kelly   │ Summer Classic  │ 22 Jun  │ 2nd │ 24    │ ⏳ -1  │   │
│  │ Mary Kelly   │ Autumn Trophy   │ 14 Sep  │ 1st │ 23    │ ⏳ -1* │   │
│  └──────────────────────────────────────────────────────────────────┘   │
│                                                                          │
│  * Mary Kelly: Only -1 for this win (not -2) - already had -1 from      │
│    2nd at Summer Classic. Max -2 per year rule applied.                 │
│                                                                          │
│  — MAX = Member already at -2 cap for year, no additional cut           │
│                                                                          │
│  Summary:                                                                │
│  • 4 x 1st place │ 2 x 2nd place │ 1 at yearly max                      │
│  • Cuts applied: -3 strokes (2 members)                                 │
│  • Pending cuts: -4 strokes (2 members)                                 │
└──────────────────────────────────────────────────────────────────────────┘
```

### 3. Apply Handicap Cut Action

**Location**: Winners Report or Member Profile

```
┌─────────────────────────────────────────────┐
│  Apply Handicap Cut                         │
├─────────────────────────────────────────────┤
│                                             │
│  Member: Sean O'Brien                       │
│  Won: Summer Classic (22 Jun 2025)          │
│                                             │
│  Current Handicap: 12                       │
│  Cut Amount: -2                             │
│  New Handicap: 10                           │
│                                             │
│  [Cancel]              [Apply Cut]          │
└─────────────────────────────────────────────┘
```

### 4. Member Profile Badge

**Location**: Member profile card in admin views

```
┌──────────────────────────────────────┐
│  👤 Sean O'Brien         IGS042      │
│  Handicap: 12                        │
│  🏆 Won: Summer Classic 2025         │
│  ⚠️ Handicap cut pending (-2)        │
└──────────────────────────────────────┘
```

### 5. Scores Tab Enhancement

**Location**: Outing scores tab, when assigning winner

After selecting 1st place winner, show:

```
┌─────────────────────────────────────────────┐
│  ⚠️ Winner Handicap Adjustment              │
│                                             │
│  Sean O'Brien will receive a -2 handicap   │
│  cut for winning this outing.              │
│                                             │
│  Current: 12 → New: 10                      │
│                                             │
│  ☑️ Apply cut automatically when saving     │
└─────────────────────────────────────────────┘
```

---

## API Endpoints

### New Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/admin/winners` | List all winners (filterable by year) |
| GET | `/api/admin/winners/pending-cuts` | Winners needing handicap cuts |
| POST | `/api/admin/winners/[scoreId]/apply-cut` | Apply -2 cut for a win |
| GET | `/api/admin/members/[id]/handicap-history` | Member's handicap adjustment history |
| POST | `/api/admin/members/[id]/handicap-adjustment` | Manual handicap adjustment |

### GET /api/admin/winners

**Response**:
```json
{
  "year": 2025,
  "winners": [
    {
      "scoreId": "score_123",
      "memberId": "user_456",
      "memberName": "John Murphy",
      "memberNumber": "IGS042",
      "outingId": "outing_789",
      "outingName": "Spring Open",
      "outingDate": "2025-03-15",
      "handicapAtWin": 18,
      "totalPoints": 38,
      "cutApplied": true,
      "cutAppliedDate": "2025-03-16"
    }
  ],
  "summary": {
    "totalWinners": 3,
    "cutsApplied": 2,
    "cutsPending": 1,
    "totalStrokesCut": 4
  }
}
```

### POST /api/admin/winners/[scoreId]/apply-cut

**Request**:
```json
{
  "confirmCut": true
}
```

**Response**:
```json
{
  "success": true,
  "member": {
    "id": "user_456",
    "name": "John Murphy",
    "previousHandicap": 18,
    "newHandicap": 16
  },
  "adjustment": {
    "id": "adj_123",
    "amount": -2,
    "reason": "outing_win",
    "outingName": "Spring Open"
  }
}
```

---

## UI Components

### New Components

| Component | Location | Purpose |
|-----------|----------|---------|
| `WinnersDashboardCard` | Admin Dashboard | Quick winner count + pending cuts |
| `WinnersReportClient` | `/admin/winners` | Full winners list with filters |
| `ApplyCutDialog` | Winners report | Confirm handicap cut modal |
| `WinnerBadge` | Member cards | Show if member won this year |
| `HandicapHistoryTable` | Member profile | Show all handicap adjustments |

### Winners Dashboard Card

```tsx
// components/winners-dashboard-card.tsx
interface WinnersSummary {
  totalWinners: number
  pendingCuts: number
  year: number
}

export function WinnersDashboardCard({ summary }: { summary: WinnersSummary }) {
  return (
    <Card className="bg-gradient-to-br from-yellow-50 to-amber-50 border-yellow-200">
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center text-lg">
          <Trophy className="w-5 h-5 mr-2 text-yellow-600" />
          Outing Winners {summary.year}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold">{summary.totalWinners}</div>
        <p className="text-sm text-gray-600">winners this year</p>
        {summary.pendingCuts > 0 && (
          <div className="mt-2 text-sm text-orange-600 flex items-center">
            <AlertCircle className="w-4 h-4 mr-1" />
            {summary.pendingCuts} pending handicap cut{summary.pendingCuts > 1 ? 's' : ''}
          </div>
        )}
        <Button variant="outline" size="sm" className="mt-3 w-full">
          View All Winners
        </Button>
      </CardContent>
    </Card>
  )
}
```

---

## Implementation Phases

### Phase 1: Database & Basic Tracking
- [ ] Add `handicapAtWin` and `handicapCutApplied` to Score model
- [ ] Add `handicapCutsThisYear` and `cutsYearReset` to User model
- [ ] Create migration
- [ ] Update prize assignment to record handicap at win

### Phase 2: Admin Winners View
- [ ] Create `/admin/winners` page
- [ ] Build `WinnersReportClient` component
- [ ] Create `/api/admin/winners` endpoint
- [ ] Add year filter functionality

### Phase 3: Apply Cut Functionality
- [ ] Create `/api/admin/winners/[scoreId]/apply-cut` endpoint
- [ ] Build `ApplyCutDialog` component
- [ ] Update member handicap when cut applied
- [ ] Add confirmation/undo functionality

### Phase 4: Dashboard Integration
- [ ] Add `WinnersDashboardCard` to admin dashboard
- [ ] Show pending cuts count
- [ ] Link to winners report

### Phase 5: Member Profile Integration
- [ ] Add winner badge to member cards
- [ ] Show handicap history on member profile
- [ ] Display pending cuts warning

### Phase 6: Automation (Optional)
- [ ] Auto-apply cut when winner is assigned (with toggle)
- [ ] Year-end reset functionality
- [ ] Notification when cut is pending

---

## Edge Cases

### Multiple Wins Same Year (Max -2)

```
Member: John Murphy (starts at 18)
- Won Spring Open (March) → -2 cut (18 → 16) ← MAX REACHED
- Won Summer Classic (June) → NO CUT (already at -2 max)
- Won Autumn Trophy (Sep) → NO CUT (still at -2 max)
Total cuts: -2 (yearly max)
```

**Handling**: First win reaches -2 max. All subsequent results give no additional cuts.

### 2nd Place Followed by 1st Place (Max -2)

```
Member: Mary Kelly (starts at 24)
- 2nd at Spring Open (March) → -1 cut (24 → 23)
- Won Summer Classic (June) → -1 cut (23 → 22) ← MAX REACHED
- 2nd at Autumn Trophy (Sep) → NO CUT (already at -2 max)
Total cuts: -2 (yearly max)
```

**Handling**: Win completes the -2 max. Done for the year.

### Multiple 2nd Place Finishes (Don't Stack)

```
Member: Pat O'Brien (starts at 20)
- 2nd at Spring Open (March) → -1 cut (20 → 19)
- 2nd at Summer Classic (June) → NO CUT (2nd places don't stack)
- 2nd at Autumn Trophy (Sep) → NO CUT (still just -1)
Total cuts: -1 (needs to WIN to reach -2)
```

**Handling**: Only ONE -1 from 2nd places. Need to WIN to get the full -2.

### Multiple 2nd Places Then Win (Max -2)

```
Member: Pat O'Brien (starts at 20)
- 2nd at Spring Open (March) → -1 cut (20 → 19)
- 2nd at Summer Classic (June) → NO CUT (doesn't stack)
- Won Autumn Trophy (Sep) → -1 cut (19 → 18) ← MAX REACHED
Total cuts: -2 (yearly max)
```

**Handling**: Win completes the -2 by adding -1 to the existing -1 from 2nd place.

### Win Then 2nd Place (Already at Max)

```
Member: Sean Murphy (starts at 16)
- Won Outing 1 → -2 cut (16 → 14) ← MAX REACHED
- 2nd at Outing 2 → NO CUT (already at -2 max)
Total cuts: -2 (yearly max)
```

**Handling**: After reaching -2 max, no more cuts for the year.

### Winner Later Removed

If admin changes winner assignment:
1. If cut was already applied → Warn admin, optionally reverse
2. If cut not yet applied → Simply clear the pending status

### Year Boundary

Outing on Dec 31, prizes assigned Jan 2:
- Cut should apply to the year the outing occurred
- Track by outing date, not assignment date

### Negative Handicap

Plus handicaps (scratch/better) can go more negative:
- Handicap 2, wins → 0
- Handicap 0, wins → -2 (plus 2)

No floor limit needed.

---

## Reporting

### Annual Podium Report

Export-ready report showing:

```
IRISH GOLF SOCIETY SCOTLAND
PODIUM FINISHERS 2025
────────────────────────────────────────

Date       Outing              1st Place        2nd Place
─────────────────────────────────────────────────────────────────
15 Mar     Spring Open         John Murphy      Pat O'Brien
22 Jun     Summer Classic      Sean O'Brien     Mary Kelly
14 Sep     Autumn Trophy       Mary Kelly       Tom Walsh
08 Dec     Christmas Cup       TBD              TBD

HANDICAP ADJUSTMENTS APPLIED
─────────────────────────────────────────────────────────────────
John Murphy:   18 → 16 (-2) 1st at Spring Open
Pat O'Brien:   14 → 13 (-1) 2nd at Spring Open
Mary Kelly:    24 → 23 (-1) 2nd at Summer Classic
               23 → 22 (-1) 1st at Autumn Trophy *

* Max -2 per win rule: Mary already had -1 from 2nd place,
  so winning only added -1 more (not full -2)

PENDING ADJUSTMENTS
─────────────────────────────────────────────────────────────────
Sean O'Brien:  12 → 10 (-2) for 1st at Summer Classic
Tom Walsh:     16 → 15 (-1) for 2nd at Autumn Trophy

YEAR TOTALS
─────────────────────────────────────────────────────────────────
Total 1st place finishes: 3
Total 2nd place finishes: 3
Total cuts applied: -5 strokes
Pending cuts: -3 strokes
```

---

## Questions to Decide

1. **Auto-apply cuts?** Should cuts be applied automatically when winner/runner-up is assigned, or require admin confirmation?

2. **When to apply?** Immediately after outing, or before next outing?

3. ~~**Year reset?**~~ ✅ **Decided**: Calendar year (Jan 1 - Dec 31)

4. ~~**Yearly cap?**~~ ✅ **Decided**: Maximum -2 per YEAR. Once you reach -2 (from win or 2nd+win), no more cuts until January. 2nd places don't stack (only one -1 per year).

5. **Undo window?** How long can an admin reverse a cut?

6. **Guest exception?** If `guestsEligibleForPodium` is true and a guest wins, obviously no cut applies - just confirm this is correct.

---

## Summary

This feature adds:
1. **Visibility** - Easy admin view of all yearly podium finishers (1st & 2nd)
2. **Tracking** - Record handicap at time of finish, track cuts applied
3. **Action** - Simple one-click to apply cuts (-2 for 1st, -1 for 2nd)
4. **Smart Logic** - Max -2 per win cycle prevents double-dipping
5. **History** - Full audit trail of handicap adjustments
6. **Integration** - Dashboard cards and member badges

### Cut Rules Summary

| Position | Cut | Notes |
|----------|-----|-------|
| 1st Place | -2 | Immediate max (or -1 if prior 2nd place) |
| 2nd Place | -1 | Only once, doesn't stack |
| 3rd Place | 0 | No cut |
| **Yearly Max** | **-2** | **Absolute maximum per calendar year** |

### Key Rule: -2 Maximum Per Year

**-2 is the absolute maximum cut per year.** Once reached, no more cuts until January.

**Examples**:
- Win once → -2 (done for year)
- Win 3 times → -2 (first win maxes out)
- 2nd once → -1
- 2nd three times → -1 (doesn't stack)
- 2nd then win → -2 (done for year)
- Win then 2nd → -2 (already at max)
- Win then win → -2 (already at max)

**Year**: Calendar year (Jan 1 - Dec 31). All cuts reset on January 1st.

The core goal is making it trivially easy for admins to see "who finished on the podium this year and what handicap adjustments are needed."
