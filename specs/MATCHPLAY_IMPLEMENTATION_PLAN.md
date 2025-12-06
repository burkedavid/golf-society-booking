# Matchplay Competition System - Implementation Plan

**Project**: Irish Golf Society Scotland Booking System
**Feature**: Single Elimination Matchplay Tournaments
**Status**: ⚠️ PLANNING PHASE - NOT FOR IMPLEMENTATION YET
**Implementation Approach**: Staged with review checkpoints
**Last Updated**: 2025-01-04

---

## ⚠️ IMPORTANT NOTE

**This is a planning document only. Implementation uses a STAGED APPROACH:**
1. Each stage is implemented, tested, and reviewed independently
2. Approval required before proceeding to next stage
3. Changes can be made at any review checkpoint
4. Allows for adjustments based on real testing and feedback

**Current Phase**: Stage 0 - Requirements gathering and planning review

---

## Implementation Stage Flow

```
┌──────────────────────────────────────────────────────────────────┐
│  🔍 Stage 0: Planning & Navigation                               │
│  ├─ Finalize requirements                                         │
│  ├─ Add navigation entry points                                   │
│  └─ 📋 REVIEW REQUIRED ✓                                          │
└──────────────────────────────────────────────────────────────────┘
                             ↓
┌──────────────────────────────────────────────────────────────────┐
│  🔍 Stage 1: Database Schema & Seed Data                         │
│  ├─ Create Prisma models                                          │
│  ├─ Test in Prisma Studio                                         │
│  └─ 📋 REVIEW REQUIRED: Database approval ✓                      │
└──────────────────────────────────────────────────────────────────┘
                             ↓
┌──────────────────────────────────────────────────────────────────┐
│  🔍 Stage 2: Admin Creation & List View                          │
│  ├─ API endpoints for CRUD                                        │
│  ├─ Admin UI to create/edit competitions                          │
│  └─ 📋 REVIEW REQUIRED: Admin UX approval ✓                      │
└──────────────────────────────────────────────────────────────────┘
                             ↓
┌──────────────────────────────────────────────────────────────────┐
│  🔍 Stage 3: Member Entry System                                 │
│  ├─ Member enter/withdraw functionality                            │
│  ├─ Competition list for members                                  │
│  └─ 📋 REVIEW REQUIRED: Member UX approval ✓                     │
└──────────────────────────────────────────────────────────────────┘
                             ↓
┌──────────────────────────────────────────────────────────────────┐
│  🔍 Stage 4: Draw Generation                                     │
│  ├─ Bracket algorithm                                             │
│  ├─ Handle byes and seeding                                       │
│  └─ 📋 REVIEW REQUIRED: Algorithm approval ✓                     │
└──────────────────────────────────────────────────────────────────┘
                             ↓
┌──────────────────────────────────────────────────────────────────┐
│  🔍 Stage 5: Result Reporting & Progression                      │
│  ├─ Report match results                                          │
│  ├─ Automatic winner progression                                  │
│  └─ 📋 REVIEW REQUIRED: Logic approval ✓                         │
└──────────────────────────────────────────────────────────────────┘
                             ↓
┌──────────────────────────────────────────────────────────────────┐
│  🔍 Stage 6: Bracket Visualization                               │
│  ├─ Beautiful bracket UI                                          │
│  ├─ Mobile responsive design                                      │
│  └─ 📋 REVIEW REQUIRED: Visualization approval ✓                 │
└──────────────────────────────────────────────────────────────────┘
                             ↓
┌──────────────────────────────────────────────────────────────────┐
│  🔍 Stage 7: Polish & Production                                 │
│  ├─ Edge cases                                                    │
│  ├─ Optional features                                             │
│  └─ 📋 REVIEW REQUIRED: Production approval ✓                    │
└──────────────────────────────────────────────────────────────────┘
                             ↓
                      ✅ PRODUCTION READY
```

---

## Table of Contents

1. [Executive Summary](#executive-summary)
2. [Build Order - Detailed Steps](#build-order---detailed-steps)
3. [What Happens After Entry Deadline?](#what-happens-after-entry-deadline)
4. [Navigation & Access Points](#navigation--access-points)
5. [Database Schema](#database-schema)
6. [API Endpoints](#api-endpoints)
7. [Component Architecture](#component-architecture)
8. [UI Flow Descriptions](#ui-flow-descriptions)
9. [Matchplay Logic](#matchplay-logic)
10. [Automatic Progression Technology](#automatic-progression-technology)
11. [Implementation Stages (Review-as-You-Go)](#implementation-stages-review-as-you-go-approach)
12. [Testing Strategy](#testing-strategy)
13. [File Structure](#file-structure)
14. [Architectural Decisions](#architectural-decisions)
15. [Potential Issues & Solutions](#potential-issues--solutions)

---

## Executive Summary

This plan outlines the implementation of a single-elimination matchplay tournament system that integrates seamlessly with the existing golf society booking application. The system will support multiple simultaneous competitions with member entry/withdraw, automatic bracket generation, result reporting, and comprehensive admin management.

### Core Features

**Member Features:**
- View all active matchplay competitions
- **Enter/withdraw from competitions before entry deadline** ⚠️
- See countdown timer for entry deadline
- View competition brackets showing route to final
- **See home tie indicator (who chooses venue) for each match** 🏠
- See current match(es) and opponent details
- Report match results
- Track progress of all matches

**Admin Features:**
- Create new matchplay competitions **with entry deadline** ⚠️
- View list of members who opted into each competition
- **Add members to competition** (useful for late entries or testing) 🆕
- **Remove members from competition** (before draw is generated) 🆕
- Generate random draw/bracket after entry deadline (single elimination format)
- Manually adjust bracket if needed before finalizing
- View and update any match result
- Close/archive completed competitions

**Entry Deadline System** ⚠️:
- Admin sets entry deadline when creating competition
- Members can enter/withdraw only before deadline
- Visual countdown timer shows time remaining
- Color-coded urgency indicators (green → yellow → red)
- Enter button automatically disables after deadline
- Admin can generate draw after deadline passes (or with override)

**Competition States:**
- `open` - Open for entries (before AND after deadline until draw generated)
- `draw_made` - Draw generated, not yet started
- `in_progress` - Matches being played
- `completed` - Tournament finished
- `cancelled` - Competition cancelled
- `archived` - Soft-deleted, hidden from default views but data preserved

**Important**: Competition status remains `open` after entry deadline passes. The deadline is enforced by date/time comparison, not by status change. Status only changes to `draw_made` when admin generates the draw.

**Home Tie System** 🏠:
- Player 1 (top position in bracket) has the "home tie" for each match
- Home tie player chooses the venue/course for the match
- Clearly indicated in bracket view and match details
- Helps coordinate where matches will be played

**No Entry Fees** 💰:
- Matchplay competitions are free to enter for all members
- No payment processing or fee collection required
- Entry is simply open/closed based on deadline

---

## Build Order - Detailed Steps

This section provides a granular step-by-step build order for implementation. Each step maps to the implementation stages defined above.

### Stage 1: Database Foundation
| Step | Task |
|------|------|
| 1 | Add Competition model to Prisma schema |
| 2 | Add CompetitionEntry model (member entries) |
| 3 | Add Match model (bracket matches) |
| 4 | Update User model with competition relations |
| 5 | Run database migration |

### Stage 2: Admin - Competition Management
| Step | Task |
|------|------|
| 6 | Create admin competitions list page (`/admin/competitions`) |
| 7 | Create competition form (create/edit) |
| 8 | Build entries management view (see who entered) |
| 8a | Add "Add Member" button with member search modal 🆕 |
| 8b | Add "Remove" button on each entry row (with confirmation) 🆕 |
| 8c | Create API endpoints for admin add/remove entries 🆕 |
| 9 | Implement delete competition with tiered warnings |

### Stage 3: Member - Entry System
| Step | Task |
|------|------|
| 10 | Create member competitions page (`/matchplay`) |
| 11 | Build competition card component (show status, deadline countdown) |
| 12 | Implement "Enter Competition" functionality |
| 13 | Implement "Withdraw" functionality |
| 14 | Add deadline enforcement (disable entry after deadline) |

### Stage 4: Draw Generation
| Step | Task |
|------|------|
| 15 | Build draw generation algorithm (randomise, calculate byes) |
| 16 | Create bracket structure in database |
| 17 | Add admin "Generate Draw" button and confirmation modal |
| 18 | Handle bye assignments (auto-advance players) |

### Stage 5: Match Management
| Step | Task |
|------|------|
| 19 | Build match detail view (opponent info, contact details) |
| 20 | Create "Report Result" modal for members |
| 21 | Implement result submission API |
| 22 | Auto-advance winner to next round |
| 23 | Add admin result override capability |

### Stage 6: Bracket Visualisation
| Step | Task |
|------|------|
| 24 | Build bracket display component (show all rounds) |
| 25 | Add home tie indicators (🏠) |
| 26 | Highlight user's path through bracket |
| 27 | Show match status (pending/ready/completed) |

### Stage 7: Dashboard Integration & Polish
| Step | Task |
|------|------|
| 28 | Add competition card to member dashboard |
| 29 | Add competition stats to admin dashboard |
| 30 | Add "Competitions" button to user menu (✅ Done in mockup) |
| 31 | Email notifications (entry confirmation, draw made, your turn) |
| 32 | Competition completion and winner display |
| 33 | Archive/history view for past competitions |
| 34 | Audit logging for status changes |

### Dependencies Diagram

```
Stage 1 (Database)
    │
    ├──────────────────┐
    ▼                  ▼
Stage 2 (Admin)    Stage 3 (Member Entry)
    │                  │
    └────────┬─────────┘
             ▼
      Stage 4 (Draw Generation)
             │
    ┌────────┴────────┐
    ▼                 ▼
Stage 5 (Match Mgmt)  Stage 6 (Bracket)
    │                 │
    └────────┬────────┘
             ▼
      Stage 7 (Dashboard & Polish)
```

**Key Dependencies:**
- Stage 1 must be completed first (database foundation)
- Stages 2 & 3 can run in parallel after Stage 1
- Stage 4 requires both Stage 2 & 3 complete
- Stages 5 & 6 require Stage 4 complete
- Stage 7 can start after Stages 5 & 6

---

## What Happens After Entry Deadline?

### Timeline Overview

```
┌─────────────────────────────────────────────────────────────────┐
│  BEFORE DEADLINE                                                 │
│  Status: 'open'                                                  │
│  ├─ Members can enter freely                                      │
│  ├─ Members can withdraw freely                                  │
│  ├─ Countdown timer shows time remaining                         │
│  └─ "Generate Draw" button disabled (shows countdown)            │
└─────────────────────────────────────────────────────────────────┘
                             ↓
                    [Deadline Passes]
                             ↓
┌─────────────────────────────────────────────────────────────────┐
│  AFTER DEADLINE (Before Draw)                                    │
│  Status: 'open' (still)                                          │
│  ├─ ❌ Members CANNOT enter (API returns 409 error)              │
│  ├─ ❌ Members CANNOT withdraw (entries locked)                 │
│  ├─ 🔒 Enter button disabled: "Entry deadline has passed"       │
│  ├─ ✅ Admin sees "Generate Draw" button enabled                │
│  ├─ 📊 Admin sees final entry count                             │
│  └─ ⏳ Competition waits for admin to generate draw             │
└─────────────────────────────────────────────────────────────────┘
                             ↓
                   [Admin Generates Draw]
                             ↓
┌─────────────────────────────────────────────────────────────────┐
│  DRAW GENERATED                                                  │
│  Status: 'draw_made'                                             │
│  ├─ 🎯 All matches created in database                          │
│  ├─ 🏆 Bracket visible to all members                           │
│  ├─ 📋 Members see their first-round opponent                   │
│  ├─ ⚙️ Byes automatically processed                             │
│  └─ ✅ Ready for matches to begin                               │
└─────────────────────────────────────────────────────────────────┘
```

### Member Experience After Deadline

**What Members See:**

1. **Competition List View** (`/member/competitions`):
   - Competition card shows: 🔒 "Entries Closed"
   - Entry deadline displayed: "Entry deadline: 25 Mar 2025 (passed)"
   - Enter button disabled and grayed out
   - Message: "Entry deadline has passed"

2. **If Member Already Entered**:
   - Badge shows: "✓ Entered - Locked"
   - Cannot withdraw anymore
   - Message: "Your entry is confirmed. Draw will be generated soon."
   - Withdraw button hidden or disabled

3. **Competition Detail Page** (`/competitions/[id]`):
   - Shows: "Entries are now closed. Waiting for draw..."
   - Entry count: "16 members entered"
   - Status badge: "Draw Pending"
   - (If draw generated) → Shows full bracket

**What Members CANNOT Do:**
- ❌ Enter competition
- ❌ Withdraw from competition
- ❌ See the draw (until admin generates it)

**What Members CAN Do:**
- ✅ View competition details
- ✅ See entry count
- ✅ See who else entered (if configured to show)
- ✅ Wait for notification when draw is made

### Admin Experience After Deadline

**What Admin Sees:**

1. **Competition List** (`/admin/competitions`):
   - Competition card shows: ⚠️ "Ready for Draw"
   - Entry deadline: "Deadline passed: 25 Mar 2025"
   - Entry count: "16 members entered"
   - Status badge: "Awaiting Draw" or "Open"
   - Action button: "Generate Draw" (enabled, prominent)

2. **Competition Detail Page** (`/admin/competitions/[id]`):
   - "Entries" tab shows:
     - Final list of all entered members
     - Entry timestamps
     - Total: "16 entries"
   - Prominent "Generate Draw" button
   - Message: "Entry deadline has passed. Ready to generate bracket."
   - Entry list with member details

3. **Generate Draw Button Behavior**:
   ```
   BEFORE deadline:
   [🔒 Generate Draw] (disabled)
   "Entry deadline: 2 days, 5 hours remaining"

   AFTER deadline:
   [⚡ Generate Draw] (enabled, green/primary color)
   "Ready to generate bracket for 16 members"
   ```

**What Admin CAN Do:**
- ✅ Generate draw at any time after deadline
- ✅ View final entry list
- ✅ Manually add/remove entries (if really needed - requires special permission)
- ✅ Edit competition details (except deadline)
- ✅ Cancel competition if needed
- ✅ Delete competition (Level 2 warning: has entries)

**Admin Actions:**

**Option A - Generate Draw Immediately:**
1. Click "Generate Draw"
2. Confirmation modal shows:
   - "Generate bracket for 16 members?"
   - Bracket size: "Will create 16-player bracket"
   - Byes: "No byes needed" or "3 byes needed"
   - Entry list preview
3. Confirm → Matches created → Status → `draw_made`

**Option B - Delay Draw Generation:**
- Admin can wait hours or days after deadline
- Status remains `open` until draw generated
- Members remain locked in
- Competition stays in "awaiting draw" state
- Useful if: waiting for venue confirmation, scheduling, etc.

### System Behavior After Deadline

**Database:**
- No automatic changes
- Competition record unchanged
- `status` remains `'open'`
- `entryDeadline` field checked in real-time by API
- CompetitionEntry records remain unchanged

**API Validation:**
```typescript
// POST /api/matchplay/[id]/enter
if (new Date() > competition.entryDeadline) {
  return NextResponse.json(
    { error: `Entry deadline has passed (was ${competition.entryDeadline})` },
    { status: 409 }
  )
}

// DELETE /api/matchplay/[id]/enter
if (new Date() > competition.entryDeadline) {
  return NextResponse.json(
    { error: 'Entry deadline has passed, cannot withdraw' },
    { status: 409 }
  )
}
```

**UI State Updates:**
- Countdown timers stop and show "Deadline passed"
- Enter buttons disabled
- Withdraw buttons hidden/disabled
- Color coding changes to gray (closed state)

### Optional Features (Decide During Implementation)

**Auto-Reminders for Admin:**
- Email admin when deadline passes: "Ready to generate draw for {name}"
- Dashboard notification badge: "1 competition ready for draw"
- Daily reminders if draw not generated after X days

**Grace Period:**
- Allow 1-hour grace period after deadline for late entries
- Admin setting: enable/disable grace period
- Soft vs hard deadline distinction

**Auto-Generate Draw:**
- Optional: Automatically generate draw 24 hours after deadline
- Admin can disable auto-generation per competition
- Notification sent to admin and members when auto-generated

### Edge Cases

**What if no one enters?**
- Deadline passes
- Admin sees: "0 entries - Cannot generate draw"
- Generate Draw button disabled
- Admin can delete or cancel competition

**What if only 1 person enters?**
- Deadline passes
- Admin sees: "Only 1 entry - Cannot generate draw (minimum 2 required)"
- Generate Draw button disabled with warning
- Admin must cancel or extend deadline

**What if admin forgets to generate draw?**
- Status remains `open` indefinitely
- Members see "Draw pending" forever
- Optional: Auto-reminder emails to admin
- Optional: Auto-generate after X days

**Can admin extend deadline after it passes?**
- **Design Decision Needed**:
  - Option A: No - Deadline is final (recommended for fairness)
  - Option B: Yes - Admin can edit deadline if draw not generated
  - If Option B: Requires strong warning and audit log

---

## Navigation & Access Points

### How Members Access Competitions

#### 1. Member Dashboard (`/dashboard`)
Add a new "My Competitions" card section after the "My Event Bookings" card.

**Location**: `/app/dashboard/page.tsx` (around line 378)

```typescript
<Card className="shadow-xl border-0 bg-white/80 backdrop-blur-sm">
  <CardHeader className="bg-gradient-to-r from-purple-600 to-indigo-600 text-white rounded-t-lg p-3 sm:p-6">
    <CardTitle className="text-lg sm:text-2xl flex items-center">
      <Trophy className="w-4 h-4 sm:w-6 sm:h-6 mr-2 sm:mr-3" />
      My Competitions
    </CardTitle>
    <CardDescription className="text-purple-100 text-xs sm:text-base">
      Active matchplay tournaments
    </CardDescription>
  </CardHeader>
  <CardContent className="p-3 sm:p-8">
    {/* Show up to 3 active competitions user entered */}
    {/* Show available competitions to enter */}
    {/* Link to /member/competitions for full list */}
  </CardContent>
</Card>
```

**Features**:
- Display up to 3 competitions the user has entered
- Show 2-3 available competitions to enter
- "View All Competitions" link to `/member/competitions`
- Quick status: "Your next match", "Draw pending", etc.

#### 2. User Menu Dropdown (`/components/user-menu.tsx`)
Add "Competitions" menu item for members only.

**Location**: After Profile button (around line 130)

```typescript
{session.user.role !== 'admin' && (
  <Button
    onClick={() => router.push('/member/competitions')}
    variant="outline"
    size="sm"
    className="w-full mt-3 text-purple-600 border-purple-200 hover:bg-purple-50"
  >
    <Trophy className="w-4 h-4 mr-2" />
    Competitions
  </Button>
)}
```

#### 3. Dedicated Competitions Page (`/member/competitions/page.tsx`)
Full list page accessible from dashboard or user menu.

**Features**:
- Filter tabs: "Available to Enter" | "My Competitions" | "Completed"
- Competition cards with entry status badges
- "Enter" / "Withdraw" / "View Bracket" buttons
- Entry deadline countdown timers

#### 4. Bracket View Page (`/competitions/[id]/page.tsx`)
Public view of tournament brackets (accessible to all authenticated members).

**Features**:
- Full bracket visualization
- User's matches highlighted
- "Report Result" button for user's matches
- Match status indicators

### How Admins Access Competitions

#### 1. Admin Dashboard (`/app/admin/dashboard/page.tsx`)
Add competition statistics and navigation.

**Location**: Around lines 180-200 (statistics section)

**Statistics Card**:
```typescript
<div className="bg-purple-50 rounded-lg p-3 sm:p-4">
  <h3 className="text-xs sm:text-sm font-semibold text-purple-800 mb-1 sm:mb-2 flex items-center">
    <Trophy className="w-3 h-3 sm:w-4 sm:h-4 mr-1 sm:mr-2" />
    Competitions
  </h3>
  <p className="text-base sm:text-2xl font-bold text-purple-900">{activeCompetitionsCount}</p>
  <p className="text-xs text-purple-600">
    {inProgressMatches} matches in progress
  </p>
</div>
```

**Navigation Card**:
```typescript
<Link href="/admin/competitions">
  <Card className="hover:shadow-xl transition-shadow bg-gradient-to-br from-purple-50 to-indigo-50">
    <CardHeader>
      <Trophy className="w-8 h-8 sm:w-12 sm:h-12 text-purple-600 mb-3" />
      <CardTitle>Competitions</CardTitle>
      <CardDescription>Manage matchplay tournaments</CardDescription>
    </CardHeader>
  </Card>
</Link>
```

#### 2. Admin Competitions Page (`/admin/competitions/page.tsx`)
Main hub for competition management.

**Features**:
- List all competitions with status filters
- "Create New Competition" button
- Quick actions: View Details, Edit, Generate Draw, Delete
- Statistics: Entry count, matches completed/pending

#### 3. Competition Management Dashboard (`/admin/competitions/[id]/page.tsx`)
Detailed management interface for a specific competition.

**Features**:
- Three tabs: Entries | Bracket | Matches
- Action buttons: Generate Draw, Edit, Close Competition
- Entry list with member details
- Interactive bracket with click-to-edit matches
- Match table with filtering and sorting

### Navigation Flow Diagrams

#### Member Flow:
```
Member Dashboard
├─ "My Competitions" Card (quick view)
│  └─ "View All" → /matchplay
├─ User Menu Dropdown
│  └─ "Competitions" button → /matchplay
│
/matchplay (Full List)
├─ Filter: Available | My Competitions | Completed
├─ Competition Cards
│  ├─ "Enter Competition" button
│  ├─ "Withdraw" button (before draw)
│  └─ "View Bracket" → /matchplay/[id]
│
/matchplay/[id] (Bracket View)
├─ Full bracket visualization
├─ User's matches highlighted
└─ "Report Result" button (for user's matches)
```

#### Admin Flow:
```
Admin Dashboard
├─ "Competitions" Statistics Card (quick stats)
├─ "Manage Competitions" Navigation Card → /admin/competitions
│
/admin/competitions (Competition List)
├─ Filter: Open | In Progress | Completed
├─ "Create Competition" → /admin/competitions/create
├─ Competition Cards
│  ├─ "View Details" → /admin/competitions/[id]
│  ├─ "Edit" → Edit Modal
│  ├─ "Generate Draw" → Draw Generator Modal
│  └─ "Delete" → Confirmation Dialog
│
/admin/competitions/create (Create Form)
├─ Competition details form
└─ Submit → Redirect to /admin/competitions/[id]
│
/admin/competitions/[id] (Management Dashboard)
├─ Tab: Entries (view all entries with member details)
├─ Tab: Bracket (visual bracket with match editing)
├─ Tab: Matches (table view with filters)
└─ Actions: Generate Draw, Edit, Close
```

### Mobile-First Design Requirements

> **Critical**: The majority of users will access the system from mobile devices. All features MUST be designed mobile-first, then enhanced for desktop.

#### Core Mobile Principles

1. **Touch-First Interaction**
   - Minimum touch target: 48x48px (Apple HIG / Material Design standard)
   - Adequate spacing between interactive elements (8px minimum)
   - No hover-dependent functionality (hover states are enhancements only)
   - Swipe gestures for common actions where appropriate

2. **Thumb-Friendly Layout**
   - Primary actions in bottom 60% of screen (thumb zone)
   - Navigation at top, key actions at bottom
   - Avoid actions requiring reach to top corners

3. **Performance on Mobile Networks**
   - Lazy load bracket data (fetch rounds on demand for large tournaments)
   - Optimistic UI updates for result reporting
   - Skeleton loaders instead of spinners

#### Mobile Member Experience

**Dashboard Competition Card:**
```
┌────────────────────────────────────┐
│ 🏆 Spring Matchplay 2025           │
│ ┌────────────────────────────────┐ │
│ │ Status: Quarter Finals          │ │
│ │ vs J. Murphy                    │ │
│ │ Play by: Apr 15                │ │
│ └────────────────────────────────┘ │
│                                    │
│ ┌──────────────┐ ┌──────────────┐ │
│ │ View Bracket │ │Report Result │ │  ← Large touch targets
│ └──────────────┘ └──────────────┘ │
└────────────────────────────────────┘
```

**Competition List (Mobile):**
- Full-width cards, vertically stacked
- Countdown prominently displayed with color coding
- Single tap to view details, dedicated button for primary action
- Pull-to-refresh to update competition status

**Bracket View (Mobile Options):**

*Option A: Horizontal Scroll*
- Rounds scroll horizontally
- User's path highlighted and auto-scrolled into view
- Pinch-to-zoom for large brackets
- Round tabs at top for quick navigation

*Option B: Vertical Stack*
- Rounds stacked vertically, collapsible
- User's matches expanded by default, others collapsed
- "My Path" filter shows only matches in user's route
- Less cognitive load, easier to follow

*Option C: Hybrid Approach*
- Default to vertical stack on phones (<768px)
- Horizontal scroll on tablets (768px+)
- Landscape phones (640-768px) switch to horizontal scroll
- User preference saved in localStorage

> **Decision**: Use Option C (Hybrid) with orientation detection:
> - Portrait phones (<640px): Vertical stack with "My Path" filter
> - Landscape phones (640-768px): Horizontal scroll (ideal for bracket viewing)
> - Tablets (768px+): Horizontal scroll with full bracket
> - To be validated in Stage 6 review with real user testing

#### Mobile Admin Experience

**Competition Management:**
- List view with essential info only (name, status, entry count)
- Tap to expand for actions
- Full-screen modals for forms (not inline editing)
- Swipe-to-reveal actions (archive, delete) as secondary option

**Draw Generation (Mobile):**
- Multi-step wizard instead of single modal (see UI Mockups: "Mobile Draw Generation Wizard")
- Step 1: Review entries (entry count, format, byes needed, member list)
- Step 2: Set round deadlines (optional date/time pickers for each round)
- Step 3: Confirm and generate (summary checklist, warning, generate button)
- Clear progress indicator (1/3, 2/3, 3/3)
- Fixed bottom navigation buttons (Back / Next or Generate)
- Each step is a full-screen view on mobile

**Overdue Match Management (Mobile):**
- Alert banner at top of admin view
- Tap to see overdue matches list
- Quick actions: Contact (opens phone/email), Walkover dropdown
- Full-screen modal for detailed resolution

#### Modal Behavior on Mobile

All modals on mobile should follow these patterns:

| Modal Type | Mobile Behavior |
|------------|-----------------|
| Confirmation (simple) | Bottom sheet, slides up from bottom |
| Form (1-3 fields) | Bottom sheet with keyboard avoidance |
| Form (complex) | Full-screen overlay with back button |
| Bracket detail | Full-screen overlay |
| Result entry | Bottom sheet with large input targets |

**Bottom Sheet Implementation:**
```typescript
// Use existing Radix Dialog with mobile-specific styling
// Includes safe area handling for notch/home indicator
<Dialog>
  <DialogContent className="
    sm:max-w-md
    max-sm:fixed max-sm:bottom-0 max-sm:left-0 max-sm:right-0
    max-sm:top-auto max-sm:rounded-t-xl max-sm:rounded-b-none
    max-sm:animate-slide-up
    max-sm:pb-[env(safe-area-inset-bottom)]
    max-sm:max-h-[calc(100vh-env(safe-area-inset-top))]
  ">
```

**Keyboard Avoidance (for forms with inputs):**
```typescript
// For bottom sheets with inputs, handle iOS keyboard push behavior
// Use viewport-based positioning that adjusts when keyboard appears
<DialogContent className="
  max-sm:max-h-[calc(100dvh-env(safe-area-inset-bottom))]
  max-sm:overflow-y-auto
">
  {/* Input fields will scroll into view when focused */}
</DialogContent>

// Alternative: Use visualViewport API for precise keyboard handling
useEffect(() => {
  const handleResize = () => {
    if (window.visualViewport) {
      document.documentElement.style.setProperty(
        '--keyboard-height',
        `${window.innerHeight - window.visualViewport.height}px`
      )
    }
  }
  window.visualViewport?.addEventListener('resize', handleResize)
  return () => window.visualViewport?.removeEventListener('resize', handleResize)
}, [])
```

#### Touch Gesture Specifications

| Gesture | Action | Context |
|---------|--------|---------|
| Tap | Select/Open | Everywhere |
| Long press | Context menu (optional) | Match cards (admin) |
| Swipe left on card | Reveal delete/archive | Competition/match cards (admin lists) |
| Swipe right on card | Reveal quick action | Match cards (mark complete) |
| Swipe left/right | Navigate rounds | Bracket view (horizontal mode) |
| Pull down | Refresh list | Competition/match lists |
| Pinch | Zoom bracket | Bracket view only |

**Gesture Conflict Resolution:**

The horizontal swipe gesture has different meanings depending on context:

| Context | Single-finger swipe left/right | Implementation |
|---------|-------------------------------|----------------|
| Competition list (admin) | Reveal delete/archive actions | Use swipeable card component |
| Match list (admin) | Reveal quick actions | Use swipeable card component |
| Bracket view (horizontal) | Navigate between rounds | Native scroll, no swipe actions on cards |
| Bracket view (vertical) | No horizontal swipe needed | Cards are full-width, no swipe actions |

**Key Rule**: Bracket view cards do NOT have swipe-to-reveal actions. Admin actions on matches in bracket view use tap → full-screen modal instead. This prevents gesture conflicts.

#### PWA & Offline Considerations

The app is already PWA-enabled. For matchplay:

**What Works Offline:**
- View previously loaded bracket data
- View competition list (cached)
- View opponent contact details (cached)
- Queue result submissions for sync

**What Requires Online:**
- Enter/withdraw from competition
- Submit match results (queued if offline)
- Generate draw (admin)
- View real-time updates

**Offline UX:**
```
┌────────────────────────────────────┐
│ ⚠️ You're offline                  │
│ Some features unavailable          │
│ [Dismiss]                          │
└────────────────────────────────────┘
```

**Background Sync (Service Worker):**
```typescript
// Queue result submission when offline
if (!navigator.onLine) {
  await saveToIndexedDB('pendingResults', { matchId, winnerId, result })
  showToast('Result saved - will submit when online')
}

// Sync when connection restored
self.addEventListener('sync', (event) => {
  if (event.tag === 'sync-results') {
    event.waitUntil(syncPendingResults())
  }
})
```

#### Responsive Breakpoints

| Breakpoint | Target Devices | Layout Strategy |
|------------|----------------|-----------------|
| < 640px | Phones (portrait) | Single column, bottom sheets, vertical bracket |
| 640-768px | Phones (landscape), small tablets | Single column, horizontal bracket, bottom sheets |
| 768-1024px | Tablets | Two columns where appropriate, side panels |
| > 1024px | Desktop/laptop | Full horizontal bracket, inline modals |

**Landscape Phone (640-768px) Special Handling:**
```typescript
// Detect orientation for bracket layout switching
const useOrientation = () => {
  const [isLandscape, setIsLandscape] = useState(false)

  useEffect(() => {
    const checkOrientation = () => {
      setIsLandscape(window.innerWidth > window.innerHeight && window.innerWidth < 768)
    }
    checkOrientation()
    window.addEventListener('resize', checkOrientation)
    return () => window.removeEventListener('resize', checkOrientation)
  }, [])

  return isLandscape
}

// In bracket component
const isLandscapePhone = useOrientation()
return isLandscapePhone ? <HorizontalBracket /> : <VerticalBracket />
```

**Landscape Benefits:**
- Horizontal bracket fits naturally in landscape viewport
- More rounds visible without scrolling
- Competition cards can use 2-column grid
- Ideal for reviewing full bracket at a glance

#### Mobile Testing Requirements

Before each stage review, verify:

- [ ] All touch targets ≥ 48x48px
- [ ] No horizontal scroll on main content (except bracket)
- [ ] Forms work with mobile keyboard (no obscured inputs)
- [ ] Bottom sheets don't overflow viewport
- [ ] Pull-to-refresh works on lists
- [ ] Back gesture (iOS swipe, Android back) works correctly
- [ ] Works in both portrait and landscape
- [ ] Performance acceptable on 3G connection (test with throttling)
- [ ] Safe area insets respected (notch, home indicator)
- [ ] Skeleton loaders shown during data fetch

#### Mobile Loading States

Mobile users on slow/patchy connections (common on golf courses) need clear feedback:

**Skeleton Patterns:**
```
Competition List:
┌──────────────────────────┐
│ ████████████ ███████    │  ← Title skeleton
│ ████████ ████           │  ← Subtitle skeleton
│ ██████████████████████  │  ← Progress bar skeleton
└──────────────────────────┘
(Show 3 card skeletons)

Bracket View:
┌─────────────────────────────────────────┐
│ ROUND 1        ROUND 2        ROUND 3   │
│ ┌─────────┐   ┌─────────┐              │
│ │ ██████  │   │         │              │
│ │ ██████  │───│ ██████  │              │
│ └─────────┘   │ ██████  │──            │
│ ┌─────────┐   └─────────┘              │
│ │ ██████  │                            │
│ │ ██████  │───                         │
│ └─────────┘                            │
└─────────────────────────────────────────┘
(Pulsing placeholder blocks)

Match Detail:
┌──────────────────────────┐
│ ← ██████████████        │
│                          │
│  ┌────────────────────┐ │
│  │ ████████████████   │ │
│  │ ████████           │ │
│  └────────────────────┘ │
│         VS               │
│  ┌────────────────────┐ │
│  │ ████████████████   │ │
│  │ ████████           │ │
│  └────────────────────┘ │
└──────────────────────────┘
```

**Loading State Rules:**
1. Never show spinner without context text
2. Skeleton loaders for initial page load
3. Inline spinner for button actions (submit result, enter competition)
4. Optimistic UI for result submission (show success immediately, sync in background)
5. Pull-to-refresh shows spinner at top, content remains visible

#### Mobile Admin Access
- Admin dashboard cards stacked vertically
- Competition list with tap-to-expand cards
- Bracket view: vertical stack with collapsible rounds
- Match editing via full-screen modal
- Overdue alerts as dismissible banner

### Navigation Updates Required (Phase 0)

Before implementation begins, these files need navigation updates:

- [ ] `/app/dashboard/page.tsx` - Add "My Competitions" card
- [ ] `/components/user-menu.tsx` - Add "Competitions" menu item (members only)
- [ ] `/app/admin/dashboard/page.tsx` - Add competition stats and navigation card
- [ ] *(Optional)* Create `/components/admin-nav.tsx` - Persistent admin navigation bar

**Required Icons**:
- `Trophy` from `lucide-react` (already available in project)

---

## Database Schema

### New Prisma Models

Add to `/prisma/schema.prisma`:

```prisma
model Competition {
  id                  String              @id @default(cuid())
  name                String
  description         String?
  startDate           DateTime
  endDate             DateTime?
  entryDeadline       DateTime            // ⚠️ CRITICAL: Deadline for members to enter (set by admin)
  status              String              @default("open") // 'open' | 'draw_made' | 'in_progress' | 'completed' | 'cancelled' | 'archived'
  // Note: Use status === 'archived' for soft delete - preserves history while hiding from default views
  maxEntries          Int?                // Optional cap on entries
  format              String              @default("single_elimination") // For future: 'single_elimination' | 'double_elimination'
  // Note: Use drawGeneratedAt !== null to check if draw is generated (no redundant boolean)
  drawGeneratedAt     DateTime?
  drawGeneratedBy     String?             // Admin user ID who generated draw
  createdAt           DateTime            @default(now())
  updatedAt           DateTime            @updatedAt
  createdBy           String?             // Admin user ID (nullable if admin deleted)
  creator             User?               @relation("CompetitionCreator", fields: [createdBy], references: [id], onDelete: SetNull)
  entries             CompetitionEntry[]
  matches             Match[]

  @@map("competitions")
}

model CompetitionEntry {
  id              String      @id @default(cuid())
  competitionId   String
  userId          String
  enteredAt       DateTime    @default(now())
  withdrawn       Boolean     @default(false)
  withdrawnAt     DateTime?
  withdrawnReason String?
  seedPosition    Int?        // For future: seeding based on handicap
  createdAt       DateTime    @default(now())
  updatedAt       DateTime    @updatedAt
  competition     Competition @relation(fields: [competitionId], references: [id], onDelete: Cascade)
  user            User        @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@unique([competitionId, userId]) // Prevent duplicate entries
  @@map("competition_entries")
}

model Match {
  id              String      @id @default(cuid())
  competitionId   String
  roundNumber     Int         // 1 = first round, 2 = second round, etc. Final = max round
  matchNumber     Int         // Position within round (1, 2, 3, etc.)
  player1Id       String?     // Null if bye - Player 1 has HOME TIE (chooses venue)
  player2Id       String?     // Null if bye - Player 2 is away
  winnerId        String?     // Set when match is completed
  resultNotes     String?     // e.g., "3&2", "Won on 18th", "Opponent withdrew"
  status          String      @default("pending") // 'pending' | 'ready' | 'in_progress' | 'completed' | 'walkover' | 'cancelled'
  roundDeadline   DateTime?   // Play-by date for this match - see "Round Deadline Behavior" section below
  scheduledDate   DateTime?   // Optional: when match should be played by
  completedAt     DateTime?
  reportedBy      String?     // User ID who reported result (for dispute tracking)
  reportedAt      DateTime?
  adminVerified   Boolean     @default(false)
  verifiedBy      String?     // Admin user ID who verified result
  verifiedAt      DateTime?
  createdAt       DateTime    @default(now())
  updatedAt       DateTime    @updatedAt
  competition     Competition @relation(fields: [competitionId], references: [id], onDelete: Cascade)
  player1         User?       @relation("MatchPlayer1", fields: [player1Id], references: [id], onDelete: SetNull)  // HOME TIE
  player2         User?       @relation("MatchPlayer2", fields: [player2Id], references: [id], onDelete: SetNull)  // AWAY
  winner          User?       @relation("MatchWinner", fields: [winnerId], references: [id], onDelete: SetNull)

  @@unique([competitionId, roundNumber, matchNumber])
  @@map("matches")
}

// NOTE: Player 1 (player1Id) always has the HOME TIE and chooses the venue for the match
// NOTE: Use competition.drawGeneratedAt !== null to check if draw exists (no redundant boolean)
```

### Updated User Model

Add these relations to the existing `User` model:

```prisma
model User {
  // ... existing fields ...
  competitionEntries    CompetitionEntry[]
  competitionsCreated   Competition[]      @relation("CompetitionCreator")
  matchesAsPlayer1      Match[]            @relation("MatchPlayer1")
  matchesAsPlayer2      Match[]            @relation("MatchPlayer2")
  matchesWon            Match[]            @relation("MatchWinner")
}
```

### Migration Command

```bash
npx prisma migrate dev --name add_matchplay_competitions
```

### Round Deadline Behavior

The `roundDeadline` field on Match enables admin to set play-by dates for each round.

**How It Works**:
- Admin sets deadline when generating draw (optional, can be per-round or all at once)
- Deadline is displayed to both players: "Play by: 15 Apr 2025"
- Countdown shows time remaining

**When Deadline Expires**:
1. Match status remains 'ready' (no auto-walkover)
2. Admin receives notification: "Match overdue: Player A vs Player B"
3. Admin dashboard shows overdue matches highlighted in red
4. Admin can then:
   - Contact players to chase result
   - Award walkover to either player
   - Extend deadline
   - Cancel match (if both unresponsive)

**Admin Force Walkover**:
```typescript
// Admin endpoint to force walkover after deadline
PUT /api/admin/competitions/[id]/matches/[matchId]
{
  status: 'walkover',
  winnerId: 'player1-or-player2-id',
  resultNotes: 'Walkover awarded - opponent unresponsive after deadline'
}
```

**Setting Deadlines**:
- **Per-round**: Admin sets deadline for each round when generating draw
- **Inherited**: Future rounds inherit deadline offset (e.g., "2 weeks per round")
- **Manual**: Admin can edit individual match deadlines anytime

**Auto-Suggested Deadlines** 🆕:
When admin generates the draw, the system suggests round deadlines based on:
- Competition start date and end date
- Number of rounds in the bracket
- Even distribution of time across rounds

Example for a 16-player bracket (4 rounds) running March 1 - May 31 (92 days):
| Round | Suggested Deadline | Calculation |
|-------|-------------------|-------------|
| Round 1 | March 24 | ~3 weeks from start |
| Quarter Finals | April 14 | ~3 weeks after R1 |
| Semi Finals | May 5 | ~3 weeks after QF |
| Final | May 26 | ~3 weeks after SF |

- Suggestions are **pre-filled but editable** - admin can adjust any date
- If no end date set, defaults to 2 weeks per round
- Admin can also choose "No deadlines" to skip this entirely

**No Auto-Walkover**: We don't automatically award walkovers because:
- Either player could be at fault
- Admin should investigate before deciding
- Avoids unfair outcomes from technical issues

---

## API Endpoints

### Member Endpoints

#### `GET /api/matchplay`
- **Purpose**: List all active competitions (member view)
- **Auth**: Required (any authenticated user)
- **Query Params**: `status` (optional): 'open' | 'in_progress' | 'completed'
- **Response**:
```typescript
{
  competitions: [{
    id: string
    name: string
    description: string
    entryDeadline: string
    status: string
    totalEntries: number
    userEntered: boolean
    userEntry: { id: string, enteredAt: string } | null
  }]
}
```

#### `POST /api/matchplay/[id]/enter`
- **Purpose**: Member opts into competition
- **Auth**: Required (member only)
- **Validation**:
  - Competition exists and status is 'open'
  - **⚠️ Entry deadline not passed** (`new Date() <= competition.entryDeadline`)
  - User not already entered
  - Max entries not reached (if set)
- **Error Responses**:
  - `409`: "Entry deadline has passed (deadline was {date})"
  - `409`: "You have already entered this competition"
  - `409`: "Competition is full (max {max} entries)"
- **Response**: `{ success: true, entry: CompetitionEntry }`

#### `DELETE /api/matchplay/[id]/enter`
- **Purpose**: Member withdraws from competition
- **Auth**: Required (member only)
- **Validation**:
  - Entry exists
  - **⚠️ Entry deadline not passed** (can't withdraw after deadline)
  - Draw not yet generated (can't withdraw after draw)
- **Error Responses**:
  - `409`: "Entry deadline has passed, cannot withdraw"
  - `409`: "Draw already generated, cannot withdraw"
- **Response**: `{ success: true }`

#### `GET /api/matchplay/[id]/bracket`
- **Purpose**: View competition bracket
- **Auth**: Required (any authenticated user)
- **Response**:
```typescript
{
  competition: Competition
  rounds: [{
    roundNumber: number
    roundName: string // "Round 1", "Quarter Finals", "Semi Finals", "Final"
    matches: [{
      id: string
      player1: { id, name, handicap, profileImageUrl } | null
      player2: { id, name, handicap, profileImageUrl } | null
      winner: { id, name } | null
      resultNotes: string | null
      status: 'pending' | 'ready' | 'completed'
    }]
  }]
  userMatches: Match[] // Current user's matches in this competition
}
```
- **Note**: Include `profileImageUrl` for each player to enable photo display in bracket UI

#### `POST /api/matchplay/[id]/matches/[matchId]/result`
- **Purpose**: Report match result
- **Auth**: Required (must be player in match)
- **Body**:
```typescript
{
  winnerId: string
  resultNotes?: string // e.g., "3&2"
}
```
- **Logic**:
  - Update match with winner
  - If admin reporting: set adminVerified = true
  - If player reporting: set adminVerified = false
  - Progress winner to next round automatically

### Admin Endpoints

#### `POST /api/admin/competitions`
- **Purpose**: Create new competition
- **Auth**: Required (admin only)
- **Body**:
```typescript
{
  name: string                // Required: Competition name
  description?: string        // Optional: Description
  startDate: string          // Required: Competition start date (ISO 8601)
  endDate?: string           // Optional: Competition end date
  entryDeadline: string      // ⚠️ Required: Deadline for member entry (ISO 8601)
  maxEntries?: number        // Optional: Cap on entries (default: unlimited)
}
```
- **Validation**:
  - `entryDeadline` must be a future date/time
  - `entryDeadline` must be before `startDate`
  - `startDate` must be before `endDate` (if provided)
  - `maxEntries` must be >= 2 (if provided)
- **Error Responses**:
  - `400`: "Entry deadline must be in the future"
  - `400`: "Entry deadline must be before start date"
  - `400`: "Start date must be before end date"
- **Response**: `{ success: true, competition: Competition }`

#### `GET /api/admin/competitions`
- **Purpose**: List all competitions (admin view with full details)
- **Auth**: Required (admin only)
- **Response**: Full competition list with entry counts

#### `PUT /api/admin/competitions/[id]`
- **Purpose**: Update competition details
- **Auth**: Required (admin only)
- **Validation Rules**:
  - **Before draw generated**: All fields can be edited
  - **After draw generated** (`drawGeneratedAt !== null`):
    - ❌ Cannot change: `entryDeadline`, `maxEntries`, `startDate`
    - ✅ Can change: `name`, `description`, `endDate`
  - Rationale: Changing entries/deadline after draw would invalidate the bracket

#### `DELETE /api/admin/competitions/[id]`
- **Purpose**: Delete competition and all associated data
- **Auth**: Required (admin only)
- **Cascade Behavior**: Deletes all related records:
  - All `CompetitionEntry` records (member entries)
  - All `Match` records (bracket matches)
  - Competition record itself
- **Warning Levels** (based on competition state):

  **Level 1 - Safe Delete** (status: 'open', no entries):
  ```
  "Delete competition '{name}'?"
  "No members have entered yet."
  [Cancel] [Delete]
  ```

  **Level 2 - Moderate Warning** (status: 'open', has entries, no draw):
  ```
  ⚠️ "Delete competition '{name}'?"
  "This will remove {X} member entries."
  "Members: {list of names}"
  [Cancel] [Delete Competition]
  ```

  **Level 3 - Strong Warning** (status: 'draw_made' or 'in_progress', has matches):
  ```
  ⚠️⚠️ "Delete competition '{name}'?"
  "This will permanently delete:
   • {X} member entries
   • {Y} bracket matches ({Z} completed)
   • All match results and history"

  "⚠️ This action cannot be undone!"

  Type 'DELETE' to confirm: [_______]
  [Cancel] [Delete Competition]
  ```

  **Level 4 - Archive Suggestion** (status: 'completed'):
  ```
  "Competition '{name}' is completed."
  "Consider archiving instead of deleting to preserve history."

  [Cancel] [Archive Competition] [Delete Anyway]
  ```

- **Response**:
  - Success: `{ success: true, message: 'Competition deleted', deletedEntries: X, deletedMatches: Y }`
  - Error: `{ error: 'Competition not found' }` (404)

#### `POST /api/admin/competitions/[id]/generate-draw`
- **Purpose**: Generate tournament bracket
- **Auth**: Required (admin only)
- **Validation**:
  - Status is 'open'
  - At least 2 entries
  - Draw not already generated
- **Algorithm**:
  1. Get all non-withdrawn entries
  2. Determine bracket size (next power of 2: 2, 4, 8, 16, 32)
  3. Calculate number of byes needed
  4. Randomize entry order (or seed by handicap in future)
  5. Create Match records for all rounds
  6. Assign byes to first round
  7. Winners of bye matches automatically progress

#### `PUT /api/admin/competitions/[id]/matches/[matchId]`
- **Purpose**: Admin manually adjusts match or verifies result
- **Auth**: Required (admin only)
- **Body**:
```typescript
{
  player1Id?: string
  player2Id?: string
  winnerId?: string
  resultNotes?: string
  adminVerified?: boolean
}
```

#### `GET /api/admin/competitions/[id]/entries`
- **Purpose**: View all entries with member details
- **Auth**: Required (admin only)
- **Response**: Full entry list with user details

#### `POST /api/admin/competitions/[id]/entries` 🆕
- **Purpose**: Admin adds a member to competition (bypasses deadline)
- **Auth**: Required (admin only)
- **Body**: `{ memberId: string }`
- **Validation**:
  - Competition must be in `open` status (draw not yet generated)
  - Member must not already be entered
  - Member must exist and be active
- **Errors**:
  - `400`: "Member already entered in this competition"
  - `400`: "Cannot add entries after draw has been generated"
  - `404`: "Member not found"
- **Response**: `{ success: true, entry: CompetitionEntry }`

#### `DELETE /api/admin/competitions/[id]/entries/[entryId]` 🆕
- **Purpose**: Admin removes a member from competition
- **Auth**: Required (admin only)
- **Validation**:
  - Competition must be in `open` status (draw not yet generated)
- **Errors**:
  - `400`: "Cannot remove entries after draw has been generated"
  - `404`: "Entry not found"
- **Response**: `{ success: true }`

---

## Component Architecture

### Admin Pages

#### `/app/admin/competitions/page.tsx`
- List all competitions with management actions
- Card-based list (follow admin dashboard pattern)
- Filter by status (open/in_progress/completed)
- Quick stats: entries count, matches completed
- Action buttons: View Details, Edit, Generate Draw, Delete

#### `/app/admin/competitions/create/page.tsx`
- Create new competition form
- Form with Zod validation
- Date pickers for startDate, endDate, entryDeadline
- Optional maxEntries field
- Success redirect to competition details

#### `/app/admin/competitions/[id]/page.tsx`
- Competition management dashboard
- Tabs:
  1. **Entries Tab**: List of entered members with add/remove functionality 🆕
     - Shows all current entries with member details
     - "Add Member" button opens member search modal (reuse `MemberSearchSelect` component)
     - Remove button on each entry row (with confirmation)
     - Add/remove only available when competition status is `open`
  2. **Bracket Tab**: Visual bracket with match management
  3. **Matches Tab**: Table view of all matches with status filters
- Action buttons: Generate Draw, Edit Competition, Close Competition

### Admin Components

- **`/components/admin-competition-list.tsx`**: Competition cards for admin dashboard
- **`/components/competition-edit-modal.tsx`**: Modal for editing competition details
- **`/components/admin-add-entry-modal.tsx`**: Modal for admin to add member to competition 🆕
  - Uses existing `MemberSearchSelect` component for member search
  - Validates member not already entered
  - Calls `POST /api/admin/competitions/[id]/entries`
- **`/components/competition-delete-button.tsx`**: Delete competition with 4-level warning system
  - Fetches competition details (entry count, match count, status)
  - Shows appropriate warning based on competition state
  - Requires typing 'DELETE' for competitions with matches
  - Suggests archiving for completed competitions
  - Displays cascade deletion details (X entries, Y matches)
  - Calls `DELETE /api/admin/competitions/[id]` on confirmation
- **`/components/draw-generator-modal.tsx`**: Modal for generating/confirming draw
- **`/components/bracket-viewer.tsx`**: Visual tournament bracket display
- **`/components/match-result-modal.tsx`**: Modal for recording/editing match results

### Member Pages

#### `/app/member/competitions/page.tsx`
- Member view of all competitions
- List active competitions (open + in_progress)
- Show user's entry status
- Enter/withdraw buttons
- View bracket link

#### `/app/competitions/[id]/page.tsx`
- Public competition bracket view
- Full bracket visualization
- Highlight current user's matches
- Show match results
- Report result button (if user is in match)

### Member Components

- **`/components/competition-card.tsx`**: Individual competition card for member view
- **`/components/competition-enter-button.tsx`**: Enter/withdraw functionality with confirmation

### Shared Components (Existing)

- **`/components/profile-avatar.tsx`**: Display member profile photos with initials fallback
  - **Usage in competitions**: Display photos next to player names in brackets, match details, and entry lists
  - **Sizes**: `sm` (24px) for bracket slots, `md` (40px) for match details, `lg` (64px) for winner displays
  - **Props**: `user: { name, profileImageUrl }`, `size`, `className`
  - **Features**: Automatic initials generation, consistent color by name hash, Vercel Blob URL support

**Profile Photo Integration Points:**
| Component | Photo Usage | Size |
|-----------|-------------|------|
| `bracket-viewer.tsx` | Next to player names in bracket slots | `sm` |
| `match-result-modal.tsx` | Header showing both players | `md` |
| Admin entries list | Entry list showing all entrants | `sm` |
| Competition winner card | Champion display with trophy | `lg` |
| "Your Next Match" card | Opponent details | `md` |

---

## UI Flow Descriptions

### Admin Journey

**Creating a Competition:**
1. Navigate to `/admin/competitions`
2. Click "Create Competition" → `/admin/competitions/create`
3. Fill form: name, description, dates, entry deadline, max entries
4. Submit → Validation → Success toast → Redirect to `/admin/competitions/[id]`

**Generating Draw:**
1. Once entry deadline passed, click "Generate Draw" button
2. Modal opens showing entry count and bracket size
3. Confirm → API generates matches → Success → Bracket displayed
4. Status changes to "draw_made"

**Managing Matches:**
1. View "Bracket" or "Matches" tab
2. Click match → Match detail modal
3. Enter result → Winner progresses automatically → Status updates

### Member Journey

**Entering Competition:**
1. Navigate to `/member/competitions`
2. View available competitions
3. Click "Enter Competition" → Confirmation → API call → Success toast
4. Button changes to "Withdraw"

**Viewing Bracket:**
1. Click "View Bracket" on competition card
2. Navigate to `/competitions/[id]`
3. See full bracket with user's matches highlighted

**Playing Matches:**
1. Play match with opponent
2. Navigate to bracket → Click own match
3. Click "Report Result" → Modal opens
4. Select winner, add notes → Submit
5. Success → Admin reviews → Match marked complete

---

## Matchplay Logic

### Draw Generation Algorithm

**Location**: `/lib/matchplay-utils.ts`

```typescript
export function generateBracket(entries: User[]): BracketStructure {
  const entryCount = entries.length

  // 1. Calculate bracket size (next power of 2)
  const bracketSize = Math.pow(2, Math.ceil(Math.log2(entryCount)))
  const byesNeeded = bracketSize - entryCount

  // 2. Randomize entries (or seed by handicap)
  const shuffledEntries = [...entries].sort(() => Math.random() - 0.5)

  // 3. Calculate number of rounds
  const totalRounds = Math.log2(bracketSize)

  // 4. Create first round matches with bye distribution
  // 5. Create empty matches for subsequent rounds
  // (See full implementation in codebase)

  return { matches: allMatches, totalRounds, bracketSize, byesNeeded }
}
```

### Bye Assignment Algorithm

**Problem**: When entries don't fill a power-of-2 bracket, some players need byes (auto-advance to round 2).

**Algorithm**: Distribute byes evenly across the bracket to avoid clustering.

```typescript
/**
 * Assigns bye positions in a bracket to ensure balanced distribution.
 * Byes are placed in alternating positions starting from position 1.
 *
 * Example: 5 entries in 8-bracket (3 byes needed)
 * - Match 1: Player A vs BYE → Player A advances
 * - Match 2: Player B vs Player C
 * - Match 3: Player D vs BYE → Player D advances
 * - Match 4: Player E vs BYE → Player E advances
 *
 * This ensures byes are spread across both halves of the bracket.
 */
export function assignByes(
  entries: User[],
  bracketSize: number
): { matchups: Matchup[], byePositions: number[] } {
  const byesNeeded = bracketSize - entries.length
  const firstRoundMatches = bracketSize / 2

  // Calculate bye positions - spread evenly
  // For 3 byes in 4 matches: positions 1, 3, 4 (alternating, then fill)
  const byePositions: number[] = []

  if (byesNeeded > 0) {
    // Start with odd positions (1, 3, 5, 7...)
    for (let i = 1; i <= firstRoundMatches && byePositions.length < byesNeeded; i += 2) {
      byePositions.push(i)
    }
    // Then even positions if more byes needed (2, 4, 6, 8...)
    for (let i = 2; i <= firstRoundMatches && byePositions.length < byesNeeded; i += 2) {
      byePositions.push(i)
    }
  }

  // Create matchups
  const matchups: Matchup[] = []
  let entryIndex = 0

  for (let matchNum = 1; matchNum <= firstRoundMatches; matchNum++) {
    if (byePositions.includes(matchNum)) {
      // This match has a bye - player1 gets bye, auto-advances
      matchups.push({
        matchNumber: matchNum,
        player1Id: entries[entryIndex++].id,
        player2Id: null,  // BYE
        status: 'walkover',
        winnerId: entries[entryIndex - 1].id  // Auto-advance
      })
    } else {
      // Normal match - two players
      matchups.push({
        matchNumber: matchNum,
        player1Id: entries[entryIndex++].id,
        player2Id: entries[entryIndex++].id,
        status: 'ready',
        winnerId: null
      })
    }
  }

  return { matchups, byePositions }
}
```

**Bye Distribution Examples**:

| Entries | Bracket | Byes | Bye Positions | Result |
|---------|---------|------|---------------|--------|
| 2 | 2 | 0 | - | 1 match (Final) |
| 3 | 4 | 1 | Match 1 | Player 1 advances, Match 2 plays normally |
| 5 | 8 | 3 | Matches 1, 3, 4 | Spread across bracket halves |
| 6 | 8 | 2 | Matches 1, 3 | One bye per half |
| 7 | 8 | 1 | Match 1 | Single bye in top half |
| 9 | 16 | 7 | 1, 3, 5, 7, 2, 4, 6 | Spread evenly |

**Key Principle**: Odd-numbered match positions get byes first (1, 3, 5...), then even positions (2, 4, 6...). This ensures byes don't cluster in one half of the bracket.

### Match Result Progression

**Location**: `/lib/matchplay-utils.ts`

```typescript
export async function progressWinner(match: Match, winnerId: string, prisma: PrismaClient) {
  // 1. Validate winner is player1 or player2
  // 2. Update current match
  // 3. Find next round match
  // 4. Determine if winner goes to player1 or player2 slot
  // 5. Update next match with winner
  // 6. If final: mark competition as completed
}
```

### Automatic Progression Technology

#### Technology Stack

The automatic progression system uses **server-side backend logic** that runs immediately when a match result is submitted. No manual intervention or scheduled jobs required.

**Core Technologies:**
- **Node.js** - Server runtime environment
- **TypeScript** - Type-safe code with compile-time checks
- **Prisma ORM** - Database abstraction and query builder
- **PostgreSQL** - Relational database for data persistence
- **Database Transactions** - ACID compliance ensures data integrity

#### How It Works: Complete Flow

```
┌─────────────────────────────────────────────────────────────┐
│  STEP 1: User Reports Result (Browser/Client)              │
├─────────────────────────────────────────────────────────────┤
│  Member clicks "Report Result"                              │
│  Selects winner: John Murphy                                │
│  Adds notes: "4&3"                                          │
│  Clicks Submit                                              │
└─────────────────────────────────────────────────────────────┘
                        ↓
                   [HTTP POST Request]
                        ↓
┌─────────────────────────────────────────────────────────────┐
│  STEP 2: API Endpoint Receives Request (Server)            │
├─────────────────────────────────────────────────────────────┤
│  POST /api/matchplay/[id]/matches/[matchId]/result         │
│                                                             │
│  Request Body: {                                            │
│    winnerId: "user123",                                     │
│    resultNotes: "4&3"                                       │
│  }                                                          │
│                                                             │
│  Validation:                                                │
│  ✓ User is authenticated                                    │
│  ✓ User is player in this match                            │
│  ✓ Match is in 'ready' or 'in_progress' state             │
│  ✓ Winner is player1 or player2                            │
└─────────────────────────────────────────────────────────────┘
                        ↓
          [Database Transaction Begins]
                        ↓
┌─────────────────────────────────────────────────────────────┐
│  STEP 3: Update Current Match (Atomic Operation)           │
├─────────────────────────────────────────────────────────────┤
│  await prisma.match.update({                                │
│    where: { id: matchId },                                  │
│    data: {                                                  │
│      winnerId: "user123",                                   │
│      resultNotes: "4&3",                                    │
│      status: "completed",                                   │
│      completedAt: new Date(),                               │
│      reportedBy: session.user.id,                           │
│      reportedAt: new Date(),                                │
│      adminVerified: session.user.role === 'admin'           │
│    }                                                         │
│  })                                                         │
└─────────────────────────────────────────────────────────────┘
                        ↓
         [Automatic Progression Logic]
                        ↓
┌─────────────────────────────────────────────────────────────┐
│  STEP 4: Calculate Next Round Position                     │
├─────────────────────────────────────────────────────────────┤
│  Current Match Data:                                        │
│  - Round: 2 (Round of 16)                                  │
│  - Match Number: 3                                          │
│                                                             │
│  Next Match Calculation:                                    │
│  - nextRound = currentRound + 1                            │
│  - nextMatchNumber = Math.ceil(matchNumber / 2)            │
│  - isOddMatch = matchNumber % 2 === 1                     │
│                                                             │
│  Example:                                                   │
│  - Current: Round 2, Match 3                               │
│  - Next: Round 3, Match 2                                  │
│  - Slot: Match 3 is odd → player1Id slot                  │
└─────────────────────────────────────────────────────────────┘
                        ↓
          [Database Query]
                        ↓
┌─────────────────────────────────────────────────────────────┐
│  STEP 5: Find Next Round Match                             │
├─────────────────────────────────────────────────────────────┤
│  const nextMatch = await prisma.match.findFirst({          │
│    where: {                                                 │
│      competitionId: match.competitionId,                    │
│      roundNumber: nextRound,                                │
│      matchNumber: nextMatchNumber                           │
│    }                                                         │
│  })                                                         │
│                                                             │
│  if (!nextMatch) {                                          │
│    // This was the FINAL - tournament complete!            │
│    await prisma.competition.update({                        │
│      where: { id: competitionId },                          │
│      data: { status: 'completed' }                          │
│    })                                                        │
│    return { tournamentComplete: true }                      │
│  }                                                          │
└─────────────────────────────────────────────────────────────┘
                        ↓
          [Update Next Match]
                        ↓
┌─────────────────────────────────────────────────────────────┐
│  STEP 6: Place Winner in Next Match (Atomic Update)        │
├─────────────────────────────────────────────────────────────┤
│  const updateField = isOddMatch ? 'player1Id' : 'player2Id' │
│                                                             │
│  const updatedMatch = await prisma.match.update({          │
│    where: { id: nextMatch.id },                             │
│    data: {                                                  │
│      [updateField]: winnerId,                               │
│      status: (nextMatch.player1Id && nextMatch.player2Id)   │
│                ? 'ready' : 'pending'                        │
│    }                                                         │
│  })                                                         │
│                                                             │
│  ✅ Winner automatically placed in next round!             │
└─────────────────────────────────────────────────────────────┘
                        ↓
          [Transaction Commits]
                        ↓
┌─────────────────────────────────────────────────────────────┐
│  STEP 7: Response & UI Update                              │
├─────────────────────────────────────────────────────────────┤
│  API Response: {                                            │
│    success: true,                                           │
│    message: "Result recorded, winner advanced!",            │
│    match: updatedMatch                                      │
│  }                                                          │
│                                                             │
│  Frontend receives response:                                │
│  - Shows success message                                    │
│  - Refreshes bracket view                                   │
│  - Winner's name appears in next round                      │
│  - Match status updates to "Ready" (if opponent set)        │
└─────────────────────────────────────────────────────────────┘
```

#### Database State Changes

**Before Result Submission:**
```
Match Table:
┌────────────┬──────────┬──────────┬──────────┬──────────┬─────────┬──────────┐
│ matchId    │ round    │ matchNum │ player1  │ player2  │ winner  │ status   │
├────────────┼──────────┼──────────┼──────────┼──────────┼─────────┼──────────┤
│ qf-match-1 │ 3 (QF)   │ 1        │ NULL     │ NULL     │ NULL    │ pending  │ ← Next
│ r2-match-3 │ 2 (R2)   │ 3        │ user456  │ user123  │ NULL    │ ready    │ ← Current
└────────────┴──────────┴──────────┴──────────┴──────────┴─────────┴──────────┘
```

**After Automatic Progression:**
```
Match Table:
┌────────────┬──────────┬──────────┬──────────┬──────────┬─────────┬──────────┐
│ matchId    │ round    │ matchNum │ player1  │ player2  │ winner  │ status   │
├────────────┼──────────┼──────────┼──────────┼──────────┼─────────┼──────────┤
│ qf-match-1 │ 3 (QF)   │ 1        │ user123  │ NULL     │ NULL    │ pending  │ ← Updated!
│ r2-match-3 │ 2 (R2)   │ 3        │ user456  │ user123  │ user123 │completed │ ← Completed
└────────────┴──────────┴──────────┴──────────┴──────────┴─────────┴──────────┘
```

#### Implementation Code Example

**File**: `/app/api/matchplay/[id]/matches/[matchId]/result/route.ts`

```typescript
export async function POST(request: NextRequest) {
  const session = await getServerSession(authOptions)
  const { winnerId, resultNotes } = await request.json()

  // Validation
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  // Use transaction for data integrity
  const result = await prisma.$transaction(async (tx) => {
    // 1. Get current match
    const match = await tx.match.findUnique({
      where: { id: matchId },
      include: { competition: true }
    })

    if (!match) {
      throw new Error('Match not found')
    }

    // 2. Validate winner
    if (winnerId !== match.player1Id && winnerId !== match.player2Id) {
      throw new Error('Winner must be one of the match players')
    }

    // 3. Update current match
    const completedMatch = await tx.match.update({
      where: { id: matchId },
      data: {
        winnerId,
        resultNotes,
        status: 'completed',
        completedAt: new Date(),
        reportedBy: session.user.id,
        reportedAt: new Date(),
        adminVerified: session.user.role === 'admin'
      }
    })

    // 4. Calculate next round position
    const nextRound = match.roundNumber + 1
    const nextMatchNumber = Math.ceil(match.matchNumber / 2)
    const isOddMatch = match.matchNumber % 2 === 1

    // 5. Find next match
    const nextMatch = await tx.match.findFirst({
      where: {
        competitionId: match.competitionId,
        roundNumber: nextRound,
        matchNumber: nextMatchNumber
      }
    })

    // 6. Handle final match
    if (!nextMatch) {
      await tx.competition.update({
        where: { id: match.competitionId },
        data: { status: 'completed' }
      })
      return { completedMatch, tournamentComplete: true }
    }

    // 7. Place winner in next match
    const updateField = isOddMatch ? 'player1Id' : 'player2Id'
    const updatedNextMatch = await tx.match.update({
      where: { id: nextMatch.id },
      data: {
        [updateField]: winnerId,
        status: (nextMatch.player1Id || nextMatch.player2Id) ? 'ready' : 'pending'
      }
    })

    return { completedMatch, nextMatch: updatedNextMatch }
  })

  return NextResponse.json({
    success: true,
    message: 'Result recorded, winner advanced to next round',
    data: result
  })
}
```

#### Performance Characteristics

- **Speed**: < 200ms for entire progression
- **Database Queries**: 2-4 queries per result submission
- **Transaction Safety**: All-or-nothing updates (no partial states)
- **Concurrency**: Database locks prevent race conditions
- **Scalability**: Handles 32-player tournaments with ease

#### Special Cases Handling

**1. Bye Matches (Automatic at Draw Generation):**
```typescript
// When bracket is generated with odd numbers:
{
  roundNumber: 1,
  matchNumber: 1,
  player1Id: "user123",
  player2Id: null,        // BYE
  winnerId: "user123",    // Auto-winner
  status: "walkover",
  resultNotes: "Bye - automatic progression"
}
// Winner automatically placed in next round during draw generation
```

**2. Mid-Tournament Withdrawals:**
```typescript
// When a player withdraws after draw:
await prisma.match.update({
  where: { id: matchId },
  data: {
    winnerId: opponentId,      // Opponent wins by default
    status: "walkover",
    resultNotes: "Opponent withdrew",
    completedAt: new Date()
  }
})
// Then progressWinner() runs, placing opponent in next round
```

**3. Tournament Completion:**
```typescript
// When final match completed:
if (!nextMatch) {
  await prisma.competition.update({
    where: { id: competitionId },
    data: {
      status: 'completed',
      updatedAt: new Date()
    }
  })
  // No next match to progress to - tournament done!
}
```

#### Race Condition Prevention

**Problem**: Two players submit result simultaneously
```typescript
// Player A submits: John wins
// Player B submits: Mary wins (at same time)
```

**Solution**: Database transaction + row-level locking
```typescript
await prisma.$transaction(async (tx) => {
  // Prisma/PostgreSQL automatically locks the row
  const match = await tx.match.update({
    where: { id: matchId },
    data: { winnerId }
  })
  // First transaction succeeds, second fails with conflict error
})
```

**Result**:
- First submission wins
- Second submission gets error: "Match already completed"
- No data corruption

#### Error Handling

```typescript
try {
  await progressWinner(match, winnerId, prisma)
} catch (error) {
  if (error.code === 'P2025') {
    // Prisma: Record not found
    return NextResponse.json({
      error: 'Match not found or already completed'
    }, { status: 404 })
  }

  if (error.code === 'P2002') {
    // Prisma: Unique constraint violation
    return NextResponse.json({
      error: 'Conflict: Result already submitted'
    }, { status: 409 })
  }

  // Log error for debugging
  console.error('Progression error:', error)

  return NextResponse.json({
    error: 'Failed to process result'
  }, { status: 500 })
}
```

#### Testing Strategy

**Unit Tests** (`/tests/matchplay-utils.test.ts`):
```typescript
describe('progressWinner', () => {
  it('should place winner in correct next round slot', async () => {
    // Test odd match number → player1Id slot
  })

  it('should mark match as ready when both players set', async () => {
    // Test match status updates
  })

  it('should complete tournament when final match won', async () => {
    // Test competition status update
  })

  it('should handle concurrent submissions safely', async () => {
    // Test race condition prevention
  })
})
```

**Integration Tests**:
- Submit result for 16-player tournament
- Verify all winners progress correctly
- Test from first round to final
- Verify bracket integrity throughout

#### Monitoring & Logging

```typescript
// Log progression for audit trail
console.log({
  event: 'match_result_submitted',
  matchId: match.id,
  competitionId: match.competitionId,
  winnerId: winnerId,
  reportedBy: session.user.id,
  nextMatchId: nextMatch?.id,
  timestamp: new Date().toISOString()
})
```

### Round Names

```typescript
export function getRoundName(roundNumber: number, totalRounds: number): string {
  const roundsFromEnd = totalRounds - roundNumber

  if (roundsFromEnd === 0) return 'Final'
  if (roundsFromEnd === 1) return 'Semi Finals'
  if (roundsFromEnd === 2) return 'Quarter Finals'

  return `Round ${roundNumber}`
}
```

### Edge Cases

**Withdrawals After Draw:**
- Mark match as 'walkover'
- Opponent automatically progresses
- Update: `winnerId = opponent, status = 'completed', resultNotes = 'Opponent withdrew'`

**Disputes:**
- Player reports result: `adminVerified = false`
- Admin reviews in match management
- Admin can override or verify

---

## Implementation Stages (Review-as-You-Go Approach)

**Process**: Each stage is implemented, tested, and reviewed before proceeding to the next stage. This allows for changes and adjustments based on real testing and feedback.

---

### ✅ Stage 0: Planning Finalization & Navigation Setup - COMPLETE
**Goal**: Finalize requirements and add navigation entry points
**Status**: ✅ COMPLETE (2025-12-02)

**What Was Done**:
- ✅ Created full working UI mockup at `/app/matchplay/page.tsx`
- ✅ Added "Competitions" button to user menu (`/components/user-menu.tsx`)
- ✅ Purple theme approved for competitions (differentiates from green events)
- ✅ Three-view structure: List → Detail → Bracket
- ✅ Filter tabs: All, My Competitions, Available to Enter, Completed
- ✅ Bracket visualization with horizontal scrolling rounds
- ✅ User's matches highlighted in green, pending in yellow

**Key Decisions Made**:
- Route: `/matchplay` (simple, memorable)
- Access: User menu dropdown (purple Competitions button with Trophy icon)
- Theme: Purple gradient (`from-purple-800 via-purple-700 to-indigo-800`)
- Only one competition per year expected

**Files Created/Modified** (mockup - to be reverted):
- `/app/matchplay/page.tsx` - Full mockup with static data
- `/components/user-menu.tsx` - Added Competitions button

**Reference**: See `MATCHPLAY_UI_MOCKUPS.md` for full code snippets preserved from mockup

**📋 APPROVED: UI mockup approved, ready for Stage 1 when needed**

---

### 🔍 Stage 1: Database Schema & Seed Data
**Goal**: Create database foundation and test with sample data

**Database Schema**:
- [ ] Add `Competition` model to `prisma/schema.prisma`
- [ ] Add `CompetitionEntry` model with user relationship
- [ ] Add `Match` model with player1, player2, winner relationships
- [ ] Update `User` model with competition relations
- [ ] Run `npx prisma migrate dev --name add_matchplay_tables`

**Seed Data** (`/prisma/seed.js`):
- [ ] Create 2 test competitions (one open, one in-progress)
- [ ] Add 8 competition entries for testing
- [ ] Verify relationships in Prisma Studio
- [ ] Test data integrity

**What You Can Test**:
- Open Prisma Studio: `npm run db:studio`
- View Competition table with test data
- Check relationships between User → CompetitionEntry → Competition
- Verify all fields are correct

**Review Checkpoint**:
- ✅ Is the data model correct?
- ✅ Are all fields needed?
- ✅ Any missing relationships?
- ✅ Does seed data make sense?

**📋 REVIEW REQUIRED: Database schema approval before Stage 2**

---

### 🔍 Stage 2: Admin Competition Creation & List View
**Goal**: Admin can create competitions and see them in a list

**API Endpoints**:
- [ ] `POST /api/admin/competitions` - Create competition
- [ ] `GET /api/admin/competitions` - List all competitions
- [ ] `PUT /api/admin/competitions/[id]` - Edit competition (basic fields only)
- [ ] `DELETE /api/admin/competitions/[id]` - Delete competition (if no entries)

**Admin UI Components**:
- [ ] `/app/admin/competitions/page.tsx` - List view with cards
- [ ] `/app/admin/competitions/create/page.tsx` - Creation form
- [ ] `/components/admin-competition-list.tsx` - Competition cards
- [ ] `/components/competition-edit-modal.tsx` - Edit modal
- [ ] `/components/competition-delete-button.tsx` - Delete with confirmation

**Admin Creation Form Fields** (`/app/admin/competitions/create/page.tsx`):
- [ ] **Competition Name** (required, text input)
- [ ] **Description** (optional, textarea)
- [ ] **Start Date** (required, date picker)
- [ ] **End Date** (optional, date picker)
- [ ] **⚠️ Entry Deadline** (required, date + time picker)
  - Must be before start date
  - Shows helper text: "Members cannot enter after this date/time"
  - Suggested default: 7 days before start date at 23:59
- [ ] **Max Entries** (optional, number input, default: unlimited)

**Validation Rules**:
- Entry deadline must be in the future
- Entry deadline must be before start date
- Start date should be before end date (if end date provided)
- Max entries must be >= 2 (minimum for tournament)

**What You Can Test**:
- Create new competition with entry deadline
- Try to set entry deadline after start date (should show error)
- Try to set entry deadline in the past (should show error)
- View list of all competitions with deadline displayed
- Edit competition details (deadline can only be edited if no entries yet)
- **Delete competition with cascade warnings**:
  - Delete empty competition (simple confirmation)
  - Create competition with entries, then delete (shows member list warning)
  - Try deleting after generating draw (requires typing 'DELETE')
  - See count of entries and matches that will be deleted
- See entry count and deadline on competition cards

**Review Checkpoint**:
- ✅ Is the creation form intuitive?
- ✅ Are all necessary fields present?
- ✅ Is the entry deadline field clear and well-explained?
- ✅ Are date/time pickers easy to use?
- ✅ Is the list view clear and organized?
- ✅ Does the deadline display prominently on cards?
- ✅ Any missing features (filters, search)?

**📋 REVIEW REQUIRED: Admin creation UX approval before Stage 3**

---

### 🔍 Stage 3: Member Entry System (Enter/Withdraw)
**Goal**: Members can view competitions and enter/withdraw before entry deadline

**API Endpoints**:
- [ ] `GET /api/matchplay` - List competitions (member view)
- [ ] `GET /api/matchplay/[id]` - Competition details
- [ ] `POST /api/matchplay/[id]/enter` - Enter competition (enforces deadline)
- [ ] `DELETE /api/matchplay/[id]/enter` - Withdraw (before deadline only)

**Member UI Components**:
- [ ] `/app/matchplay/page.tsx` - Competition list for members
- [ ] `/app/matchplay/[id]/page.tsx` - Competition details and bracket view
- [ ] `/components/competition-card.tsx` - Card showing status and enter button
- [ ] `/components/competition-enter-button.tsx` - Enter/withdraw button with states
- [ ] Pull-to-refresh on competition list (mobile)

**Entry Deadline UI Features**:
- [ ] **Deadline Display**: Show deadline prominently on competition cards
  - Example: "Entry Deadline: 25 Mar 2025"
  - Color coding: Green (>7 days), Yellow (2-7 days), Red (< 2 days)
- [ ] **Countdown Timer**: Real-time countdown on competition detail page
  - Example: "5 days, 3 hours remaining to enter"
- [ ] **Disabled State**: Enter button disabled after deadline passes
  - Show message: "Entry deadline has passed"
- [ ] **Withdraw Rules**: Members can withdraw up until entry deadline
  - After deadline but before draw: Cannot withdraw
  - After draw: Cannot withdraw (show different message)
- [ ] **Visual States**:
  - ✅ "Enter Competition" (green button, before deadline)
  - ⏳ "Closing Soon" (yellow badge, < 2 days)
  - 🚫 "Entries Closed" (gray button, after deadline)
  - ✓ "You're Entered - Withdraw" (purple badge + button, before deadline)
  - 🔒 "Entered - Locked" (purple badge, after deadline)

**What You Can Test**:
- Member views competition list with deadlines clearly visible
- Member opts into open competition (before deadline)
- Member withdraws from competition (before deadline only)
- **⚠️ Deadline Enforcement**: Try to enter after deadline (should show error)
- **⚠️ Withdraw Restriction**: Try to withdraw after deadline (should show error)
- Cannot withdraw after draw is made
- See countdown timer update in real-time
- Color coding changes as deadline approaches
- See list of entered members (if allowed)

**Review Checkpoint**:
- ✅ Is enter/withdraw process clear?
- ✅ **Is the entry deadline prominently displayed?**
- ✅ **Is the countdown timer helpful or distracting?**
- ✅ **Are the color codes intuitive?**
- ✅ **Is it clear when you can/can't enter or withdraw?**
- ✅ Should members see who else entered?
- ✅ What info should be visible pre-draw?
- ✅ Entry deadline validation working correctly?

**📋 REVIEW REQUIRED: Member entry UX approval before Stage 4**

---

### 🔍 Stage 4: Draw Generation & Bracket Structure
**Goal**: Admin generates bracket, system creates all matches

**Core Logic** (`/lib/matchplay-utils.ts`):
- [ ] `generateBracket(entries)` - Creates bracket structure
- [ ] Handle power-of-2 sizing (4, 8, 16, 32)
- [ ] Calculate and assign byes automatically
- [ ] Randomize entry order (or seed by handicap if decided)
- [ ] Create all Match records for all rounds

**API Endpoint**:
- [ ] `POST /api/admin/competitions/[id]/generate-draw`
- [ ] **Validation**:
  - At least 2 entries
  - Not already generated
  - **⚠️ Entry deadline has passed** (optional: allow admin override)
  - Competition status is 'open'
- [ ] Create matches in transaction
- [ ] Update competition status to 'draw_made' or 'in_progress'

**Admin UI**:
- [ ] Add "Generate Draw" button on admin competition page
  - Disabled if entry deadline not yet passed (show countdown)
  - Show warning if deadline not passed but allow override (decision needed)
- [ ] **Desktop**: Show confirmation modal with:
  - Entry count: "{X} members entered"
  - Bracket size: "Will create {Y}-player bracket with {Z} byes"
  - Round deadline inputs (optional)
  - Entry list preview
- [ ] **Mobile**: Multi-step wizard (see UI Mockups: "Mobile Draw Generation Wizard")
  - Step 1: Review entries
  - Step 2: Set round deadlines
  - Step 3: Confirm and generate
- [ ] Display success message with bracket preview

**Draw Timing Decision** (decide during Stage 4 review):
- **Option A**: Admin can only generate draw after deadline passes (strict)
- **Option B**: Admin can generate draw early with confirmation (flexible)
- **Recommended**: Option B with warning modal

**What You Can Test**:
- Try to generate bracket before deadline (should warn or block)
- Generate bracket after deadline has passed
- Generate bracket with 3 players (1 bye)
- Generate bracket with 5 players (3 byes)
- Generate bracket with 8 players (no byes)
- Generate bracket with 16 players
- Verify all matches created in database
- Check bye assignments are fair
- Verify members can no longer withdraw after draw generated

**Review Checkpoint**:
- ✅ Is bracket structure correct?
- ✅ Are byes assigned fairly?
- ✅ **Should admin be able to generate draw before deadline?**
- ✅ Should we use seeding (handicap-based) instead of random?
- ✅ Can admin preview entries before finalizing?
- ✅ Is it clear that draw locks entries (no more withdrawals)?
- ✅ **Post-Deadline Behavior**:
  - Is "Generate Draw" button prominence appropriate after deadline?
  - Should admin receive email/notification when deadline passes?
  - Is it clear to members why they can't enter/withdraw after deadline?
  - Should there be a grace period for late entries?
  - What if admin forgets to generate draw? Auto-reminder?
  - Can admin extend deadline if only 1-2 entries? (edge case)

**📋 REVIEW REQUIRED: Bracket algorithm approval before Stage 5**

---

### 🔍 Stage 5: Result Reporting & Automatic Progression
**Goal**: Players report results, winners auto-progress to next round

**API Endpoints**:
- [ ] `POST /api/matchplay/[id]/matches/[matchId]/result` - Report result
- [ ] `PUT /api/admin/competitions/[id]/matches/[matchId]` - Admin override
- [ ] Implement automatic winner progression logic
- [ ] Transaction-based updates for data integrity

**Progression Logic**:
- [ ] Update match with winner and status 'completed'
- [ ] Calculate next round position (Math.ceil(matchNumber / 2))
- [ ] Place winner in next match automatically
- [ ] Update next match status to 'ready' when both players set
- [ ] Mark competition 'completed' when final match won

**UI Components**:
- [ ] `/components/match-result-modal.tsx` - Report result (member and admin)
- [ ] Show current match on member dashboard
- [ ] Admin can override any result

**Offline Support (PWA)**:
- [ ] `/lib/offline-queue.ts` - IndexedDB operations for offline result queueing
- [ ] Update service worker for background sync of results
- [ ] Optimistic UI updates (show success immediately, sync in background)
- [ ] Pending sync indicator when offline results queued

**What You Can Test**:
- Member reports match result
- Winner automatically appears in next round
- Both players of next match see "Ready to play"
- Admin can override incorrect results
- Final match completion marks tournament done
- Test with full 8-player tournament start to finish

**Review Checkpoint**:
- ✅ Is automatic progression working correctly?
- ✅ What happens with disputes (both players report different winner)?
- ✅ Should results require admin verification?
- ✅ Performance acceptable with transaction logic?

**📋 REVIEW REQUIRED: Result reporting logic approval before Stage 6**

---

### 🔍 Stage 6: Full Bracket Visualization
**Goal**: Beautiful, responsive bracket display showing route to final

**Bracket Viewer Component** (`/components/bracket-viewer.tsx`):
- [ ] Round-by-round column layout
- [ ] SVG connecting lines between matches
- [ ] Match cards with player names, scores
- [ ] Color coding: pending (gray), ready (blue), completed (green)
- [ ] Winner highlighting with checkmark
- [ ] Current user's matches highlighted
- [ ] Home tie indicator (🏠) on player 1 position
- [ ] Desktop: full horizontal bracket view
- [ ] Tablet: horizontal scroll bracket
- [ ] Mobile portrait: vertical stack with collapsible rounds
- [ ] Mobile landscape: horizontal scroll (orientation detection)
- [ ] "My Path" filter toggle (shows only user's matches in their route to final)
- [ ] Skeleton loader during bracket data fetch
- [ ] Pull-to-refresh on bracket view

**API Endpoint**:
- [ ] `GET /api/matchplay/[id]/bracket` - Structured bracket data
- [ ] Returns rounds array with matches organized by round
- [ ] Includes user's current matches

**Pages Using Bracket**:
- [ ] `/app/competitions/[id]/page.tsx` - Member views bracket
- [ ] `/app/admin/competitions/[id]/page.tsx` - Admin views bracket

**What You Can Test**:
- View 4-player bracket (looks clean)
- View 8-player bracket (round names correct)
- View 16-player bracket (scrolls well on mobile)
- Test on phone, tablet, desktop
- User's matches are highlighted
- Lines connect correctly
- Final winner is prominent

**Review Checkpoint**:
- ✅ Is bracket easy to read on mobile?
- ✅ Are round names clear (Quarter Finals, Semi Finals, Final)?
- ✅ Should we show scores (3&2, 4&3) on bracket?
- ✅ Any UI improvements needed?

**📋 REVIEW REQUIRED: Bracket visualization approval before Stage 7**

---

### 🔍 Stage 7: Polish, Edge Cases & Production Features
**Goal**: Handle all edge cases and add polish for production use

**Edge Case Handling**:
- [ ] Player withdraws after draw (opponent gets walkover)
- [ ] Dispute resolution (admin can change result)
- [ ] Competition with 0 entries (cannot generate draw)
- [ ] Entry after deadline (show error)
- [ ] **Delete competition with cascade deletion**:
  - ✅ Cascade deletes all entries and matches (Prisma `onDelete: Cascade`)
  - 4-level warning system based on competition state
  - Typing 'DELETE' required for competitions with matches
  - Archive suggestion for completed competitions
  - Shows what will be deleted before confirmation

**Optional Features** (decide during review):
- [ ] Email notifications when match is ready
- [ ] Handicap-based seeding
- [ ] Statistics page (win/loss records)
- [ ] Export bracket as PDF
- [ ] Match scheduling (dates for each round)
- [ ] Competition history/archive

**Audit Logging** (for tracking state changes):
- [ ] Log competition status changes (open → draw_made → in_progress → completed)
- [ ] Log entry actions (enter, withdraw)
- [ ] Log match result submissions and overrides
- [ ] Log admin actions (generate draw, force walkover, edit competition)
- [ ] Simple implementation: JSON field on Competition for status history, or console logging
- [ ] Advanced implementation: Separate `MatchplayAuditLog` table for full audit trail

**Testing**:
- [ ] Full end-to-end test: Create → Enter → Draw → Play → Complete
- [ ] Test with 32 members (performance)
- [ ] **Deletion testing**:
  - Delete empty competition (Level 1 warning)
  - Delete competition with entries only (Level 2 warning)
  - Delete competition with matches (Level 3 warning, requires typing 'DELETE')
  - Delete completed competition (Level 4, archive suggestion)
  - Verify cascade deletion (entries and matches removed from database)
- [ ] Cross-browser testing (Chrome, Safari, Firefox)
- [ ] Mobile testing (iOS, Android)
- [ ] Edge case testing (withdrawals, disputes)

**Review Checkpoint**:
- ✅ Are all edge cases handled?
- ✅ Which optional features do we want?
- ✅ Performance acceptable?
- ✅ Ready for production?

**📋 REVIEW REQUIRED: Final approval for production deployment**

---

## How This Staged Approach Works

### Review-as-You-Go Process

Each stage follows this workflow:

```
┌─────────────────────────────────────────────────────────────┐
│  1. IMPLEMENT STAGE                                         │
│  └─ Write code for stage deliverables only                 │
└─────────────────────────────────────────────────────────────┘
                          ↓
┌─────────────────────────────────────────────────────────────┐
│  2. DEPLOY TO DEV                                           │
│  └─ Push to development environment                        │
└─────────────────────────────────────────────────────────────┘
                          ↓
┌─────────────────────────────────────────────────────────────┐
│  3. TESTING                                                 │
│  ├─ Test all "What You Can Test" items                    │
│  ├─ Test on mobile and desktop                            │
│  └─ Document any issues or concerns                       │
└─────────────────────────────────────────────────────────────┘
                          ↓
┌─────────────────────────────────────────────────────────────┐
│  4. REVIEW CHECKPOINT                                       │
│  ├─ Answer all review questions                           │
│  ├─ Decide on any changes needed                          │
│  └─ Document decisions for next stages                    │
└─────────────────────────────────────────────────────────────┘
                          ↓
              ┌───────────┴───────────┐
              ↓                       ↓
    ┌─────────────────┐   ┌─────────────────┐
    │  APPROVED ✅    │   │  CHANGES NEEDED  │
    │  Proceed to     │   │  Revise current  │
    │  next stage     │   │  stage           │
    └─────────────────┘   └─────────────────┘
```

### Benefits of This Approach

1. **Incremental Progress**: See working features early, not just at the end
2. **Flexible Changes**: Easy to adjust direction based on real testing
3. **Risk Mitigation**: Catch issues early before they cascade
4. **Clear Milestones**: Each stage is a concrete deliverable
5. **Better Decisions**: Make informed choices based on working prototypes
6. **Reduced Waste**: Avoid building features that get changed later

### Key Principles

- **One Stage at a Time**: Don't start next stage until current is approved
- **Real Testing**: Actually use the feature on real devices (phone, tablet, desktop)
- **Honest Feedback**: It's OK to change direction based on what you see
- **Document Decisions**: Write down why choices were made for future reference
- **No Rush**: Each stage approval is a quality gate

### Typical Review Questions

**Stage 0 (Navigation)**:
- Is it easy to find? Is the placement intuitive?

**Stage 1 (Database)**:
- Does this data model support all our needs?
- Any fields missing or unnecessary?

**Stage 2 (Admin Creation)**:
- Is the form clear? Any confusing fields?
- Should we add filters or search?

**Stage 3 (Member Entry)**:
- Is it obvious how to enter/withdraw?
- Should members see who else entered?

**Stage 4 (Draw Generation)**:
- Is the bracket fair? Byes distributed well?
- Should we seed by handicap or keep random?

**Stage 5 (Result Reporting)**:
- Is progression logic correct?
- How should disputes be handled?

**Stage 6 (Bracket Visualization)**:
- Is it beautiful and easy to read on mobile?
- Any UX improvements needed?

**Stage 7 (Production)**:
- Are all edge cases covered?
- Which optional features do we want?

### What Happens If Changes Are Needed?

If during review you identify changes:

1. **Minor Changes**: Fix in current stage, re-test, re-review
2. **Major Changes**: May require revisiting previous stages
3. **New Requirements**: Document and add to relevant future stage
4. **Feature Cuts**: Remove from plan, skip that work

**Example Scenario**:
> **Stage 3 Review**: "Members should NOT see who else entered until draw is made"
>
> **Action**: Hide member list in API response, update UI, re-test Stage 3
>
> **Result**: Stage 3 re-reviewed and approved with change

### Time Estimates Per Stage

- **Stage 0**: 1-2 hours (navigation only)
- **Stage 1**: 2-3 hours (database + seed)
- **Stage 2**: 4-6 hours (admin CRUD + UI)
- **Stage 3**: 3-4 hours (member entry flow)
- **Stage 4**: 4-6 hours (bracket algorithm)
- **Stage 5**: 4-6 hours (progression logic)
- **Stage 6**: 6-8 hours (bracket visualization)
- **Stage 7**: 4-8 hours (depending on optional features chosen)

**Total**: ~28-43 hours of development + review time

**With Reviews**: Allow 1-2 days between stages for testing/feedback

---

## Testing Strategy

### Development Seed Data

Add to `/prisma/seed.js`:

```javascript
// Create test competition
const competition1 = await prisma.competition.create({
  data: {
    name: "Spring Matchplay Championship 2025",
    description: "Annual spring matchplay tournament",
    startDate: new Date('2025-04-01'),
    endDate: new Date('2025-05-31'),
    entryDeadline: new Date('2025-03-25'),
    status: 'open',
    maxEntries: 16,
    createdBy: admin.id
  }
})

// Add sample entries
const members = await prisma.user.findMany({ where: { role: 'member' } })
for (let i = 0; i < 8; i++) {
  await prisma.competitionEntry.create({
    data: {
      competitionId: competition1.id,
      userId: members[i].id
    }
  })
}
```

### Test Scenarios

1. **Bracket Generation**:
   - 2 entries (1 match - the Final)
   - 3 entries (1 bye in 4-player bracket)
   - 4 entries (no byes)
   - 5 entries (3 byes in 8-player bracket)
   - 8, 16, 32 entries

2. **Match Progression**:
   - Player reports win
   - Opponent reports different winner (dispute)
   - Admin verifies result
   - Winner automatically progresses
   - **Verify winner goes to correct slot (player1Id vs player2Id)**

3. **Edge Cases**:
   - Player withdraws before draw
   - Player withdraws after draw (walkover)
   - Competition with 0 entries (can't generate draw)
   - Entry deadline passed (can't enter)
   - **Entry deadline passes at exact time being tested**
   - **Admin tries to override after next match completed**
   - **User deleted while in active competition**
   - **Simultaneous result submissions**

### Critical Test Matrix

| Test Case | Expected Result | Priority |
|-----------|-----------------|----------|
| Generate draw with 2 entries | 1 match (Final), no byes | HIGH |
| Generate draw with 3 entries | 4-bracket, 1 bye, bye player in R2 | HIGH |
| Winner from Match 1 | Goes to next match player1Id slot | HIGH |
| Winner from Match 2 | Goes to next match player2Id slot | HIGH |
| Bye match at generation | Winner auto-set, status=walkover | HIGH |
| Enter after deadline | 409 error, entry rejected | HIGH |
| Withdraw after deadline | 409 error, withdrawal rejected | HIGH |
| Withdraw after draw made | 409 error, contact admin | MEDIUM |
| Both players submit result | First wins, second gets 409 | MEDIUM |
| Admin override before next match | Allowed, winner updated | MEDIUM |
| Admin override after next match completed | Blocked or warned (Q10) | MEDIUM |
| Final match completed | Competition status → completed | HIGH |
| Delete competition with entries | Shows Level 2 warning | MEDIUM |
| Delete competition with matches | Requires typing 'DELETE' | MEDIUM |

### Home Tie Test Cases

| Test Case | Expected Result |
|-----------|-----------------|
| Match 1 (odd number) | Player 1 has home tie 🏠 |
| Match 2 (even number) | Player 1 has home tie 🏠 |
| Winner of Match 1 | Goes to next match as Player 1 (home tie) |
| Winner of Match 2 | Goes to next match as Player 2 (away) |
| Bracket display | 🏠 icon next to all Player 1 names |
| Match detail view | Clear "You have the home tie" message |

---

## File Structure

```
/app
  /admin
    /competitions
      page.tsx                    # List all competitions
      /create
        page.tsx                  # Create competition form
      /[id]
        page.tsx                  # Competition management dashboard
  /matchplay                      # Member-facing routes (simpler URL)
    page.tsx                      # Member competitions list
    /[id]
      page.tsx                    # Bracket view for specific competition
  /api
    /matchplay
      route.ts                    # GET competitions (member view)
      /[id]
        route.ts                  # GET competition details
        /enter
          route.ts                # POST (enter), DELETE (withdraw)
        /bracket
          route.ts                # GET bracket data
        /matches
          /[matchId]
            /result
              route.ts            # POST result (member/admin)
    /admin
      /competitions
        route.ts                  # Admin-specific CRUD
        /[id]
          route.ts                # Admin update/delete
          /generate-draw
            route.ts              # POST generate bracket
          /matches
            /[matchId]
              route.ts            # PUT admin match management
          /entries
            route.ts              # GET all entries

/components
  admin-competition-list.tsx      # Competition cards (admin)
  competition-edit-modal.tsx      # Edit competition modal
  competition-delete-button.tsx   # Delete with confirmation
  draw-generator-modal.tsx        # Generate draw modal
  bracket-viewer.tsx              # Visual bracket component
  match-result-modal.tsx          # Record/edit match results
  competition-card.tsx            # Competition card (member)
  competition-enter-button.tsx    # Enter/Withdraw button

/lib
  matchplay-utils.ts              # Bracket generation, progression logic
  offline-queue.ts                # IndexedDB operations for offline result sync

/public
  sw.js                           # Service worker (update for result background sync)

/prisma
  schema.prisma                   # Updated with Competition, Entry, Match models
  /migrations
    /[timestamp]_add_matchplay_competitions
      migration.sql
```

---

## Architectural Decisions

### 1. Single Elimination Only (Initially)
- **Rationale**: Simpler logic, easier to visualize
- **Future**: Add format field to support double elimination

### 2. Automatic Winner Progression
- **Rationale**: Reduces admin workload, matches progress immediately
- **Trade-off**: Must ensure result reporting is accurate

### 3. Admin Verification Optional
- **Rationale**: Players can self-report, admin reviews if needed
- **Benefit**: Faster competition flow, less bottleneck

### 4. No Scheduling System (Initially)
- **Rationale**: Members coordinate match times privately
- **Future**: Add scheduledDate field and match coordination

### 5. Handicap-Based Seeding Future Enhancement
- **Current**: Random draw
- **Future**: Seed by handicap (lowest handicap = #1 seed)

---

## Potential Issues & Solutions

### Issue 1: Odd Number of Entries
**Solution**: Byes automatically assigned in first round. Match with null player2 = walkover.

### Issue 2: Member Reports Wrong Winner
**Solution**: Admin verification flag. Admin can override result in match management modal.

### Issue 3: Member Withdraws Mid-Tournament
**Solution**: Mark match as walkover, opponent progresses automatically. Add withdrawnReason field.

### Issue 3b: Both Players Withdraw From Same Match
**Problem**: Both players in a match withdraw after draw - no winner to progress.
**Solution**:
1. Match status set to 'cancelled' (new status added to schema)
2. Admin receives notification of cancelled match
3. Admin options:
   - **Option A**: Award walkover to next round opponent (if one exists)
   - **Option B**: Pull in a reserve player (if reserves list maintained)
   - **Option C**: Leave bracket position empty - next round opponent gets walkover
4. System cannot auto-resolve - requires admin decision
5. UI shows clear "Match Cancelled - Admin Action Required" badge

**Database Handling**:
```typescript
// When both players withdraw
await prisma.match.update({
  where: { id: matchId },
  data: {
    status: 'cancelled',
    resultNotes: 'Both players withdrew',
    player1Id: null,  // Or keep for history
    player2Id: null,
  }
})

// Next round match handling
await prisma.match.update({
  where: { id: nextMatchId },
  data: {
    // Leave slot empty, opponent gets walkover when they win their match
    // OR admin manually resolves
  }
})
```

### Issue 4: Mobile Bracket Visualization
**Solution**: Horizontal scroll for rounds OR stack rounds vertically. Test both approaches.

### Issue 5: Concurrent Result Submissions
**Solution**: Use database transaction in result API. First submission wins, second gets error.

### Issue 6: Competition Never Completes
**Solution**: Admin can manually set status to 'completed'. Add "Complete Competition" button.

### Issue 7: Large Brackets (32+ Players)
**Solution**:
- Optimize queries with proper includes
- Paginate match list view
- Bracket viewer: collapsible rounds

### Issue 8: Admin Override After Winner Advanced
**Problem**: Admin changes match result after winner already played next round
**Solution**:
- Option A: Block override after next match played (simplest)
- Option B: Implement cascade reversal (complex):
  1. Check if winner's next match is completed
  2. If completed, recursively reverse results
  3. Replace player in all subsequent matches
- **Recommendation**: Block override after next match played (Business Decision Q10)

### Issue 9: User Deleted After Draw
**Problem**: User account deleted while in active competition
**Solution**:
- Prisma `onDelete: SetNull` on Match relations (player1Id, player2Id, winnerId)
- When player deleted, their match slots become null
- Admin must manually award walkovers for affected matches
- Consider: Block user deletion if in active competition

### Issue 10: Date Display
**Approach**: Keep it simple - this is a UK-based society, no timezone display needed.

**Display Format**:
```
"Entry Deadline: 25 Mar 2025"
"Play by: 15 Apr 2025"
```

**Implementation**:
```typescript
function formatDeadline(date: Date): string {
  return date.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  })
}
```

- All members are UK-based, so no timezone confusion
- Countdown timer shows relative time ("5 days remaining") for urgency

### Issue 11: Next Match Calculation Error
**Problem**: Odd/even match number calculation for slot assignment could be wrong
**Solution**:
- Odd match numbers (1, 3, 5...) → winner goes to player1Id of next match
- Even match numbers (2, 4, 6...) → winner goes to player2Id of next match
- Formula: `nextMatchNumber = Math.ceil(matchNumber / 2)`
- Formula: `slot = matchNumber % 2 === 1 ? 'player1Id' : 'player2Id'`
- **Critical**: Test thoroughly with 4, 8, 16 player brackets

### Issue 12: Round Naming Logic
**Problem**: Round names (Quarter Finals, Semi Finals) depend on total rounds
**Solution**:
```typescript
function getRoundName(roundNumber: number, totalRounds: number): string {
  const roundsFromFinal = totalRounds - roundNumber
  switch (roundsFromFinal) {
    case 0: return 'Final'
    case 1: return 'Semi Finals'
    case 2: return 'Quarter Finals'
    case 3: return 'Round of 16'
    case 4: return 'Round of 32'
    default: return `Round ${roundNumber}`
  }
}
```
- **Edge case**: 2-player bracket has 1 round, which is the Final

### Issue 13: Bye Player Advancing Incorrectly
**Problem**: Player with bye should auto-advance at draw generation, not later
**Solution**:
- At draw generation, immediately set winnerId for bye matches
- Status for bye matches should be 'walkover' not 'pending'
- Winner from bye match auto-placed in next round immediately
- **Critical**: Don't wait for result submission on bye matches

### Issue 14: Competition Status Transitions
**Problem**: Invalid state transitions could corrupt data
**Solution**:
- Valid transitions only:
  - `open` → `draw_made` (admin generates draw)
  - `open` → `cancelled` (admin cancels)
  - `draw_made` → `in_progress` (first match result submitted)
  - `in_progress` → `completed` (final match completed)
  - `completed` → `archived` (admin archives for history)
  - `cancelled` → `archived` (admin archives cancelled competition)
  - `archived` → `completed` or `cancelled` (admin un-archives if needed)
  - Any active status → `cancelled` (admin cancels at any point)
- Enforce transitions in API endpoints
- Log all status changes for audit

**Transition Diagram**:
```
open ──────────────────────────────────────────┐
  │                                            │
  ├─→ draw_made ─→ in_progress ─→ completed ─→ archived
  │                                            │
  └─→ cancelled ───────────────────────────────┘
```

### Issue 15: Member Sees Wrong "Current Match"
**Problem**: After winning, member might see completed match instead of next
**Solution**:
- Query for user's matches where:
  - (player1Id = userId OR player2Id = userId)
  - AND status IN ('ready', 'in_progress')
  - AND winnerId IS NULL
- If no active match, check if user was eliminated or won tournament

---

## Success Metrics

- [ ] Admin can create competition in under 2 minutes
- [ ] Draw generation completes in under 5 seconds (even with 32 entries)
- [ ] Members can enter/withdraw in 1 click
- [ ] Bracket loads and displays in under 2 seconds
- [ ] 90%+ of match results reported by players (not admin)
- [ ] Zero data corruption or orphaned matches
- [ ] Mobile bracket usable without zooming

---

## Notes & Considerations

### Golf Matchplay Specifics
- Result notes field supports golf scoring: "3&2" (won 3 holes up with 2 to play)
- Future: Add hole-by-hole scoring
- Future: Handicap allowances in matches

### Future Enhancements
- Email notifications when match is ready
- SMS notifications for match reminders
- Handicap-based seeding
- Match scheduling calendar
- Historical statistics and leaderboards
- Double elimination format
- Group stage + knockout format

### Performance Considerations
- Database indexes on competitionId, userId, roundNumber
- Paginate large match lists
- Cache bracket data (short TTL)
- Optimize with proper Prisma includes

---

## Architectural Considerations (Match Play + Scores Tracking)

When implementing both Match Play and Scores Tracking features, consider:

### Database Schema
- Both features add relations to the User model
- Keep migrations separate for independent deployability
- No table conflicts - completely separate data models

### Feature Separation
- Match Play: Head-to-head knockout competitions (separate system)
- Scores Tracking: Stableford scores for regular golf outings
- These are independent - Match Play results are NOT Stableford points

### Admin Dashboard Integration
- Match Play: Separate dashboard card (purple theme)
- Scores: Access via Outing detail page ("Record Scores" button)
- No navigation conflicts between features

### Implementation Order
**Recommended: Scores Tracking first**
- Simpler feature, faster to deliver
- Uses existing Outing/Booking models
- Match Play is standalone and can follow independently

### Shared Patterns
- PDF/Excel export utilities can be shared
- Admin entry management patterns are similar
- Bracket view (Match Play) and Leaderboard (Scores) are separate visualizations

### Migration Strategy
```
1. 20251204_add_scores_table          (Scores Tracking)
2. 20251205_add_matchplay_tables      (Match Play - when ready)
```

### User Model Extensions
Both add to User model - combine in respective migrations:
```prisma
// From Scores Tracking
playerScores    Score[]  @relation("PlayerScores")
recordedScores  Score[]  @relation("RecordedScores")

// From Match Play
competitionEntries  CompetitionEntry[]
matchesAsPlayer1    Match[]  @relation("MatchPlayer1")
matchesAsPlayer2    Match[]  @relation("MatchPlayer2")
matchesWon          Match[]  @relation("MatchWinner")
```

---

**Estimated Timeline**: 4-6 weeks (after Phase 0 sign-off)
**Current Phase**: Phase 0 - Requirements Finalization & Navigation Planning
**Developer**: To be assigned
**Implementation Start Date**: TBD (pending Phase 0 completion and stakeholder approval)
**Review Date**: After Phase 0 completion, then after Phase 3 completion
