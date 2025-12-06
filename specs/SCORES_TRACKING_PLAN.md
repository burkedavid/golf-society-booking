# Scores Tracking Feature - Implementation Plan

## Overview

Enable admins to record and track member Stableford scores from golf outings, with countback tiebreaker support for handling draws. Optimised for quick input on the day or shortly after.

---

## Scoring System: Stableford with Countback

### What We Record
- **Total Stableford Points** (0-50+ typical range)
- **Countback Points** for tiebreakers:
  - Back 9 points (holes 10-18)
  - Back 6 points (holes 13-18)
  - Back 3 points (holes 16-18)
  - Last hole points (hole 18)

### Tiebreak Resolution (Automatic)
When two players have equal total points:
1. Compare **Back 9** points → higher wins
2. Still tied → Compare **Back 6** points
3. Still tied → Compare **Back 3** points
4. Still tied → Compare **Last hole** points
5. Still tied → Share position (e.g., "T1st")

---

## Phase 1: Database Schema

### New Models

```prisma
model Score {
  id              String   @id @default(cuid())

  // Direct outing relation for easy leaderboard queries
  outingId        String
  outing          Outing   @relation(fields: [outingId], references: [id], onDelete: Cascade)

  // Booking relation (optional - tracks WHO booked this player)
  bookingId       String?
  booking         Booking? @relation(fields: [bookingId], references: [id], onDelete: SetNull)

  // Player identification
  playerId        String?  // User ID for members, null for guests
  guestName       String?  // Guest name if not a member (source of truth for display)
  isGuest         Boolean  @default(false) // Explicit guest flag

  // Stableford scoring
  // NULL = score not entered yet, 0 = actual score of zero
  totalPoints     Int?     // Total Stableford points (e.g., 36)

  // Countback data for tiebreakers
  back9Points     Int?     // Points on holes 10-18
  back6Points     Int?     // Points on holes 13-18
  back3Points     Int?     // Points on holes 16-18
  lastHolePoints  Int?     // Points on hole 18 only

  // Competition results
  position        Int?     // Final leaderboard position (1, 2, 3...)
  isTied          Boolean  @default(false) // True if sharing position

  // Individual prizes (multiple can be true)
  isWinner        Boolean  @default(false) // 1st place overall
  isRunnerUp      Boolean  @default(false) // 2nd place overall
  isThird         Boolean  @default(false) // 3rd place overall
  isBestGuest     Boolean  @default(false) // Best guest score
  isLongestDrive  Boolean  @default(false) // Longest drive winner
  isNearestPin    Boolean  @default(false) // Nearest the pin winner

  // Player info on the day
  playingHandicap Float?   // Handicap used for the round (pre-filled, editable)

  // Metadata
  didNotPlay      Boolean  @default(false) // Booked but didn't play (DNS)
  recordedBy      String   // Admin user ID who recorded
  notes           String?  // Any notes about the round
  createdAt       DateTime @default(now())
  updatedAt       DateTime @updatedAt

  // Relations
  player          User?    @relation("PlayerScores", fields: [playerId], references: [id], onDelete: SetNull)
  recorder        User     @relation("RecordedScores", fields: [recordedBy], references: [id])

  // Note: Prisma doesn't support partial unique indexes natively.
  // Use raw SQL migration for proper constraints (see below).
  @@index([outingId]) // Fast leaderboard queries
  @@index([outingId, playerId])
  @@index([outingId, guestName])
  @@map("scores")
}

// ⚠️ IMPORTANT: Unique Constraint Implementation
// Prisma's @@unique doesn't handle nullable fields well (NULL != NULL in SQL).
// Add these partial indexes via raw SQL in the migration file:

/*
-- Migration: Add partial unique indexes for scores
-- File: prisma/migrations/[timestamp]_add_scores/migration.sql

-- One score per member per outing (only where playerId is not null)
CREATE UNIQUE INDEX scores_outing_member_unique
  ON scores(outing_id, player_id)
  WHERE player_id IS NOT NULL;

-- One score per guest name per outing (only where guest_name is not null)
CREATE UNIQUE INDEX scores_outing_guest_unique
  ON scores(outing_id, guest_name)
  WHERE guest_name IS NOT NULL;
*/
```

### Update Existing Models

```prisma
// Add to User model
model User {
  // ... existing fields ...

  playerScores    Score[]  @relation("PlayerScores")
  recordedScores  Score[]  @relation("RecordedScores")
}

// Add to Booking model
model Booking {
  // ... existing fields ...

  scores          Score[]
}

// Add to Outing model
model Outing {
  // ... existing fields ...

  // Scores tracking
  scores                   Score[]
  guestsEligibleForPodium  Boolean   @default(false)  // Can guests win 1st/2nd/3rd?
  scoresStatus             String?   @default("no_scores") // 'no_scores' | 'partial' | 'complete' | 'finalized'
  scoresFinalized          DateTime? // When prizes were locked in
}
```

### Scores Status Auto-Update Logic

The `scoresStatus` field is **computed on save** (not stored separately) to ensure consistency:

```typescript
type ScoresStatus = 'no_scores' | 'partial' | 'complete' | 'finalized'

// Called after any score save/update operation
async function updateScoresStatus(outingId: string): Promise<ScoresStatus> {
  const outing = await prisma.outing.findUnique({
    where: { id: outingId },
    include: {
      scores: true,
      bookings: {
        include: { _count: true }  // Get guest count per booking
      }
    }
  })

  if (!outing) throw new Error('Outing not found')

  // If already finalized, don't change
  if (outing.scoresFinalized) return 'finalized'

  // Count total expected players (members + guests from bookings)
  const totalPlayers = outing.bookings.reduce((sum, booking) => {
    return sum + 1 + (booking.numberOfGuests || 0)  // 1 member + guests
  }, 0)

  // Count scores entered (has totalPoints OR marked as didNotPlay)
  const scoresEntered = outing.scores.filter(
    s => s.totalPoints != null || s.didNotPlay
  ).length

  // Determine status
  let status: ScoresStatus
  if (scoresEntered === 0) {
    status = 'no_scores'
  } else if (scoresEntered < totalPlayers) {
    status = 'partial'
  } else {
    status = 'complete'
  }

  // Update outing with new status
  await prisma.outing.update({
    where: { id: outingId },
    data: { scoresStatus: status }
  })

  return status
}

// Trigger on:
// - POST /api/admin/outings/[id]/scores (bulk save)
// - DELETE /api/admin/scores/[id] (delete single score)
// - DELETE /api/admin/outings/[id]/scores (clear all)
```

**Status Transition Rules:**
| Current | Condition | New Status |
|---------|-----------|------------|
| `no_scores` | First score entered | `partial` |
| `partial` | All players have scores | `complete` |
| `complete` | Score deleted | `partial` |
| `complete` | Admin finalizes | `finalized` |
| `finalized` | Admin unlocks | `complete` |

### Score States

| State | totalPoints | didNotPlay | Meaning |
|-------|-------------|------------|---------|
| Not entered | `null` | `false` | Score not yet recorded |
| Did not play | `null` | `true` | Player was booked but DNS |
| Scored zero | `0` | `false` | Actual score of 0 points |
| Normal score | `36` | `false` | Normal recorded score |

### Score Validation Rules

```typescript
// Validation bounds
const SCORE_VALIDATION = {
  totalPoints:    { min: 0, max: 50 },   // Stableford: 0-50 typical
  back9Points:    { min: 0, max: 27 },   // Max ~3 pts/hole × 9 holes
  back6Points:    { min: 0, max: 18 },   // Max ~3 pts/hole × 6 holes
  back3Points:    { min: 0, max: 9 },    // Max ~3 pts/hole × 3 holes
  lastHolePoints: { min: 0, max: 5 },    // Single hole (0-5 in Stableford)
}

// Countback subset validation (must be logically consistent)
// Each subset must be ≤ the previous larger subset
function validateCountback(score: Score): string[] {
  const errors: string[] = []

  if (score.back9Points != null && score.totalPoints != null) {
    if (score.back9Points > score.totalPoints) {
      errors.push('Back 9 points cannot exceed total points')
    }
  }

  if (score.back6Points != null && score.back9Points != null) {
    if (score.back6Points > score.back9Points) {
      errors.push('Back 6 points cannot exceed Back 9 points')
    }
  }

  if (score.back3Points != null && score.back6Points != null) {
    if (score.back3Points > score.back6Points) {
      errors.push('Back 3 points cannot exceed Back 6 points')
    }
  }

  if (score.lastHolePoints != null && score.back3Points != null) {
    if (score.lastHolePoints > score.back3Points) {
      errors.push('Last hole points cannot exceed Back 3 points')
    }
  }

  return errors
}
```

### Handicap Handling

1. **Pre-fill**: When loading score entry, pre-fill `playingHandicap` from `User.handicap`
2. **Editable**: Admin can override if player's handicap was different on the day
3. **Stored**: The value stored is the actual playing handicap used (not a reference)
4. **Guests**: Handicap entered manually (no pre-fill available)

### Guest Eligibility Decision

**Decision: Option B - Guests get Best Guest only, members get podium positions**

- If a guest scores highest, they receive "Best Guest" prize
- 1st/2nd/3rd place goes to the top-scoring members
- This is configurable per outing via `guestsEligibleForPodium` field
- Default: `false` (standard society behavior)

```typescript
// When calculating podium positions:
const eligibleForPodium = scores.filter(s =>
  outing.guestsEligibleForPodium ? true : !s.isGuest
)
```

---

## Phase 2: Admin Score Entry UI

### Profile Photo Integration

Use the existing `ProfileAvatar` component (`/components/profile-avatar.tsx`) to display member photos in score entry and leaderboard views:

```typescript
import ProfileAvatar from '@/components/profile-avatar'

// In player rows (score entry grid)
<ProfileAvatar
  user={{ name: player.name, profileImageUrl: player.profileImageUrl }}
  size="sm"  // 24px - compact for grid view
/>

// In leaderboard podium
<ProfileAvatar
  user={{ name: winner.name, profileImageUrl: winner.profileImageUrl }}
  size="lg"  // 64px - prominent for podium display
  className="ring-4 ring-yellow-400"  // Gold ring for 1st place
/>
```

**Profile Photo Display Points:**
| Location | Size | Notes |
|----------|------|-------|
| Score entry grid (desktop) | `sm` (24px) | Next to player name in each row |
| Score entry card (mobile) | `md` (40px) | Prominent in card header |
| Leaderboard table | `sm` (24px) | Left of player name |
| Podium winners (1st/2nd/3rd) | `lg` (64px) | With medal ring colors |
| My Score History (member) | `sm` (24px) | Avatar in header |

### Spreadsheet-Style Entry (Recommended)

A single-page grid view optimised for rapid Stableford score entry:

```
┌─────────────────────────────────────────────────────────────────────────────────┐
│  📊 Record Scores - Spring Outing at Dundonald Links                           │
│  Date: 10/04/2026  |  Players: 24                      [Save All] [Leaderboard]│
├─────────────────────────────────────────────────────────────────────────────────┤
│                                                                                 │
│  ┌────────┬──────────────────┬────────┬────────┬────────┬────────┬────────┬───────────┐ │
│  │ Photo  │ Player           │ Points │ Back 9 │ Back 6 │ Back 3 │ Last   │ DNS       │ │
│  ├────────┼──────────────────┼────────┼────────┼────────┼────────┼────────┼───────────┤ │
│  │ [👤]   │ Seamus O'Sullivan│ [ 36 ] │ [ 18 ] │ [ 12 ] │ [  6 ] │ [  2 ] │ [ ]       │ │
│  │        │ ├─ Guest: John   │ [ 32 ] │ [ 16 ] │ [ 10 ] │ [  5 ] │ [  2 ] │ [ ]       │ │
│  │ [👤]   │ Patrick Murphy   │ [ 36 ] │ [ 19 ] │ [ 13 ] │ [  7 ] │ [  3 ] │ [ ]       │ │
│  │ [👤]   │ David Burke      │ [ 38 ] │ [ 20 ] │ [ 14 ] │ [  8 ] │ [  4 ] │ [ ]       │ │
│  │ [👤]   │ Michael Kelly    │ [    ] │ [    ] │ [    ] │ [    ] │ [    ] │ [✓] DNS   │ │
│  └────────┴──────────────────┴────────┴────────┴────────┴────────┴────────┴───────────┘ │
│                                                                                 │
│  📷 Profile photos from ProfileAvatar component (initials fallback for guests) │
│  💡 Tip: Only enter countback scores for players in contention for prizes      │
│                                                                                 │
│  [Tab = next field]  [Enter = next row]                    Auto-saving... ✓    │
└─────────────────────────────────────────────────────────────────────────────────┘
```

**Key Features:**
- **Points column is primary** - just enter total Stableford points
- **Countback columns optional** - only fill in when ties need resolving
- **DNS checkbox** - "Did Not Start" for no-shows
- **Tab navigation** - rapid entry through all fields
- **Auto-save** - saves on blur with visual tick feedback
- **Mobile-optimised** - large touch targets, numeric keyboard

### Mobile View (Card-Based)

On mobile, show one player at a time with swipe navigation:

```
┌─────────────────────────────────────────────┐
│ ← 3 of 24 →                                │
├─────────────────────────────────────────────┤
│                                             │
│     ┌─────────┐                             │
│     │  [👤]   │  ← ProfileAvatar (md: 40px) │
│     │ Photo   │                             │
│     └─────────┘                             │
│                                             │
│ 🏌️ Patrick Murphy                          │
│    Handicap: 14.2                           │
│                                             │
│ Total Points                                │
│ ┌─────────────────────────────────────────┐ │
│ │                 36                      │ │
│ └─────────────────────────────────────────┘ │
│                                             │
│ Countback (if tied)                         │
│ ┌─────────┬─────────┬─────────┬─────────┐  │
│ │ Back 9  │ Back 6  │ Back 3  │ Last    │  │
│ │   19    │   13    │    7    │    3    │  │
│ └─────────┴─────────┴─────────┴─────────┘  │
│                                             │
│ [ ] Did not play                            │
│                                             │
│         [← Previous]  [Next →]              │
└─────────────────────────────────────────────┘
```

**Mobile Implementation:**
```typescript
<div className="flex flex-col items-center p-4">
  <ProfileAvatar
    user={{ name: player.name, profileImageUrl: player.profileImageUrl }}
    size="md"
    className="mb-2"
  />
  <h2 className="text-lg font-semibold">{player.name}</h2>
  <p className="text-sm text-gray-500">Handicap: {player.handicap}</p>
</div>
```

---

## Phase 3: Leaderboard & Results

### Admin View: Results with Auto-Calculated Positions

The system automatically calculates positions using countback when ties occur:

```
┌─────────────────────────────────────────────────────────────────────────────────┐
│  🏆 Leaderboard - Spring Outing at Dundonald Links                             │
│  Date: 10/04/2026  |  24 players  |  Positions auto-calculated                 │
├─────────────────────────────────────────────────────────────────────────────────┤
│                                                                                 │
│  ┌────┬───────┬───────────────────────────────┬────────┬──────────────────────┬────────┐ │
│  │ #  │ Photo │ Player                        │ Points │ Countback            │ Prize  │ │
│  ├────┼───────┼───────────────────────────────┼────────┼──────────────────────┼────────┤ │
│  │ 1  │ [👤]  │ David Burke                   │ 38     │ 20 / 14 / 8 / 4      │ 🥇 1st │ │
│  │ 2  │ [👤]  │ Patrick Murphy                │ 36     │ 19 / 13 / 7 / 3      │ 🥈 2nd │ │
│  │ 3  │ [👤]  │ Seamus O'Sullivan             │ 36     │ 18 / 12 / 6 / 2      │ 🥉 3rd │ │
│  │ 4  │ [JS]  │ 👤 John Smith (Guest)         │ 32     │ 16 / 10 / 5 / 2      │ ⭐ BG  │ │
│  │ T5 │ [👤]  │ Mary Smith                    │ 30     │ -  / -  / - / -      │        │ │
│  │ T5 │ [SJ]  │ 👤 Sarah Jones (Guest)        │ 30     │ -  / -  / - / -      │        │ │
│  │ 7  │ [👤]  │ Michael Kelly                 │ 28     │ -  / -  / - / -      │ 🚗 LD  │ │
│  │ 8  │ [TB]  │ 👤 Tom Brown (Guest)          │ 26     │ -  / -  / - / -      │ 🎯 NP  │ │
│  │ -  │ [👤]  │ James Wilson                  │ DNS    │ -                    │ -      │ │
│  └────┴───────┴───────────────────────────────┴────────┴──────────────────────┴────────┘ │
│                                                                                 │
│  📷 [👤] = Member photo, [XX] = Guest initials (no photo upload for guests)    │
│  Legend: 👤 = Guest  |  BG = Best Guest  |  LD = Longest Drive  |  NP = Nearest Pin
│                                                                                 │
│  Note: Patrick (36 pts) beats Seamus (36 pts) on Back 9 countback (19 vs 18)   │
│                                                                                 │
│  🏆 Prizes                                                                      │
│  ┌────────────────────────────────────────────────────────────────────────────┐ │
│  │ 1st Place:      David Burke (38 pts)           [Auto-assigned]            │ │
│  │ 2nd Place:      Patrick Murphy (36 pts)        [Auto-assigned]            │ │
│  │ 3rd Place:      Seamus O'Sullivan (36 pts)     [Auto-assigned]            │ │
│  │ Best Guest:     [John Smith ▼]        (auto-selected: highest guest)      │ │
│  │ Longest Drive:  [Select player   ▼]                                       │ │
│  │ Nearest Pin:    [Select player   ▼]                                       │ │
│  └────────────────────────────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────────────────────────┘
```

**Leaderboard Features:**
- **Profile photos** - ProfileAvatar component next to each player name
- **Auto-sort** by points, then countback
- **Auto-assign** 1st/2nd/3rd based on leaderboard position
- **Best Guest** - dropdown filtered to guests only, **auto-selects highest scoring guest** (admin can override)
- **Longest Drive / Nearest Pin** - dropdown of all players
- **T prefix** for tied positions (T5 = tied 5th)
- **Countback display** shows which tiebreaker decided
- **DNS players** shown at bottom, greyed out

**Leaderboard Row Implementation:**
```typescript
// Leaderboard row with profile photo
<tr className={position <= 3 ? 'bg-yellow-50' : ''}>
  <td>{isTied ? `T${position}` : position}</td>
  <td>
    <ProfileAvatar
      user={{ name: player.name, profileImageUrl: player.profileImageUrl }}
      size="sm"
    />
  </td>
  <td className="font-semibold">{player.name}</td>
  <td>{score.totalPoints}</td>
  <td className="text-gray-500 text-sm">
    {score.back9Points} / {score.back6Points} / {score.back3Points} / {score.lastHolePoints}
  </td>
  <td>{getPrizeBadge(score)}</td>
</tr>
```

**Podium Winner Display (Top 3):**
```typescript
// Featured podium display with large profile photos
<div className="flex justify-center gap-8 mb-8">
  {/* 2nd Place */}
  <div className="text-center">
    <ProfileAvatar
      user={secondPlace}
      size="lg"
      className="ring-4 ring-gray-300 mx-auto"  // Silver ring
    />
    <p className="font-semibold mt-2">{secondPlace.name}</p>
    <p className="text-2xl">🥈</p>
  </div>

  {/* 1st Place - Elevated */}
  <div className="text-center -mt-4">
    <ProfileAvatar
      user={firstPlace}
      size="lg"
      className="ring-4 ring-yellow-400 mx-auto w-20 h-20"  // Gold ring, larger
    />
    <p className="font-bold mt-2">{firstPlace.name}</p>
    <p className="text-3xl">🥇</p>
  </div>

  {/* 3rd Place */}
  <div className="text-center">
    <ProfileAvatar
      user={thirdPlace}
      size="lg"
      className="ring-4 ring-amber-600 mx-auto"  // Bronze ring
    />
    <p className="font-semibold mt-2">{thirdPlace.name}</p>
    <p className="text-2xl">🥉</p>
  </div>
</div>
```

### Future: Member View

Members see their own score history:

```
┌─────────────────────────────────────────────────────────────────────┐
│  📈 My Score History                                               │
├─────────────────────────────────────────────────────────────────────┤
│                                                                     │
│  Average: 34.2 pts  |  Best: 38 pts  |  Events: 8  |  Wins: 1      │
│                                                                     │
│  ┌─────────────────────┬────────┬────────┬────────────────────────┐ │
│  │ Event               │ Date   │ Points │ Position               │ │
│  ├─────────────────────┼────────┼────────┼────────────────────────┤ │
│  │ Spring Outing       │ Apr 26 │ 38     │ 🥇 1st                 │ │
│  │ Summer Championship │ Jul 26 │ 34     │ 5th                    │ │
│  │ Winter Outing       │ Dec 25 │ 32     │ 8th                    │ │
│  │ Autumn Classic      │ Oct 25 │ 36     │ 🥈 2nd (countback)     │ │
│  └─────────────────────┴────────┴────────┴────────────────────────┘ │
└─────────────────────────────────────────────────────────────────────┘
```

---

## Phase 4: Implementation Steps

### Step 1: Database (Migration)
1. Add `Score` model to Prisma schema
2. Add relations to User and Booking models
3. Create and run migration

### Step 2: API Endpoints

```
POST   /api/admin/outings/[id]/scores      - Bulk save/update scores
GET    /api/admin/outings/[id]/scores      - Get all scores for outing
GET    /api/admin/outings/[id]/leaderboard - Get sorted leaderboard with positions
DELETE /api/admin/outings/[id]/scores      - Clear ALL scores for outing
DELETE /api/admin/scores/[id]              - Delete single score

GET    /api/scores/my-history              - Member's own scores (future)
```

**API Types:**

```typescript
// POST /api/admin/outings/[id]/scores - Request
interface BulkScoreRequest {
  scores: {
    id?: string              // If updating existing score
    playerId?: string        // Member user ID
    guestName?: string       // Guest name (if not member)
    isGuest: boolean
    totalPoints: number | null
    back9Points?: number | null
    back6Points?: number | null
    back3Points?: number | null
    lastHolePoints?: number | null
    didNotPlay?: boolean
    playingHandicap?: number | null
    notes?: string
  }[]
}

// POST /api/admin/outings/[id]/scores - Response
interface BulkScoreResponse {
  success: boolean
  saved: number
  updated: number
  errors: { index: number; message: string }[]
  warnings: { index: number; message: string }[]  // e.g., incomplete countback
}

// GET /api/admin/outings/[id]/leaderboard - Response
interface LeaderboardResponse {
  outing: {
    id: string
    name: string
    date: string
    venue: string
    guestsEligibleForPodium: boolean
    scoresStatus: 'no_scores' | 'partial' | 'complete' | 'finalized'
  }
  leaderboard: {
    position: number
    displayPosition: string  // "1st", "T5th", etc.
    isTied: boolean
    playerName: string
    isGuest: boolean
    totalPoints: number | null
    countback: string | null  // "20 / 14 / 8 / 4" or null
    prizes: string[]         // ["🥇 1st", "🚗 LD"]
    didNotPlay: boolean
  }[]
  countbackWarnings: {
    position: number
    players: string[]
    message: string          // "Countback needed to resolve tie"
  }[]
  stats: {
    totalPlayers: number
    scoresEntered: number
    didNotPlay: number
  }
}
```

### Step 3: Admin UI - Tab-Based Approach

Scores functionality is integrated into the existing admin booking management page (`/admin/bookings/[outingId]`) as a new tab, keeping all outing management in one place.

**Page Structure:**
```
/admin/bookings/[outingId]
├── Bookings Tab (existing - default view)
├── Scores Tab (new - record/view scores)
└── Menu button/modal (existing)
```

**Why tabs instead of separate pages:**
1. **Consistency** - Follows existing pattern of managing outing aspects in one location
2. **Context** - Bookings and scores are directly related (same players)
3. **Workflow** - Admin can easily switch between viewing bookings and recording scores
4. **Data efficiency** - Outing data already loaded, reduces API calls

### Tab Layout

**Desktop Layout:**

```
┌──────────────────────────────────────────────────────────────────────────────────┐
│  Spring Outing at Dundonald Links                                                │
│  📅 10/04/2026  |  🏌️ 24 booked  |  ⛳ Golf Outing                               │
├──────────────────────────────────────────────────────────────────────────────────┤
│                                                                                  │
│  ┌─────────────┐ ┌─────────────┐                    [📋 Edit Menu] [✏️ Edit]    │
│  │  Bookings   │ │   Scores    │   ← Tab navigation                             │
│  └─────────────┘ └─────────────┘                                                │
│        ↑              ↑                                                         │
│    (default)    (shows after event date for golf outings only)                  │
│                                                                                  │
│  ┌──────────────────────────────────────────────────────────────────────────┐   │
│  │  Tab Content Area                                                        │   │
│  │  - Bookings: Booking cards (existing)                                    │   │
│  │  - Scores: Score entry grid + leaderboard                                │   │
│  └──────────────────────────────────────────────────────────────────────────┘   │
└──────────────────────────────────────────────────────────────────────────────────┘
```

**Mobile Layout:**

```
┌─────────────────────────────────────────────┐
│ ← Spring Outing                             │
├─────────────────────────────────────────────┤
│                                             │
│  📅 10/04/2026  |  ⛳ Golf                  │
│  🏌️ 24 booked                               │
│                                             │
│  ┌───────────────┬───────────────┐          │
│  │   Bookings    │    Scores     │  ← Tabs  │
│  └───────────────┴───────────────┘          │
│                                             │
│  ┌─────────────────────────────────────────┐│
│  │  Tab Content                            ││
│  └─────────────────────────────────────────┘│
│                                             │
└─────────────────────────────────────────────┘
```

### Scores Tab Visibility

| Event Type | Event State | Scores Tab |
|------------|-------------|------------|
| Golf Outing | Before event date | Hidden |
| Golf Outing | Event date (today) | Visible |
| Golf Outing | Past event | Visible (admin records after returning from course) |
| AGM | Any | Hidden (no scores for AGMs) |
| Christmas Dinner | Any | Hidden (no scores) |

**Tab conditional logic:**
```typescript
// Only show Scores tab for golf outings on/after the event date
// Admin typically records scores after returning home from the course
const showScoresTab =
  outing.eventType === 'golf_outing' &&
  (isToday(outing.date) || isPast(outing.date))
```

**Note:** There's no time limit on recording scores. The admin can record or update scores at any point after the event date - whether that's the same evening, the next day, or weeks later.

### Scores Tab Content

The Scores tab contains two sections that can be toggled:

```
┌─────────────────────────────────────────────────────────────────────────────────┐
│  Scores Tab                                                                      │
├─────────────────────────────────────────────────────────────────────────────────┤
│                                                                                  │
│  ┌──────────────────┐ ┌──────────────────┐                                      │
│  │  📊 Entry Grid   │ │  🏆 Leaderboard  │   ← Sub-navigation                   │
│  └──────────────────┘ └──────────────────┘                                      │
│                                                                                  │
│  Entry Grid View:                                                               │
│  - Spreadsheet-style score entry (desktop)                                      │
│  - Card-based swipe entry (mobile)                                              │
│  - Auto-save on blur                                                            │
│                                                                                  │
│  Leaderboard View:                                                              │
│  - Sorted results with positions                                                │
│  - Prize assignment dropdowns                                                   │
│                                                                                  │
└─────────────────────────────────────────────────────────────────────────────────┘
```

### Step 4: Position Calculation Logic
```typescript
function calculatePositions(scores: Score[]): ScoreWithPosition[] {
  // Sort by totalPoints DESC, then countback fields
  const sorted = scores
    .filter(s => !s.didNotPlay && s.totalPoints != null)
    .sort((a, b) => {
      if (b.totalPoints !== a.totalPoints) return b.totalPoints! - a.totalPoints!
      if (b.back9Points !== a.back9Points) return (b.back9Points || 0) - (a.back9Points || 0)
      if (b.back6Points !== a.back6Points) return (b.back6Points || 0) - (a.back6Points || 0)
      if (b.back3Points !== a.back3Points) return (b.back3Points || 0) - (a.back3Points || 0)
      return (b.lastHolePoints || 0) - (a.lastHolePoints || 0)
    })

  // Assign positions with tie detection
  let position = 1
  return sorted.map((score, index) => {
    const prev = sorted[index - 1]
    const isTied = prev && isSameScore(score, prev)

    if (!isTied && index > 0) {
      position = index + 1
    }

    return { ...score, position, isTied }
  })
}

// Position formatting utility
function formatPosition(position: number, isTied: boolean): string {
  const suffix = getOrdinalSuffix(position)
  return isTied ? `T${position}${suffix}` : `${position}${suffix}`
}

function getOrdinalSuffix(n: number): string {
  const s = ['th', 'st', 'nd', 'rd']
  const v = n % 100
  return s[(v - 20) % 10] || s[v] || s[0]
}

// Examples:
// formatPosition(1, false) → "1st"
// formatPosition(5, true)  → "T5th"
// formatPosition(2, false) → "2nd"
// formatPosition(3, true)  → "T3rd"
```

### Incomplete Countback Warning Behavior

When players are tied and countback data is incomplete/missing:

```typescript
interface CountbackWarning {
  position: number
  tiedPlayers: string[]
  missingFields: ('back9' | 'back6' | 'back3' | 'lastHole')[]
  message: string
}

function detectCountbackWarnings(scores: ScoreWithPosition[]): CountbackWarning[] {
  const warnings: CountbackWarning[] = []
  const tiedGroups = groupBy(scores, s => s.position)

  for (const [position, group] of Object.entries(tiedGroups)) {
    if (group.length <= 1) continue  // Not a tie

    // Check if any player in tie is missing countback data
    const missingFields: ('back9' | 'back6' | 'back3' | 'lastHole')[] = []
    const hasIncomplete = group.some(s => {
      if (s.back9Points == null) missingFields.push('back9')
      if (s.back6Points == null) missingFields.push('back6')
      if (s.back3Points == null) missingFields.push('back3')
      if (s.lastHolePoints == null) missingFields.push('lastHole')
      return s.back9Points == null || s.back6Points == null ||
             s.back3Points == null || s.lastHolePoints == null
    })

    if (hasIncomplete) {
      warnings.push({
        position: parseInt(position),
        tiedPlayers: group.map(s => s.playerName),
        missingFields: [...new Set(missingFields)],
        message: `Tie at position ${position} cannot be resolved - countback data missing`
      })
    }
  }

  return warnings
}
```

**UI Behavior for Warnings:**
- Show amber ⚠️ indicator next to tied positions
- Admin tooltip: "Enter countback scores to resolve tie"
- Leaderboard shows "T" prefix until resolved
- Finalize button disabled if prize positions (1st, 2nd, 3rd) have unresolved ties

### Tie Resolution UI (When Countback Complete but Still Tied)

When players have identical countback scores (extremely rare), admin must manually resolve:

```
┌─────────────────────────────────────────────────────────────────┐
│  ⚠️ Unresolved Tie for 2nd Place                               │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  Patrick Murphy and Seamus O'Sullivan are tied at 36 points    │
│  with identical countback scores (18 / 12 / 6 / 2).            │
│                                                                 │
│  How would you like to resolve this?                            │
│                                                                 │
│  ( ) Share 2nd place (both get "T2nd")                         │
│  ( ) Award 2nd to Patrick Murphy                                │
│  ( ) Award 2nd to Seamus O'Sullivan                             │
│                                                                 │
│  Resolution note (optional):                                    │
│  ┌─────────────────────────────────────────────────────────────┐│
│  │ Decided by scorecard playoff / coin toss                    ││
│  └─────────────────────────────────────────────────────────────┘│
│                                                                 │
│  [Cancel]                              [Apply Decision]         │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

**Mobile Version (Bottom Sheet):**

```
┌─────────────────────────────────────────────┐
│ ⚠️ Resolve Tie                        ✕    │
├─────────────────────────────────────────────┤
│                                             │
│ 2nd Place Tie                               │
│ Both scored 36 pts (18/12/6/2)              │
│                                             │
│ ┌─────────────────────────────────────────┐ │
│ │ ○ Share position (T2nd)                │ │
│ └─────────────────────────────────────────┘ │
│ ┌─────────────────────────────────────────┐ │
│ │ ○ Patrick Murphy wins                  │ │
│ └─────────────────────────────────────────┘ │
│ ┌─────────────────────────────────────────┐ │
│ │ ○ Seamus O'Sullivan wins               │ │
│ └─────────────────────────────────────────┘ │
│                                             │
│ ┌─────────────────────────────────────────┐ │
│ │       Apply Decision                   │ │
│ └─────────────────────────────────────────┘ │
│                                             │
│ ▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓ │
└─────────────────────────────────────────────┘
```

### Finalize Scores Flow

**What finalization does:**
1. Locks all scores and prizes (prevents accidental edits)
2. Sets `scoresFinalized` timestamp
3. Changes status to `finalized`
4. Enables historical reporting

**Finalization Process:**

```
┌─────────────────────────────────────────────────────────────────┐
│  🏆 Leaderboard - Spring Outing                                 │
│  Status: Complete ✓                                             │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │ ✅ Ready to Finalize                                     │  │
│  │                                                          │  │
│  │ • All 24 players have scores                             │  │
│  │ • No unresolved ties in prize positions                  │  │
│  │ • Best Guest: John Smith (32 pts)                        │  │
│  │ • Longest Drive: Michael Kelly                           │  │
│  │ • Nearest Pin: Tom Brown                                 │  │
│  │                                                          │  │
│  │ ┌────────────────────────────────────────────────────┐   │  │
│  │ │         🔒 Finalize Results                        │   │  │
│  │ └────────────────────────────────────────────────────┘   │  │
│  └──────────────────────────────────────────────────────────┘  │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

**Finalize Confirmation Modal:**

```
┌─────────────────────────────────────────────────────────────────┐
│  🔒 Finalize Results                                       ✕   │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  Lock results for Spring Outing at Dundonald Links?            │
│                                                                 │
│  This will:                                                     │
│  • Lock all scores and prizes                                   │
│  • Prevent further edits                                        │
│  • Record finalization timestamp                                │
│                                                                 │
│  ⚠️ This action can only be undone by an admin unlock.         │
│                                                                 │
│  ┌─────────────────────────────────────────────────────────────┐│
│  │ Admin password: ••••••••                                    ││
│  └─────────────────────────────────────────────────────────────┘│
│                                                                 │
│  [Cancel]                           [🔒 Finalize Results]      │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

**After Finalization:**

```
┌─────────────────────────────────────────────────────────────────┐
│  🏆 Leaderboard - Spring Outing                                 │
│  🔒 Finalized on 12 Apr 2026 at 18:30 BST                       │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  ... leaderboard (read-only) ...                                │
│                                                                 │
│  [🔓 Unlock]                                                   │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

**Finalization Validation Rules:**
```typescript
interface FinalizationCheck {
  canFinalize: boolean
  blockers: string[]
  warnings: string[]
}

function checkCanFinalize(outing: Outing, scores: Score[]): FinalizationCheck {
  const blockers: string[] = []
  const warnings: string[] = []

  // Check all players have scores
  const totalPlayers = getTotalPlayersForOuting(outing)
  const scoresEntered = scores.filter(s => s.totalPoints != null || s.didNotPlay).length
  if (scoresEntered < totalPlayers) {
    blockers.push(`${totalPlayers - scoresEntered} players missing scores`)
  }

  // Check no unresolved ties in prize positions (1-3)
  const podiumTies = detectUnresolvedPrizePositionTies(scores)
  if (podiumTies.length > 0) {
    blockers.push(`Unresolved tie at position ${podiumTies[0].position}`)
  }

  // Check Best Guest assigned (if guests played)
  const guests = scores.filter(s => s.isGuest && !s.didNotPlay)
  if (guests.length > 0 && !scores.some(s => s.isBestGuest)) {
    warnings.push('Best Guest not assigned')
  }

  return {
    canFinalize: blockers.length === 0,
    blockers,
    warnings
  }
}
```

**Unlock Flow (Rare - requires confirmation):**
```
┌─────────────────────────────────────────────────────────────────┐
│  🔓 Unlock Results                                         ✕   │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  ⚠️ Are you sure you want to unlock these results?             │
│                                                                 │
│  This will allow editing of scores and prizes.                  │
│  The finalization timestamp will be cleared.                    │
│                                                                 │
│  Reason for unlock:                                             │
│  ┌─────────────────────────────────────────────────────────────┐│
│  │ Scorecard error found - Patrick's score was 37 not 36      ││
│  └─────────────────────────────────────────────────────────────┘│
│                                                                 │
│  [Cancel]                                [🔓 Unlock Results]   │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

## Data Entry UX Priorities

### Speed is Key
- **Tab navigation** between inputs
- **Auto-calculate** net scores and points
- **Pre-fill handicaps** from booking data
- **Auto-save** with debounce (no submit button needed)

### Mobile Optimised
- Large input fields (48px+ touch targets)
- Numeric keyboard for score entry (`inputMode="numeric"`)
- Swipe between players
- Offline capability (save locally, sync later)

---

## Mobile Loading & Error States

### Score Entry Loading (Mobile)

```
┌─────────────────────────────────────────────┐
│ ← Record Scores                             │
├─────────────────────────────────────────────┤
│                                             │
│  ░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░  │  ← Skeleton
│  Loading players...                         │
│                                             │
│  ┌─────────────────────────────────────────┐│
│  │  ▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓                  ││  ← Name skeleton
│  │  ░░░░░░░░░░░░░░░░                       ││  ← Points skeleton
│  └─────────────────────────────────────────┘│
│  ┌─────────────────────────────────────────┐│
│  │  ▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓                  ││
│  │  ░░░░░░░░░░░░░░░░                       ││
│  └─────────────────────────────────────────┘│
│  ┌─────────────────────────────────────────┐│
│  │  ▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓                  ││
│  │  ░░░░░░░░░░░░░░░░                       ││
│  └─────────────────────────────────────────┘│
│                                             │
└─────────────────────────────────────────────┘
```

### Leaderboard Loading (Mobile)

```
┌─────────────────────────────────────────────┐
│ ← Leaderboard                               │
├─────────────────────────────────────────────┤
│                                             │
│  🏆 Spring Outing                           │
│  ░░░░░░░░░░░░░░░░░░░░ Loading results...   │
│                                             │
│  ┌─────────────────────────────────────────┐│
│  │ ░░  ▓▓▓▓▓▓▓▓▓▓▓▓▓▓      ░░░ pts       ││
│  └─────────────────────────────────────────┘│
│  ┌─────────────────────────────────────────┐│
│  │ ░░  ▓▓▓▓▓▓▓▓▓▓▓▓▓▓      ░░░ pts       ││
│  └─────────────────────────────────────────┘│
│  ┌─────────────────────────────────────────┐│
│  │ ░░  ▓▓▓▓▓▓▓▓▓▓▓▓▓▓      ░░░ pts       ││
│  └─────────────────────────────────────────┘│
│                                             │
└─────────────────────────────────────────────┘
```

### Error State: Failed to Load Scores

```
┌─────────────────────────────────────────────┐
│ ← Record Scores                             │
├─────────────────────────────────────────────┤
│                                             │
│         ┌───────────────────────────┐       │
│         │                           │       │
│         │     ⚠️ Error              │       │
│         │                           │       │
│         │  Failed to load players   │       │
│         │  for this outing.         │       │
│         │                           │       │
│         │  Check your connection    │       │
│         │  and try again.           │       │
│         │                           │       │
│         │  ┌─────────────────────┐  │       │
│         │  │      Retry          │  │       │
│         │  └─────────────────────┘  │       │
│         │                           │       │
│         └───────────────────────────┘       │
│                                             │
└─────────────────────────────────────────────┘
```

### Error State: Failed to Save Score

```
┌─────────────────────────────────────────────┐
│ ← 3 of 24 →                                │
├─────────────────────────────────────────────┤
│                                             │
│ 🏌️ Patrick Murphy                          │
│                                             │
│ Total Points                                │
│ ┌─────────────────────────────────────────┐ │
│ │                 36                      │ │
│ └─────────────────────────────────────────┘ │
│                                             │
│ ┌─────────────────────────────────────────┐ │
│ │ ⚠️ Failed to save                       │ │
│ │ Score will be saved when online         │ │
│ │                       [Retry Now]       │ │
│ └─────────────────────────────────────────┘ │
│                                             │
│         [← Previous]  [Next →]              │
└─────────────────────────────────────────────┘
```

### Empty State: No Players Found

```
┌─────────────────────────────────────────────┐
│ ← Record Scores                             │
├─────────────────────────────────────────────┤
│                                             │
│         ┌───────────────────────────┐       │
│         │                           │       │
│         │     📋 No Players         │       │
│         │                           │       │
│         │  No bookings found for    │       │
│         │  this outing.             │       │
│         │                           │       │
│         │  Players must book        │       │
│         │  before scores can be     │       │
│         │  recorded.                │       │
│         │                           │       │
│         │  ┌─────────────────────┐  │       │
│         │  │   View Bookings     │  │       │
│         │  └─────────────────────┘  │       │
│         │                           │       │
│         └───────────────────────────┘       │
│                                             │
└─────────────────────────────────────────────┘
```

### Saving Indicator (Toast)

```
┌─────────────────────────────────────────────┐
│                                             │
│  ┌─────────────────────────────────────────┐│
│  │ ✓ Score saved                           ││
│  └─────────────────────────────────────────┘│
│                                             │
│  (Appears briefly at top, auto-dismisses)   │
│                                             │
└─────────────────────────────────────────────┘
```

### Offline Queue Indicator

```
┌─────────────────────────────────────────────┐
│ ← Record Scores                      📶     │  ← Orange = offline
├─────────────────────────────────────────────┤
│ ┌─────────────────────────────────────────┐ │
│ │ ⚡ Offline Mode                         │ │
│ │ 3 scores queued for sync                │ │
│ └─────────────────────────────────────────┘ │
│                                             │
│  ... score entry cards ...                  │
│                                             │
└─────────────────────────────────────────────┘
```

### Error Prevention
- Validation: Gross score typically 60-150
- Warning for unusually high/low scores
- Confirmation before overwriting existing scores

### Audit Trail (Deferred to v2)

For v1, rely on:
- `recordedBy` field (who entered/last updated)
- `updatedAt` timestamp (when last changed)
- `scoresFinalized` timestamp (when locked)

**v2 Enhancement (if needed):**
```prisma
model ScoreAuditLog {
  id          String   @id @default(cuid())
  scoreId     String
  field       String   // 'totalPoints', 'position', etc.
  oldValue    String?
  newValue    String?
  changedBy   String   // Admin user ID
  changedAt   DateTime @default(now())
  reason      String?  // Optional explanation

  score       Score    @relation(fields: [scoreId], references: [id], onDelete: Cascade)
}
```

---

## Files to Create/Modify

### New Files
```
prisma/migrations/[timestamp]_add_scores/
  migration.sql                             - Schema changes + partial unique indexes
app/admin/outings/[id]/scores/page.tsx      - Score entry page
components/score-entry-grid.tsx             - Desktop spreadsheet view
components/score-entry-card.tsx             - Mobile card view
components/leaderboard-view.tsx             - Results display
components/tie-resolution-modal.tsx         - Manual tie resolution
components/finalize-scores-modal.tsx        - Finalization confirmation
app/api/admin/outings/[id]/scores/route.ts  - Bulk score CRUD
app/api/admin/outings/[id]/leaderboard/route.ts - Leaderboard data
app/api/admin/scores/[id]/route.ts          - Single score operations
lib/scores-utils.ts                         - Position calculation, validation
```

### Offline Support (Deferred to v2)

For v1, scores require online connectivity. v2 may add:

```
lib/scores-offline-queue.ts                 - IndexedDB queue operations
public/sw-scores.js                         - Service worker for background sync
```

**v2 Offline Queue Structure:**
```typescript
interface QueuedScore {
  id: string                    // Temporary local ID
  outingId: string
  playerId?: string
  guestName?: string
  totalPoints: number | null
  back9Points?: number | null
  back6Points?: number | null
  back3Points?: number | null
  lastHolePoints?: number | null
  queuedAt: Date
  syncStatus: 'pending' | 'syncing' | 'failed'
  retryCount: number
}

// Service worker sync event
self.addEventListener('sync', (event) => {
  if (event.tag === 'sync-scores') {
    event.waitUntil(syncPendingScores())
  }
})
```

### Modified Files
```
prisma/schema.prisma                        - Add Score model + Outing fields
components/admin-booking-page-client.tsx    - Add "Record Scores" button
components/outing-edit-modal.tsx            - Add guestsEligibleForPodium toggle
```

---

## Future Enhancements (Out of Scope for v1)

1. **Handicap Tracking** - Auto-update member handicaps based on scores
2. **Season Leaderboard** - Aggregate scores across all events
3. **Eclectic Competition** - Best score per hole across multiple rounds
4. **Match Play Scores** - Head-to-head match results
5. **Photo Gallery** - Link photos to events/winners
6. **Push Notifications** - Alert members when results are posted
7. **Live Scoring** - Real-time score entry during play

---

## Confirmed Requirements

- ✅ **Guests on Leaderboard**: Shown in main rankings with clear 👤 indicator
- ✅ **Nearest Pin**: One per outing
- ✅ **Entry Timing**: Later (from scorecards after the event)
- ✅ **Prizes**: 1st/2nd/3rd (auto), Best Guest, Longest Drive, Nearest Pin
- ✅ **Guest Eligibility**: Guests get Best Guest only; 1st/2nd/3rd goes to members (configurable via `guestsEligibleForPodium`)

---

## Architectural Considerations (Scores + Match Play)

When implementing both Scores Tracking and Match Play features, consider:

### Database Schema
- Both features add relations to the User model
- Keep migrations separate for independent deployability
- No table conflicts - completely separate data models

### Event Type Handling
- Scores Tracking applies to `eventType === 'golf_outing'` only
- Match Play is a separate competition system (not tied to outings)
- AGM and Christmas Dinner events don't use scoring

### Admin Dashboard Integration
- Scores: Access via Outing detail page ("Record Scores" button)
- Match Play: Separate dashboard card (purple theme)
- No navigation conflicts between features

### Implementation Order
**Recommended: Scores Tracking first**
- Simpler feature, faster to deliver
- Uses existing Outing/Booking models
- Match Play is standalone and can follow independently

### Shared Patterns
- Admin entry management patterns are similar
- Leaderboard and Bracket views are separate (different visualizations)

### Migration Strategy
```
1. 20251204_add_scores_table          (Scores Tracking)
2. 20251205_add_matchplay_tables      (Match Play - when ready)
```

---

## Estimated Effort

| Phase | Description | Complexity |
|-------|-------------|------------|
| 1 | Database schema | Low |
| 2 | Score entry UI | Medium-High |
| 3 | Leaderboard/Results | Medium |
| 4 | API endpoints | Medium |

**Total Estimate**: Medium-sized feature, can be built incrementally.

**Recommended MVP**: Phase 1 + basic score entry + simple leaderboard view.
