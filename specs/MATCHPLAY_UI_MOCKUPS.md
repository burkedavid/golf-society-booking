# Matchplay Competition System - UI Mockups

**Project**: Irish Golf Society Scotland Booking System
**Date**: 2025-01-04
**Purpose**: Visual mockups for navigation and competition viewing

---

## Table of Contents

1. [Member Navigation Mockups](#member-navigation-mockups)
2. [Admin Navigation Mockups](#admin-navigation-mockups)
3. [Competition List View](#competition-list-view)
4. [Bracket Visualization (Route to Final)](#bracket-visualization-route-to-final)
5. [Admin Deletion Warnings (4-Level System)](#admin-deletion-warnings-4-level-system)
6. [Mobile Views](#mobile-views)

---

## Member Navigation Mockups

### 1. Member Dashboard - "My Competitions" Card

```
┌─────────────────────────────────────────────────────────────────┐
│                     Irish Golf Society Scotland                  │
│                         Member Dashboard                         │
│                                                                  │
│  Welcome back, Seamus O'Connor                    [User Menu ▼] │
└─────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│  📊 Your Statistics                                              │
├─────────────────────────────────────────────────────────────────┤
│   Available     Bookings      Handicap                           │
│      0             1            31.8                             │
└─────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│  📅 2025 Society Events                                          │
│  Join us for golf, dinners, meetings...                          │
└─────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│  🏆 My Competitions                                    PURPLE    │
│  Active matchplay tournaments                                    │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  🏆 Spring Matchplay Championship 2025          [View Bracket] │
│  ├─ Status: In Progress                                         │
│  ├─ Your Next Match: vs John Murphy                            │
│  └─ Round: Quarter Finals                                       │
│                                                                  │
│  ─────────────────────────────────────────────────────────────  │
│                                                                  │
│  🏆 Summer Knockout Cup                             [Enter Now] │
│  ├─ Status: Open for Entries                                    │
│  ├─ Deadline: 15th June 2025                                    │
│  └─ 12 members entered so far                                   │
│                                                                  │
│  ─────────────────────────────────────────────────────────────  │
│                                                                  │
│                          [View All Competitions] ────────────→  │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│  👥 My Event Bookings                                     BLUE   │
│  Your booking history and upcoming society events                │
├─────────────────────────────────────────────────────────────────┤
│  Christmas Dinner 2025                           £55.00         │
│  05/12/2025 at 12:30                          [Manage Booking]  │
│  Payment Ref: OCON-XM-1205-042                                  │
└─────────────────────────────────────────────────────────────────┘
```

### 2. User Menu Dropdown with Competitions

```
┌────────────────────────────────┐
│  Welcome back, Seamus O'Connor │
│                                │
│  [👤 Profile]                  │  ← Only for members
│                                │
│  [🏆 Competitions]             │  ← NEW
│                                │
│  [🚪 Sign Out]                 │
│                                │
└────────────────────────────────┘
```

**Clicked State:**
```
User clicks [🏆 Competitions]
      ↓
Navigates to /member/competitions
```

### 3. Member Competitions Page (Full List)

```
┌─────────────────────────────────────────────────────────────────┐
│                     Irish Golf Society Scotland                  │
│                         My Competitions                          │
│                                                                  │
│  [← Back]  Competitions                            [User Menu ▼] │
└─────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│  Filter:  [Available to Enter]  [My Competitions]  [Completed]  │
└─────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│  🏆 Spring Matchplay Championship 2025                          │
│                                                         PURPLE   │
├─────────────────────────────────────────────────────────────────┤
│  📍 Various Courses | 📅 March 1 - May 31, 2025                │
│                                                                  │
│  Status: In Progress • 16 Members Entered • Round: Quarter Finals│
│                                                                  │
│  ✅ YOU ARE ENTERED                                             │
│  Your Next Match: vs John Murphy (Round: Quarter Finals)        │
│                                                                  │
│  [View Bracket & Report Results] ──────────────────────────→    │
└─────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│  🏆 Summer Knockout Cup                                         │
│                                                         PURPLE   │
├─────────────────────────────────────────────────────────────────┤
│  📍 Loch Lomond | 📅 June 1 - August 31, 2025                  │
│                                                                  │
│  Status: Open for Entries • Entry Deadline: June 15             │
│  12 members entered • Max: 32 members                           │
│                                                                  │
│  ⏳ 45 days left to enter                                       │
│                                                                  │
│  [Enter Competition] ──────────────────────────────────────→    │
└─────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│  🏆 Winter Championship 2024                                    │
│                                                          GRAY    │
├─────────────────────────────────────────────────────────────────┤
│  📍 Gleneagles | 📅 December 1 - 31, 2024                      │
│                                                                  │
│  Status: Completed • Winner: David Burke                        │
│  🏆 You finished: Semi Finals (3rd Place)                       │
│                                                                  │
│  [View Final Results] ──────────────────────────────────────→   │
└─────────────────────────────────────────────────────────────────┘
```

---

## Admin Navigation Mockups

### 1. Admin Dashboard - Competition Stats Card

```
┌─────────────────────────────────────────────────────────────────┐
│                     Irish Golf Society Scotland                  │
│                         Admin Dashboard                          │
│                                                                  │
│  Admin Panel                                      [User Menu ▼]  │
└─────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│  System Statistics                                               │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  ┌────────┐  ┌────────┐  ┌────────┐  ┌────────┐                │
│  │ 👥 42  │  │ 📅 5   │  │ 💷 3.2K│  │ 🏆 3   │  ← NEW        │
│  │Members │  │Outings │  │Revenue │  │Compet. │                │
│  │        │  │        │  │        │  │        │                │
│  │2 unpaid│  │3 active│  │Bookings│  │2 active│                │
│  └────────┘  └────────┘  └────────┘  └────────┘                │
│     GREEN      GREEN      GREEN      PURPLE                     │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│  Quick Actions                                                   │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  ┌───────────┐  ┌───────────┐  ┌───────────┐  ┌───────────┐   │
│  │    👥     │  │    📅     │  │    🏆     │  │    ⚙️     │   │
│  │  Members  │  │  Outings  │  │Competition│  │  Settings │   │
│  │           │  │           │  │           │  │           │   │
│  │  Manage   │  │  Create & │  │  Manage   │  │  System   │   │
│  │  society  │  │  schedule │  │ matchplay │  │   config  │   │
│  │  members  │  │  events   │  │tournaments│  │           │   │
│  └───────────┘  └───────────┘  └───────────┘  └───────────┘   │
│                                     ↑ NEW                        │
│                                   PURPLE                         │
└─────────────────────────────────────────────────────────────────┘
```

### 2. Admin Competitions Page

```
┌─────────────────────────────────────────────────────────────────┐
│                     Irish Golf Society Scotland                  │
│                      Manage Competitions                         │
│                                                                  │
│  [← Back to Dashboard]                            [User Menu ▼]  │
└─────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│  Filter:  [All]  [Open]  [In Progress]  [Completed]             │
│                                         [+ Create Competition]   │
└─────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│  🏆 Spring Matchplay Championship 2025                          │
│                                                   Status: Active │
├─────────────────────────────────────────────────────────────────┤
│  📅 March 1 - May 31, 2025 | Entry Deadline: March 15          │
│  👥 16 Members Entered | 🎯 Quarter Finals in Progress          │
│                                                                  │
│  ⚙️ Actions:                                                    │
│  [View Details]  [Edit]  [Generate Draw]  [Close Competition]  │
└─────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│  🏆 Summer Knockout Cup                                         │
│                                                    Status: Open  │
├─────────────────────────────────────────────────────────────────┤
│  📅 June 1 - August 31, 2025 | Entry Deadline: June 15         │
│  👥 12 Members Entered | ⏳ Waiting for entries                 │
│                                                                  │
│  ⚙️ Actions:                                                    │
│  [View Details]  [Edit]  [⚡ Generate Draw]  [Delete]          │
│                           ↑ Ready to draw                       │
└─────────────────────────────────────────────────────────────────┘
```

---

## Competition List View

### Member View - Competition Card Details

```
┌─────────────────────────────────────────────────────────────────┐
│  🏆 Spring Matchplay Championship 2025                          │
│                                                   [✅ ENTERED]   │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  📝 Description:                                                │
│  Annual spring matchplay tournament. Single elimination         │
│  format with matches played at various courses.                 │
│                                                                  │
│  📅 Tournament Dates: March 1 - May 31, 2025                   │
│  ⏰ Entry Deadline: March 15, 2025 (✅ You entered on Mar 2)   │
│  👥 Participants: 16 / 32 max                                   │
│                                                                  │
│  🏅 Current Status: Quarter Finals                              │
│                                                                  │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │  YOUR TOURNAMENT PROGRESS:                               │  │
│  ├──────────────────────────────────────────────────────────┤  │
│  │  ✅ Round 1: You defeated Michael Kelly (3&2)           │  │
│  │  ✅ Round 2: You defeated Sarah Johnson (2&1)           │  │
│  │  ⏳ Quarter Final: vs John Murphy (Match Ready)         │  │
│  │                                                          │  │
│  │  Opponent: John Murphy | Handicap: 12.4                 │  │
│  │  Contact: john.murphy@email.com | 07700 900123          │  │
│  └──────────────────────────────────────────────────────────┘  │
│                                                                  │
│  [View Full Bracket] ─────────→  [Report Match Result] ─────→  │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

---

## Bracket Visualization (Route to Final)

### 16-Player Single Elimination Bracket

```
┌─────────────────────────────────────────────────────────────────────────────────┐
│  🏆 Spring Matchplay Championship 2025 - Tournament Bracket                     │
│                                                                                  │
│  [Round 1]    [Round 2]    [Quarter Finals]    [Semi Finals]       [Final]     │
└─────────────────────────────────────────────────────────────────────────────────┘

    ROUND 1            ROUND 2          QUARTER FINALS      SEMI FINALS         FINAL

 1. S. O'Connor ─┐
                 ├─ S. O'Connor ─┐
 2. M. Kelly ────┘   (3&2) ✅    │
                                 ├─ S. O'Connor ─┐
 3. D. Burke ────┐               │   (2&1) ✅    │
                 ├─ D. Burke ────┘               │
 4. T. Wilson ───┘   (4&3)                       │
                                                 ├─ S. O'Connor ─┐
 5. J. Murphy ───┐                               │     (?)  ⏳   │
                 ├─ J. Murphy ───┐               │               │
 6. R. Smith ────┘   (2&1)       │               │               │
                                 ├─ J. Murphy ───┘               │
 7. P. Jones ────┐               │   (5&4)                       │
                 ├─ P. Jones ────┘                               │
 8. K. Brown ────┘   (1up)                                       │
                                                                 ├─ WINNER
 9. A. Taylor ───┐                                               │
                 ├─ A. Taylor ───┐                               │
10. L. Evans ────┘   (3&2)       │                               │
                                 ├─ A. Taylor ───┐               │
11. C. White ────┐               │   (2up)       │               │
                 ├─ C. White ────┘               │               │
12. N. Green ────┘   (4&2)                       │               │
                                                 ├─ W. Clark ────┘
13. W. Clark ────┐                               │   (6&5)
                 ├─ W. Clark ────┐               │
14. H. Scott ────┘   (5&3)       │               │
                                 ├─ W. Clark ────┘
15. G. Young ────┐               │   (3&1)
                 ├─ G. Young ────┘
16. B. King ─────┘   (2&1)


Legend:
━━━━━  Completed match (winner advanced)
┄┄┄┄┄  Pending match (not yet played)
🟢 YOU (S. O'Connor) - Your path highlighted in green
⏳ Current match (ready to play)
✅ Match completed
(3&2) = Result (3 holes up with 2 to play)
```

### Interactive Bracket Features

```
┌─────────────────────────────────────────────────────────────────┐
│  Click on any match to see details:                             │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  🎯 Quarter Final - Match 1                                     │
│                                                                  │
│  🟢 Seamus O'Connor (YOU)    vs    John Murphy                  │
│     Handicap: 31.8                 Handicap: 12.4               │
│                                                                  │
│  Match Status: Ready to Play ⏳                                 │
│  Scheduled: Play by April 15, 2025                              │
│                                                                  │
│  Contact Opponent:                                              │
│  📧 john.murphy@email.com                                       │
│  📱 07700 900123                                                │
│                                                                  │
│  ┌────────────────────────────────────────────────────────┐    │
│  │  [Report Match Result] ─────────────────────────────→  │    │
│  └────────────────────────────────────────────────────────┘    │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

### Report Result Modal

```
┌─────────────────────────────────────────────────────────────────┐
│  Report Match Result - Quarter Final                            │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  Match:  Seamus O'Connor  vs  John Murphy                       │
│                                                                  │
│  Who won the match? *                                           │
│  ( ) Seamus O'Connor (YOU)                                      │
│  (•) John Murphy                                                │
│                                                                  │
│  Result Details: (e.g., 3&2, Won on 18th)                      │
│  ┌────────────────────────────────────────────────────────┐    │
│  │ 4&3                                                     │    │
│  └────────────────────────────────────────────────────────┘    │
│                                                                  │
│  Additional Notes: (optional)                                   │
│  ┌────────────────────────────────────────────────────────┐    │
│  │ Great match! John played excellent golf.               │    │
│  └────────────────────────────────────────────────────────┘    │
│                                                                  │
│  ⚠️ Note: Result requires admin verification                    │
│                                                                  │
│  [Cancel]                          [Submit Result] ──────→      │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

---

## Admin Deletion Warnings (4-Level System)

### Level 1: Safe Delete (No Entries)

```
┌─────────────────────────────────────────────────────────────────┐
│                                                                  │
│                    Delete Competition?                           │
│                                                                  │
│  Competition: "Summer Stableford 2025"                          │
│                                                                  │
│  No members have entered yet.                                   │
│                                                                  │
│                                                                  │
│  [Cancel]                                           [Delete] →  │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

### Level 2: Moderate Warning (Has Entries, No Draw)

```
┌─────────────────────────────────────────────────────────────────┐
│                                                                  │
│               ⚠️  Delete Competition?                           │
│                                                                  │
│  Competition: "Spring Matchplay Championship 2025"              │
│                                                                  │
│  This will remove 8 member entries:                             │
│                                                                  │
│  • Seamus O'Connor       • John Murphy                          │
│  • David Burke           • Tom Wilson                           │
│  • Mary Kelly            • Robert Smith                         │
│  • Patrick O'Brien       • Sarah MacDonald                      │
│                                                                  │
│  ⚠️ Members will not be notified automatically                  │
│                                                                  │
│  [Cancel]                              [Delete Competition] →   │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

### Level 3: Strong Warning (Has Matches)

```
┌─────────────────────────────────────────────────────────────────┐
│                                                                  │
│            ⚠️⚠️  Delete Competition?                            │
│                                                                  │
│  Competition: "Spring Matchplay Championship 2025"              │
│  Status: In Progress                                            │
│                                                                  │
│  This will permanently delete:                                  │
│                                                                  │
│  • 16 member entries                                            │
│  • 15 bracket matches (7 completed, 8 pending)                  │
│  • All match results and history                                │
│                                                                  │
│  ⚠️ This action cannot be undone!                               │
│                                                                  │
│  Type 'DELETE' to confirm:                                      │
│  ┌────────────────────────────────────────────────────────┐    │
│  │ _                                                       │    │
│  └────────────────────────────────────────────────────────┘    │
│                                                                  │
│  [Cancel]                              [Delete Competition] ─→  │
│                                         (disabled until typed)  │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

### Level 4: Archive Suggestion (Completed Competition)

```
┌─────────────────────────────────────────────────────────────────┐
│                                                                  │
│                  Delete Completed Competition?                   │
│                                                                  │
│  Competition: "Spring Matchplay Championship 2025"              │
│  Status: Completed                                              │
│  Winner: Seamus O'Connor                                        │
│                                                                  │
│  💡 Consider archiving instead of deleting to preserve:         │
│                                                                  │
│  • Tournament history and records                               │
│  • Member win/loss statistics                                   │
│  • Match results for future reference                           │
│                                                                  │
│  Archiving keeps the data but hides it from active view.        │
│                                                                  │
│  [Cancel]            [Archive Competition] →     [Delete Anyway] │
│                      (recommended)                               │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

### Deletion Success Message

```
┌─────────────────────────────────────────────────────────────────┐
│                                                                  │
│                    ✅ Competition Deleted                        │
│                                                                  │
│  "Spring Matchplay Championship 2025" has been deleted.         │
│                                                                  │
│  Removed:                                                       │
│  • 16 member entries                                            │
│  • 15 matches                                                   │
│                                                                  │
│                                             [OK] ──────→         │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

### Cascade Deletion Explanation

**Database Cascade Behavior** (defined in Prisma schema):

```prisma
model Competition {
  entries  CompetitionEntry[]  // Will be CASCADE deleted
  matches  Match[]             // Will be CASCADE deleted
}

model CompetitionEntry {
  competition  Competition @relation(onDelete: Cascade)
}

model Match {
  competition  Competition @relation(onDelete: Cascade)
}
```

**What Gets Deleted**:
1. Competition record
2. All CompetitionEntry records (member entries)
3. All Match records (bracket matches with results)
4. No user accounts are deleted (User records have SetNull, not Cascade)

**What Stays**:
- User accounts remain intact
- User statistics can be updated to exclude deleted competition
- Audit logs (if implemented) remain

---

## Mobile Views

### Mobile Member Dashboard (Portrait)

```
┌──────────────────────────┐
│  ☰  Dashboard    [👤 ▼] │
├──────────────────────────┤
│                          │
│  📊 Your Statistics      │
│  ┌──────┬──────┬──────┐ │
│  │ Avl  │ Book │ H/C  │ │
│  │  0   │  1   │ 31.8 │ │
│  └──────┴──────┴──────┘ │
│                          │
│  🏆 My Competitions      │
│  ┌────────────────────┐ │
│  │ Spring Matchplay   │ │
│  │ Status: In Progress│ │
│  │ Next: vs J. Murphy │ │
│  │ [View Bracket] ──→ │ │
│  └────────────────────┘ │
│                          │
│  ┌────────────────────┐ │
│  │ Summer Cup         │ │
│  │ Status: Open       │ │
│  │ Deadline: June 15  │ │
│  │ [Enter Now] ─────→ │ │
│  └────────────────────┘ │
│                          │
│  [View All Competitions]│
│                          │
│  👥 My Event Bookings   │
│  ┌────────────────────┐ │
│  │ Christmas Dinner   │ │
│  │ £55.00             │ │
│  │ Ref: OCON-XM-1205  │ │
│  │ [Manage] ────────→ │ │
│  └────────────────────┘ │
│                          │
└──────────────────────────┘
```

### Mobile Bracket View (Horizontal Scroll)

```
┌──────────────────────────────────────────────────────────────────→
│  [← Back]  Spring Matchplay 2025                    [👤 ▼]
├──────────────────────────────────────────────────────────────────→
│
│  Swipe left/right to navigate rounds ← →
│
│  ◀─────────────────────────────────────────────────────────────▶
│
│   ROUND 1     ROUND 2     QTR FINAL   SEMI FINAL    FINAL
│
│  🟢 YOU ───┐
│            ├─ YOU ───┐
│  Kelly ────┘   3&2    │
│                       ├─ YOU ───┐
│  Burke ────┐          │   2&1    │
│            ├─ Burke ──┘          │
│  Wilson ───┘   4&3               │
│                                  ├─ YOU ───┐
│  Murphy ───┐                     │   ???    │
│            ├─ Murphy ─┐          │          │
│  Smith ────┘   2&1    │          │          │
│                       ├─ Murphy ─┘          │
│  Jones ────┐          │   5&4               │
│            ├─ Jones ──┘                     │
│  Brown ────┘   1up                          │
│                                             ├─ WINNER
│  [Scroll right for more...] ──────────────→ │
│
└──────────────────────────────────────────────────────────────────→
```

### Mobile User Menu with Competition Option

```
┌──────────────────────────┐
│  Seamus O'Connor         │
│                          │
│  ┌────────────────────┐ │
│  │ 👤 Profile         │ │
│  └────────────────────┘ │
│                          │
│  ┌────────────────────┐ │
│  │ 🏆 Competitions    │ │  ← NEW
│  └────────────────────┘ │
│                          │
│  ┌────────────────────┐ │
│  │ 🚪 Sign Out        │ │
│  └────────────────────┘ │
│                          │
└──────────────────────────┘
```

---

## Bracket Visualization - Alternative Vertical Stack (Mobile)

For very small screens, rounds can be stacked vertically:

```
┌──────────────────────────┐
│  Spring Matchplay 2025   │
│  Tournament Bracket      │
├──────────────────────────┤
│                          │
│  🏅 ROUND 1             │
│  ┌────────────────────┐ │
│  │ 🟢 YOU    ✅       │ │
│  │    vs              │ │
│  │ M. Kelly           │ │
│  │ Result: 3&2        │ │
│  └────────────────────┘ │
│                          │
│  ┌────────────────────┐ │
│  │ D. Burke  ✅       │ │
│  │    vs              │ │
│  │ T. Wilson          │ │
│  │ Result: 4&3        │ │
│  └────────────────────┘ │
│                          │
│  [Show More Matches...] │
│                          │
│  🏅 ROUND 2             │
│  ┌────────────────────┐ │
│  │ 🟢 YOU    ✅       │ │
│  │    vs              │ │
│  │ D. Burke           │ │
│  │ Result: 2&1        │ │
│  └────────────────────┘ │
│                          │
│  [Show More Matches...] │
│                          │
│  🏅 QUARTER FINALS      │
│  ┌────────────────────┐ │
│  │ 🟢 YOU    ⏳       │ │
│  │    vs              │ │
│  │ J. Murphy          │ │
│  │ Match Ready        │ │
│  │                    │ │
│  │ [Report Result] ─→ │ │
│  └────────────────────┘ │
│                          │
│  [Scroll down for more] │
│                          │
└──────────────────────────┘
```

---

## Color Coding & Status Indicators

### Match Status Colors

```
┌─────────────────────────────────────────┐
│  Match Status Visual Guide              │
├─────────────────────────────────────────┤
│                                          │
│  🟢 GREEN (Completed - You Won)         │
│  ┌────────────────────────────────┐    │
│  │ ✅ YOU defeated M. Kelly (3&2) │    │
│  └────────────────────────────────┘    │
│                                          │
│  🔴 RED (Completed - You Lost)          │
│  ┌────────────────────────────────┐    │
│  │ ❌ J. Murphy defeated YOU (4&3)│    │
│  └────────────────────────────────┘    │
│                                          │
│  🟡 YELLOW (Ready to Play - Your Turn)  │
│  ┌────────────────────────────────┐    │
│  │ ⏳ YOU vs J. Murphy (QF)       │    │
│  │ [Report Result] ─────────────→ │    │
│  └────────────────────────────────┘    │
│                                          │
│  ⚪ GRAY (Pending - Other Match)        │
│  ┌────────────────────────────────┐    │
│  │ ⏸️ A. Taylor vs W. Clark       │    │
│  │ (Waiting for previous round)   │    │
│  └────────────────────────────────┘    │
│                                          │
│  🔵 BLUE (In Progress - Not You)        │
│  ┌────────────────────────────────┐    │
│  │ 🔄 D. Burke vs P. Jones        │    │
│  │ (Match being played)           │    │
│  └────────────────────────────────┘    │
│                                          │
└─────────────────────────────────────────┘
```

### Competition Status Badges

```
┌──────────────────────────────────────┐
│  Competition Status Badges           │
├──────────────────────────────────────┤
│                                       │
│  🟢 [Open for Entries]    ← Green   │
│  🔵 [Draw Made]            ← Blue    │
│  🟡 [In Progress]          ← Yellow  │
│  ✅ [Completed]            ← Gray    │
│  🔴 [Cancelled]            ← Red     │
│                                       │
└──────────────────────────────────────┘
```

---

## Responsive Breakpoints

### Desktop (≥1024px)
- Full bracket displayed horizontally
- All rounds visible at once
- Match cards side-by-side
- Navigation in top bar

### Tablet (768px - 1023px)
- Bracket slightly condensed
- Rounds may scroll horizontally
- Match cards in 2-column grid
- Navigation in top bar

### Mobile (≤767px)
- Vertical stacked bracket OR horizontal scroll
- Match cards in 1-column stack
- Hamburger menu for navigation
- Large tap targets (48px minimum)
- Floating "Report Result" button

---

## Key UI/UX Principles

1. **Member's Path Highlighted**: User's route through bracket always in green
2. **Clear Status Indicators**: Use icons and colors consistently (✅ ⏳ ❌ ⏸️)
3. **Touch-Friendly**: All interactive elements 48x48px minimum on mobile
4. **Progressive Disclosure**: Show summary, expand for details
5. **Contextual Actions**: "Report Result" only appears for user's active matches
6. **Real-time Updates**: Bracket updates when results are reported
7. **Accessibility**: Proper contrast ratios, keyboard navigation, screen reader support

---

## Next Steps for Mockup Refinement

- [ ] Create high-fidelity designs in Figma/Sketch
- [ ] Test navigation flow with real users
- [ ] Validate bracket visualization on actual mobile devices
- [ ] Gather feedback on color scheme (purple for competitions)
- [ ] Confirm all terminology with golf society members
- [ ] Create interactive prototype for stakeholder approval

---

**Note**: These are ASCII mockups for planning purposes. Actual implementation will use the existing UI component library (Tailwind CSS, Radix UI, shadcn/ui components) to match the current application design system.
