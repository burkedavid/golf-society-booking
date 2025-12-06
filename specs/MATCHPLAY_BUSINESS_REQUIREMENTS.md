# Match Play Competition System - Business Requirements

**Project**: Irish Golf Society Scotland Booking System
**Feature**: Match Play Tournament System
**Document Type**: Business Requirements for BA Review
**Date**: 2025-12-02
**Status**: AWAITING BUSINESS APPROVAL

---

## Document Purpose

This document describes the Match Play Competition feature from an end-user perspective. It is intended for Business Analyst review to validate that all business rules and user journeys are correctly understood before development begins.

**Please review and confirm:**
1. All business rules are correct
2. User journeys match expectations
3. No missing functionality
4. Edge cases are handled appropriately

---

## Table of Contents

1. [Executive Summary](#1-executive-summary)
2. [User Types & Permissions](#2-user-types--permissions)
3. [Member User Journeys](#3-member-user-journeys)
4. [Admin User Journeys](#4-admin-user-journeys)
5. [Business Rules](#5-business-rules)
6. [Competition Lifecycle](#6-competition-lifecycle)
7. [Entry Deadline Rules](#7-entry-deadline-rules)
8. [Draw Generation Rules](#8-draw-generation-rules)
9. [Match Progression Rules](#9-match-progression-rules)
10. [Result Reporting Rules](#10-result-reporting-rules)
11. [Edge Cases & Error Handling](#11-edge-cases--error-handling)
12. [UI Mockups - Member View](#12-ui-mockups---member-view)
13. [UI Mockups - Admin View](#13-ui-mockups---admin-view)
14. [Questions Requiring Business Decision](#14-questions-requiring-business-decision)
15. [Sign-Off](#15-sign-off)

---

## 1. Executive Summary

### What is this feature?

A single-elimination matchplay tournament system that allows society members to compete against each other in knockout-style golf competitions.

### Key Concepts

| Term | Definition |
|------|------------|
| **Match Play** | A golf format where players compete hole-by-hole; the player winning the most holes wins the match |
| **Single Elimination** | Tournament format where one loss eliminates you from the competition |
| **Bracket** | Visual representation of all matches from Round 1 to the Final |
| **Bye** | When a player advances without playing (used when entries don't fill a bracket perfectly) |
| **Entry Deadline** | Date/time after which members cannot enter or withdraw from the competition |
| **Home Tie** | The player who chooses the venue for the match. Player 1 (top position) in each match has the home tie |

### Expected Usage

- **Frequency**: Typically 1 competition per year
- **Participants**: 8-32 members expected per competition
- **Duration**: Competition runs over several weeks/months

---

## 2. User Types & Permissions

### Members

| Action | Permission |
|--------|------------|
| View all competitions | Yes |
| Enter a competition | Yes (before deadline) |
| Withdraw from competition | Yes (before deadline) |
| View bracket | Yes (after draw is made) |
| Report their own match result | Yes |
| See opponent contact details | Yes (for their current match) |
| View completed match results | Yes |

### Administrators

| Action | Permission |
|--------|------------|
| Create new competition | Yes |
| Edit competition details | Yes (with restrictions after draw) |
| Set entry deadline | Yes |
| View all entries | Yes |
| Generate draw/bracket | Yes (after deadline) |
| Override any match result | Yes |
| Verify member-reported results | Yes |
| Delete competition | Yes (with warnings) |
| Cancel competition | Yes |

---

## 3. Member User Journeys

### Journey 1: Discovering Competitions

**Scenario**: Member wants to see what competitions are available

**Steps**:
1. Member logs into the system
2. Member clicks their profile dropdown menu
3. Member clicks "Competitions" button (purple, with trophy icon)
4. System displays list of all competitions

**What member sees**:
- Competition name and description
- Dates (start, end, entry deadline)
- Venue information
- Number of entries so far
- Their own entry status (entered/not entered)
- Time remaining to enter (countdown)

---

### Journey 2: Entering a Competition

**Scenario**: Member wants to join an open competition

**Pre-conditions**:
- Competition status is "Open"
- Entry deadline has NOT passed
- Member is NOT already entered
- Competition is not full (if max entries set)

**Steps**:
1. Member views competition card
2. Member clicks "Enter Competition" button
3. System shows confirmation: "Enter Spring Matchplay Championship 2025?"
4. Member confirms
5. System records entry with timestamp
6. Button changes to "Entered" with withdraw option

**Success message**: "You have been entered into Spring Matchplay Championship 2025"

**Error scenarios**:
- Deadline passed: "Entry deadline has passed. You can no longer enter."
- Already entered: "You are already entered in this competition."
- Competition full: "This competition is full (32/32 entries)."

---

### Journey 3: Withdrawing from a Competition

**Scenario**: Member wants to withdraw before competition starts

**Pre-conditions**:
- Member IS currently entered
- Entry deadline has NOT passed
- Draw has NOT been generated

**Steps**:
1. Member views competition they're entered in
2. Member clicks "Withdraw" button
3. System shows confirmation: "Are you sure you want to withdraw?"
4. Member confirms
5. System removes entry
6. Button changes to "Enter Competition"

**Success message**: "You have been withdrawn from Spring Matchplay Championship 2025"

**Error scenarios**:
- Deadline passed: "The entry deadline has passed. You cannot withdraw."
- Draw made: "The draw has been made. Please contact an administrator."

---

### Journey 4: Viewing the Bracket

**Scenario**: Member wants to see who they're playing and tournament progress

**Pre-conditions**:
- Draw has been generated
- Member is entered in competition

**Steps**:
1. Member opens competition
2. Member clicks "View Bracket"
3. System displays full bracket with:
   - All rounds from Round 1 to Final
   - Member's own matches highlighted in green
   - Completed matches showing winner and score
   - Pending matches showing "TBD"

**What member sees for their current match**:
- Opponent name
- Opponent handicap
- Opponent contact details (email, phone)
- "Report Result" button

---

### Journey 5: Reporting a Match Result

**Scenario**: Member has played their match and needs to report the result

**Pre-conditions**:
- Match is in "Ready" status (both players assigned)
- Match result has not already been reported
- Member is one of the two players

**Steps**:
1. Member opens their current match
2. Member clicks "Report Result"
3. System shows result form:
   - Who won? (Radio buttons: Self / Opponent)
   - Result details (text field, e.g., "3&2", "Won on 18th")
   - Additional notes (optional)
4. Member fills in details
5. Member clicks "Submit Result"
6. System records result
7. Winner is automatically placed in next round

**Success message**: "Result recorded. [Winner] advances to the Quarter Finals."

**What happens next**:
- Match marked as completed
- Winner appears in next round bracket position
- If both players now assigned to next match, it becomes "Ready"

---

### Journey 6: Being Eliminated

**Scenario**: Member loses their match

**What member sees**:
- Their match shows as "Completed" with the result
- They can still view the full bracket
- They can see remaining matches progress
- No action buttons (no more matches to play)

**Competition card shows**:
- Status: "Eliminated"
- Finish position: "Quarter Finals" (or appropriate round)

---

## 4. Admin User Journeys

### Journey 1: Creating a New Competition

**Scenario**: Admin wants to set up a new matchplay tournament

**Steps**:
1. Admin navigates to Admin Dashboard
2. Admin clicks "Competitions" card
3. Admin clicks "Create Competition" button
4. Admin fills in form:

| Field | Required | Description |
|-------|----------|-------------|
| Competition Name | Yes | e.g., "Spring Matchplay Championship 2025" |
| Description | No | Details about the competition |
| Start Date | Yes | When competition play begins |
| End Date | No | When competition should be finished by |
| Entry Deadline | Yes | Last date/time members can enter |
| Max Entries | No | Optional cap on participants (default: unlimited) |

5. Admin clicks "Create Competition"
6. System validates and creates competition
7. Competition appears in list with status "Open"

**Validation rules**:
- Entry deadline must be in the future
- Entry deadline must be before start date
- Start date must be before end date (if end date provided)
- Max entries must be at least 2 (if provided)

---

### Journey 2: Viewing Entries

**Scenario**: Admin wants to see who has entered

**Steps**:
1. Admin opens competition detail page
2. Admin clicks "Entries" tab
3. System shows list of all entries:

| Information Shown |
|-------------------|
| Member name |
| Member number |
| Handicap |
| Entry date/time |
| Contact details |

**Actions available**:
- Export list (for printing/sharing)
- Manually add entry (if needed)
- Remove entry (before draw only)

---

### Journey 3: Generating the Draw

**Scenario**: Entry deadline has passed, admin needs to create the bracket

**Pre-conditions**:
- Entry deadline has passed
- At least 2 members entered
- Draw has not already been generated

**Steps**:
1. Admin views competition (status shows "Ready for Draw")
2. Admin clicks "Generate Draw" button
3. System shows confirmation modal:
   - "{X} members entered"
   - "Will create {Y}-player bracket"
   - "{Z} byes needed" (if applicable)
   - List of entered members
4. Admin clicks "Confirm"
5. System generates bracket:
   - Randomises player positions
   - Creates all match records
   - Assigns byes to Round 1 where needed
6. Competition status changes to "Draw Made"
7. Bracket is now visible to all members

**Bracket sizing logic**:
| Entries | Bracket Size | Byes Needed |
|---------|--------------|-------------|
| 2 | 2 | 0 |
| 3 | 4 | 1 |
| 4 | 4 | 0 |
| 5-8 | 8 | Varies |
| 9-16 | 16 | Varies |
| 17-32 | 32 | Varies |

---

### Journey 4: Managing Match Results

**Scenario**: Admin needs to verify or override a match result

**Steps**:
1. Admin opens competition "Matches" tab
2. Admin sees table of all matches with filters:
   - Round (All, Round 1, Quarter Finals, etc.)
   - Status (Pending, Ready, Completed)
3. Admin clicks on a specific match
4. Admin can:
   - View current result (if reported)
   - Override result (change winner)
   - Add/edit result notes
   - Mark as "Verified"

**When admin overrides a result**:
- Previous winner removed from next round (if applicable)
- New winner placed in next round
- Audit trail maintained

---

### Journey 5: Deleting a Competition

**Scenario**: Admin needs to remove a competition

**The system shows different warnings based on competition state**:

**Level 1 - Empty Competition (no entries)**:
```
Delete "Summer Stableford 2025"?
No members have entered yet.
[Cancel] [Delete]
```

**Level 2 - Has Entries (no draw yet)**:
```
Warning: Delete "Spring Matchplay Championship 2025"?
This will remove 8 member entries:
• Seamus O'Connor, John Murphy, David Burke...
[Cancel] [Delete Competition]
```

**Level 3 - Has Matches (draw made)**:
```
Warning: Delete "Spring Matchplay Championship 2025"?
This will permanently delete:
• 16 member entries
• 15 bracket matches (7 completed, 8 pending)
• All match results and history

Type 'DELETE' to confirm: [________]
[Cancel] [Delete Competition]
```

**Level 4 - Completed Competition**:
```
This competition is completed.
Winner: Seamus O'Connor

Consider archiving instead to preserve:
• Tournament history and records
• Member statistics
• Match results

[Cancel] [Archive] [Delete Anyway]
```

---

## 5. Business Rules

### BR-001: Competition Creation
- Only administrators can create competitions
- Entry deadline is mandatory and must be in the future
- Entry deadline must be before the competition start date

### BR-002: Member Entry
- Members can only enter competitions with status "Open"
- Members cannot enter after the entry deadline
- Members can only have one entry per competition
- If max entries is set, no entries accepted after limit reached

### BR-003: Member Withdrawal
- Members can withdraw any time before the entry deadline
- Members cannot withdraw after the entry deadline
- Members cannot withdraw after the draw is made
- Withdrawn entries are not counted in totals

### BR-004: Entry Deadline Enforcement
- Entry deadline is enforced to the minute (not just date)
- After deadline: no new entries permitted
- After deadline: no withdrawals permitted
- After deadline: admin can generate draw

### BR-005: Draw Generation
- Draw can only be generated after entry deadline
- Minimum 2 entries required for a valid draw
- Draw uses randomised positioning (not seeded by handicap)
- Byes are assigned to Round 1 for incomplete brackets
- Players with byes automatically advance to Round 2

### BR-006: Match Progression
- Winner of each match automatically advances to next round
- Next match becomes "Ready" when both players assigned
- Final match completion marks tournament complete

### BR-007: Result Reporting
- Either player can report a match result
- Results can be reported by either player in the match
- Admin can override any result at any time
- Results should include score notation (e.g., "3&2")

### BR-008: Walkovers
- If a player withdraws after draw: opponent wins by walkover
- Walkover result: "Won by walkover"
- Walkover winner advances automatically

### BR-009: Competition Completion
- Competition marked complete when final match has a winner
- Winner is recorded on competition record
- All members can view final bracket

### BR-010: Home Tie
- In each match, Player 1 (top position in bracket) has the "home tie"
- The home tie player chooses the venue/course for the match
- Home tie is determined by bracket position, not by who entered first
- Home tie is clearly indicated in the bracket and match details
- For the Final, home tie may be at a neutral venue (admin decision)

### BR-011: Valid Competition Status Transitions
- `open` → `draw_made` (only when admin generates draw)
- `open` → `cancelled` (admin cancels)
- `draw_made` → `in_progress` (first match result submitted)
- `in_progress` → `completed` (final match completed)
- Any status → `cancelled` (admin can always cancel)
- Invalid transitions must be blocked by system

### BR-012: Bye Handling
- Byes occur when entries < bracket size (e.g., 5 entries = 3 byes in 8-player bracket)
- Players with byes advance automatically at draw generation
- Bye matches are marked as "Walkover" with winner already set
- Bye players skip Round 1 and appear directly in Round 2

### BR-013: Result Immutability
- Once a match result is recorded and winner advanced to next match:
  - If next match is NOT yet played: Admin can override
  - If next match IS completed: Override restricted (see Q10)
- Protects bracket integrity from complex cascade reversals

### BR-014: Contact Information Privacy
- Opponent contact details only shown for current active match
- Members cannot see contact details for future potential opponents
- Contact details are fetched live (not cached) to reflect updates

---

## 6. Competition Lifecycle

```
┌─────────────────────────────────────────────────────────────────┐
│                    COMPETITION LIFECYCLE                         │
└─────────────────────────────────────────────────────────────────┘

    ┌───────────┐
    │  CREATED  │  Admin creates competition
    └─────┬─────┘
          │
          ▼
    ┌───────────┐
    │   OPEN    │  Members can enter/withdraw
    │           │  Countdown to entry deadline
    └─────┬─────┘
          │
          │ [Entry deadline passes]
          ▼
    ┌───────────┐
    │ AWAITING  │  Entries locked
    │   DRAW    │  Admin can generate draw
    └─────┬─────┘
          │
          │ [Admin generates draw]
          ▼
    ┌───────────┐
    │   DRAW    │  Bracket visible
    │   MADE    │  Ready to start matches
    └─────┬─────┘
          │
          │ [Matches begin]
          ▼
    ┌───────────┐
    │    IN     │  Matches being played
    │ PROGRESS  │  Results being reported
    └─────┬─────┘
          │
          │ [Final match completed]
          ▼
    ┌───────────┐
    │ COMPLETED │  Winner determined
    │           │  Tournament archived
    └───────────┘

    At any point:
    ┌───────────┐
    │ CANCELLED │  Admin can cancel
    └───────────┘
```

---

## 7. Entry Deadline Rules

### Before Deadline

| User | Can Do |
|------|--------|
| Member | Enter competition |
| Member | Withdraw from competition |
| Member | View other entries (if enabled) |
| Admin | View entries |
| Admin | Edit competition details |
| Admin | Cannot generate draw |

### After Deadline (Before Draw)

| User | Can Do |
|------|--------|
| Member | Cannot enter (button disabled) |
| Member | Cannot withdraw |
| Member | View that they're entered and locked |
| Admin | View final entry list |
| Admin | Generate draw |
| Admin | Manually add/remove entries (emergency only) |

### Visual Indicators for Members

| Time to Deadline | Display |
|------------------|---------|
| > 7 days | Green: "Entry deadline: [date]" |
| 2-7 days | Yellow: "Closing soon: [X] days left" |
| < 2 days | Red: "Closing soon: [X] hours left" |
| Passed | Grey: "Entries closed" |

---

## 8. Draw Generation Rules

### Bracket Size Calculation

The system uses "power of 2" brackets:

| Entries | Bracket Size | Total Matches | Byes |
|---------|--------------|---------------|------|
| 2 | 2 | 1 | 0 |
| 3 | 4 | 3 | 1 |
| 4 | 4 | 3 | 0 |
| 5 | 8 | 7 | 3 |
| 6 | 8 | 7 | 2 |
| 7 | 8 | 7 | 1 |
| 8 | 8 | 7 | 0 |
| 9-16 | 16 | 15 | Varies |
| 17-32 | 32 | 31 | Varies |

### Bye Distribution

- Byes are distributed to make brackets fair
- Players with byes in Round 1 automatically advance
- Bye matches are marked as "Walkover" immediately

### Randomisation

- Player positions are randomised
- No seeding by handicap (all players equal chance)
- Future enhancement: optional handicap-based seeding

---

## 9. Match Progression Rules

### How Matches Progress

```
Round 1                Round 2              Quarter Finals
Match 1 Winner ──┐
                 ├─── Match 5 Winner ──┐
Match 2 Winner ──┘                     │
                                       ├─── Match 7 Winner ─┐
Match 3 Winner ──┐                     │                    │
                 ├─── Match 6 Winner ──┘                    │
Match 4 Winner ──┘                                          │
                                                            ├── Final Winner
[Similar for other side of bracket]                         │
                                                            │
```

### Match Status Flow

```
                    ┌──────────────────────────────────────┐
                    │                                      │
                    ▼                                      │
PENDING ──► READY ──► IN_PROGRESS ──► COMPLETED          │
   │                                      ▲               │
   │                                      │               │
   │ (has bye at draw generation)         │               │
   └─────────────► WALKOVER ──────────────┘               │
                       │                                  │
                       │ (winner auto-placed in next      │
                       │  match at generation time)       │
                       └──────────────────────────────────┘
```

**Status Definitions:**
- `pending`: Match created but waiting for players (from previous round)
- `ready`: Both players assigned, match can be played
- `in_progress`: Match started (optional intermediate state)
- `completed`: Result submitted, winner recorded
- `walkover`: Match won by default (bye or opponent withdrawal)

### Round Names

| Rounds from Final | Round Name |
|-------------------|------------|
| 0 | Final |
| 1 | Semi Finals |
| 2 | Quarter Finals |
| 3+ | Round [number] |

---

## 10. Result Reporting Rules

### Valid Result Formats (Golf Match Play Scoring)

| Format | Meaning | Example |
|--------|---------|---------|
| X&Y | X holes up with Y to play | "3&2" - Won 3 up with 2 holes remaining |
| Xup | X holes up after 18 | "2up" - Won by 2 holes |
| Extra holes | Went beyond 18 holes | "Won on 20th hole" |
| Walkover | Opponent withdrew/no-show | "Walkover" |

### Result Verification

| Reported By | Requires Admin Verification |
|-------------|----------------------------|
| Player | No (auto-accepted) |
| Admin | No (already verified) |

**Note**: Consider if disputed results should require admin review

### What Happens When Result is Submitted

1. Match marked as "Completed"
2. Winner recorded
3. Winner placed in next round match
4. If next match now has both players: status becomes "Ready"
5. If final match: competition marked "Completed"

---

## 11. Edge Cases & Error Handling

### Edge Case 1: No One Enters
- **Situation**: Deadline passes with 0 entries
- **Handling**: Admin cannot generate draw
- **Admin action**: Cancel competition or extend deadline

### Edge Case 2: Only 1 Entry
- **Situation**: Deadline passes with 1 entry
- **Handling**: Cannot generate valid bracket
- **Admin action**: Cancel competition or extend deadline

### Edge Case 3: Player Withdraws After Draw
- **Situation**: Player can no longer participate after bracket made
- **Handling**: Admin marks match as "Walkover"
- **Outcome**: Opponent advances automatically

### Edge Case 4: Both Players Report Different Winners
- **Situation**: Player A says they won, Player B says they won
- **Handling**: Admin reviews and makes final decision
- **Future**: Could implement dispute flag

### Edge Case 5: Admin Forgets to Generate Draw
- **Situation**: Deadline passed, draw not generated
- **Handling**: Competition stays in "Open" status
- **Recommendation**: Consider automated email reminder to admin

### Edge Case 6: Competition Needs to be Extended
- **Situation**: Not enough entries, need more time
- **Handling**: Admin can edit deadline (before draw only)
- **Consideration**: Should deadline extension be allowed after original passes?

### Edge Case 7: Member Account Deleted After Entry
- **Situation**: Member enters competition, then admin deletes their account
- **Handling**: Entry is removed (cascade delete on User → CompetitionEntry)
- **Consideration**: If draw already made, match becomes walkover for opponent

### Edge Case 8: Admin Result Override After Winner Advanced
- **Situation**: Admin changes result after winner already placed in next round
- **Handling**: System must:
  1. Remove previous winner from next round match
  2. Place new winner in next round match
  3. If next round match already completed, cascade reversal required
- **Risk**: Complex cascade logic - may need to prevent override after next match played

### Edge Case 9: Bye Assignment Fairness
- **Situation**: With 5 entries, 3 players get byes (unfair advantage)
- **Handling**: Byes should be distributed to prevent same player getting bye twice
- **Note**: In single-round byes (Round 1 only), this is less of an issue

### Edge Case 10: Duplicate Result Submission (Race Condition)
- **Situation**: Both players submit result at exact same time
- **Handling**: Database transaction with row-level locking
- **First submission wins**: Second gets "Match already completed" error

### Edge Case 11: Member Changes Email/Phone After Draw
- **Situation**: Opponent contact details change mid-tournament
- **Handling**: Always fetch fresh user data, don't cache contact details in Match record
- **Note**: Ensure contact details shown are current, not from entry time

### Edge Case 12: Competition With Exactly 2 Entries
- **Situation**: Only 2 people enter - straight to Final
- **Handling**: Generate 1-match bracket (the Final)
- **UI Consideration**: Bracket view should handle gracefully

### Edge Case 13: All Matches in Round Complete Simultaneously
- **Situation**: Multiple matches complete at same time, all trying to advance
- **Handling**: Each transaction independent - no conflict if different next-round matches
- **Risk**: If two matches feed into same next match, ensure both updates succeed

### Edge Case 14: Member Enters But Never Plays (Inactive)
- **Situation**: Member enters, draw made, never responds to arrange match
- **Handling**: Admin can mark as walkover after deadline
- **Consideration**: Q8 decision on match deadlines affects this

---

## 12. UI Mockups - Member View

### Competition List Page

```
┌─────────────────────────────────────────────────────────────────┐
│                     Irish Golf Society Scotland                  │
│                         Competitions                             │
│                                                                  │
│  [All] [My Competitions] [Available] [Completed]                │
└─────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│  🏆 Spring Matchplay Championship 2025                          │
│                                                   [IN PROGRESS] │
├─────────────────────────────────────────────────────────────────┤
│  📍 Various Courses                                             │
│  📅 1 March - 31 May 2025                                       │
│  👥 16 members entered                                          │
│                                                                  │
│  ✓ You are entered                                              │
│  🎯 Your next match: vs John Murphy (Quarter Finals)            │
│                                                                  │
│  [View Bracket] ─────────────────────────────────────────────→  │
└─────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│  🏆 Summer Knockout Cup                                         │
│                                                   [OPEN]        │
├─────────────────────────────────────────────────────────────────┤
│  📍 Loch Lomond Golf Club                                       │
│  📅 1 June - 31 August 2025                                     │
│  👥 12 / 32 members entered                                     │
│  ⏰ Entry deadline: 15 June 2025 (45 days left)                 │
│                                                                  │
│  [Enter Competition] ────────────────────────────────────────→  │
└─────────────────────────────────────────────────────────────────┘
```

### Bracket View

```
┌─────────────────────────────────────────────────────────────────┐
│  🏆 Spring Matchplay Championship 2025 - Bracket                │
│                                                                  │
│  Your matches are highlighted in green                          │
│  🏠 = Home tie (chooses venue)                                  │
└─────────────────────────────────────────────────────────────────┘

    ROUND 1          ROUND 2       QUARTER FINALS    SEMI FINALS     FINAL

 1. 🏠 You ──────┐
    (3&2) ✓      ├─── 🏠 You ────┐
 2. M. Kelly ────┘                │
                                  ├─── 🏠 You ──────┐
 3. 🏠 D. Burke ─┐                │     (vs Murphy)  │
    (4&3)        ├─── D. Burke ──┘                   │
 4. T. Wilson ───┘                                   │
                                                     ├─── ? ─────────┐
 5. 🏠 J. Murphy ┐                                   │               │
    (2&1)        ├─── J. Murphy ─┐                   │               │
 6. R. Smith ────┘                │                  │               │
                                  ├─── 🏠 J. Murphy ─┘               │
 7. 🏠 P. Jones ─┐                │     (5&4)                        │
    (1up)        ├─── P. Jones ──┘                                   │
 8. K. Brown ────┘                                                   │
                                                                     ├── WINNER
[... bottom half of bracket ...]                                     │
```

**Note**: The player in the top position (odd-numbered line) of each match has the home tie.

### Match Details (Current Match)

```
┌─────────────────────────────────────────────────────────────────┐
│  🎯 Your Current Match - Quarter Finals                         │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  ┌─────────────────────┐    VS    ┌─────────────────────┐      │
│  │      YOU            │          │    John Murphy       │      │
│  │   Seamus O'Connor   │          │                      │      │
│  │   Handicap: 31.8    │          │   Handicap: 12.4     │      │
│  │   🏠 HOME TIE       │          │                      │      │
│  └─────────────────────┘          └─────────────────────┘      │
│                                                                  │
│  🏠 You have the home tie - you choose the venue               │
│                                                                  │
│  📧 Contact: john.murphy@email.com                              │
│  📱 Phone: 07700 900123                                         │
│                                                                  │
│  Play by: 15 April 2025                                         │
│                                                                  │
│  [Report Match Result] ────────────────────────────────────→    │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

**Home Tie Indicator:**
- 🏠 = This player chooses the venue
- Player 1 (top/left position) always has the home tie
- Clearly shown in match details so both players know who picks the course

### Report Result Form

```
┌─────────────────────────────────────────────────────────────────┐
│                    Report Match Result                          │
│                                                                  │
│  Match: You vs John Murphy (Quarter Finals)                     │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  Who won the match? *                                           │
│                                                                  │
│  ( ) Seamus O'Connor (You)                                      │
│  (•) John Murphy                                                │
│                                                                  │
│  Result (e.g., 3&2, Won on 18th) *                             │
│  ┌────────────────────────────────────────────────────────┐    │
│  │ 4&3                                                     │    │
│  └────────────────────────────────────────────────────────┘    │
│                                                                  │
│  Notes (optional)                                               │
│  ┌────────────────────────────────────────────────────────┐    │
│  │ Great match, very close until the turn.                │    │
│  └────────────────────────────────────────────────────────┘    │
│                                                                  │
│  [Cancel]                                    [Submit Result]    │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

---

## 13. UI Mockups - Admin View

### Admin Competition List

```
┌─────────────────────────────────────────────────────────────────┐
│                      Manage Competitions                        │
│                                                                  │
│  [All] [Open] [In Progress] [Completed]    [+ Create Competition]│
└─────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│  🏆 Spring Matchplay Championship 2025                          │
│                                                   [IN PROGRESS] │
├─────────────────────────────────────────────────────────────────┤
│  📅 1 March - 31 May 2025                                       │
│  ⏰ Entry deadline: 15 March 2025 (passed)                      │
│  👥 16 entries | 🎯 Quarter Finals                              │
│  📊 8/15 matches completed                                      │
│                                                                  │
│  [View Details] [Edit] [View Bracket] [Manage Matches]          │
└─────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│  🏆 Summer Knockout Cup                                         │
│                                        [AWAITING DRAW] ⚡       │
├─────────────────────────────────────────────────────────────────┤
│  📅 1 June - 31 August 2025                                     │
│  ⏰ Entry deadline: 15 June 2025 (passed)                       │
│  👥 12 entries                                                  │
│                                                                  │
│  [View Details] [Edit] [⚡ Generate Draw] [Delete]              │
└─────────────────────────────────────────────────────────────────┘
```

### Create Competition Form

```
┌─────────────────────────────────────────────────────────────────┐
│                    Create New Competition                        │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  Competition Name *                                             │
│  ┌────────────────────────────────────────────────────────┐    │
│  │ Spring Matchplay Championship 2025                      │    │
│  └────────────────────────────────────────────────────────┘    │
│                                                                  │
│  Description                                                    │
│  ┌────────────────────────────────────────────────────────┐    │
│  │ Annual spring matchplay tournament. Single elimination  │    │
│  │ format with matches played at various courses.         │    │
│  └────────────────────────────────────────────────────────┘    │
│                                                                  │
│  Start Date *                         End Date                  │
│  ┌───────────────┐                   ┌───────────────┐         │
│  │ 01/03/2025    │                   │ 31/05/2025    │         │
│  └───────────────┘                   └───────────────┘         │
│                                                                  │
│  Entry Deadline *                                               │
│  ┌───────────────┐  ┌───────────────┐                          │
│  │ 15/03/2025    │  │ 23:59         │                          │
│  └───────────────┘  └───────────────┘                          │
│  ⓘ Members cannot enter after this date and time               │
│                                                                  │
│  Maximum Entries (optional)                                     │
│  ┌───────────────┐                                              │
│  │ 32            │                                              │
│  └───────────────┘                                              │
│  ⓘ Leave blank for unlimited entries                           │
│                                                                  │
│  [Cancel]                              [Create Competition]     │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

### Generate Draw Modal

```
┌─────────────────────────────────────────────────────────────────┐
│                    Generate Tournament Draw                      │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  Competition: Spring Matchplay Championship 2025                │
│                                                                  │
│  📊 Summary:                                                    │
│  ┌────────────────────────────────────────────────────────┐    │
│  │  Entries: 16 members                                    │    │
│  │  Bracket size: 16-player bracket                        │    │
│  │  Byes needed: 0                                         │    │
│  │  Total matches: 15                                      │    │
│  └────────────────────────────────────────────────────────┘    │
│                                                                  │
│  👥 Entered Members:                                            │
│  ┌────────────────────────────────────────────────────────┐    │
│  │  1. Seamus O'Connor (HC 31.8)                           │    │
│  │  2. John Murphy (HC 12.4)                               │    │
│  │  3. David Burke (HC 18.2)                               │    │
│  │  4. [... 13 more members]                               │    │
│  └────────────────────────────────────────────────────────┘    │
│                                                                  │
│  ⓘ Players will be randomly positioned in the bracket          │
│                                                                  │
│  [Cancel]                                   [Generate Draw]     │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

### Match Management Table

```
┌─────────────────────────────────────────────────────────────────┐
│  Matches - Spring Matchplay Championship 2025                   │
│                                                                  │
│  Filter: [All Rounds ▼] [All Status ▼]                         │
└─────────────────────────────────────────────────────────────────┘

┌──────────┬─────────────────────┬────────────┬────────┬─────────┐
│ Round    │ Match               │ Result     │ Status │ Actions │
├──────────┼─────────────────────┼────────────┼────────┼─────────┤
│ QF       │ S. O'Connor vs      │ Pending    │ Ready  │ [Edit]  │
│          │ J. Murphy           │            │        │         │
├──────────┼─────────────────────┼────────────┼────────┼─────────┤
│ QF       │ D. Burke vs         │ Burke 2&1  │ Done   │ [Edit]  │
│          │ P. Jones            │            │ ✓      │         │
├──────────┼─────────────────────┼────────────┼────────┼─────────┤
│ Semi     │ TBD vs              │ -          │Pending │ -       │
│          │ D. Burke            │            │        │         │
└──────────┴─────────────────────┴────────────┴────────┴─────────┘
```

---

## 14. Questions Requiring Business Decision

Please review and provide decisions on the following items:

### Q1: Handicap-Based Seeding
**Question**: Should players be seeded by handicap (lowest handicap = #1 seed) or use random draw?

| Option | Description |
|--------|-------------|
| Random (Recommended) | All players have equal chance of any position |
| Seeded | Lower handicaps placed to potentially meet in later rounds |

**Decision**: ____________

---

### Q2: Entry Deadline Extension
**Question**: Can admin extend the entry deadline after it has passed?

| Option | Description |
|--------|-------------|
| No | Deadline is final - fair to those who entered on time |
| Yes with Warning | Admin can extend but system shows strong warning |

**Decision**: ____________

---

### Q3: Member Visibility of Other Entries
**Question**: Before the draw is made, should members see who else has entered?

| Option | Description |
|--------|-------------|
| Yes | Members can see list of all entered members |
| No | Only show total count, not names |
| Admin Choice | Per-competition setting |

**Decision**: ____________

---

### Q4: Result Verification
**Question**: Should member-submitted results require admin verification before progression?

| Option | Description |
|--------|-------------|
| Auto-Accept | First result submitted is accepted immediately |
| Admin Verify | Results require admin approval before winner advances |
| Dispute Window | Accept result but allow 24hr dispute period |

**Decision**: ____________

---

### Q5: Opponent Contact Details
**Question**: What contact details should be shown to opponents?

| Option | Description |
|--------|-------------|
| Full Details | Email and phone number |
| Email Only | Only show email address |
| Via System | No direct contact - messaging through system |

**Decision**: ____________

---

### Q6: Grace Period for Late Entries
**Question**: Should there be a short grace period after the deadline?

| Option | Description |
|--------|-------------|
| No Grace Period | Deadline is exact - recommended for fairness |
| 1 Hour Grace | Allow entries up to 1 hour after deadline |
| Admin Override | Only admin can add late entries |

**Decision**: ____________

---

### Q7: Notifications
**Question**: What notifications should be sent?

| Notification | Send? |
|--------------|-------|
| Confirmation when you enter | Yes / No |
| Reminder before entry deadline | Yes / No |
| When draw is made | Yes / No |
| When it's your turn to play | Yes / No |
| When your opponent reports result | Yes / No |
| When competition completes | Yes / No |

---

### Q8: Match Deadlines
**Question**: Should each round have a deadline by which matches must be completed?

| Option | Description |
|--------|-------------|
| No Deadlines | Flexible timing - just complete when possible |
| Suggested Dates | Show recommended completion dates but don't enforce |
| Hard Deadlines | Matches not completed by deadline = walkover |

**Decision**: ____________

---

### Q9: Home Tie for Final
**Question**: How should the home tie be handled for the Final match?

| Option | Description |
|--------|-------------|
| Standard Rule | Player 1 (top bracket position) has home tie as usual |
| Neutral Venue | Final is always played at a neutral/designated venue |
| Admin Choice | Admin specifies the Final venue when draw is made |
| Coin Toss | Random selection for Final home tie |

**Decision**: ____________

---

### Q10: Admin Result Override Restrictions
**Question**: Should admin be able to change a match result after the winner has played (and won) their next match?

| Option | Description |
|--------|-------------|
| Allow Always | Admin can override any result at any time (complex cascade logic required) |
| Block After Next Match | Admin cannot change result once winner has played next match |
| Warn But Allow | Show strong warning about cascade effects, but allow override |

**Decision**: ____________

---

### Q11: Inactive Player Handling
**Question**: What happens if a player doesn't respond to arrange their match within the round deadline?

| Option | Description |
|--------|-------------|
| Admin Walkover | Admin manually awards walkover to opponent |
| Automatic Walkover | System auto-awards walkover after deadline |
| Extend | Admin can extend individual match deadline |
| Both Eliminated | Neither player advances (rare, disrupts bracket) |

**Decision**: ____________

---

### Q12: Entry Visibility During Open Period
**Question**: Can members see the list of who has entered before the draw?

| Option | Description |
|--------|-------------|
| Show All | Members can see full list of entrants |
| Count Only | Members see "12 entered" but not who |
| Admin Setting | Per-competition toggle for entry visibility |

**Decision**: ____________

---

### Q13: Handicap Display
**Question**: Should member handicaps be shown to opponents?

| Option | Description |
|--------|-------------|
| Always Show | Handicap visible on bracket and match details |
| Hide Handicap | Don't show handicap (pure match play) |
| Admin Setting | Per-competition toggle |

**Decision**: ____________
