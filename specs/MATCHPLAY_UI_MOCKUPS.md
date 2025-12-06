# Matchplay Competition System - UI Mockups

**Project**: Irish Golf Society Scotland Booking System
**Date**: 2025-12-02 (Updated)
**Purpose**: Visual mockups for navigation and competition viewing
**Status**: ✅ Working React mockup created and approved

---

## Working Mockup Reference

A fully functional React mockup was created at `/app/matchplay/page.tsx` with static data. This section documents the key implementation patterns for future reference.

### Mockup Location (to be reverted but saved here)
- **Main page**: `/app/matchplay/page.tsx`
- **User menu update**: `/components/user-menu.tsx` (added Competitions button)

### Key Design Decisions from Mockup

1. **Purple Theme** - Competitions use purple gradient (`from-purple-800 via-purple-700 to-indigo-800`) to differentiate from green event booking
2. **Route**: `/matchplay` - simple, memorable URL
3. **Access Point**: User menu dropdown with purple "Competitions" button (Trophy icon)
4. **Three Views**: List → Detail → Bracket (progressive disclosure)
5. **No Entry Fees** - Matchplay competitions are free to enter for all members (no payment UI required)

### Icons Used (from lucide-react)
```typescript
import { Trophy, Calendar, MapPin, Users, ChevronRight, ArrowLeft, Clock, Check, AlertCircle } from 'lucide-react'
```

### Profile Photos Integration

Use the existing `ProfileAvatar` component (`/components/profile-avatar.tsx`) to display member photos throughout the competition UI:

```typescript
import ProfileAvatar from '@/components/profile-avatar'

// In match displays
<ProfileAvatar
  user={{ name: 'Seamus O\'Connor', profileImageUrl: '/api/profile/image/...' }}
  size="md"  // 'sm' | 'md' | 'lg'
  className="border-2 border-green-500"  // Highlight user's matches
/>
```

**Where to display profile photos:**
1. **Bracket matches**: Small (24px) photos next to player names in bracket slots
2. **Match detail modal**: Medium (40px) photos for both players in the matchup header
3. **Competition entry list**: Small photos next to entrant names (admin view)
4. **Winner displays**: Large (64px) photo with trophy icon for champion
5. **Opponent card**: Medium photo when showing "Your next match" details

**ProfileAvatar Features:**
- Auto-generates initials fallback when no photo available
- Displays member initials with consistent color based on name
- Accepts Vercel Blob URL for uploaded photos
- Responsive sizing: `sm`=24px, `md`=40px, `lg`=64px

### Status Badge Implementation
```typescript
const getStatusBadge = (status: string) => {
  switch (status) {
    case 'open':
      return <Badge className="bg-green-100 text-green-700 hover:bg-green-100">Open for Entries</Badge>
    case 'draw_made':
      return <Badge className="bg-blue-100 text-blue-700 hover:bg-blue-100">Draw Made</Badge>
    case 'in_progress':
      return <Badge className="bg-yellow-100 text-yellow-700 hover:bg-yellow-100">In Progress</Badge>
    case 'completed':
      return <Badge className="bg-gray-100 text-gray-700 hover:bg-gray-100">Completed</Badge>
    case 'cancelled':
      return <Badge className="bg-red-100 text-red-700 hover:bg-red-100">Cancelled</Badge>
    case 'archived':
      return <Badge className="bg-slate-100 text-slate-500 hover:bg-slate-100">Archived</Badge>
    default:
      return <Badge>{status}</Badge>
  }
}
```

### User Menu Addition (components/user-menu.tsx)
```typescript
// Add Trophy to imports
import { User, LogOut, ChevronDown, Settings, Trophy } from 'lucide-react'

// Add handler
const handleCompetitions = () => {
  setIsOpen(false)
  router.push('/matchplay')
}

// Add button (for non-admin users, after Profile button)
{session.user.role !== 'admin' && (
  <>
    <Button
      onClick={handleProfile}
      variant="outline"
      size="sm"
      className="w-full mt-3 text-green-600 border-green-200 hover:bg-green-50"
    >
      <User className="w-4 h-4 mr-2" />
      Profile
    </Button>
    <Button
      onClick={handleCompetitions}
      variant="outline"
      size="sm"
      className="w-full mt-2 text-purple-600 border-purple-200 hover:bg-purple-50"
    >
      <Trophy className="w-4 h-4 mr-2" />
      Competitions
    </Button>
  </>
)}
```

### Mock Data Structure (for reference)
```typescript
interface Competition {
  id: string
  name: string
  description: string
  status: 'open' | 'in_progress' | 'completed'
  startDate: string
  endDate: string
  entryDeadline: string
  venue: string
  maxEntries: number
  currentEntries: number
  currentRound: string | null
  userEntered: boolean
  userEliminated: boolean
  nextOpponent: {
    name: string
    handicap: number
    email: string
    phone: string
    profileImageUrl: string | null  // Vercel Blob URL for profile photo
  } | null
  userMatches: {
    round: string
    opponent: string
    result: string
    won: boolean
  }[]
  winner?: string  // for completed competitions
  userFinish?: string  // e.g., "Semi Finals (3rd Place)"
}

interface BracketMatch {
  id: number
  player1: {
    name: string
    profileImageUrl: string | null  // Vercel Blob URL for profile photo
  }
  player2: {
    name: string
    profileImageUrl: string | null
  }
  winner: string | null
  result: string | null
  isUserMatch: boolean
  pending?: boolean
  player1HasHomeTie: true  // Always true - player1 position = home tie
}
```

### Filter Tabs Implementation
```typescript
type FilterType = 'all' | 'entered' | 'available' | 'completed'

const [filter, setFilter] = useState<FilterType>('all')

// Filter buttons - shown at /matchplay
{[
  { key: 'all', label: 'All Competitions' },
  { key: 'entered', label: 'My Competitions' },
  { key: 'available', label: 'Available to Enter' },
  { key: 'completed', label: 'Completed' },
].map((tab) => (
  <Button
    key={tab.key}
    variant={filter === tab.key ? 'default' : 'outline'}
    size="sm"
    onClick={() => setFilter(tab.key as FilterType)}
    className={filter === tab.key ? 'bg-purple-600 hover:bg-purple-700' : ''}
  >
    {tab.label}
  </Button>
))}
```

### Bracket Card Styling (match highlighting)
```typescript
<Card
  className={`
    ${match.isUserMatch && match.winner ? 'border-2 border-green-500 bg-green-50' : ''}
    ${match.isUserMatch && match.pending ? 'border-2 border-yellow-500 bg-yellow-50' : ''}
    ${!match.isUserMatch ? 'bg-gray-50' : ''}
  `}
>
```

### Header Gradient (purple theme)
```typescript
<div className="bg-gradient-to-r from-purple-800 via-purple-700 to-indigo-800 shadow-xl">
```

### Page Background
```typescript
<div className="min-h-screen bg-gradient-to-br from-purple-50 via-white to-indigo-50">
```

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
│                    [View All Competitions] ────→ /matchplay     │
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
Navigates to /matchplay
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
│  Filter:  [All]  [Available to Enter]  [My Competitions]  [Completed]│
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
│  Status: Open for Entries • Deadline: June 15    │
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

### 3. Admin Competition Details - Entries Tab (🆕)

Admin can add/remove members from competitions before the draw is generated.

```
┌─────────────────────────────────────────────────────────────────┐
│  🏆 Summer Knockout Cup - Manage Entries                        │
│                                                   Status: Open   │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  Tabs: [📋 Entries (12)]  [🏆 Bracket]  [📊 Matches]            │
│                                                                  │
│  ┌────────────────────────────────────────────────────────────┐ │
│  │  12 Members Entered     Entry Deadline: June 15, 2025      │ │
│  │                                      [+ Add Member] 🆕     │ │
│  └────────────────────────────────────────────────────────────┘ │
│                                                                  │
│  ┌────────────────────────────────────────────────────────────┐ │
│  │  👤 Seamus O'Connor         IGS001    H: 12.4    [Remove]  │ │
│  │     Entered: Jun 1, 2025                                   │ │
│  ├────────────────────────────────────────────────────────────┤ │
│  │  👤 Michael Kelly           IGS003    H: 8.2     [Remove]  │ │
│  │     Entered: Jun 2, 2025                                   │ │
│  ├────────────────────────────────────────────────────────────┤ │
│  │  👤 Patrick Murphy          IGS007    H: 15.6    [Remove]  │ │
│  │     Entered: Jun 3, 2025 (Added by admin)                  │ │
│  ├────────────────────────────────────────────────────────────┤ │
│  │  ... more entries ...                                      │ │
│  └────────────────────────────────────────────────────────────┘ │
│                                                                  │
│  Note: Add/Remove disabled after draw is generated              │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

**Add Member Modal** (reuses existing `MemberSearchSelect` component):
```
┌─────────────────────────────────────────────────────────────────┐
│  Add Member to Competition                              [X]     │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  Search Member:                                                  │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │ [Search by name, email, or member number...]           🔍│  │
│  └──────────────────────────────────────────────────────────┘  │
│                                                                  │
│  Selected: Patrick Murphy (IGS007) - Handicap: 15.6            │
│                                                                  │
│  [Cancel]                               [Add to Competition]    │
│                                                                  │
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
│  ⏰ Entry Deadline: March 15, 2025               │
│     (✅ You entered on Mar 2)                                   │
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
│  🏠 = Home tie (chooses venue)                                                  │
└─────────────────────────────────────────────────────────────────────────────────┘

    ROUND 1            ROUND 2          QUARTER FINALS      SEMI FINALS         FINAL

 1. 🏠 S. O'Connor ┐
                   ├─ 🏠 S. O'Connor ┐
 2. M. Kelly ──────┘   (3&2) ✅      │
                                     ├─ 🏠 S. O'Connor ┐
 3. 🏠 D. Burke ───┐                 │   (2&1) ✅      │
                   ├─ D. Burke ──────┘                 │
 4. T. Wilson ─────┘   (4&3)                           │
                                                       ├─ 🏠 S. O'Connor ┐
 5. 🏠 J. Murphy ──┐                                   │     (?)  ⏳     │
                   ├─ J. Murphy ─────┐                 │                 │
 6. R. Smith ──────┘   (2&1)         │                 │                 │
                                     ├─ J. Murphy ─────┘                 │
 7. 🏠 P. Jones ───┐                 │   (5&4)                           │
                   ├─ P. Jones ──────┘                                   │
 8. K. Brown ──────┘   (1up)                                             │
                                                                         ├─ WINNER
 9. 🏠 A. Taylor ──┐                                                     │
                   ├─ 🏠 A. Taylor ──┐                                   │
10. L. Evans ──────┘   (3&2)         │                                   │
                                     ├─ 🏠 A. Taylor ──┐                 │
11. 🏠 C. White ───┐                 │   (2up)         │                 │
                   ├─ C. White ──────┘                 │                 │
12. N. Green ──────┘   (4&2)                           │                 │
                                                       ├─ W. Clark ──────┘
13. 🏠 W. Clark ───┐                                   │   (6&5)
                   ├─ W. Clark ──────┐                 │
14. H. Scott ──────┘   (5&3)         │                 │
                                     ├─ 🏠 W. Clark ───┘
15. 🏠 G. Young ───┐                 │   (3&1)
                   ├─ G. Young ──────┘
16. B. King ───────┘   (2&1)


Legend:
━━━━━  Completed match (winner advanced)
┄┄┄┄┄  Pending match (not yet played)
🟢 YOU (S. O'Connor) - Your path highlighted in green
⏳ Current match (ready to play)
✅ Match completed
(3&2) = Result (3 holes up with 2 to play)
🏠 = Home tie (this player chooses the venue)
```

**Home Tie Rule**: The player in position 1 of each match (top/odd-numbered) has the home tie and chooses where the match is played.

### Interactive Bracket Features

```
┌─────────────────────────────────────────────────────────────────┐
│  Click on any match to see details:                             │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  🎯 Quarter Final - Match 1                                     │
│                                                                  │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │  [👤 Photo]  Seamus O'Connor (YOU)     vs    [👤 Photo]  John Murphy    │
│  │  ──────────  Handicap: 31.8               ──────────  Handicap: 12.4   │
│  │              🏠 HOME TIE                                               │
│  └─────────────────────────────────────────────────────────┘   │
│                                                                  │
│  📷 Profile photos displayed using ProfileAvatar component      │
│     - Size: md (40px) for match detail view                    │
│     - Green border for current user's photo                    │
│     - Initials fallback if no photo uploaded                   │
│                                                                  │
│  🏠 You have the home tie - you choose the venue               │
│                                                                  │
│  Match Status: Ready to Play ⏳                                 │
│  ⏰ Play by: April 15, 2025                       │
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

**Profile Photo Implementation in Match Details:**
```typescript
<div className="flex items-center gap-4">
  <ProfileAvatar
    user={{ name: player1.name, profileImageUrl: player1.profileImageUrl }}
    size="md"
    className={isCurrentUser ? "ring-2 ring-green-500" : ""}
  />
  <div>
    <p className="font-semibold">{player1.name}</p>
    <p className="text-sm text-gray-500">Handicap: {player1.handicap}</p>
  </div>
</div>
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
│  📦 [Archived]             ← Slate   │
│                                       │
└──────────────────────────────────────┘
```

---

## Entry Deadline Countdown States

### Countdown Color Progression

```
┌─────────────────────────────────────────────────────────────────┐
│  Entry Deadline Visual States                                    │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  🟢 GREEN (> 7 days remaining)                                  │
│  ┌────────────────────────────────────────────────────────┐    │
│  │ ⏳ 14 days left to enter                               │    │
│  │    Entry Deadline: June 15              │    │
│  │    [Enter Competition] ────────────────────────────→  │    │
│  └────────────────────────────────────────────────────────┘    │
│                                                                  │
│  🟡 YELLOW (3-7 days remaining)                                 │
│  ┌────────────────────────────────────────────────────────┐    │
│  │ ⏳ 5 days left to enter          ← Yellow background   │    │
│  │    Entry Deadline: June 15              │    │
│  │    [Enter Competition] ────────────────────────────→  │    │
│  └────────────────────────────────────────────────────────┘    │
│                                                                  │
│  🔴 RED (< 3 days remaining)                                    │
│  ┌────────────────────────────────────────────────────────┐    │
│  │ ⚠️ 5 hours left to enter!        ← Red background      │    │
│  │    Entry Deadline: June 15              │    │
│  │    [Enter Now!] ───────────────────────────────────→  │    │
│  └────────────────────────────────────────────────────────┘    │
│                                                                  │
│  ⚫ CLOSED (deadline passed)                                    │
│  ┌────────────────────────────────────────────────────────┐    │
│  │ 🔒 Entries Closed                 ← Gray background     │    │
│  │    Entry Deadline: June 15 (passed)     │    │
│  │    16 members entered                                 │    │
│  │    [View Bracket] (if draw generated)                 │    │
│  └────────────────────────────────────────────────────────┘    │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

### Countdown Implementation
```typescript
const getCountdownStyle = (deadline: Date) => {
  const hoursLeft = (deadline.getTime() - Date.now()) / (1000 * 60 * 60)

  if (hoursLeft <= 0) {
    return { bg: 'bg-gray-100', text: 'text-gray-500', label: '🔒 Entries Closed' }
  } else if (hoursLeft <= 72) { // 3 days
    return { bg: 'bg-red-100', text: 'text-red-700', label: `⚠️ ${formatTimeLeft(hoursLeft)} left!` }
  } else if (hoursLeft <= 168) { // 7 days
    return { bg: 'bg-yellow-100', text: 'text-yellow-700', label: `⏳ ${formatDaysLeft(hoursLeft)} left` }
  } else {
    return { bg: 'bg-green-100', text: 'text-green-700', label: `⏳ ${formatDaysLeft(hoursLeft)} left` }
  }
}
```

---

## Admin Draw Generation Modal

### Generate Draw - With Round Deadlines

```
┌─────────────────────────────────────────────────────────────────┐
│                                                                  │
│                    Generate Tournament Draw                      │
│                                                                  │
│  Competition: Spring Matchplay Championship 2025                │
│  Entries: 16 members                                            │
│  Format: Single Elimination (4 rounds to final)                 │
│                                                                  │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  Round Deadlines (Optional)                                     │
│  Set play-by dates for each round. Leave blank for no deadline. │
│                                                                  │
│  ┌────────────────────────────────────────────────────────┐    │
│  │ 💡 Suggested dates based on competition dates (editable) │    │
│  │    [Clear All]  [No Deadlines]                          │    │
│  └────────────────────────────────────────────────────────┘    │
│                                                                  │
│  Round 1 (8 matches):          [April 15, 2025    ▼]  [✓]      │
│  Round 2 - Quarter Finals:     [April 30, 2025    ▼]           │
│  Round 3 - Semi Finals:        [May 15, 2025      ▼]           │
│  Round 4 - Final:              [May 31, 2025      ▼]           │
│                                                                  │
│  ⚠️ Note: Overdue matches will be flagged for admin attention.  │
│     No automatic walkovers - admin decides resolution.          │
│                                                                  │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  Bye Assignment Preview (if odd number of entries):             │
│  ┌────────────────────────────────────────────────────────┐    │
│  │ 16 entries = No byes required (perfect bracket)        │    │
│  └────────────────────────────────────────────────────────┘    │
│                                                                  │
│  [Cancel]                              [Generate Draw] ────→    │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

### Generate Draw Button States

```
┌─────────────────────────────────────────────────────────────────┐
│  Generate Draw Button States                                     │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  BEFORE DEADLINE (disabled):                                    │
│  ┌────────────────────────────────────────────────────────┐    │
│  │ [⏳ Generate Draw]              ← Gray, disabled        │    │
│  │    Entry deadline: 5 days remaining                    │    │
│  └────────────────────────────────────────────────────────┘    │
│                                                                  │
│  AFTER DEADLINE (enabled, prominent):                           │
│  ┌────────────────────────────────────────────────────────┐    │
│  │ [⚡ Generate Draw]              ← Purple, pulsing glow  │    │
│  │    16 entries ready • Deadline passed                  │    │
│  └────────────────────────────────────────────────────────┘    │
│                                                                  │
│  DRAW ALREADY GENERATED:                                        │
│  ┌────────────────────────────────────────────────────────┐    │
│  │ [View Bracket]                  ← Standard button       │    │
│  │    Draw generated on June 16, 2025                     │    │
│  └────────────────────────────────────────────────────────┘    │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

---

## Admin Overdue Matches View

### Dashboard Alert Card

```
┌─────────────────────────────────────────────────────────────────┐
│  ⚠️ OVERDUE MATCHES                                     URGENT  │
│  Matches past their play-by deadline requiring attention        │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  🔴 Spring Matchplay Championship 2025                          │
│  ┌────────────────────────────────────────────────────────┐    │
│  │  Quarter Final: S. O'Connor vs J. Murphy               │    │
│  │  Due: April 15 (3 days overdue)         │    │
│  │                                                        │    │
│  │  [Contact Players]    [Award Walkover ▼]    [Extend]  │    │
│  └────────────────────────────────────────────────────────┘    │
│                                                                  │
│  ┌────────────────────────────────────────────────────────┐    │
│  │  Quarter Final: D. Burke vs P. Jones                   │    │
│  │  Due: April 15 (3 days overdue)         │    │
│  │                                                        │    │
│  │  [Contact Players]    [Award Walkover ▼]    [Extend]  │    │
│  └────────────────────────────────────────────────────────┘    │
│                                                                  │
│  [View All Matches] ─────────────────────────────────────────→ │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

### Admin Matches List with Overdue Highlighting

```
┌─────────────────────────────────────────────────────────────────┐
│  Spring Matchplay Championship 2025 - All Matches               │
│                                                                  │
│  Filter: [All] [Pending] [⚠️ Overdue (2)] [Completed]          │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  QUARTER FINALS                    Due: April 15  │
│                                                                  │
│  🔴 OVERDUE                                                     │
│  ┌────────────────────────────────────────────────────────┐    │
│  │  Match 1: S. O'Connor vs J. Murphy                     │    │
│  │  Status: Pending • 3 days overdue                      │    │
│  │  Last contact: None                                    │    │
│  │                                                        │    │
│  │  Actions:                                              │    │
│  │  [📧 Email Both] [📱 View Contacts] [⚖️ Walkover ▼]   │    │
│  │                                                        │    │
│  │  Award Walkover to:                                    │    │
│  │  ( ) S. O'Connor                                       │    │
│  │  ( ) J. Murphy                                         │    │
│  │  [Extend Deadline] [Cancel Match]                      │    │
│  └────────────────────────────────────────────────────────┘    │
│                                                                  │
│  🔴 OVERDUE                                                     │
│  ┌────────────────────────────────────────────────────────┐    │
│  │  Match 2: D. Burke vs P. Jones                         │    │
│  │  Status: Pending • 3 days overdue                      │    │
│  │  ...                                                   │    │
│  └────────────────────────────────────────────────────────┘    │
│                                                                  │
│  ✅ COMPLETED                                                   │
│  ┌────────────────────────────────────────────────────────┐    │
│  │  Match 3: A. Taylor vs W. Clark                        │    │
│  │  Result: W. Clark won 6&5                              │    │
│  │  Played: April 12, 2025                                │    │
│  └────────────────────────────────────────────────────────┘    │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

---

## Cancelled Match States

### Double Withdrawal - Bracket View

```
┌─────────────────────────────────────────────────────────────────┐
│  Bracket showing cancelled match                                 │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│     ROUND 2          QUARTER FINALS      SEMI FINALS            │
│                                                                  │
│  S. O'Connor ───┐                                               │
│                 ├─ S. O'Connor ───┐                             │
│  M. Kelly ──────┘   (3&2)         │                             │
│                                   ├─ ??? ───────┐               │
│  ┌─────────────────────────────┐  │              │               │
│  │ ⛔ MATCH CANCELLED          │  │              │               │
│  │ D. Burke - WITHDRAWN       ──┘              │               │
│  │ T. Wilson - WITHDRAWN                        │               │
│  │ [Admin Action Required]     │                │               │
│  └─────────────────────────────┘                │               │
│                                                 ├─ WINNER       │
│  J. Murphy ─────┐                               │               │
│                 ├─ J. Murphy ─────┐             │               │
│  R. Smith ──────┘   (2&1)         │             │               │
│                                   ├─ J. Murphy ─┘               │
│  P. Jones ──────┐                 │   (5&4)                     │
│                 ├─ P. Jones ──────┘                             │
│  K. Brown ──────┘   (1up)                                       │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

### Admin Action Required Modal

```
┌─────────────────────────────────────────────────────────────────┐
│                                                                  │
│              ⛔ Match Cancelled - Action Required                │
│                                                                  │
│  Competition: Spring Matchplay Championship 2025                │
│  Match: Quarter Final - Match 2                                 │
│                                                                  │
│  ┌────────────────────────────────────────────────────────┐    │
│  │  D. Burke - WITHDRAWN (April 10, 2025)                 │    │
│  │  Reason: "Personal reasons"                            │    │
│  │                                                        │    │
│  │  T. Wilson - WITHDRAWN (April 12, 2025)                │    │
│  │  Reason: "Injury"                                      │    │
│  └────────────────────────────────────────────────────────┘    │
│                                                                  │
│  Both players have withdrawn. Choose how to proceed:            │
│                                                                  │
│  ( ) Pull reserve player into bracket                           │
│      └─ Available reserves: None entered                        │
│                                                                  │
│  ( ) Award bye to next round opponent                           │
│      └─ S. O'Connor advances to Semi Finals                     │
│                                                                  │
│  ( ) Leave bracket position empty                               │
│      └─ Semi Final will have 3 players (one gets bye)           │
│                                                                  │
│  (•) Mark match as void, restructure bracket                    │
│      └─ Admin manually adjusts remaining matches                │
│                                                                  │
│  Admin Notes:                                                   │
│  ┌────────────────────────────────────────────────────────┐    │
│  │ Both players withdrew due to scheduling conflicts.     │    │
│  └────────────────────────────────────────────────────────┘    │
│                                                                  │
│  [Cancel]                              [Apply Resolution] ───→  │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

### Match Status in List View

```
┌─────────────────────────────────────────────────────────────────┐
│  Match Status Types (Admin View)                                 │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  ⏳ PENDING - Awaiting result                                   │
│  ┌────────────────────────────────────────────────────────┐    │
│  │ S. O'Connor vs J. Murphy                               │    │
│  │ Status: Pending • Play by: April 15, 2025│    │
│  └────────────────────────────────────────────────────────┘    │
│                                                                  │
│  ✅ COMPLETED - Result recorded                                 │
│  ┌────────────────────────────────────────────────────────┐    │
│  │ S. O'Connor defeated M. Kelly (3&2)                    │    │
│  │ Status: Completed • Played: April 10, 2025             │    │
│  └────────────────────────────────────────────────────────┘    │
│                                                                  │
│  🚶 WALKOVER - One player advanced without playing              │
│  ┌────────────────────────────────────────────────────────┐    │
│  │ S. O'Connor (walkover)                                 │    │
│  │ T. Wilson withdrew • April 12, 2025                    │    │
│  └────────────────────────────────────────────────────────┘    │
│                                                                  │
│  ⛔ CANCELLED - Both players withdrew                           │
│  ┌────────────────────────────────────────────────────────┐    │
│  │ ⛔ D. Burke vs T. Wilson                               │    │
│  │ Status: Cancelled • [Action Required]                  │    │
│  └────────────────────────────────────────────────────────┘    │
│                                                                  │
│  🔴 OVERDUE - Past deadline, no result                          │
│  ┌────────────────────────────────────────────────────────┐    │
│  │ 🔴 A. Taylor vs W. Clark                               │    │
│  │ Status: Overdue • Due: April 15 (3 days ago)│   │
│  └────────────────────────────────────────────────────────┘    │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

---

## Archived Competition Management

### Admin Competition List with Archive Filter

```
┌─────────────────────────────────────────────────────────────────┐
│  Manage Competitions                                             │
│                                                                  │
│  Filter: [🟢 Active (3)] [📦 Archived (5)] [All]               │
│                                         [+ Create Competition]   │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  Showing: Archived Competitions                                  │
│                                                                  │
│  📦 Winter Championship 2024                                    │
│  ┌────────────────────────────────────────────────────────┐    │
│  │  Status: Archived (Completed Dec 31, 2024)             │    │
│  │  Winner: David Burke                                   │    │
│  │  16 participants • 15 matches played                   │    │
│  │  Archived on: Jan 15, 2025                             │    │
│  │                                                        │    │
│  │  [View Results]    [Restore to Active]    [🗑️ Delete] │    │
│  └────────────────────────────────────────────────────────┘    │
│                                                                  │
│  📦 Summer Knockout 2024                                        │
│  ┌────────────────────────────────────────────────────────┐    │
│  │  Status: Archived (Completed Aug 31, 2024)             │    │
│  │  Winner: Seamus O'Connor                               │    │
│  │  8 participants • 7 matches played                     │    │
│  │  Archived on: Sep 10, 2024                             │    │
│  │                                                        │    │
│  │  [View Results]    [Restore to Active]    [🗑️ Delete] │    │
│  └────────────────────────────────────────────────────────┘    │
│                                                                  │
│  📦 Spring Matchplay 2024                          CANCELLED    │
│  ┌────────────────────────────────────────────────────────┐    │
│  │  Status: Archived (Cancelled Apr 15, 2024)             │    │
│  │  Reason: Insufficient entries                          │    │
│  │  4 participants (minimum 8 required)                   │    │
│  │  Archived on: Apr 20, 2024                             │    │
│  │                                                        │    │
│  │  [View Details]    [Restore to Active]    [🗑️ Delete] │    │
│  └────────────────────────────────────────────────────────┘    │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

### Archive Confirmation Modal

```
┌─────────────────────────────────────────────────────────────────┐
│                                                                  │
│                    Archive Competition?                          │
│                                                                  │
│  Competition: Spring Matchplay Championship 2025                │
│  Status: Completed                                              │
│  Winner: Seamus O'Connor                                        │
│                                                                  │
│  Archiving will:                                                │
│  ✓ Hide from active competition lists                          │
│  ✓ Preserve all match history and results                      │
│  ✓ Keep statistics for member records                          │
│  ✓ Allow restoration at any time                               │
│                                                                  │
│  Archived competitions can be viewed by filtering the list.     │
│                                                                  │
│  [Cancel]                              [Archive Competition] →  │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

### Restore from Archive Modal

```
┌─────────────────────────────────────────────────────────────────┐
│                                                                  │
│                   Restore Competition?                           │
│                                                                  │
│  Competition: Winter Championship 2024                          │
│  Status: Archived (was Completed)                               │
│  Archived on: Jan 15, 2025                                      │
│                                                                  │
│  Restoring will:                                                │
│  ✓ Return competition to active list                           │
│  ✓ Make visible to members again                               │
│  ✓ Restore original status (Completed)                         │
│                                                                  │
│  [Cancel]                              [Restore Competition] →  │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

### Archived Badge in Member View

```
┌─────────────────────────────────────────────────────────────────┐
│  Member View - Completed Competitions (includes archived)        │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  Filter: [All] [My Competitions] [Available] [Completed]        │
│                                                                  │
│  🏆 Spring Matchplay 2025                              CURRENT  │
│  ┌────────────────────────────────────────────────────────┐    │
│  │  Status: In Progress                                   │    │
│  │  Your position: Quarter Finals                         │    │
│  │  [View Bracket] ─────────────────────────────────────→ │    │
│  └────────────────────────────────────────────────────────┘    │
│                                                                  │
│  🏆 Winter Championship 2024                     📦 ARCHIVED   │
│  ┌────────────────────────────────────────────────────────┐    │
│  │  Status: Completed (Archived)          ← Muted styling │    │
│  │  Winner: David Burke                                   │    │
│  │  Your finish: Semi Finals (3rd place)                  │    │
│  │  [View Results] ─────────────────────────────────────→ │    │
│  └────────────────────────────────────────────────────────┘    │
│                                                                  │
│  Note: Archived competitions show historical records only.      │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

---

## Mobile-First Mockups (Additional Views)

> **Note**: The majority of users access from mobile devices. These mockups show mobile-optimized versions of key features. All modals use bottom sheet pattern on mobile.

### Mobile Competition Card - Countdown States

```
┌──────────────────────────┐
│  🏆 Summer Knockout Cup   │
├──────────────────────────┤
│                          │
│  🟢 GREEN (> 7 days)     │
│  ┌────────────────────┐ │
│  │ ⏳ 14 days left    │ │
│  │ Deadline: Jun 15   │ │
│  │       │ │
│  └────────────────────┘ │
│                          │
│  12 / 32 entered         │
│                          │
│  ┌────────────────────┐ │
│  │   Enter Competition │ │  ← 48px height
│  └────────────────────┘ │
│                          │
└──────────────────────────┘

┌──────────────────────────┐
│  🏆 Summer Knockout Cup   │
├──────────────────────────┤
│                          │
│  🟡 YELLOW (3-7 days)    │
│  ┌────────────────────┐ │
│  │ ⏳ 5 days left     │ │  ← Yellow bg
│  │ Deadline: Jun 15   │ │
│  │       │ │
│  └────────────────────┘ │
│                          │
│  18 / 32 entered         │
│                          │
│  ┌────────────────────┐ │
│  │   Enter Competition │ │
│  └────────────────────┘ │
│                          │
└──────────────────────────┘

┌──────────────────────────┐
│  🏆 Summer Knockout Cup   │
├──────────────────────────┤
│                          │
│  🔴 RED (< 3 days)       │
│  ┌────────────────────┐ │
│  │ ⚠️ 5 hours left!   │ │  ← Red bg, urgent
│  │ Deadline: Jun 15   │ │
│  │       │ │
│  └────────────────────┘ │
│                          │
│  24 / 32 entered         │
│                          │
│  ┌────────────────────┐ │
│  │    Enter Now!       │ │  ← Prominent CTA
│  └────────────────────┘ │
│                          │
└──────────────────────────┘

┌──────────────────────────┐
│  🏆 Summer Knockout Cup   │
├──────────────────────────┤
│                          │
│  ⚫ CLOSED               │
│  ┌────────────────────┐ │
│  │ 🔒 Entries Closed  │ │  ← Gray bg
│  │ Deadline passed    │ │
│  │ Awaiting draw      │ │
│  └────────────────────┘ │
│                          │
│  28 members entered      │
│                          │
│  ┌────────────────────┐ │
│  │   View Competition  │ │  ← Changed label
│  └────────────────────┘ │
│                          │
└──────────────────────────┘
```

### Mobile Draw Generation Wizard (Admin)

Instead of a complex modal, mobile uses a multi-step wizard:

**Step 1: Review Entries**
```
┌──────────────────────────┐
│ ← Generate Draw    1/3   │
├──────────────────────────┤
│                          │
│  Spring Matchplay 2025   │
│                          │
│  ┌────────────────────┐ │
│  │ 📊 16 Entries      │ │
│  │ Format: Single     │ │
│  │         Elimination │ │
│  │ Rounds: 4          │ │
│  │ Byes needed: 0     │ │
│  └────────────────────┘ │
│                          │
│  Entered Members:        │
│  ┌────────────────────┐ │
│  │ S. O'Connor (31.8) │ │
│  │ J. Murphy (12.4)   │ │
│  │ D. Burke (18.2)    │ │
│  │ ... 13 more        │ │
│  │ [View All]         │ │
│  └────────────────────┘ │
│                          │
│                          │
│ ┌────────────────────┐  │
│ │       Next →       │  │  ← Fixed bottom
│ └────────────────────┘  │
└──────────────────────────┘
```

**Step 2: Round Deadlines**
```
┌──────────────────────────┐
│ ← Round Deadlines  2/3   │
├──────────────────────────┤
│                          │
│  Set play-by dates       │
│  (optional)              │
│                          │
│  Round 1 (8 matches)     │
│  ┌────────────────────┐ │
│  │ Apr 15, 2025  ▼    │ │
│  │       │ │
│  └────────────────────┘ │
│                          │
│  Quarter Finals          │
│  ┌────────────────────┐ │
│  │ Apr 30, 2025  ▼    │ │
│  │       │ │
│  └────────────────────┘ │
│                          │
│  Semi Finals             │
│  ┌────────────────────┐ │
│  │ May 15, 2025  ▼    │ │
│  │       │ │
│  └────────────────────┘ │
│                          │
│  Final                   │
│  ┌────────────────────┐ │
│  │ May 31, 2025  ▼    │ │
│  │       │ │
│  └────────────────────┘ │
│                          │
│ ┌──────────┐┌──────────┐│
│ │  ← Back  ││  Next →  ││
│ └──────────┘└──────────┘│
└──────────────────────────┘
```

**Step 3: Confirm**
```
┌──────────────────────────┐
│ ← Confirm Draw     3/3   │
├──────────────────────────┤
│                          │
│  Ready to generate draw  │
│                          │
│  ┌────────────────────┐ │
│  │ ✓ 16 participants  │ │
│  │ ✓ 4 rounds         │ │
│  │ ✓ No byes needed   │ │
│  │ ✓ Deadlines set    │ │
│  └────────────────────┘ │
│                          │
│  ⚠️ This action cannot  │
│     be undone. The draw │
│     will be visible to  │
│     all members.        │
│                          │
│                          │
│                          │
│                          │
│                          │
│                          │
│                          │
│ ┌──────────┐┌──────────┐│
│ │  ← Back  ││Generate ⚡││
│ └──────────┘└──────────┘│
└──────────────────────────┘
```

### Mobile Overdue Matches Alert (Admin)

**Alert Banner (Collapsed)**
```
┌──────────────────────────┐
│ ⚠️ 2 overdue matches  ▼ │  ← Tap to expand
└──────────────────────────┘
```

**Alert Banner (Expanded)**
```
┌──────────────────────────┐
│ ⚠️ 2 overdue matches  ▲ │
├──────────────────────────┤
│                          │
│ Spring Matchplay 2025    │
│                          │
│ ┌────────────────────┐  │
│ │ 🔴 S. O'Connor     │  │
│ │    vs J. Murphy    │  │
│ │ Due: Apr 15    │  │
│ │ (3 days overdue)   │  │
│ │                    │  │
│ │ ┌────────────────┐ │  │
│ │ │  📞 Contact    │ │  │  ← Opens phone
│ │ └────────────────┘ │  │
│ │ ┌────────────────┐ │  │
│ │ │  ⚖️ Resolve    │ │  │  ← Opens modal
│ │ └────────────────┘ │  │
│ └────────────────────┘  │
│                          │
│ ┌────────────────────┐  │
│ │ 🔴 D. Burke        │  │
│ │    vs P. Jones     │  │
│ │ Due: Apr 15    │  │
│ │ (3 days overdue)   │  │
│ │ [📞 Contact]       │  │
│ │ [⚖️ Resolve]       │  │
│ └────────────────────┘  │
│                          │
│ [View All Matches]       │
│                          │
└──────────────────────────┘
```

### Mobile Resolution Bottom Sheet (Admin)

```
┌──────────────────────────┐
│                          │
│                          │
│        (main screen      │
│         dimmed)          │
│                          │
│                          │
├──────────────────────────┤  ← Slides up
│  ━━━━                    │  ← Drag handle
│                          │
│  Resolve: S. O'Connor    │
│  vs J. Murphy            │
│                          │
│  ┌────────────────────┐ │
│  │ ○ Award to         │ │
│  │   S. O'Connor      │ │
│  └────────────────────┘ │
│  ┌────────────────────┐ │
│  │ ○ Award to         │ │
│  │   J. Murphy        │ │
│  └────────────────────┘ │
│  ┌────────────────────┐ │
│  │ ○ Extend deadline  │ │
│  └────────────────────┘ │
│  ┌────────────────────┐ │
│  │ ○ Cancel match     │ │
│  └────────────────────┘ │
│                          │
│ ┌────────────────────┐  │
│ │   Apply Decision   │  │
│ └────────────────────┘  │
│                          │
└──────────────────────────┘
```

### Mobile Cancelled Match View

**In Bracket (Member View)**
```
┌──────────────────────────┐
│  Quarter Finals          │
├──────────────────────────┤
│                          │
│  ┌────────────────────┐ │
│  │ 🟢 YOU    ✅       │ │
│  │    vs              │ │
│  │ M. Kelly           │ │
│  │ Result: 3&2        │ │
│  └────────────────────┘ │
│                          │
│  ┌────────────────────┐ │
│  │ ⛔ CANCELLED       │ │  ← Red border
│  │                    │ │
│  │ D. Burke           │ │
│  │ T. Wilson          │ │
│  │                    │ │
│  │ Both withdrew      │ │
│  └────────────────────┘ │
│                          │
│  ┌────────────────────┐ │
│  │ J. Murphy  ⏳      │ │
│  │    vs              │ │
│  │ R. Smith           │ │
│  │ In Progress        │ │
│  └────────────────────┘ │
│                          │
└──────────────────────────┘
```

**Admin Action Required (Full Screen)**
```
┌──────────────────────────┐
│ ←  Match Cancelled       │
├──────────────────────────┤
│                          │
│  ⛔ Both Players         │
│     Withdrew             │
│                          │
│  ┌────────────────────┐ │
│  │ D. Burke           │ │
│  │ Withdrew: Apr 10   │ │
│  │ "Personal reasons" │ │
│  └────────────────────┘ │
│                          │
│  ┌────────────────────┐ │
│  │ T. Wilson          │ │
│  │ Withdrew: Apr 12   │ │
│  │ "Injury"           │ │
│  └────────────────────┘ │
│                          │
│  How to proceed?         │
│                          │
│  ┌────────────────────┐ │
│  │ ○ Give bye to      │ │
│  │   S. O'Connor      │ │
│  │   (next opponent)  │ │
│  └────────────────────┘ │
│                          │
│  ┌────────────────────┐ │
│  │ ○ Leave empty      │ │
│  │   (restructure     │ │
│  │    bracket)        │ │
│  └────────────────────┘ │
│                          │
│ ┌────────────────────┐  │
│ │   Apply Resolution │  │
│ └────────────────────┘  │
│                          │
└──────────────────────────┘
```

### Mobile Archive Management (Admin)

**Competition List with Filters**
```
┌──────────────────────────┐
│ ←  Competitions          │
├──────────────────────────┤
│                          │
│ ┌────────┐ ┌──────────┐ │
│ │🟢Active│ │📦Archived│ │  ← Tab pills
│ │  (3)   │ │   (5)    │ │
│ └────────┘ └──────────┘ │
│                          │
│  Showing: Archived       │
│                          │
│  ┌────────────────────┐ │
│  │ 📦 Winter Champ    │ │
│  │    2024            │ │
│  │                    │ │
│  │ Completed Dec 31   │ │
│  │ Winner: D. Burke   │ │
│  │                    │ │
│  │ ┌────────────────┐ │ │
│  │ │    Restore     │ │ │
│  │ └────────────────┘ │ │
│  │ ┌────────────────┐ │ │
│  │ │ 🗑️ Delete      │ │ │
│  │ └────────────────┘ │ │
│  └────────────────────┘ │
│                          │
│  ┌────────────────────┐ │
│  │ 📦 Summer Knockout │ │
│  │    2024            │ │
│  │                    │ │
│  │ Completed Aug 31   │ │
│  │ Winner: S.O'Connor │ │
│  │                    │ │
│  │ [Restore] [Delete] │ │
│  └────────────────────┘ │
│                          │
└──────────────────────────┘
```

**Restore Confirmation (Bottom Sheet)**
```
┌──────────────────────────┐
│                          │
│        (dimmed)          │
│                          │
├──────────────────────────┤
│  ━━━━                    │
│                          │
│  Restore Competition?    │
│                          │
│  Winter Championship     │
│  2024                    │
│                          │
│  This will return it to  │
│  the active list and     │
│  make it visible to      │
│  members.                │
│                          │
│ ┌──────────┐┌──────────┐│
│ │  Cancel  ││  Restore ││
│ └──────────┘└──────────┘│
│                          │
└──────────────────────────┘
```

### Mobile Report Result (Bottom Sheet)

```
┌──────────────────────────┐
│                          │
│        (bracket view     │
│         dimmed)          │
│                          │
├──────────────────────────┤  ← Slides up
│  ━━━━                    │  ← Drag handle
│                          │
│  Report Result           │
│  Quarter Final           │
│                          │
│  YOU vs J. Murphy        │
│                          │
│  Who won?                │
│                          │
│  ┌────────────────────┐ │
│  │ ○ I won            │ │  ← Large touch
│  └────────────────────┘ │
│  ┌────────────────────┐ │
│  │ ○ J. Murphy won    │ │
│  └────────────────────┘ │
│                          │
│  Result (e.g. 3&2):      │
│  ┌────────────────────┐ │
│  │ 3&2                │ │
│  └────────────────────┘ │
│                          │
│ ┌────────────────────┐  │
│ │   Submit Result    │  │
│ └────────────────────┘  │
│                          │
│ ▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓ │  ← Safe area (home indicator)
└──────────────────────────┘
```

> **Safe Area Note**: All bottom sheets must include padding at the bottom for iPhone home indicator. Use `pb-[env(safe-area-inset-bottom)]` in Tailwind.

### Mobile Match Detail (Full Screen)

Accessed by tapping a match in the bracket:

```
┌──────────────────────────┐
│ ←  Quarter Final         │
├──────────────────────────┤
│                          │
│  🟢 YOUR MATCH           │
│                          │
│  ┌────────────────────┐ │
│  │  🏠 YOU            │ │
│  │  S. O'Connor       │ │
│  │  Handicap: 31.8    │ │
│  │                    │ │
│  │  Home tie: You     │ │
│  │  choose venue      │ │
│  └────────────────────┘ │
│                          │
│         VS               │
│                          │
│  ┌────────────────────┐ │
│  │  J. Murphy         │ │
│  │  Handicap: 12.4    │ │
│  └────────────────────┘ │
│                          │
│  ⏰ Play by:             │
│  Apr 15   │
│                          │
│  Contact Opponent:       │
│  ┌────────────────────┐ │
│  │ 📞 07700 900123    │ │  ← Tap to call
│  └────────────────────┘ │
│  ┌────────────────────┐ │
│  │ 📧 j.murphy@...    │ │  ← Tap to email
│  └────────────────────┘ │
│                          │
│ ┌────────────────────┐  │
│ │   Report Result    │  │  ← Fixed bottom
│ └────────────────────┘  │
│                          │
└──────────────────────────┘
```

### Mobile "My Path" Filter

For large brackets, show only the user's route:

```
┌──────────────────────────┐
│ ←  Spring Matchplay      │
├──────────────────────────┤
│                          │
│ ┌─────────┐ ┌─────────┐ │
│ │Full     │ │My Path  │ │  ← Toggle
│ │Bracket  │ │  ✓      │ │
│ └─────────┘ └─────────┘ │
│                          │
│  Your Route to Final     │
│                          │
│  ROUND 1         ✅      │
│  ┌────────────────────┐ │
│  │ 🟢 YOU (3&2)       │ │
│  │    beat M. Kelly   │ │
│  └────────────────────┘ │
│                          │
│  ROUND 2         ✅      │
│  ┌────────────────────┐ │
│  │ 🟢 YOU (2&1)       │ │
│  │    beat D. Burke   │ │
│  └────────────────────┘ │
│                          │
│  QUARTER FINAL   ⏳      │
│  ┌────────────────────┐ │
│  │ 🟢 YOU             │ │
│  │    vs J. Murphy    │ │
│  │                    │ │
│  │ Play by: Apr 15│ │
│  │                    │ │
│  │ [Report Result]    │ │
│  └────────────────────┘ │
│                          │
│  SEMI FINAL      ⏸️      │
│  ┌────────────────────┐ │
│  │ Winner of above    │ │
│  │    vs TBD          │ │
│  └────────────────────┘ │
│                          │
│  FINAL           ⏸️      │
│  ┌────────────────────┐ │
│  │ TBD vs TBD         │ │
│  └────────────────────┘ │
│                          │
└──────────────────────────┘
```

### Mobile Pull-to-Refresh Pattern

```
┌──────────────────────────┐
│ ←  Competitions          │
├──────────────────────────┤
│                          │
│         ↓                │
│    Pull to refresh       │
│         ↓                │
│                          │
│  ┌────────────────────┐ │
│  │ 🏆 Spring Match... │ │
│  └────────────────────┘ │
│                          │
│  ┌────────────────────┐ │
│  │ 🏆 Summer Knock... │ │
│  └────────────────────┘ │
│                          │
└──────────────────────────┘

       ↓ (pulling)

┌──────────────────────────┐
│ ←  Competitions          │
├──────────────────────────┤
│                          │
│     ↻ Refreshing...      │
│                          │
│  ┌────────────────────┐ │
│  │ 🏆 Spring Match... │ │
│  └────────────────────┘ │
│  ...                     │
└──────────────────────────┘
```

### Mobile Offline State

```
┌──────────────────────────┐
│ ⚠️ You're offline        │  ← Sticky banner
├──────────────────────────┤
│ ←  Spring Matchplay      │
├──────────────────────────┤
│                          │
│  Bracket (cached)        │
│                          │
│  ┌────────────────────┐ │
│  │ 🟢 YOU    ✅       │ │
│  │    vs M. Kelly     │ │
│  │ Result: 3&2        │ │
│  └────────────────────┘ │
│                          │
│  ┌────────────────────┐ │
│  │ 🟢 YOU    ⏳       │ │
│  │    vs J. Murphy    │ │
│  │                    │ │
│  │ ┌────────────────┐ │ │
│  │ │ Report Result  │ │ │
│  │ │ (saves offline)│ │ │
│  │ └────────────────┘ │ │
│  └────────────────────┘ │
│                          │
└──────────────────────────┘
```

**Offline Result Submission**
```
┌──────────────────────────┐
│ ⚠️ You're offline        │
├──────────────────────────┤
│                          │
│  ━━━━                    │
│                          │
│  Report Result           │
│  (will sync when online) │
│                          │
│  YOU vs J. Murphy        │
│                          │
│  ○ I won                 │
│  ○ J. Murphy won         │
│                          │
│  Result: [         ]     │
│                          │
│ ┌────────────────────┐  │
│ │ Save (sync later)  │  │
│ └────────────────────┘  │
│                          │
└──────────────────────────┘
```

**After saving offline:**
```
┌──────────────────────────┐
│ ⚠️ You're offline        │
│ 1 result pending sync    │  ← Shows pending
├──────────────────────────┤
│ ...                      │
```

---

## Mobile Loading States (Skeletons)

> Mobile users on slow/patchy golf course connections need clear loading feedback. Use skeleton loaders instead of spinners.

### Competition List Skeleton

```
┌──────────────────────────┐
│ ←  Competitions          │
├──────────────────────────┤
│                          │
│  ┌────────────────────┐ │
│  │ ████████████ ████  │ │  ← Title
│  │ ████████ ██████    │ │  ← Subtitle
│  │                    │ │
│  │ ██████████████████ │ │  ← Progress bar
│  │                    │ │
│  │ ┌────────────────┐ │ │
│  │ │ ██████████████ │ │ │  ← Button
│  │ └────────────────┘ │ │
│  └────────────────────┘ │
│                          │
│  ┌────────────────────┐ │
│  │ ████████████ ████  │ │
│  │ ████████ ██████    │ │
│  │ ██████████████████ │ │
│  │ ┌────────────────┐ │ │
│  │ │ ██████████████ │ │ │
│  │ └────────────────┘ │ │
│  └────────────────────┘ │
│                          │
│  ┌────────────────────┐ │
│  │ ████████████ ████  │ │
│  │ ...                │ │
│  └────────────────────┘ │
│                          │
└──────────────────────────┘

(Show 3 skeleton cards, pulsing animation)
```

### Bracket View Skeleton

```
┌──────────────────────────┐
│ ←  ████████████████      │
├──────────────────────────┤
│                          │
│  ┌─────────┐ ┌─────────┐│
│  │Full     │ │My Path  ││  ← Tabs loaded
│  │Bracket  │ │         ││
│  └─────────┘ └─────────┘│
│                          │
│  ROUND 1                 │
│  ┌────────────────────┐ │
│  │ ██████████████     │ │
│  │    vs              │ │
│  │ ██████████████     │ │
│  │ ████████           │ │
│  └────────────────────┘ │
│                          │
│  ┌────────────────────┐ │
│  │ ██████████████     │ │
│  │    vs              │ │
│  │ ██████████████     │ │
│  │ ████████           │ │
│  └────────────────────┘ │
│                          │
│  ROUND 2                 │
│  ┌────────────────────┐ │
│  │ ██████████████     │ │
│  │    vs              │ │
│  │ ██████████████     │ │
│  └────────────────────┘ │
│                          │
└──────────────────────────┘

(Pulsing placeholder blocks)
```

### Match Detail Skeleton

```
┌──────────────────────────┐
│ ←  ██████████████        │
├──────────────────────────┤
│                          │
│  ████████████            │
│                          │
│  ┌────────────────────┐ │
│  │ ██████████████████ │ │
│  │ ████████████       │ │
│  │ ████████           │ │
│  └────────────────────┘ │
│                          │
│         VS               │
│                          │
│  ┌────────────────────┐ │
│  │ ██████████████████ │ │
│  │ ████████████       │ │
│  └────────────────────┘ │
│                          │
│  ████████████████████   │
│  ████████████           │
│                          │
│  ┌────────────────────┐ │
│  │ ██████████████████ │ │
│  └────────────────────┘ │
│  ┌────────────────────┐ │
│  │ ██████████████████ │ │
│  └────────────────────┘ │
│                          │
│ ┌────────────────────┐  │
│ │ ██████████████████ │  │
│ └────────────────────┘  │
│                          │
└──────────────────────────┘
```

### Loading State Rules

1. **Never show spinner without context** - Always include "Loading..." text
2. **Skeleton loaders for initial page load** - Match the layout structure
3. **Inline spinner for button actions** - Submit result, enter competition
4. **Optimistic UI for results** - Show success immediately, sync in background
5. **Pull-to-refresh spinner** - Shows at top, content remains visible below

---

## Landscape Phone Bracket View

When phone is rotated to landscape (640-768px width), switch to horizontal bracket:

```
┌─────────────────────────────────────────────────────────────────────────────┐
│ ←  Spring Matchplay 2025                                         [👤 ▼]    │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  ROUND 1        ROUND 2       QTR FINAL     SEMI FINAL      FINAL         │
│                                                                             │
│  ┌─────────┐                                                               │
│  │🟢 YOU   │───┐                                                           │
│  │ Kelly   │   ├─┐                                                         │
│  └─────────┘   │ │                                                         │
│  ┌─────────┐   │ ├───┐                                                     │
│  │ Burke   │───┘ │   │                                                     │
│  │ Wilson  │     │   │                                                     │
│  └─────────┘     │   ├───┐                                                 │
│  ┌─────────┐     │   │   │                                                 │
│  │ Murphy  │───┐ │   │   │                                                 │
│  │ Smith   │   ├─┘   │   │                                                 │
│  └─────────┘   │     │   ├───┐                                             │
│  ┌─────────┐   │     │   │   │                                             │
│  │ Jones   │───┘     │   │   │     ┌─────────┐                             │
│  │ Brown   │         │   │   │     │ WINNER  │                             │
│  └─────────┘         │   │   ├─────│         │                             │
│                      │   │   │     └─────────┘                             │
│  ┌─────────┐         │   │   │                                             │
│  │ Taylor  │───┐     │   │   │                                             │
│  │ Evans   │   ├─┐   │   │   │                                             │
│  └─────────┘   │ │   │   ├───┘                                             │
│  ┌─────────┐   │ ├───┘   │                                                 │
│  │ White   │───┘ │       │                                                 │
│  │ Green   │     │       │                                                 │
│  └─────────┘     │       │                                                 │
│  ┌─────────┐     │       │                                                 │
│  │ Clark   │───┐ │       │                                                 │
│  │ Scott   │   ├─┘       │                                                 │
│  └─────────┘   │         │                                                 │
│  ┌─────────┐   │         │                                                 │
│  │ Young   │───┘         │                                                 │
│  │ King    │             │                                                 │
│  └─────────┘─────────────┘                                                 │
│                                                                             │
│  ◀──────────────── Swipe to scroll ────────────────▶                       │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

**Landscape Benefits:**
- Full bracket structure visible (or with minimal scroll)
- Rounds laid out horizontally as intended
- Better use of screen real estate
- Ideal for reviewing entire tournament at a glance
- User's path (🟢) clearly traced through bracket

**Orientation Detection:**
- Auto-switch from vertical stack to horizontal when landscape detected
- Smooth transition animation
- Remember preference in localStorage (optional)

---

## Responsive Breakpoints

### Desktop (≥1024px)
- Full bracket displayed horizontally
- All rounds visible at once
- Match cards side-by-side
- Navigation in top bar

### Tablet (768px - 1023px)
- Bracket slightly condensed
- Rounds scroll horizontally
- Match cards in 2-column grid
- Navigation in top bar

### Landscape Phone (640px - 767px)
- Horizontal bracket layout (like tablet)
- Swipe to scroll between rounds
- Better bracket visibility than portrait
- 2-column competition cards

### Portrait Phone (< 640px)
- Vertical stacked bracket with collapsible rounds
- "My Path" filter for simplified view
- Match cards in 1-column stack
- Bottom sheet modals
- Large tap targets (48px minimum)

---

## Error States

### Entry Deadline Passed

```
┌──────────────────────────┐
│                          │
│        (dimmed)          │
│                          │
├──────────────────────────┤
│  ━━━━                    │
│                          │
│  ❌ Can't Enter          │
│                          │
│  The entry deadline for  │
│  this competition has    │
│  passed. You can no      │
│  longer enter.           │
│                          │
│  Deadline was:           │
│  June 15   │
│                          │
│ ┌────────────────────┐  │
│ │        OK          │  │
│ └────────────────────┘  │
│                          │
│ ▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓ │
└──────────────────────────┘
```

### Network Error

```
┌──────────────────────────┐
│                          │
│        (dimmed)          │
│                          │
├──────────────────────────┤
│  ━━━━                    │
│                          │
│  ⚠️ Connection Error     │
│                          │
│  Couldn't submit your    │
│  result. Please check    │
│  your connection and     │
│  try again.              │
│                          │
│ ┌────────────────────┐  │
│ │    Try Again       │  │
│ └────────────────────┘  │
│ ┌────────────────────┐  │
│ │ Save Offline       │  │  ← If PWA enabled
│ └────────────────────┘  │
│                          │
│ ▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓ │
└──────────────────────────┘
```

### Result Already Submitted

```
┌──────────────────────────┐
│                          │
│        (dimmed)          │
│                          │
├──────────────────────────┤
│  ━━━━                    │
│                          │
│  ❌ Already Submitted    │
│                          │
│  A result has already    │
│  been recorded for this  │
│  match.                  │
│                          │
│  Result: J. Murphy       │
│  won 3&2                 │
│                          │
│  If this is incorrect,   │
│  contact an admin.       │
│                          │
│ ┌────────────────────┐  │
│ │        OK          │  │
│ └────────────────────┘  │
│                          │
│ ▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓ │
└──────────────────────────┘
```

### Withdraw Not Allowed

```
┌──────────────────────────┐
│                          │
│        (dimmed)          │
│                          │
├──────────────────────────┤
│  ━━━━                    │
│                          │
│  🔒 Can't Withdraw       │
│                          │
│  You can no longer       │
│  withdraw from this      │
│  competition.            │
│                          │
│  The draw has already    │
│  been generated. Contact │
│  an admin if you need    │
│  to withdraw.            │
│                          │
│ ┌────────────────────┐  │
│ │        OK          │  │
│ └────────────────────┘  │
│                          │
│ ▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓ │
└──────────────────────────┘
```

---

## Empty States

### No Competitions Available

```
┌──────────────────────────┐
│ ←  Competitions          │
├──────────────────────────┤
│                          │
│ [All] [Available] [My]   │
│                          │
│                          │
│                          │
│         🏆               │
│                          │
│  No Competitions         │
│  Available               │
│                          │
│  There are no open       │
│  competitions at the     │
│  moment. Check back      │
│  soon!                   │
│                          │
│                          │
│                          │
│                          │
└──────────────────────────┘
```

### No Competitions Entered (My Competitions)

```
┌──────────────────────────┐
│ ←  Competitions          │
├──────────────────────────┤
│                          │
│ [All] [Available] [•My]  │
│                          │
│                          │
│                          │
│         🏌️               │
│                          │
│  No Competitions Yet     │
│                          │
│  You haven't entered     │
│  any competitions.       │
│                          │
│ ┌────────────────────┐  │
│ │  Browse Available  │  │
│ └────────────────────┘  │
│                          │
│                          │
│                          │
└──────────────────────────┘
```

### No Completed Competitions

```
┌──────────────────────────┐
│ ←  Competitions          │
├──────────────────────────┤
│                          │
│ [All] [My] [•Completed]  │
│                          │
│                          │
│                          │
│         📋               │
│                          │
│  No Completed            │
│  Competitions            │
│                          │
│  Completed competitions  │
│  will appear here.       │
│                          │
│                          │
│                          │
│                          │
│                          │
└──────────────────────────┘
```

### Competition Has No Entries (Admin)

```
┌──────────────────────────────────────────────────────────────────┐
│  Spring Matchplay 2025 - Entries                                 │
├──────────────────────────────────────────────────────────────────┤
│                                                                   │
│                         👥                                        │
│                                                                   │
│              No Entries Yet                                       │
│                                                                   │
│        No members have entered this competition.                  │
│        Entry deadline: June 15                     │
│                                                                   │
│        Share the competition with members to                      │
│        encourage sign-ups.                                        │
│                                                                   │
│                   [Copy Link]                                     │
│                                                                   │
└──────────────────────────────────────────────────────────────────┘
```

---

## Competition Card State Variations

### Member: Not Entered, Before Deadline

```
┌──────────────────────────┐
│  🏆 Summer Knockout Cup   │
├──────────────────────────┤
│                          │
│  🟢 ⏳ 10 days left      │
│  Deadline: Jun 15    │
│                          │
│  12 / 32 entered         │
│  ▓▓▓▓▓▓▓░░░░░░░░░░░░░░  │
│                          │
│ ┌────────────────────┐  │
│ │  Enter Competition │  │  ← Green button
│ └────────────────────┘  │
│                          │
└──────────────────────────┘
```

### Member: Entered, Before Deadline (Can Withdraw)

```
┌──────────────────────────┐
│  🏆 Summer Knockout Cup   │
├──────────────────────────┤
│                          │
│  ✅ You're Entered       │
│  Entered: Jun 2, 2025    │
│                          │
│  🟢 ⏳ 10 days left      │
│  Deadline: Jun 15    │
│                          │
│  13 / 32 entered         │
│  ▓▓▓▓▓▓▓░░░░░░░░░░░░░░  │
│                          │
│ ┌────────────────────┐  │
│ │    Withdraw ↩️     │  │  ← Red/outline button
│ └────────────────────┘  │
│                          │
└──────────────────────────┘
```

### Member: Entered, After Deadline (Locked, Awaiting Draw)

```
┌──────────────────────────┐
│  🏆 Summer Knockout Cup   │
├──────────────────────────┤
│                          │
│  🔒 Entry Locked         │
│  Entered: Jun 2, 2025    │
│                          │
│  ⚫ Entries Closed       │
│  Awaiting draw           │
│                          │
│  28 members entered      │
│                          │
│ ┌────────────────────┐  │
│ │  View Competition  │  │  ← Gray button
│ └────────────────────┘  │
│                          │
└──────────────────────────┘
```

### Member: Not Entered, After Deadline

```
┌──────────────────────────┐
│  🏆 Summer Knockout Cup   │
├──────────────────────────┤
│                          │
│  🔒 Entries Closed       │
│  Deadline passed         │
│                          │
│  28 members entered      │
│  Awaiting draw           │
│                          │
│ ┌────────────────────┐  │
│ │  View Competition  │  │  ← Gray button
│ └────────────────────┘  │
│                          │
└──────────────────────────┘
```

### Member: Entered, Draw Made

```
┌──────────────────────────┐
│  🏆 Summer Knockout Cup   │
├──────────────────────────┤
│                          │
│  ✅ You're Entered       │
│  Draw made: Jun 16       │
│                          │
│  🔵 Draw Made            │
│  Tournament starts soon  │
│                          │
│  Your first opponent:    │
│  J. Murphy               │
│                          │
│ ┌────────────────────┐  │
│ │   View Bracket     │  │  ← Purple button
│ └────────────────────┘  │
│                          │
└──────────────────────────┘
```

### Member: Your Match Ready

```
┌──────────────────────────┐
│  🏆 Summer Knockout Cup   │
├──────────────────────────┤
│                          │
│  ⚡ Your Turn!           │
│  Quarter Finals          │
│                          │
│  🟡 In Progress          │
│                          │
│  vs J. Murphy            │
│  Play by: Jul 10     │
│                          │
│ ┌────────────────────┐  │
│ │   View Bracket     │  │  ← Purple, prominent
│ └────────────────────┘  │
│                          │
└──────────────────────────┘
```

### Member: Eliminated

```
┌──────────────────────────┐
│  🏆 Summer Knockout Cup   │
├──────────────────────────┤
│                          │
│  ❌ Eliminated           │
│  Lost in Quarter Finals  │
│                          │
│  🟡 In Progress          │
│                          │
│  Lost to: J. Murphy      │
│  Result: 3&2             │
│                          │
│ ┌────────────────────┐  │
│ │   View Bracket     │  │  ← Gray button
│ └────────────────────┘  │
│                          │
└──────────────────────────┘
```

### Member: Winner!

```
┌──────────────────────────┐
│  🏆 Summer Knockout Cup   │
├──────────────────────────┤
│                          │
│  🏆 WINNER!              │
│  You won the tournament! │
│                          │
│  ✅ Completed            │
│                          │
│  Final: Beat J. Murphy   │
│  Result: 2&1             │
│                          │
│ ┌────────────────────┐  │
│ │   View Bracket     │  │  ← Gold/yellow button
│ └────────────────────┘  │
│                          │
└──────────────────────────┘
```

---

## Admin: Extend Deadline Modal

```
┌──────────────────────────────────────────────────────────────────┐
│                                                                   │
│                     Extend Match Deadline                         │
│                                                                   │
│  Competition: Spring Matchplay 2025                              │
│  Match: Quarter Final - S. O'Connor vs J. Murphy                 │
│                                                                   │
│  Current deadline: April 15 (3 days overdue)       │
│                                                                   │
├──────────────────────────────────────────────────────────────────┤
│                                                                   │
│  New Deadline:                                                   │
│  ┌────────────────────────────────────────────────────────┐     │
│  │ April 22, 2025                                      ▼  │     │
│  └────────────────────────────────────────────────────────┘     │
│                                                                   │
│  ┌────────────────────────────────────────────────────────┐     │
│  │ [✓] Notify both players by email                       │     │
│  └────────────────────────────────────────────────────────┘     │
│                                                                   │
│  Note: This will reset the overdue status for this match.       │
│                                                                   │
├──────────────────────────────────────────────────────────────────┤
│                                                                   │
│  [Cancel]                                    [Extend Deadline]   │
│                                                                   │
└──────────────────────────────────────────────────────────────────┘
```

### Mobile: Extend Deadline Bottom Sheet

```
┌──────────────────────────┐
│                          │
│        (dimmed)          │
│                          │
├──────────────────────────┤
│  ━━━━                    │
│                          │
│  Extend Deadline         │
│                          │
│  S. O'Connor vs Murphy   │
│  Current: Apr 15 (passed)│
│                          │
│  New Deadline:           │
│  ┌────────────────────┐ │
│  │ Apr 22, 2025   ▼   │ │
│  └────────────────────┘ │
│  ┌────────────────────┐ │
│  │   ▼   │ │
│  └────────────────────┘ │
│                          │
│  ┌────────────────────┐ │
│  │ [✓] Notify players │ │
│  └────────────────────┘ │
│                          │
│ ┌──────────┐┌──────────┐│
│ │  Cancel  ││  Extend  ││
│ └──────────┘└──────────┘│
│                          │
│ ▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓ │
└──────────────────────────┘
```

---

## Key UI/UX Principles

1. **Member's Path Highlighted**: User's route through bracket always in green
2. **Clear Status Indicators**: Use icons and colors consistently (✅ ⏳ ❌ ⏸️)
3. **Home Tie Visible**: 🏠 icon clearly shows who chooses the venue for each match
4. **Touch-Friendly**: All interactive elements 48x48px minimum on mobile
5. **Progressive Disclosure**: Show summary, expand for details
6. **Contextual Actions**: "Report Result" only appears for user's active matches
7. **Real-time Updates**: Bracket updates when results are reported
8. **Accessibility**: Proper contrast ratios, keyboard navigation, screen reader support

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
