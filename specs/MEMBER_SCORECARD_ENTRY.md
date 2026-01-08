# Member Scorecard Entry Implementation Plan

## Overview

Allow members to enter hole-by-hole scores for themselves AND their guests after a round. The system calculates Stableford points in **real-time** as scores are entered. The physical signed scorecard remains the source of truth - this digital entry is for convenience and quick leaderboard generation. Admin can cross-check against signed cards and enter scores on behalf of any player if needed.

**Key Requirements:**
- Members enter scores for themselves + any guests they brought
- Real-time Stableford calculation (updates as each hole is entered)
- Admin can enter scores for any player (same interface)
- Physical signed card is authoritative - admin verifies against it

---

## The Scorecard

Based on a typical scorecard (Ashton Golf Club example):

| Hole | Name | Yards | Par | Stroke Index |
|------|------|-------|-----|--------------|
| 1 | Plateau | 362 | 4 | 6 |
| 2 | Garswood | 404 | 4 | 2 |
| 3 | Highbrooks | 480 | 5 | 14 |
| 4 | The Dell | 184 | 3 | 10 |
| 5 | Ravine | 371 | 4 | 8 |
| 6 | Kid Glove | 366 | 4 | 12 |
| 7 | Beeches | 145 | 3 | 18 |
| 8 | Outcrop | 368 | 4 | 4 |
| 9 | Gerard's View | 292 | 4 | 16 |
| **OUT** | | **2972** | **35** | |
| 10 | Omaha | 340 | 4 | 11 |
| 11 | Rookeries | 383 | 4 | 1 |
| 12 | Orchard | 337 | 4 | 9 |
| 13 | Lakeside | 165 | 3 | 15 |
| 14 | Cansfield | 356 | 4 | 7 |
| 15 | Willows | 153 | 3 | 13 |
| 16 | Hellfire | 444 | 4 | 3 |
| 17 | Spinney | 484 | 5 | 5 |
| 18 | Boundary | 284 | 4 | 17 |
| **IN** | | **2946** | **35** | |
| **TOTAL** | | **5918** | **70** | |

**Key data per hole:**
- Hole number (1-18)
- Par (3, 4, or 5)
- Stroke Index (1-18) - determines where handicap strokes are allocated

---

## Stableford Points Calculation

### How Stableford Works

Points are awarded based on **net score** (gross score minus handicap strokes received on that hole):

| Net Score vs Par | Points |
|------------------|--------|
| 2+ over par (or worse) | 0 |
| 1 over par (bogey) | 1 |
| Par | 2 |
| 1 under par (birdie) | 3 |
| 2 under par (eagle) | 4 |
| 3 under par (albatross) | 5 |

### Handicap Stroke Allocation

Playing handicap strokes are distributed across holes based on Stroke Index:

- **Handicap 18**: 1 stroke on every hole (SI 1-18)
- **Handicap 10**: 1 stroke on holes with SI 1-10
- **Handicap 20**: 1 stroke on all holes + extra stroke on SI 1-2
- **Handicap 36**: 2 strokes on every hole

**Formula:**
```
Full strokes per hole = floor(handicap / 18)
Extra strokes = handicap % 18
Strokes on hole = full_strokes + (1 if SI <= extra_strokes else 0)
```

### Calculation Example

Player with **handicap 18** on a **par 4, SI 6**:
- Receives 1 stroke (18 ÷ 18 = 1 per hole)
- Gross score: 5 (bogey)
- Net score: 5 - 1 = 4 (net par)
- **Stableford points: 2**

Player with **handicap 24** on a **par 4, SI 6**:
- Receives 2 strokes (24 ÷ 18 = 1 + SI 6 ≤ 6 remainder)
- Gross score: 6 (double bogey)
- Net score: 6 - 2 = 4 (net par)
- **Stableford points: 2**

---

## Data Model Changes

### New Model: CourseSetup

Store course/tee configuration per outing:

```prisma
model CourseSetup {
  id          String   @id @default(cuid())
  outingId    String   @unique
  courseName  String?  // e.g., "Ashton Golf Club"
  teeName     String?  // e.g., "Yellow Tees"
  totalPar    Int      @default(72)

  // Store hole data as JSON for flexibility
  holes       Json     // Array of 18 hole objects

  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  outing      Outing   @relation(fields: [outingId], references: [id], onDelete: Cascade)

  @@map("course_setups")
}
```

**Holes JSON structure:**
```typescript
interface HoleSetup {
  hole: number        // 1-18
  par: number         // 3, 4, or 5
  strokeIndex: number // 1-18
  yards?: number      // optional
  name?: string       // optional, e.g., "Plateau"
}
```

### New Model: HoleScore

Store individual hole scores:

```prisma
model HoleScore {
  id              String   @id @default(cuid())
  scoreId         String   // Links to main Score record
  holeNumber      Int      // 1-18
  par             Int      // 3, 4, or 5
  strokeIndex     Int      // 1-18
  grossScore      Int?     // Player's actual strokes (null = not entered)
  strokesReceived Int      // Handicap strokes on this hole
  netScore        Int?     // Calculated: gross - strokesReceived
  points          Int?     // Stableford points (0-5)

  score           Score    @relation(fields: [scoreId], references: [id], onDelete: Cascade)

  @@unique([scoreId, holeNumber])
  @@map("hole_scores")
}
```

### Updates to Score Model

Add fields to track entry source, verification, and hole-level data:

```prisma
model Score {
  // ... existing fields ...

  // Entry tracking
  entryMethod     String    @default("admin")  // 'admin' | 'member'
  enteredByMember Boolean   @default(false)
  memberEntryAt   DateTime?

  // Verification (admin cross-check against physical card)
  isVerified      Boolean   @default(false)
  verifiedById    String?   // Admin who verified
  verifiedAt      DateTime?
  verificationNote String?  // Optional note if discrepancy found

  // Relation to hole scores
  holeScores      HoleScore[]
  verifiedBy      User?     @relation("VerifiedScores", fields: [verifiedById], references: [id])
}
```

### Updates to Outing Model

```prisma
model Outing {
  // ... existing fields ...

  // New fields
  allowMemberScoreEntry  Boolean  @default(false)
  memberEntryDeadline    DateTime?  // Optional cutoff

  // Relation
  courseSetup     CourseSetup?
}
```

---

## Phase 1: Course & Handicap Management

### Understanding the Calculations

**Playing Handicap Formula (WHS - World Handicap System):**
```
Playing Handicap = Handicap Index × (Slope Rating ÷ 113) + (Course Rating - Par)
```

Example:
- Handicap Index: 18.0
- Slope Rating: 125
- Course Rating: 71.2
- Par: 72
- Playing Handicap = 18 × (125 ÷ 113) + (71.2 - 72) = 18 × 1.106 - 0.8 = **19.1 → 19**

**Key Terms:**
- **Handicap Index**: Member's official handicap (what they maintain)
- **Course Rating**: Difficulty for scratch golfer (usually close to par)
- **Slope Rating**: Difficulty for bogey golfer vs scratch (113 = neutral, higher = harder)
- **Playing Handicap**: Adjusted handicap for specific tees (what we use for Stableford)

---

### Data Model: Course & Tee Management

**New Model: Course (Reusable across outings)**

```prisma
model Course {
  id          String   @id @default(cuid())
  name        String   // e.g., "Royal Musselburgh Golf Club"
  location    String?  // e.g., "Prestonpans, East Lothian"

  tees        Tee[]
  outings     Outing[]

  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  @@map("courses")
}
```

**New Model: Tee (Each course has multiple tee options)**

```prisma
model Tee {
  id            String   @id @default(cuid())
  courseId      String
  name          String   // e.g., "Yellow", "White", "Red"
  colour        String?  // For UI display
  gender        String   @default("mens")  // 'mens' | 'ladies'

  // Rating data (from course scorecard)
  // Nullable for "Quick Setup" mode where only par + SI are needed
  courseRating  Float?   // e.g., 71.2 (null = use handicap index directly)
  slopeRating   Int?     // e.g., 125 (null = use handicap index directly)
  par           Int      // e.g., 72

  // Hole data stored as JSON
  holes         Json     // Array of 18 holes with par + stroke index

  course        Course   @relation(fields: [courseId], references: [id], onDelete: Cascade)
  courseSetups  CourseSetup[]

  @@unique([courseId, name, gender])
  @@map("tees")
}
```

**Simplified CourseSetup (Links outing to specific tee)**

```prisma
model CourseSetup {
  id          String   @id @default(cuid())
  outingId    String   @unique
  teeId       String   // Which tee is being used

  outing      Outing   @relation(fields: [outingId], references: [id], onDelete: Cascade)
  tee         Tee      @relation(fields: [teeId], references: [id])

  @@map("course_setups")
}
```

---

### Admin UI: Course Library

**New Page: `/admin/courses`**

Maintain a library of courses the society plays:

```
┌─────────────────────────────────────────────────────┐
│ Course Library                        [+ Add Course]│
├─────────────────────────────────────────────────────┤
│ 🏌️ Royal Musselburgh Golf Club                      │
│    Prestonpans • 3 tee sets • Used 5 times         │
│    [Edit] [View Tees]                               │
├─────────────────────────────────────────────────────┤
│ 🏌️ Bruntsfield Links                                │
│    Edinburgh • 2 tee sets • Used 3 times           │
│    [Edit] [View Tees]                               │
├─────────────────────────────────────────────────────┤
│ 🏌️ Gullane No. 1                                    │
│    Gullane • 4 tee sets • Used 2 times             │
│    [Edit] [View Tees]                               │
└─────────────────────────────────────────────────────┘
```

**Add/Edit Course Modal:**

```
┌─────────────────────────────────────────────────────┐
│ Add Course                                          │
├─────────────────────────────────────────────────────┤
│ Course Name: [Royal Musselburgh Golf Club    ]     │
│ Location:    [Prestonpans, East Lothian      ]     │
│                                                     │
│ Tee Sets:                               [+ Add Tee]│
│ ┌─────────────────────────────────────────────────┐│
│ │ Yellow Tees (Mens)                              ││
│ │ CR: 71.2 | Slope: 125 | Par: 72                ││
│ │ [Edit Holes] [Delete]                           ││
│ ├─────────────────────────────────────────────────┤│
│ │ White Tees (Mens)                               ││
│ │ CR: 72.8 | Slope: 131 | Par: 72                ││
│ │ [Edit Holes] [Delete]                           ││
│ ├─────────────────────────────────────────────────┤│
│ │ Red Tees (Ladies)                               ││
│ │ CR: 73.4 | Slope: 128 | Par: 72                ││
│ │ [Edit Holes] [Delete]                           ││
│ └─────────────────────────────────────────────────┘│
│                                                     │
│                           [Cancel] [Save Course]   │
└─────────────────────────────────────────────────────┘
```

**Tee Hole Setup (One-time per tee):**

```
┌─────────────────────────────────────────────────────┐
│ Yellow Tees - Hole Setup                            │
├─────────────────────────────────────────────────────┤
│ Course Rating: [71.2]  Slope: [125]  Par: [72]     │
├──────┬─────────────────┬───────┬────────┬──────────┤
│ Hole │ Name (optional) │ Par   │ SI     │ Yards    │
├──────┼─────────────────┼───────┼────────┼──────────┤
│ 1    │ [Plateau      ] │ [4 ▼] │ [6  ▼] │ [362   ] │
│ 2    │ [Garswood     ] │ [4 ▼] │ [2  ▼] │ [404   ] │
│ 3    │ [Highbrooks   ] │ [5 ▼] │ [14 ▼] │ [480   ] │
│ ...  │                 │       │        │          │
│ 18   │ [Boundary     ] │ [4 ▼] │ [17 ▼] │ [284   ] │
├──────┴─────────────────┼───────┼────────┼──────────┤
│ TOTAL                  │ 72    │ ✓      │ 5918     │
└────────────────────────┴───────┴────────┴──────────┘
│                                                     │
│ ⚠️ SI must use each number 1-18 exactly once        │
│                                                     │
│                           [Cancel] [Save Tee]      │
└─────────────────────────────────────────────────────┘
```

---

### Outing Setup: Select Course & Tee

When creating/editing an outing:

```
┌─────────────────────────────────────────────────────┐
│ Scoring Setup                                       │
├─────────────────────────────────────────────────────┤
│ ☑️ Enable member score entry                        │
│                                                     │
│ Course: [Royal Musselburgh Golf Club         ▼]    │
│         [+ Add new course]                          │
│                                                     │
│ Tees:   [Yellow Tees (CR: 71.2, Slope: 125)  ▼]   │
│                                                     │
│ ┌─────────────────────────────────────────────────┐│
│ │ Selected: Yellow Tees                           ││
│ │ Course Rating: 71.2 | Slope: 125 | Par: 72     ││
│ │ ✓ 18 holes configured                          ││
│ └─────────────────────────────────────────────────┘│
└─────────────────────────────────────────────────────┘
```

**Benefits of Course Library:**
- Set up each course ONCE, reuse forever
- Multiple tee options per course
- Consistent data across events
- Quick outing setup (just pick course + tee)

---

### Member Handicap Management

**Current System:**
- Members have `handicap` field on User model
- This is their **Handicap Index**
- Can be updated via profile or admin

**Enhancement: Playing Handicap Calculation**

When member enters scorecard, system auto-calculates:

```typescript
function calculatePlayingHandicap(
  handicapIndex: number,
  courseRating: number | null,
  slopeRating: number | null,
  par: number
): number {
  // Quick Setup mode - no slope/rating available
  // Use handicap index directly (rounded)
  if (courseRating === null || slopeRating === null) {
    return Math.round(handicapIndex)
  }

  // Full WHS calculation
  const rawHandicap = handicapIndex * (slopeRating / 113) + (courseRating - par)
  return Math.round(rawHandicap)  // Round to nearest whole number
}
```

**UI Display:**

```
┌─────────────────────────────────────────────────────┐
│ Enter Scorecard                                     │
├─────────────────────────────────────────────────────┤
│ Player: Seamus O'Connor                             │
│                                                     │
│ Handicap Index:    18.0                             │
│ Course Rating:     71.2                             │
│ Slope Rating:      125                              │
│ ─────────────────────────────                       │
│ Playing Handicap:  19  (auto-calculated)            │
│                                                     │
│ You receive 19 strokes distributed by Stroke Index  │
└─────────────────────────────────────────────────────┘
```

**Guest Handicaps:**

When booking, member enters guest handicap:
- This is stored on the booking as guest's Handicap Index
- Playing handicap calculated at score entry time
- Admin can edit if needed

---

### Quick Setup Options

**For courses without full data:**

Sometimes you just want quick entry without slope/rating:

```
┌─────────────────────────────────────────────────────┐
│ Scoring Setup                                       │
├─────────────────────────────────────────────────────┤
│ ○ Full Setup (Course Rating + Slope)               │
│   Accurate WHS playing handicap calculation         │
│                                                     │
│ ● Quick Setup (Par + Stroke Index only)            │
│   Uses handicap index directly as playing handicap  │
│                                                     │
│ Course Name: [Ashton Golf Club           ]          │
│ Par:         [72]                                   │
│ [Set up 18 holes...]                               │
└─────────────────────────────────────────────────────┘
```

**Quick Setup Behaviour:**
- Playing Handicap = Handicap Index (no adjustment)
- Still distributes strokes by Stroke Index
- Less accurate but faster to set up
- Good for casual rounds or unknown courses

---

### Import from Scorecard Photo (Future Enhancement)

```
┌─────────────────────────────────────────────────────┐
│ Add Course                                          │
├─────────────────────────────────────────────────────┤
│ 📷 [Upload Scorecard Photo]                        │
│                                                     │
│ We'll try to extract:                              │
│ • Course name                                       │
│ • Tee colours and ratings                          │
│ • Par and Stroke Index for each hole               │
│                                                     │
│ You can review and correct before saving.          │
└─────────────────────────────────────────────────────┘
```

This would use OCR to read scorecard data - nice-to-have for later.

---

## Phase 1B: Admin Course Setup UI

### Admin UI: Course Configuration

Add to outing creation/edit flow:

1. **Enable Member Score Entry** toggle
2. **Course Setup** section (shown when enabled):
   - Course name (optional)
   - Tee name (optional, e.g., "Yellow", "White")
   - Quick setup options:
     - **Standard Par 72**: Auto-fill typical par distribution
     - **Import from template**: Load saved course
     - **Manual entry**: Enter each hole

3. **Hole Configuration** table:
   | Hole | Par | SI | Name (optional) |
   |------|-----|-----|-----------------|
   | 1 | [3/4/5] | [1-18] | [ ] |
   | ... | | | |
   | 18 | [3/4/5] | [1-18] | [ ] |

4. **Validation**:
   - All 18 holes must have par and SI
   - SI must be unique (1-18 each used once)
   - Total par calculated and displayed

### API Endpoints

```
GET  /api/admin/outings/[id]/course-setup
POST /api/admin/outings/[id]/course-setup
PUT  /api/admin/outings/[id]/course-setup
```

### Common Course Templates

Pre-populate with common configurations:
- Par 72 (4x par 5s, 10x par 4s, 4x par 3s)
- Par 70 (3x par 5s, 11x par 4s, 4x par 3s)
- Par 71 variants

---

## Phase 2: Score Entry Interface

### Access Points - Where Users Find This

**For Members:**

1. **Bottom Nav → "My Golf" → Pending Scorecards**
   - Shows list of outings needing score entry
   - Most prominent access point after an event

2. **Dashboard notification/card**
   - "Enter your scorecard for Spring Championship"
   - Appears after outing date

3. **Outing detail page** (`/outing/[id]`)
   - "Enter Scorecard" button (only shows after event date)
   - Replaces or sits alongside "Book Now"

```
┌─────────────────────────────────────┐
│ Spring Championship                 │
│ Royal Musselburgh - 15 Mar 2025    │
│ ✓ You're booked (+ 2 guests)       │
├─────────────────────────────────────┤
│ [📝 Enter Scorecard]               │  ← Primary CTA after event
│                                     │
│ Your party:                         │
│ • You (HC 18) - Not entered        │
│ • Patrick Murphy (HC 24) - Not entered │
│ • Declan Walsh (HC 15) - Not entered │
└─────────────────────────────────────┘
```

**For Admin:**

1. **Admin Bookings page** (`/admin/bookings/[outingId]`)
   - Scores tab (existing) - add "Enter Hole Scores" option
   - New column/button for hole-by-hole entry

2. **New dedicated page** (`/admin/outings/[id]/enter-scores`)
   - Full scorecard entry interface
   - Player selection for all attendees

3. **Quick access from Scores tab**
   - Click player → "Enter Full Scorecard" option

---

### New Page: `/outing/[id]/scorecard`

Accessible to:
- **Members**: Can enter for themselves + their guests
- **Admin**: Can enter for any player in the outing

#### Player Selection (Multi-Player Entry)

When member has guests, or admin is entering:

```
┌─────────────────────────────────────┐
│ Select Player to Enter Scores       │
├─────────────────────────────────────┤
│ ○ Seamus O'Connor (You)    HC: 18  │
│   └─ ✓ Entered (36 pts)            │
│                                     │
│ ○ Guest: Patrick Murphy    HC: 24  │
│   └─ Not yet entered               │
│                                     │
│ ○ Guest: Declan Walsh      HC: 15  │
│   └─ Not yet entered               │
└─────────────────────────────────────┘
```

- Shows entry status for each player
- Member enters their own first, then guests
- Admin sees ALL players from ALL bookings

#### UI Layout (Mobile-First)

**Header:**
- Player name being entered (e.g., "Entering for: Patrick Murphy")
- Playing handicap
- **Real-time running total** (updates instantly)

**Scorecard Grid - Real-Time Calculation:**

```
┌─────────────────────────────────────┐
│ FRONT 9                    Pts: 18  │  ← Updates live
├─────────────────────────────────────┤
│ Hole 1 - Plateau          Par 4 SI6 │
│ ┌─────────────────────────────────┐ │
│ │  [4] [5] [6] [7] [8] [+]       │ │
│ │       ↑ selected               │ │
│ └─────────────────────────────────┘ │
│ Strokes: 1 | Net: 4 | Pts: 2  ✓    │  ← Instant calc
├─────────────────────────────────────┤
│ Hole 2 - Garswood         Par 4 SI2 │
│ ...                                 │
└─────────────────────────────────────┘
```

**Score Input Options:**

Option A: **Button Grid** (recommended for mobile)
- Show buttons: Par-2, Par-1, Par, Par+1, Par+2, Par+3, +
- Tap to select, auto-advance to next hole
- "+" opens number pad for high scores

Option B: **Number Input**
- Simple number field per hole
- Less visual but compact

Option C: **Swipe Carousel**
- One hole per screen
- Swipe left/right to navigate
- Large tap targets

**Summary Section:**
```
┌─────────────────────────────────────┐
│ OUT (1-9):  18 pts                  │
│ IN (10-18): 17 pts                  │
│ TOTAL:      35 pts                  │
├─────────────────────────────────────┤
│ Back 9: 17 | Back 6: 12 | Back 3: 6 │
│ Last Hole: 2                        │
├─────────────────────────────────────┤
│ [Save Scorecard]                    │
└─────────────────────────────────────┘
```

### Stableford Calculator (Client-Side)

```typescript
/**
 * Calculate Stableford points for a single hole
 * Handles "picked up" (null grossScore) as 0 points
 */
function calculateStablefordPoints(
  grossScore: number | null,
  par: number,
  strokesReceived: number
): number {
  // Picked up / no score = 0 points
  if (grossScore === null) return 0

  const netScore = grossScore - strokesReceived
  const netVsPar = netScore - par

  if (netVsPar >= 2) return 0      // Double bogey or worse
  if (netVsPar === 1) return 1     // Bogey
  if (netVsPar === 0) return 2     // Par
  if (netVsPar === -1) return 3    // Birdie
  if (netVsPar === -2) return 4    // Eagle
  if (netVsPar <= -3) return 5     // Albatross or better
  return 0
}

/**
 * Calculate strokes received on a hole based on playing handicap
 * Handles plus handicaps (negative values) for scratch/pro golfers
 */
function calculateStrokesReceived(
  playingHandicap: number,
  strokeIndex: number
): number {
  if (playingHandicap >= 0) {
    // Receives strokes (normal case)
    const fullStrokes = Math.floor(playingHandicap / 18)
    const extraStrokes = playingHandicap % 18
    return fullStrokes + (strokeIndex <= extraStrokes ? 1 : 0)
  } else {
    // Plus handicap - GIVES strokes (rare but valid)
    const strokesToGive = Math.abs(playingHandicap)
    const fullStrokes = Math.floor(strokesToGive / 18)
    const extraStrokes = strokesToGive % 18
    return -(fullStrokes + (strokeIndex <= extraStrokes ? 1 : 0))
  }
}

/**
 * Calculate maximum score for WHS purposes (Net Double Bogey)
 * Optional: can enforce or just warn
 */
function getMaxScore(par: number, strokesReceived: number): number {
  return par + 2 + strokesReceived
}

/**
 * Validate hole setup - ensure SI uniqueness and valid pars
 */
function validateHoleSetup(holes: HoleSetup[]): { valid: boolean; errors: string[] } {
  const errors: string[] = []

  if (holes.length !== 18) {
    errors.push('Must have exactly 18 holes')
  }

  const strokeIndexes = holes.map(h => h.strokeIndex)
  const uniqueSI = new Set(strokeIndexes)

  if (uniqueSI.size !== 18) {
    errors.push('Each stroke index (1-18) must be used exactly once')
  }

  const missingSI: number[] = []
  for (let i = 1; i <= 18; i++) {
    if (!strokeIndexes.includes(i)) {
      missingSI.push(i)
    }
  }
  if (missingSI.length > 0) {
    errors.push(`Missing stroke indexes: ${missingSI.join(', ')}`)
  }

  // Validate par values
  for (const hole of holes) {
    if (![3, 4, 5].includes(hole.par)) {
      errors.push(`Hole ${hole.hole}: Par must be 3, 4, or 5`)
    }
  }

  return { valid: errors.length === 0, errors }
}
```

### Auto-Calculate Countback

When all 18 holes entered, automatically calculate:
- **Back 9**: Sum of points for holes 10-18
- **Back 6**: Sum of points for holes 13-18
- **Back 3**: Sum of points for holes 16-18
- **Last Hole**: Points for hole 18

### API Endpoints

```
GET  /api/outings/[id]/scorecard          // Get course setup + my score
POST /api/outings/[id]/scorecard          // Save my hole scores
GET  /api/outings/[id]/scorecard/status   // Check if entry allowed
```

### Validation Rules

1. **Entry allowed check:**
   - Outing has `allowMemberScoreEntry = true`
   - Outing date has passed (or is today)
   - Before `memberEntryDeadline` if set
   - Member has booking for this outing
   - Score not already finalized by admin

2. **Score validation:**
   - Gross score must be >= 1
   - Gross score max reasonable limit (e.g., par + 10)
   - All 18 holes should be entered before save (or allow partial?)

---

## Phase 3: Admin Verification & Cross-Check Workflow

### The Workflow

1. **During/After Round**: Members enter scores for themselves + guests on their phones
2. **At Clubhouse**: Physical scorecards collected and signed
3. **Admin Verification**: Admin cross-checks digital entries against signed cards
4. **Corrections**: Admin fixes any discrepancies
5. **Finalize**: Admin locks scores and generates final leaderboard

### Admin Score Entry

Admin has same scorecard entry interface but can:
- Select ANY player from the outing (not just their booking)
- Enter on behalf of players who didn't self-enter
- Use this when member hands in card without entering digitally

**Admin Entry Page: `/admin/outings/[id]/enter-scores`**

```
┌─────────────────────────────────────┐
│ Enter Scores - Spring Championship  │
├─────────────────────────────────────┤
│ Select Player:                      │
│ ┌─────────────────────────────────┐ │
│ │ [Search players...]             │ │
│ └─────────────────────────────────┘ │
│                                     │
│ ○ Seamus O'Connor     ✓ Entered    │
│ ○ Patrick Murphy      ✓ Entered    │
│ ○ John Daly           ✗ Not entered│
│ ○ Guest: Brian Kelly  ✗ Not entered│
│ ...                                 │
└─────────────────────────────────────┘
```

### Scores Tab Enhancements

**Entry Status Column:**

| Player | Points | Entry | Verified | Actions |
|--------|--------|-------|----------|---------|
| Seamus | 36 | 📱 Self | ✓ | [View] [Edit] |
| Patrick | 34 | 📱 Self | ✗ | [View] [Edit] [✓ Verify] |
| John | 38 | 👤 Admin | ✓ | [View] [Edit] |
| Brian (G) | - | - | - | [Enter] |

**Entry Source Indicators:**
- 📱 Self-entered (member did it)
- 👤 Admin entered
- ✓ Verified (admin checked against card)
- ⚠️ Discrepancy (admin noted issue)

**Verification Workflow:**
1. Admin clicks "View" to see hole-by-hole breakdown
2. Compares against physical signed card
3. If correct: clicks "✓ Verify"
4. If wrong: clicks "Edit" to fix, then verify

### Hole-by-Hole Comparison View

When admin clicks "View" on a score:

```
┌─────────────────────────────────────────────────┐
│ Seamus O'Connor - Scorecard Review              │
│ Handicap: 18 | Total: 36 pts | 📱 Self-entered │
├──────┬─────┬────┬───────┬─────┬─────┬──────────┤
│ Hole │ Par │ SI │ Gross │ Net │ Pts │          │
├──────┼─────┼────┼───────┼─────┼─────┼──────────┤
│ 1    │ 4   │ 6  │ 5     │ 4   │ 2   │          │
│ 2    │ 4   │ 2  │ 6     │ 4   │ 2   │          │
│ 3    │ 5   │ 14 │ 6     │ 5   │ 2   │          │
│ ...  │     │    │       │     │     │          │
│ 18   │ 4   │ 17 │ 5     │ 4   │ 2   │          │
├──────┴─────┴────┼───────┼─────┼─────┼──────────┤
│ TOTAL          │ 90    │ 72  │ 36  │          │
└─────────────────┴───────┴─────┴─────┴──────────┘
│                                                 │
│ [✓ Verify & Accept]  [Edit Scores]  [Close]   │
└─────────────────────────────────────────────────┘
```

### Quick Entry for Stragglers

For players who didn't self-enter, admin has two options:

1. **Full Scorecard Entry**: Same hole-by-hole interface
2. **Quick Total Entry**: Just enter total points + countback (existing flow)

The existing admin score entry (total + countback fields) remains for quick entry when hole-by-hole isn't needed.

### Score Sync Logic

When member submits scorecard:
1. Create/update HoleScore records for each hole
2. Calculate total Stableford points
3. Calculate countback values (back9, back6, back3, lastHole)
4. Update main Score record with calculated values
5. Set `entryMethod = 'member'`, `enteredByMember = true`
6. Update outing `scoresStatus` if needed

When admin edits a member-entered score:
1. Can edit total points directly (existing flow)
2. Can edit countback values directly
3. If admin changes values, optionally flag as "admin verified"
4. Hole scores remain as audit trail

### Leaderboard Integration

No changes needed - leaderboard uses Score.totalPoints and countback fields which are populated by either entry method.

---

## Phase 4: Member Experience Polish

### My Golf Integration

Add to `/member/my-golf` page:

**Pending Scorecards Section:**
```
┌─────────────────────────────────────┐
│ 📝 Scorecards to Enter              │
├─────────────────────────────────────┤
│ Spring Championship - Mar 15       │
│ Royal Musselburgh                   │
│ [Enter Scorecard →]                │
├─────────────────────────────────────┤
│ Monthly Medal - Mar 22              │
│ Bruntsfield Links                   │
│ [Enter Scorecard →]                │
└─────────────────────────────────────┘
```

### Push to Enter Reminder

After outing date, show prompt on dashboard:
- "Don't forget to enter your scorecard for [Event]"
- Links directly to scorecard entry page

### Score History Enhancement

In My Scores section, allow viewing hole-by-hole breakdown:
- Tap on a score to expand
- See each hole: gross, net, points
- Identify where points were gained/lost

---

## Technical Implementation

### Database Migration

```sql
-- =============================================
-- PHASE 1: Course Library Tables
-- =============================================

-- Create courses table (reusable across outings)
CREATE TABLE courses (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  location TEXT,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Create tees table (each course has multiple tee options)
CREATE TABLE tees (
  id TEXT PRIMARY KEY,
  course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  colour TEXT,
  gender TEXT DEFAULT 'mens',
  course_rating FLOAT,           -- Nullable for Quick Setup mode
  slope_rating INTEGER,          -- Nullable for Quick Setup mode
  par INTEGER NOT NULL,
  holes JSONB NOT NULL,          -- Array of 18 holes with par + stroke index
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  UNIQUE (course_id, name, gender)
);

-- =============================================
-- PHASE 2: Course Setup (links outing to tee)
-- =============================================

-- Create course_setups table
CREATE TABLE course_setups (
  id TEXT PRIMARY KEY,
  outing_id TEXT UNIQUE NOT NULL REFERENCES outings(id) ON DELETE CASCADE,
  tee_id TEXT REFERENCES tees(id),
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- =============================================
-- PHASE 3: Hole Scores
-- =============================================

-- Create hole_scores table
CREATE TABLE hole_scores (
  id TEXT PRIMARY KEY,
  score_id TEXT NOT NULL REFERENCES scores(id) ON DELETE CASCADE,
  hole_number INTEGER NOT NULL,
  par INTEGER NOT NULL,
  stroke_index INTEGER NOT NULL,
  gross_score INTEGER,           -- NULL = picked up
  strokes_received INTEGER NOT NULL,
  net_score INTEGER,
  points INTEGER,
  UNIQUE (score_id, hole_number)
);

-- Index for querying hole scores by score
CREATE INDEX idx_hole_scores_score_id ON hole_scores(score_id);

-- =============================================
-- PHASE 4: Score Model Updates
-- =============================================

-- Entry tracking
ALTER TABLE scores ADD COLUMN entry_method TEXT DEFAULT 'admin';
ALTER TABLE scores ADD COLUMN entered_by_member BOOLEAN DEFAULT FALSE;
ALTER TABLE scores ADD COLUMN member_entry_at TIMESTAMP;

-- Playing handicap (stored at time of entry for audit)
ALTER TABLE scores ADD COLUMN playing_handicap INTEGER;

-- Verification fields
ALTER TABLE scores ADD COLUMN is_verified BOOLEAN DEFAULT FALSE;
ALTER TABLE scores ADD COLUMN verified_by_id TEXT REFERENCES users(id);
ALTER TABLE scores ADD COLUMN verified_at TIMESTAMP;
ALTER TABLE scores ADD COLUMN verification_note TEXT;

-- Admin override tracking
ALTER TABLE scores ADD COLUMN admin_override BOOLEAN DEFAULT FALSE;
ALTER TABLE scores ADD COLUMN admin_override_note TEXT;

-- Optimistic locking
ALTER TABLE scores ADD COLUMN version INTEGER DEFAULT 0;

-- =============================================
-- PHASE 5: Outing Model Updates
-- =============================================

ALTER TABLE outings ADD COLUMN allow_member_score_entry BOOLEAN DEFAULT FALSE;
ALTER TABLE outings ADD COLUMN member_entry_deadline TIMESTAMP;
```

### API Structure

```
/api/admin/outings/[id]/course-setup     GET, POST, PUT
/api/outings/[id]/scorecard              GET, POST (member)
/api/outings/[id]/scorecard/holes        GET (hole-by-hole breakdown)
```

### TypeScript Types

```typescript
// =============================================
// Type Definitions
// =============================================

type EntryMethod = 'admin' | 'member'
type ScoresStatus = 'no_scores' | 'partial' | 'complete' | 'finalized'

interface HoleSetup {
  hole: number        // 1-18
  par: number         // 3, 4, or 5
  strokeIndex: number // 1-18
  yards?: number      // optional
  name?: string       // optional, e.g., "Plateau"
}

interface HoleScoreData {
  holeNumber: number
  par: number
  strokeIndex: number
  grossScore: number | null  // null = picked up
  strokesReceived: number
  netScore: number | null
  points: number
}

// =============================================
// API Response Types
// =============================================

// GET /api/outings/[id]/scorecard
interface ScorecardResponse {
  outing: {
    id: string
    name: string
    date: string
    allowMemberScoreEntry: boolean
    memberEntryDeadline: string | null
  }
  courseSetup: {
    tee: {
      name: string
      courseRating: number | null
      slopeRating: number | null
      par: number
      holes: HoleSetup[]
    }
  } | null
  players: {
    id: string | null       // null for guest
    name: string
    isGuest: boolean
    handicapIndex: number
    playingHandicap: number
    score: {
      id: string
      totalPoints: number | null
      entryMethod: EntryMethod
      isVerified: boolean
      adminOverride: boolean
      version: number
      holeScores: HoleScoreData[]
    } | null
  }[]
  canEnter: boolean
  reason?: string           // If canEnter is false
}

// POST /api/outings/[id]/scorecard
interface SaveScorecardRequest {
  playerId: string | null   // null if entering for guest
  guestName?: string        // Required if playerId is null
  playingHandicap: number
  version: number           // For optimistic locking
  holes: {
    holeNumber: number
    grossScore: number | null  // null = picked up
  }[]
}

interface SaveScorecardResponse {
  success: boolean
  score: {
    id: string
    totalPoints: number
    back9Points: number
    back6Points: number
    back3Points: number
    lastHolePoints: number
    version: number
  }
  error?: string
}

// GET /api/admin/outings/[id]/course-setup
interface CourseSetupResponse {
  courseSetup: {
    id: string
    tee: {
      id: string
      name: string
      colour: string | null
      courseRating: number | null
      slopeRating: number | null
      par: number
      holes: HoleSetup[]
      course: {
        id: string
        name: string
        location: string | null
      }
    }
  } | null
  hasScores: boolean        // True if any scores entered for this outing
  scoreCount: number        // Number of scores entered
}
```

### Admin Override Handling

When admin edits Score.totalPoints directly (bypassing hole scores):

**Scenario**: Member enters 36 points via hole-by-hole. Admin changes Score.totalPoints to 35 because physical card shows different total.

**Problem**: HoleScores still sum to 36, creating inconsistency.

**Solution**: Track admin override with explanation.

```typescript
// When admin changes total directly
async function adminOverrideScore(
  scoreId: string,
  newTotalPoints: number,
  note: string,
  adminUserId: string
) {
  // Check if hole scores exist
  const holeScores = await prisma.holeScore.findMany({
    where: { scoreId }
  })

  if (holeScores.length > 0) {
    // Calculate what holes say vs what admin is setting
    const holeTotal = holeScores.reduce((sum, h) => sum + (h.points || 0), 0)

    if (holeTotal !== newTotalPoints) {
      // Flag as admin override
      await prisma.score.update({
        where: { id: scoreId },
        data: {
          totalPoints: newTotalPoints,
          adminOverride: true,
          adminOverrideNote: note || `Changed from ${holeTotal} to ${newTotalPoints} by admin`,
          isVerified: true,
          verifiedById: adminUserId,
          verifiedAt: new Date(),
          version: { increment: 1 }
        }
      })
      return
    }
  }

  // No hole scores or totals match - simple update
  await prisma.score.update({
    where: { id: scoreId },
    data: {
      totalPoints: newTotalPoints,
      version: { increment: 1 }
    }
  })
}
```

**UI Indication**:
```
┌─────────────────────────────────────────────────────┐
│ Seamus O'Connor - 35 pts                            │
│ 📱 Self-entered | ⚠️ Admin Override                 │
│                                                     │
│ Note: "Hole 7 was 5 strokes, not 4 as entered"     │
└─────────────────────────────────────────────────────┘
```

### No Course Setup Error State

When member tries to enter scorecard but admin hasn't configured course:

```typescript
// In canEnterScorecard function
const courseSetup = await prisma.courseSetup.findUnique({
  where: { outingId },
  include: { tee: true }
})

if (!courseSetup || !courseSetup.tee) {
  return {
    allowed: false,
    reason: 'Course has not been configured for this outing'
  }
}
```

**UI Display**:
```
┌─────────────────────────────────────┐
│ ⚠️ Course Not Configured           │
│                                     │
│ The organiser hasn't set up the    │
│ course details for this outing yet.│
│                                     │
│ Please wait for course setup or    │
│ contact the organiser.             │
│                                     │
│ [Back to Outing]                   │
└─────────────────────────────────────┘
```

### Components to Create

1. **`CourseSetupForm`** - Admin course configuration
2. **`ScorecardEntry`** - Member hole-by-hole entry
3. **`HoleScoreInput`** - Individual hole score widget
4. **`ScorecardSummary`** - Points breakdown display
5. **`HoleScoreBreakdown`** - Expandable hole details

---

## Edge Cases & Validation

### Entry Timing
- **Before event**: Block entry, show "Available after the event"
- **During event**: Allow entry (playing same day)
- **After deadline**: Block entry, show "Entry closed"
- **After finalized**: Block entry, show "Scores finalized by admin"

### Partial Entry
- Allow saving partial scorecard (some holes blank)?
- **Recommendation**: Require all 18 for save, but auto-save drafts locally

### Handicap Changes
- Use `playingHandicap` at time of entry
- Store on Score record for audit
- Don't recalculate if handicap changes later

### Guest Scores
- **Members enter their guests' scores** - this is core functionality
- Guest handicap taken from booking data (entered at time of booking)
- Member responsible for accuracy of guest scores
- Admin can edit/correct any guest scores

### Duplicate Entry Prevention
- Check for existing Score record before creating
- If exists, update rather than create duplicate
- Use unique constraint: (outingId, playerId/guestName)

---

## Questions to Decide

1. **Should members be able to edit after submitting?**
   - Option A: Yes, until admin finalizes
   - Option B: No, one submission only
   - Recommendation: A - allow edits until finalized

2. **What if member and admin entries differ?**
   - Option A: Admin always wins
   - Option B: Flag for review
   - Recommendation: A - admin is authoritative

3. **Should we support "pick up" (no score for hole)?**
   - Common in casual golf
   - Would be 0 points for that hole
   - Recommendation: Yes, allow "X" or blank = 0 points

4. **Course templates - save for reuse?**
   - Save course setups for future events at same venue
   - "Use same setup as [previous outing]"
   - Recommendation: Yes, add CourseTemplate model later

5. **Offline support for score entry?**
   - Golf courses often have poor signal
   - Could use localStorage + sync later
   - Recommendation: Nice-to-have, not MVP

---

## Implementation Order

### MVP (Phase 1-2)
1. Database migrations (CourseSetup, HoleScore, Score updates)
2. Admin course setup UI (basic table entry)
3. Member scorecard entry page
4. Stableford calculation logic
5. Integration with existing Score model

### Enhancement (Phase 3)
6. Admin view of hole-by-hole scores
7. Entry source indicators
8. My Golf pending scorecards section

### Polish (Phase 4)
9. Course templates/reuse
10. Better mobile UX (swipe, quick entry)
11. Score history hole breakdown
12. Entry reminders/notifications

---

## Success Metrics

- Reduction in admin score entry time
- Member engagement (% of scores self-entered)
- Data accuracy (admin overrides needed)
- Time to complete leaderboard after event

---

## Technical Implementation Details

### Score Sync Logic (HoleScore → Score)

When member saves scorecard, sync totals to main Score record:

```typescript
async function syncScoreFromHoles(scoreId: string) {
  const holeScores = await prisma.holeScore.findMany({
    where: { scoreId },
    orderBy: { holeNumber: 'asc' }
  })

  // Only calculate if all 18 holes entered
  const completedHoles = holeScores.filter(h => h.grossScore != null)
  if (completedHoles.length !== 18) {
    return // Don't update totals for partial entry
  }

  const totalPoints = holeScores.reduce((sum, h) => sum + (h.points || 0), 0)
  const back9Points = holeScores.slice(9, 18).reduce((sum, h) => sum + (h.points || 0), 0)
  const back6Points = holeScores.slice(12, 18).reduce((sum, h) => sum + (h.points || 0), 0)
  const back3Points = holeScores.slice(15, 18).reduce((sum, h) => sum + (h.points || 0), 0)
  const lastHolePoints = holeScores[17]?.points || 0

  await prisma.score.update({
    where: { id: scoreId },
    data: {
      totalPoints,
      back9Points,
      back6Points,
      back3Points,
      lastHolePoints,
      entryMethod: 'member',
      enteredByMember: true,
      memberEntryAt: new Date()
    }
  })
}
```

**Important**: HoleScore stores par/SI as point-in-time snapshot. If Tee data is later corrected, existing scores are NOT affected (historical accuracy).

---

### API Authorization Rules

```typescript
async function canEnterScorecard(
  userId: string,
  outingId: string,
  targetPlayerId: string | null,
  targetGuestName?: string
): Promise<{ allowed: boolean; reason?: string }> {

  const user = await prisma.user.findUnique({ where: { id: userId } })

  // Admin can enter for anyone
  if (user?.role === 'admin') {
    return { allowed: true }
  }

  // Member entering for themselves
  if (userId === targetPlayerId && !targetGuestName) {
    const booking = await prisma.booking.findFirst({
      where: { outingId, userId, status: { not: 'cancelled' } }
    })
    if (!booking) {
      return { allowed: false, reason: 'You do not have a booking for this outing' }
    }
    return { allowed: true }
  }

  // Member entering for their guest
  if (targetGuestName) {
    const booking = await prisma.booking.findFirst({
      where: {
        outingId,
        userId,
        status: { not: 'cancelled' }
      }
    })
    if (!booking) {
      return { allowed: false, reason: 'You do not have a booking for this outing' }
    }

    // Check guest belongs to their booking
    const guests = (booking.guests as BookingGuest[]) || []
    if (!guests.some(g => g.name === targetGuestName)) {
      return { allowed: false, reason: 'This guest is not in your booking' }
    }
    return { allowed: true }
  }

  // Member trying to enter for another member
  return { allowed: false, reason: 'You can only enter scores for yourself and your guests' }
}
```

---

### Concurrent Edit Protection (Optimistic Locking)

Add version field to prevent conflicts when member and admin edit simultaneously:

```prisma
model Score {
  // ... existing fields ...
  version         Int       @default(0)  // Optimistic lock version
}
```

```typescript
// On save - check version hasn't changed
async function saveScore(scoreId: string, data: ScoreData, currentVersion: number) {
  const updated = await prisma.score.updateMany({
    where: {
      id: scoreId,
      version: currentVersion  // Only update if version matches
    },
    data: {
      ...data,
      version: { increment: 1 }
    }
  })

  if (updated.count === 0) {
    throw new Error('Score was modified by another user. Please refresh and try again.')
  }
}
```

---

### Draft Auto-Save (localStorage)

Save progress locally to handle poor signal at golf courses:

```typescript
interface DraftScorecard {
  holes: { holeNumber: number; grossScore: number | null }[]
  savedAt: string
}

function saveDraft(outingId: string, playerId: string, holes: DraftScorecard['holes']) {
  const key = `scorecard-draft-${outingId}-${playerId}`
  localStorage.setItem(key, JSON.stringify({
    holes,
    savedAt: new Date().toISOString()
  }))
}

function loadDraft(outingId: string, playerId: string): DraftScorecard['holes'] | null {
  const key = `scorecard-draft-${outingId}-${playerId}`
  const draft = localStorage.getItem(key)
  if (!draft) return null

  const { holes, savedAt } = JSON.parse(draft) as DraftScorecard

  // Expire drafts after 7 days
  if (Date.now() - new Date(savedAt).getTime() > 7 * 24 * 60 * 60 * 1000) {
    localStorage.removeItem(key)
    return null
  }

  return holes
}

function clearDraft(outingId: string, playerId: string) {
  const key = `scorecard-draft-${outingId}-${playerId}`
  localStorage.removeItem(key)
}
```

**UI prompt when draft exists:**
```
┌─────────────────────────────────────┐
│ ⚠️ You have an unsaved draft from  │
│    March 15, 2:30 PM               │
│                                     │
│ [Continue Draft]  [Start Fresh]    │
└─────────────────────────────────────┘
```

---

### Guest Handicap Storage

Clarify where guest handicaps are stored on Booking model:

```typescript
interface BookingGuest {
  name: string
  handicap: number  // Required for golf outings with scoring
}

// Booking.guests stored as JSON array
// [{name: "Patrick Murphy", handicap: 24}, {name: "Declan Walsh", handicap: 15}]
```

Ensure booking flow captures handicap for golf outings when scoring is enabled.

---

### Mobile UX: Hole Navigation

Quick-jump grid for navigating 18 holes:

```
┌─────────────────────────────────────┐
│ [1][2][3][4][5][6][7][8][9]        │
│ [10][11][12][13][14][15][16][17][18]│
├─────────────────────────────────────┤
│ ✓  ✓  ✓  ✓  ✓  ·  ·  ·  ·         │
│ ·  ·  ·  ·  ·  ·  ·  ·  ·          │
└─────────────────────────────────────┘
```

- Tap number to jump to that hole
- Green check = entered, gray dot = not entered
- Current hole highlighted
- Sticky at top of screen

---

### "Pick Up" / No Score Handling

Allow null grossScore to represent "picked up" (0 points):

```
┌─────────────────────────────────────┐
│ Hole 7 - Beeches          Par 3 SI18│
│ ┌─────────────────────────────────┐ │
│ │  [3] [4] [5] [6] [7] [X]       │ │  ← X = picked up
│ └─────────────────────────────────┘ │
│ Picked up (0 points)                │
└─────────────────────────────────────┘
```

- X button marks hole as "picked up"
- Stored as `grossScore: null` in HoleScore
- Calculated as 0 points
- Shows "Picked up" instead of score breakdown

---

### Net Double Bogey Warning (Optional WHS Compliance)

Show warning when score exceeds maximum for handicap purposes:

```typescript
const maxScore = getMaxScore(par, strokesReceived)

if (grossScore > maxScore) {
  showWarning(`For handicap purposes, maximum score is ${maxScore} (Net Double Bogey)`)
}
```

**Decision**: Don't enforce, just warn. Casual golfers may want actual score recorded.

---

### Admin Verification Note UI

When admin finds discrepancy with physical card:

```
┌─────────────────────────────────────────────────────┐
│ Verify Scorecard - Seamus O'Connor                  │
├─────────────────────────────────────────────────────┤
│ Member entered: 36 pts                              │
│ Physical card shows: [    ] pts                     │
│                                                     │
│ ○ Matches - Verify as correct                      │
│ ○ Discrepancy found - needs correction             │
│                                                     │
│ Note (required if discrepancy):                    │
│ ┌─────────────────────────────────────────────────┐│
│ │ Hole 7 was 5 strokes, not 4 as entered         ││
│ └─────────────────────────────────────────────────┘│
│                                                     │
│ [Cancel]                    [Save Verification]    │
└─────────────────────────────────────────────────────┘
```

---

### Course Setup Change Warning

When course data is modified after scores have been entered:

```
┌─────────────────────────────────────────────────────┐
│ ⚠️ Scores Already Entered                          │
│                                                     │
│ 12 players have entered scores for this outing.    │
│                                                     │
│ Changing course setup will NOT affect existing     │
│ scores (they are snapshots at time of entry).      │
│ Only new entries will use updated data.            │
│                                                     │
│ [Cancel]                    [Update Anyway]        │
└─────────────────────────────────────────────────────┘
```

---

## Complexity Assessment

This is a **high complexity** feature because:

1. **Mathematical logic** - Stableford calculation with handicap distribution and edge cases
2. **Data integrity** - HoleScore ↔ Score sync must be reliable
3. **Multi-user workflow** - Member enters, admin verifies, potential conflicts
4. **Course library** - Reusable data model with relationships
5. **Mobile UX critical** - 18 inputs on phone at golf course with poor signal
6. **Offline consideration** - Draft saving for unreliable connectivity

**Estimated effort**: 2-3 weeks for full implementation

---

## Implementation Order (Revised)

### Phase 1: Foundation (Week 1)
1. Database migrations (Course, Tee, CourseSetup, HoleScore, Score updates)
2. Stableford calculation utilities with comprehensive tests
3. Course library admin UI (CRUD for courses and tees)

### Phase 2: Core Entry (Week 1-2)
4. Score entry API with authorization checks
5. Member scorecard entry page (mobile-first)
6. Real-time calculation and running totals
7. Draft auto-save to localStorage

### Phase 3: Integration (Week 2)
8. Link outing to course/tee selection
9. Sync HoleScore → Score totals
10. Integration with existing leaderboard

### Phase 4: Admin & Verification (Week 2-3)
11. Admin can enter for any player
12. Verification workflow against physical cards
13. View hole-by-hole breakdown
14. Concurrent edit protection

### Phase 5: Polish (Week 3)
15. Hole navigation quick-jump grid
16. Entry status indicators in admin view
17. "Pending scorecards" section in My Golf
18. Pick up / no score handling

---

## Unit Tests for Stableford Calculations

Critical to have comprehensive tests for the calculation logic before building UI:

```typescript
// __tests__/lib/stableford.test.ts
import {
  calculateStrokesReceived,
  calculateStablefordPoints,
  calculatePlayingHandicap,
  validateHoleSetup
} from '@/lib/stableford'

describe('calculateStrokesReceived', () => {
  test('handicap 18 gets 1 stroke per hole', () => {
    for (let si = 1; si <= 18; si++) {
      expect(calculateStrokesReceived(18, si)).toBe(1)
    }
  })

  test('handicap 10 gets strokes on SI 1-10 only', () => {
    expect(calculateStrokesReceived(10, 1)).toBe(1)
    expect(calculateStrokesReceived(10, 10)).toBe(1)
    expect(calculateStrokesReceived(10, 11)).toBe(0)
    expect(calculateStrokesReceived(10, 18)).toBe(0)
  })

  test('handicap 24 gets 2 strokes on SI 1-6, 1 stroke on SI 7-18', () => {
    expect(calculateStrokesReceived(24, 1)).toBe(2)
    expect(calculateStrokesReceived(24, 6)).toBe(2)
    expect(calculateStrokesReceived(24, 7)).toBe(1)
    expect(calculateStrokesReceived(24, 18)).toBe(1)
  })

  test('handicap 36 gets 2 strokes on all holes', () => {
    for (let si = 1; si <= 18; si++) {
      expect(calculateStrokesReceived(36, si)).toBe(2)
    }
  })

  test('handicap 0 gets no strokes', () => {
    for (let si = 1; si <= 18; si++) {
      expect(calculateStrokesReceived(0, si)).toBe(0)
    }
  })

  test('plus handicap (-2) gives strokes on SI 1-2', () => {
    expect(calculateStrokesReceived(-2, 1)).toBe(-1)
    expect(calculateStrokesReceived(-2, 2)).toBe(-1)
    expect(calculateStrokesReceived(-2, 3)).toBe(0)
    expect(calculateStrokesReceived(-2, 18)).toBe(0)
  })

  test('plus handicap (-18) gives 1 stroke per hole', () => {
    for (let si = 1; si <= 18; si++) {
      expect(calculateStrokesReceived(-18, si)).toBe(-1)
    }
  })
})

describe('calculateStablefordPoints', () => {
  test('par scores 2 points (no strokes)', () => {
    expect(calculateStablefordPoints(4, 4, 0)).toBe(2)
    expect(calculateStablefordPoints(3, 3, 0)).toBe(2)
    expect(calculateStablefordPoints(5, 5, 0)).toBe(2)
  })

  test('net par with 1 stroke received', () => {
    // Gross 5 on par 4 with 1 stroke = net 4 = par = 2 pts
    expect(calculateStablefordPoints(5, 4, 1)).toBe(2)
  })

  test('birdie scores 3 points', () => {
    expect(calculateStablefordPoints(3, 4, 0)).toBe(3)
  })

  test('eagle scores 4 points', () => {
    expect(calculateStablefordPoints(3, 5, 0)).toBe(4)
  })

  test('albatross scores 5 points', () => {
    expect(calculateStablefordPoints(2, 5, 0)).toBe(5)
  })

  test('bogey scores 1 point', () => {
    expect(calculateStablefordPoints(5, 4, 0)).toBe(1)
  })

  test('double bogey or worse scores 0 points', () => {
    expect(calculateStablefordPoints(6, 4, 0)).toBe(0)
    expect(calculateStablefordPoints(7, 4, 0)).toBe(0)
    expect(calculateStablefordPoints(10, 4, 0)).toBe(0)
  })

  test('picked up (null) returns 0 points', () => {
    expect(calculateStablefordPoints(null, 4, 1)).toBe(0)
    expect(calculateStablefordPoints(null, 3, 0)).toBe(0)
  })

  test('high handicap example - gross 6 on par 4 with 2 strokes', () => {
    // Gross 6, strokes 2 = net 4 = par = 2 pts
    expect(calculateStablefordPoints(6, 4, 2)).toBe(2)
  })

  test('plus handicap - gives back a stroke', () => {
    // Gross 4 on par 4, but gives back 1 stroke = net 5 = bogey = 1 pt
    expect(calculateStablefordPoints(4, 4, -1)).toBe(1)
    // Gross 3 on par 4, gives back 1 stroke = net 4 = par = 2 pts
    expect(calculateStablefordPoints(3, 4, -1)).toBe(2)
  })
})

describe('calculatePlayingHandicap', () => {
  test('WHS calculation with slope 113 (neutral)', () => {
    // Index 18, CR 72, Slope 113, Par 72 = 18 * (113/113) + (72-72) = 18
    expect(calculatePlayingHandicap(18, 72, 113, 72)).toBe(18)
  })

  test('WHS calculation with hard course', () => {
    // Index 18, CR 71.2, Slope 125, Par 72
    // 18 * (125/113) + (71.2-72) = 18 * 1.106 - 0.8 = 19.1 → 19
    expect(calculatePlayingHandicap(18, 71.2, 125, 72)).toBe(19)
  })

  test('WHS calculation with easy course', () => {
    // Index 18, CR 70, Slope 100, Par 72
    // 18 * (100/113) + (70-72) = 18 * 0.885 - 2 = 13.9 → 14
    expect(calculatePlayingHandicap(18, 70, 100, 72)).toBe(14)
  })

  test('Quick Setup mode - null slope returns handicap index', () => {
    expect(calculatePlayingHandicap(18, null, null, 72)).toBe(18)
    expect(calculatePlayingHandicap(18.4, null, null, 72)).toBe(18)
    expect(calculatePlayingHandicap(18.5, null, null, 72)).toBe(19)
  })

  test('Quick Setup mode - partial null returns handicap index', () => {
    expect(calculatePlayingHandicap(18, 71.2, null, 72)).toBe(18)
    expect(calculatePlayingHandicap(18, null, 125, 72)).toBe(18)
  })
})

describe('validateHoleSetup', () => {
  const validHoles = Array.from({ length: 18 }, (_, i) => ({
    hole: i + 1,
    par: i % 3 === 0 ? 3 : i % 3 === 1 ? 4 : 5,
    strokeIndex: i + 1
  }))

  test('valid 18 holes passes', () => {
    const result = validateHoleSetup(validHoles)
    expect(result.valid).toBe(true)
    expect(result.errors).toHaveLength(0)
  })

  test('missing holes fails', () => {
    const result = validateHoleSetup(validHoles.slice(0, 17))
    expect(result.valid).toBe(false)
    expect(result.errors).toContain('Must have exactly 18 holes')
  })

  test('duplicate stroke index fails', () => {
    const holes = [...validHoles]
    holes[17].strokeIndex = 1 // Duplicate SI 1
    const result = validateHoleSetup(holes)
    expect(result.valid).toBe(false)
    expect(result.errors.some(e => e.includes('stroke index'))).toBe(true)
  })

  test('invalid par fails', () => {
    const holes = [...validHoles]
    holes[0].par = 6
    const result = validateHoleSetup(holes)
    expect(result.valid).toBe(false)
    expect(result.errors.some(e => e.includes('Par must be 3, 4, or 5'))).toBe(true)
  })
})

describe('full round calculation', () => {
  test('typical round for 18 handicapper', () => {
    // Simulate 18 holes with various scores
    const holes = [
      { par: 4, si: 6, gross: 5 },   // SI 6: 1 stroke, net 4, 2 pts
      { par: 4, si: 2, gross: 6 },   // SI 2: 1 stroke, net 5, 1 pt
      { par: 5, si: 14, gross: 6 },  // SI 14: 1 stroke, net 5, 2 pts
      { par: 3, si: 10, gross: 4 },  // SI 10: 1 stroke, net 3, 2 pts
      { par: 4, si: 8, gross: 5 },   // SI 8: 1 stroke, net 4, 2 pts
      { par: 4, si: 12, gross: 5 },  // SI 12: 1 stroke, net 4, 2 pts
      { par: 3, si: 18, gross: 4 },  // SI 18: 1 stroke, net 3, 2 pts
      { par: 4, si: 4, gross: 6 },   // SI 4: 1 stroke, net 5, 1 pt
      { par: 4, si: 16, gross: 5 },  // SI 16: 1 stroke, net 4, 2 pts
      { par: 4, si: 11, gross: 5 },  // SI 11: 1 stroke, net 4, 2 pts
      { par: 4, si: 1, gross: 5 },   // SI 1: 1 stroke, net 4, 2 pts
      { par: 4, si: 9, gross: 7 },   // SI 9: 1 stroke, net 6, 0 pts
      { par: 3, si: 15, gross: 4 },  // SI 15: 1 stroke, net 3, 2 pts
      { par: 4, si: 7, gross: 5 },   // SI 7: 1 stroke, net 4, 2 pts
      { par: 3, si: 13, gross: 3 },  // SI 13: 1 stroke, net 2, 3 pts (birdie!)
      { par: 4, si: 3, gross: 5 },   // SI 3: 1 stroke, net 4, 2 pts
      { par: 5, si: 5, gross: 6 },   // SI 5: 1 stroke, net 5, 2 pts
      { par: 4, si: 17, gross: 5 },  // SI 17: 1 stroke, net 4, 2 pts
    ]

    const playingHandicap = 18
    let totalPoints = 0

    holes.forEach(hole => {
      const strokes = calculateStrokesReceived(playingHandicap, hole.si)
      const points = calculateStablefordPoints(hole.gross, hole.par, strokes)
      totalPoints += points
    })

    // Expected: 2+1+2+2+2+2+2+1+2+2+2+0+2+2+3+2+2+2 = 33
    expect(totalPoints).toBe(33)
  })
})
```

---

## Issues Addressed Summary

| Issue | Status | Location |
|-------|--------|----------|
| Plus handicap handling | ✅ | `calculateStrokesReceived` |
| SI uniqueness validation | ✅ | `validateHoleSetup` |
| Score sync logic | ✅ | `syncScoreFromHoles` |
| Authorization checks | ✅ | `canEnterScorecard` |
| Concurrent edit protection | ✅ | Optimistic locking |
| Draft auto-save | ✅ | localStorage implementation |
| Pick up handling | ✅ | `null` grossScore = 0 points |
| Guest handicap source | ✅ | `BookingGuest` interface |
| Net double bogey cap | ✅ | Warning only |
| Hole navigation UI | ✅ | Quick-jump grid |
| Verification note UI | ✅ | Mockup added |
| Course change warning | ✅ | Warning modal |
| Verification fields in migration | ✅ | Full SQL migration |
| Course/Tee tables in migration | ✅ | Full SQL migration |
| Playing handicap storage | ✅ | `Score.playingHandicap` |
| Admin override handling | ✅ | `adminOverrideScore` function |
| API response types | ✅ | TypeScript interfaces |
| No course setup error state | ✅ | Error UI + API check |
| Quick setup nullable fields | ✅ | `Tee.courseRating?`, `Tee.slopeRating?` |
| Unit tests | ✅ | Comprehensive test suite |

---

## Integration with Existing Codebase

### Identified Integration Points

After reviewing the existing application, these are the key integration considerations:

---

#### 1. Score Model - playingHandicap Already Exists

**Existing** (schema.prisma:217):
```prisma
playingHandicap Float?   // Handicap used for the round
```

**Plan Fix**: Remove `ALTER TABLE scores ADD COLUMN playing_handicap INTEGER;` from migration - field already exists. Note the type is `Float` not `Integer` - this is actually better for WHS handicap index storage.

---

#### 2. Score.recordedById is Required

**Existing** (schema.prisma:221):
```prisma
recordedById    String   // Admin user ID who recorded
```

**Issue**: Currently required and assumes admin-only entry. For member entry, we have two options:

**Option A (Recommended)**: Set `recordedById` to the member's own ID when they enter their score. The `entryMethod` field distinguishes admin vs member entry.

```typescript
// When member saves scorecard
await prisma.score.create({
  data: {
    // ... other fields ...
    recordedById: session.user.id,  // Member's own ID
    entryMethod: 'member',
    enteredByMember: true,
    memberEntryAt: new Date()
  }
})
```

**Option B**: Make `recordedById` optional and add `enteredById` for member entry. Requires schema change.

**Decision**: Go with Option A - simpler, `recordedById` becomes "who created this record" regardless of role.

---

#### 3. User Model Needs New Relations

**Add to User model**:
```prisma
model User {
  // ... existing fields ...

  // Add for scorecard verification
  verifiedScores  Score[]   @relation("VerifiedScores")
}
```

---

#### 4. Existing scores-tab.tsx Integration

**Current Structure** (`components/scores-tab.tsx`):
- Score Entry tab: Quick total points + countback entry
- Leaderboard tab: Auto-calculated positions
- Prizes tab: Assign 1st/2nd/3rd, special prizes

**Integration Plan**:

1. **Add "Enter Full Scorecard" button** in Score Entry tab for each player
   - Links to `/admin/outings/[id]/scorecard?player=[playerId]`
   - Only shows for golf outings with course setup configured

2. **Add hole score indicator** to player cards:
   ```
   ┌─────────────────────────────────────────┐
   │ Seamus O'Connor           H: 18        │
   │ [✓ 18 holes]  36 pts      [Expand ▼]   │  ← Shows if hole scores exist
   └─────────────────────────────────────────┘
   ```

3. **Add "View Hole Breakdown" option** when clicking on a score with hole data

4. **Keep existing quick entry** - admin can still enter totals directly without hole-by-hole

---

#### 5. My Golf Page Integration

**Current** (`app/member/my-golf/page.tsx`):
- Shows MyScores component with performance history

**Add "Pending Scorecards" section above MyScores**:
```tsx
// app/member/my-golf/page.tsx
<CardContent className="p-4 sm:p-8">
  <PendingScorecards />  {/* NEW - shows outings needing score entry */}
  <MyScores />
</CardContent>
```

**New component** (`components/pending-scorecards.tsx`):
```
┌─────────────────────────────────────────────────────────────┐
│ 📝 Scorecards to Enter                                       │
├─────────────────────────────────────────────────────────────┤
│ Spring Championship - Mar 15                                 │
│ Royal Musselburgh • You + 2 guests need scores              │
│ [Enter Scorecard →]                                         │
├─────────────────────────────────────────────────────────────┤
│ Monthly Medal - Mar 22                                       │
│ Bruntsfield Links • Your score entered ✓, 1 guest pending   │
│ [Complete Guest Scores →]                                    │
└─────────────────────────────────────────────────────────────┘
```

---

#### 6. Guest Handicap Storage Confirmed

**Existing format** (from booking flow):
```typescript
// Booking.guests JSON
[
  { "name": "Patrick Murphy", "handicap": 24 },
  { "name": "Declan Walsh", "handicap": 15 }
]
```

**Matches plan's BookingGuest interface** ✓

---

#### 7. API Route Structure

**Existing Admin Routes**:
- `GET/POST /api/admin/outings/[id]/scores` - Bulk score management
- `GET /api/admin/outings/[id]/leaderboard` - Leaderboard with positions
- `GET/POST /api/admin/outings/[id]/prizes` - Prize assignments

**New Routes (Plan)**:
- `GET/POST/PUT /api/admin/outings/[id]/course-setup` - Course configuration (admin)
- `GET/POST /api/outings/[id]/scorecard` - Member hole-by-hole entry (member + admin)
- `GET /api/outings/[id]/scorecard/holes` - View hole breakdown (member + admin)

**No conflicts** - new routes don't overlap with existing ones.

---

#### 8. Outing Edit Form Integration

**Add course setup to outing creation/edit** (`components/outing-edit-modal.tsx` or similar):

```tsx
{eventType === 'golf_outing' && (
  <div className="space-y-4 border-t pt-4">
    <Label className="flex items-center gap-2">
      <input
        type="checkbox"
        checked={allowMemberScoreEntry}
        onChange={(e) => setAllowMemberScoreEntry(e.target.checked)}
      />
      Allow members to enter their own scores
    </Label>

    {allowMemberScoreEntry && (
      <>
        <div>
          <Label>Entry Deadline (optional)</Label>
          <Input
            type="datetime-local"
            value={memberEntryDeadline}
            onChange={(e) => setMemberEntryDeadline(e.target.value)}
          />
        </div>

        <Button variant="outline" onClick={() => setShowCourseSetup(true)}>
          Configure Course Setup
        </Button>
      </>
    )}
  </div>
)}
```

---

### Updated Migration (Corrected)

```sql
-- =============================================
-- PHASE 1: Course Library Tables (NEW)
-- =============================================

CREATE TABLE courses (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  location TEXT,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE tees (
  id TEXT PRIMARY KEY,
  course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  colour TEXT,
  gender TEXT DEFAULT 'mens',
  course_rating FLOAT,
  slope_rating INTEGER,
  par INTEGER NOT NULL,
  holes JSONB NOT NULL,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  UNIQUE (course_id, name, gender)
);

-- =============================================
-- PHASE 2: Course Setup (links outing to tee)
-- =============================================

CREATE TABLE course_setups (
  id TEXT PRIMARY KEY,
  outing_id TEXT UNIQUE NOT NULL REFERENCES outings(id) ON DELETE CASCADE,
  tee_id TEXT REFERENCES tees(id),
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- =============================================
-- PHASE 3: Hole Scores (NEW)
-- =============================================

CREATE TABLE hole_scores (
  id TEXT PRIMARY KEY,
  score_id TEXT NOT NULL REFERENCES scores(id) ON DELETE CASCADE,
  hole_number INTEGER NOT NULL,
  par INTEGER NOT NULL,
  stroke_index INTEGER NOT NULL,
  gross_score INTEGER,
  strokes_received INTEGER NOT NULL,
  net_score INTEGER,
  points INTEGER,
  UNIQUE (score_id, hole_number)
);

CREATE INDEX idx_hole_scores_score_id ON hole_scores(score_id);

-- =============================================
-- PHASE 4: Score Model Updates
-- (Note: playingHandicap already exists as Float)
-- =============================================

-- Entry tracking
ALTER TABLE scores ADD COLUMN entry_method TEXT DEFAULT 'admin';
ALTER TABLE scores ADD COLUMN entered_by_member BOOLEAN DEFAULT FALSE;
ALTER TABLE scores ADD COLUMN member_entry_at TIMESTAMP;

-- Verification fields
ALTER TABLE scores ADD COLUMN is_verified BOOLEAN DEFAULT FALSE;
ALTER TABLE scores ADD COLUMN verified_by_id TEXT REFERENCES users(id);
ALTER TABLE scores ADD COLUMN verified_at TIMESTAMP;
ALTER TABLE scores ADD COLUMN verification_note TEXT;

-- Admin override tracking
ALTER TABLE scores ADD COLUMN admin_override BOOLEAN DEFAULT FALSE;
ALTER TABLE scores ADD COLUMN admin_override_note TEXT;

-- Optimistic locking
ALTER TABLE scores ADD COLUMN version INTEGER DEFAULT 0;

-- =============================================
-- PHASE 5: Outing Model Updates
-- =============================================

ALTER TABLE outings ADD COLUMN allow_member_score_entry BOOLEAN DEFAULT FALSE;
ALTER TABLE outings ADD COLUMN member_entry_deadline TIMESTAMP;
```

---

### Files to Create

| File | Purpose |
|------|---------|
| `lib/stableford.ts` | Calculation utilities (exported functions) |
| `components/pending-scorecards.tsx` | My Golf pending entry list |
| `components/scorecard-entry.tsx` | Hole-by-hole entry form |
| `components/hole-score-input.tsx` | Single hole score widget |
| `components/hole-score-breakdown.tsx` | View 18 holes summary |
| `components/course-setup-form.tsx` | Admin course configuration |
| `components/course-library-modal.tsx` | Select/create courses |
| `app/outing/[id]/scorecard/page.tsx` | Member scorecard entry page |
| `app/admin/outings/[id]/scorecard/page.tsx` | Admin scorecard entry page |
| `app/admin/courses/page.tsx` | Course library management |

---

### Files to Modify

| File | Changes |
|------|---------|
| `prisma/schema.prisma` | Add Course, Tee, CourseSetup, HoleScore models; Update Score, Outing, User |
| `components/scores-tab.tsx` | Add "Enter Full Scorecard" button, hole indicator |
| `app/member/my-golf/page.tsx` | Add PendingScorecards component |
| `components/admin-booking-page-client.tsx` | Add course setup section for golf outings |

---

## Final Status: ✅ Ready for Implementation

The plan is comprehensive, addresses all identified gaps, and has been validated against the existing codebase for seamless integration. Total estimated effort: **2-3 weeks**.
