import { AdminHeader } from '@/components/admin-header'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { redirect } from 'next/navigation'

interface Endpoint {
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  path: string
  description: string
  auth: 'public' | 'authenticated' | 'admin'
  requestBody?: string
  responseExample?: string
}

interface ApiSection {
  name: string
  description: string
  endpoints: Endpoint[]
}

const apiSections: ApiSection[] = [
  {
    name: 'Authentication',
    description: 'User authentication and registration endpoints',
    endpoints: [
      {
        method: 'POST',
        path: '/api/auth/register',
        description: 'Register a new member account',
        auth: 'public',
        requestBody: '{ "name": "string", "email": "string", "password": "string" }',
      },
      {
        method: 'POST',
        path: '/api/auth/forgot-password',
        description: 'Request password reset email',
        auth: 'public',
        requestBody: '{ "email": "string" }',
      },
      {
        method: 'GET',
        path: '/api/auth/reset-password',
        description: 'Validate reset token',
        auth: 'public',
        requestBody: 'Query: ?token=string',
      },
      {
        method: 'POST',
        path: '/api/auth/reset-password',
        description: 'Reset password with token',
        auth: 'public',
        requestBody: '{ "token": "string", "password": "string" }',
      },
    ],
  },
  {
    name: 'Profile',
    description: 'Member profile management',
    endpoints: [
      {
        method: 'GET',
        path: '/api/profile',
        description: 'Get current user profile fresh from the DB (the JWT session refreshes at most every 5 minutes - use this when an up-to-the-second handicap is needed, e.g. the casual round wizard prefill)',
        auth: 'authenticated',
      },
      {
        method: 'PUT',
        path: '/api/profile',
        description: 'Update current user profile',
        auth: 'authenticated',
        requestBody: '{ "email": "string", "phone": "string", "homeGolfClub": "string", "handicap": "number" }',
      },
      {
        method: 'POST',
        path: '/api/profile/change-password',
        description: 'Change user password',
        auth: 'authenticated',
        requestBody: '{ "currentPassword": "string", "newPassword": "string" }',
      },
      {
        method: 'POST',
        path: '/api/profile/photo',
        description: 'Upload profile photo',
        auth: 'authenticated',
        requestBody: 'FormData with "photo" file',
      },
      {
        method: 'DELETE',
        path: '/api/profile/photo',
        description: 'Delete profile photo',
        auth: 'authenticated',
      },
      {
        method: 'GET',
        path: '/api/profile/scores',
        description: 'Get user score history',
        auth: 'authenticated',
      },
      {
        method: 'GET',
        path: '/api/profile/scores/[id]',
        description: 'Get specific score details',
        auth: 'authenticated',
      },
      {
        method: 'GET',
        path: '/api/profile/pending-scorecards',
        description: 'Get pending scorecards for user',
        auth: 'authenticated',
      },
      {
        method: 'GET',
        path: '/api/profile/handicap-cuts',
        description: 'Get user handicap cuts history',
        auth: 'authenticated',
      },
    ],
  },
  {
    name: 'Courses (Member)',
    description: 'Course library for signed-in members. Members can ADD courses/tees and EDIT unlocked ones (never delete); every add/update is audit-logged. Locked courses and tees used by society outings return 403 with a contact-the-secretary message.',
    endpoints: [
      {
        method: 'GET',
        path: '/api/courses',
        description: 'List courses with tees incl. locked flag and per-tee inUse (linked to an outing) - backs the casual round wizard picker',
        auth: 'authenticated',
      },
      {
        method: 'POST',
        path: '/api/courses',
        description: 'Add a missing course (audit-logged, creator recorded)',
        auth: 'authenticated',
        requestBody: '{ "name": "string", "location": "string?" }',
      },
      {
        method: 'PUT',
        path: '/api/courses/[id]',
        description: 'Correct an unlocked course\'s name/location (403 when locked; audit-logged with before/after; locked field ignored for members)',
        auth: 'authenticated',
        requestBody: '{ "name": "string?", "location": "string?" }',
      },
      {
        method: 'POST',
        path: '/api/courses/[id]/tees',
        description: 'Add a tee to an unlocked course (9 or 18 holes; 403 when locked; audit-logged)',
        auth: 'authenticated',
        requestBody: '{ "name": "string", "colour": "string?", "gender": "mens|ladies", "courseRating": "number?", "slopeRating": "number?", "par": "number", "holes": [...] }',
      },
      {
        method: 'PUT',
        path: '/api/courses/[id]/tees/[teeId]',
        description: 'Correct a tee (403 when course locked OR tee used by an outing - outing-linked tee edits would rewrite official scores; audit-logged with per-hole SI/par diffs)',
        auth: 'authenticated',
        requestBody: 'Same fields as POST, all optional',
      },
    ],
  },
  {
    name: 'Outings (Public)',
    description: 'Golf outing information',
    endpoints: [
      {
        method: 'GET',
        path: '/api/outings/[outingId]',
        description: 'Get outing details including menu',
        auth: 'authenticated',
        responseExample: '{ "id": "string", "title": "string", "date": "date", "menu": {...} }',
      },
      {
        method: 'GET',
        path: '/api/outings/[outingId]/scorecard',
        description: 'Get existing scorecard for member',
        auth: 'authenticated',
      },
      {
        method: 'PUT',
        path: '/api/outings/[outingId]/scorecard',
        description: 'Update existing scorecard',
        auth: 'authenticated',
        requestBody: '{ "holes": [...], "isComplete": "boolean" }',
      },
      {
        method: 'POST',
        path: '/api/outings/[outingId]/scorecard',
        description: 'Submit new scorecard with handicap confirmation',
        auth: 'authenticated',
        requestBody: '{ "handicapConfirm": { "confirmed": "boolean", "newHandicap": "number?" }, "scorecard": { "holes": [...], "isComplete": "boolean" } }',
      },
      {
        method: 'GET',
        path: '/api/outings/[outingId]/scoring-group',
        description: 'Get member + guest score status for group scoring hub',
        auth: 'authenticated',
        responseExample: '{ "outingName": "string", "member": { "scoreId": "string?", "name": "string", "isSubmitted": false, "totalPoints": null }, "guests": [{ "scoreId": "string?", "guestIndex": 0, "guestName": "string", "isSubmitted": false, "totalPoints": null }] }',
      },
      {
        method: 'GET',
        path: '/api/outings/[outingId]/leaderboard',
        description: 'Get live leaderboard for an outing (member-facing)',
        auth: 'authenticated',
        responseExample: '{ "outing": {...}, "leaderboard": [...], "stats": {...}, "lastUpdated": "..." }',
      },
    ],
  },
  {
    name: 'Bookings',
    description: 'Member booking management',
    endpoints: [
      {
        method: 'GET',
        path: '/api/bookings/check',
        description: 'Check if user has existing booking for outing',
        auth: 'authenticated',
        requestBody: 'Query: ?outingId=string',
      },
      {
        method: 'POST',
        path: '/api/bookings',
        description: 'Create new booking. For Captain\'s Pick outings, only picked members can book, and only after the team has been announced (the registration deadline is the interest deadline and does not gate booking).',
        auth: 'authenticated',
        requestBody: '{ "outingId": "string", "guests": [...], "memberMeal": "string", "guestMeals": [...] }',
      },
      {
        method: 'GET',
        path: '/api/bookings/[id]',
        description: 'Get booking details',
        auth: 'authenticated',
      },
      {
        method: 'PUT',
        path: '/api/bookings/[id]',
        description: 'Update own booking (guests, meals). Price is recalculated on the server (client totalCost ignored); a paid booking whose total rises goes back to pending with amountPaid kept (balance due). Adding guests is blocked after the registration deadline, beyond maxGuests or capacity. Seating plan seats/pins follow guest changes.',
        auth: 'authenticated',
        requestBody: '{ "guestCount": 1, "guestNames": ["..."], "guestHandicaps": [0], "memberMeals": {...}, "guestMeals": [{...}], "expectedGuests": 0, "totalCost": 0 }',
      },
      {
        method: 'DELETE',
        path: '/api/bookings/[id]',
        description: 'Cancel booking',
        auth: 'authenticated',
      },
      {
        method: 'PUT',
        path: '/api/bookings/[id]/meals',
        description: 'Update meal selections only',
        auth: 'authenticated',
        requestBody: '{ "memberMeal": {...}, "guestMeals": [...], "dietaryRequirements": "string" }',
      },
    ],
  },
  {
    name: 'Matchplay (Member)',
    description: 'Matchplay competition member actions',
    endpoints: [
      {
        method: 'GET',
        path: '/api/matchplay',
        description: 'List all competitions',
        auth: 'authenticated',
      },
      {
        method: 'GET',
        path: '/api/matchplay/[id]',
        description: 'Get competition details with bracket',
        auth: 'authenticated',
      },
      {
        method: 'POST',
        path: '/api/matchplay/[id]/enter',
        description: 'Enter competition',
        auth: 'authenticated',
      },
      {
        method: 'DELETE',
        path: '/api/matchplay/[id]/enter',
        description: 'Withdraw from competition',
        auth: 'authenticated',
      },
      {
        method: 'PUT',
        path: '/api/matchplay/[id]/matches/[matchId]',
        description: 'Submit match result (participant or admin)',
        auth: 'authenticated',
        requestBody: '{ "winnerId": "string", "resultNotes": "string" }',
      },
    ],
  },
  {
    name: "Captain's Pick",
    description: "Captain's Pick outings - members register interest, the captain picks the team, picked members book",
    endpoints: [
      {
        method: 'POST',
        path: '/api/outings/[outingId]/interest',
        description: 'Register interest in a Captain\'s Pick outing (before the interest deadline; reactivates a withdrawn entry)',
        auth: 'authenticated',
      },
      {
        method: 'DELETE',
        path: '/api/outings/[outingId]/interest',
        description: 'Withdraw interest (blocked after the deadline or team announcement)',
        auth: 'authenticated',
      },
      {
        method: 'GET',
        path: '/api/admin/outings/[id]/seating',
        description: 'Christmas Dinner seating plan: people derived live from bookings (member + named guests, meals, dietary) and the saved plan, cleaned of cancelled bookings',
        auth: 'admin',
      },
      {
        method: 'PUT',
        path: '/api/admin/outings/[id]/seating',
        description: 'Save the seating plan. Optimistic concurrency: send the version you loaded (0 for a new plan); returns 409 with the current plan if another admin saved first',
        auth: 'admin',
        requestBody: '{ "version": 3, "tables": [{ "id": "t1", "name": "Top table", "shape": "round" | "rect", "seats": 10 }], "assignments": { "<bookingId>:m": { "tableId": "t1", "seat": 0 } }, "pinned": ["<bookingId>:m"] }',
      },
      {
        method: 'GET',
        path: '/api/admin/outings/[id]/team',
        description: 'Get team selection data: picked team (with booking/payment/email status), ordered reserves, withdrawn list, and phase',
        auth: 'admin',
      },
      {
        method: 'PUT',
        path: '/api/admin/outings/[id]/team',
        description: 'Team actions: pick, unpick, promote (emails the member if announced), reorder_reserves, add, remove',
        auth: 'admin',
        requestBody: '{ "action": "pick" | "unpick" | "promote" | "reorder_reserves" | "add" | "remove", "interestId"?: "string", "memberId"?: "string", "orderedInterestIds"?: ["string"] }',
      },
      {
        method: 'GET',
        path: '/api/admin/outings/[id]/team-announce',
        description: 'Preview the team announcement (picked/reserve counts, already-sent counts, email previews)',
        auth: 'admin',
      },
      {
        method: 'POST',
        path: '/api/admin/outings/[id]/team-announce',
        description: 'Send team announcement emails (picked + reserve, deduplicated per member); sets teamAnnouncedAt on first real send',
        auth: 'admin',
        requestBody: '{ "testEmail"?: "string", "customMessage"?: "string" }',
      },
      {
        method: 'DELETE',
        path: '/api/admin/outings/[id]/team-announce',
        description: 'Reset team email logs (optionally by type)',
        auth: 'admin',
        requestBody: '{ "type"?: "team_picked" | "team_reserve" }',
      },
    ],
  },
  {
    name: 'Member Directory',
    description: 'Member directory access',
    endpoints: [
      {
        method: 'GET',
        path: '/api/members/directory',
        description: 'Get member directory (authenticated members only)',
        auth: 'authenticated',
        responseExample: '[{ "id": "string", "name": "string", "memberNumber": "string" }]',
      },
    ],
  },
  {
    name: 'Admin - Members',
    description: 'Admin member management',
    endpoints: [
      {
        method: 'GET',
        path: '/api/admin/members',
        description: 'List all members with filters',
        auth: 'admin',
        requestBody: 'Query: ?search=string&role=string&subscription=string',
      },
      {
        method: 'POST',
        path: '/api/admin/members',
        description: 'Create new member',
        auth: 'admin',
        requestBody: '{ "name": "string", "email": "string", "handicap": "number", "role": "string" }',
      },
      {
        method: 'GET',
        path: '/api/admin/members/search',
        description: 'Search members by name/email',
        auth: 'admin',
        requestBody: 'Query: ?q=string',
      },
      {
        method: 'PATCH',
        path: '/api/admin/members/[id]',
        description: 'Update member details',
        auth: 'admin',
        requestBody: '{ "name": "string", "email": "string", "handicap": "number", "role": "string", "phone": "string" }',
      },
      {
        method: 'POST',
        path: '/api/admin/members/[id]',
        description: 'Member actions: reset-password (returns temp password; admins excluded), promote-to-admin, demote-to-member (400 if demoting yourself or the last remaining admin)',
        auth: 'admin',
        requestBody: '{ "action": "reset-password" | "promote-to-admin" | "demote-to-member" }',
        responseExample: '{ "success": true, "message": "string", "tempPassword"?: "string", "userInfo"?: { "name": "string", "email": "string", "memberNumber": "string" } }',
      },
      {
        method: 'DELETE',
        path: '/api/admin/members/[id]',
        description: 'Delete member',
        auth: 'admin',
      },
      {
        method: 'PATCH',
        path: '/api/admin/members/[id]/subscription',
        description: 'Update member subscription status',
        auth: 'admin',
        requestBody: '{ "subscriptionPaid": "boolean" }',
      },
      {
        method: 'POST',
        path: '/api/admin/members/[id]/send-subscription-email',
        description: 'Send subscription reminder email',
        auth: 'admin',
      },
      {
        method: 'POST',
        path: '/api/admin/members/reset-subscriptions',
        description: 'Reset all subscription statuses (annual reset)',
        auth: 'admin',
      },
      {
        method: 'POST',
        path: '/api/admin/members/[id]/handicap-cut',
        description: 'Apply handicap cut to member (legacy)',
        auth: 'admin',
        requestBody: '{ "cutAmount": "number", "reason": "string" }',
      },
      {
        method: 'GET',
        path: '/api/admin/members/[id]/handicap-cuts',
        description: 'Get member handicap cuts history',
        auth: 'admin',
      },
      {
        method: 'POST',
        path: '/api/admin/members/[id]/handicap-cuts',
        description: 'Add handicap cut to member',
        auth: 'admin',
        requestBody: '{ "cutAmount": "number", "reason": "string", "outingId": "string" }',
      },
      {
        method: 'DELETE',
        path: '/api/admin/members/[id]/handicap-cuts',
        description: 'Remove handicap cut',
        auth: 'admin',
        requestBody: '{ "cutId": "string" }',
      },
    ],
  },
  {
    name: 'Admin - Outings',
    description: 'Admin outing management',
    endpoints: [
      {
        method: 'GET',
        path: '/api/admin/outings',
        description: 'List all outings',
        auth: 'admin',
      },
      {
        method: 'POST',
        path: '/api/admin/outings',
        description: 'Create new outing',
        auth: 'admin',
        requestBody: '{ "title": "string", "date": "date", "eventType": "string", "capacity": "number", "applyHandicapCuts": "boolean (default true; false = inter-society match, cuts ignored)", "dressCode": "string | null (e.g. Smart golf attire, Jacket and tie)", ... }',
      },
      {
        method: 'GET',
        path: '/api/admin/outings/[id]',
        description: 'Get outing details with bookings',
        auth: 'admin',
      },
      {
        method: 'PUT',
        path: '/api/admin/outings/[id]',
        description: 'Update outing',
        auth: 'admin',
        requestBody: '{ "title": "string", "date": "date", ... }',
      },
      {
        method: 'DELETE',
        path: '/api/admin/outings/[id]',
        description: 'Delete outing',
        auth: 'admin',
      },
      {
        method: 'PUT',
        path: '/api/admin/outings/[id]/menu',
        description: 'Update outing menu',
        auth: 'admin',
        requestBody: '{ "starter": [...], "mainCourse": [...], "dessert": [...] }',
      },
      {
        method: 'GET',
        path: '/api/admin/outings/[id]/course-setup',
        description: 'Get course setup for scoring',
        auth: 'admin',
      },
      {
        method: 'POST',
        path: '/api/admin/outings/[id]/course-setup',
        description: 'Set course and tees for outing',
        auth: 'admin',
        requestBody: '{ "courseId": "string", "teeId": "string" }',
      },
      {
        method: 'DELETE',
        path: '/api/admin/outings/[id]/course-setup',
        description: 'Remove course setup from outing',
        auth: 'admin',
      },
      {
        method: 'GET',
        path: '/api/admin/outings/[id]/scores',
        description: 'Get all scores for outing',
        auth: 'admin',
      },
      {
        method: 'POST',
        path: '/api/admin/outings/[id]/scores',
        description: 'Add/update score',
        auth: 'admin',
        requestBody: '{ "bookingId": "string", "playerId": "string", "totalPoints": "number", "back9Points": "number", ... }',
      },
      {
        method: 'DELETE',
        path: '/api/admin/outings/[id]/scores',
        description: 'Delete score',
        auth: 'admin',
        requestBody: '{ "scoreId": "string" }',
      },
      {
        method: 'GET',
        path: '/api/admin/outings/[id]/leaderboard',
        description: 'Get leaderboard with positions',
        auth: 'admin',
      },
      {
        method: 'GET',
        path: '/api/admin/outings/[id]/prizes',
        description: 'Get prize assignments',
        auth: 'admin',
      },
      {
        method: 'POST',
        path: '/api/admin/outings/[id]/prizes',
        description: 'Update prize assignments',
        auth: 'admin',
        requestBody: '{ "firstPlaceId": "string", "secondPlaceId": "string", "thirdPlaceId": "string", ... }',
      },
      {
        method: 'GET',
        path: '/api/admin/outings/[id]/scorecard',
        description: 'Get all scorecards for outing',
        auth: 'admin',
      },
      {
        method: 'POST',
        path: '/api/admin/outings/[id]/scorecard',
        description: 'Create scorecard for booking',
        auth: 'admin',
        requestBody: '{ "bookingId": "string", "playerId": "string?", "guestName": "string?", "handicapIndex": "number" }',
      },
      {
        method: 'PATCH',
        path: '/api/admin/outings/[id]/scorecard',
        description: 'Update scorecard status (verify/unverify)',
        auth: 'admin',
        requestBody: '{ "scoreId": "string", "isVerified": "boolean" }',
      },
      {
        method: 'PUT',
        path: '/api/admin/outings/[id]/scorecard/[scoreId]',
        description: 'Update scorecard hole data',
        auth: 'admin',
        requestBody: '{ "holes": [...], "isComplete": "boolean" }',
      },
      {
        method: 'GET',
        path: '/api/admin/outings/[id]/announce',
        description: 'Preview announcement - get recipient count and initial email preview HTML',
        auth: 'admin',
        responseExample: '{ "totalMembers": 45, "alreadySentCount": 0, "willReceiveCount": 45, "emailPreview": { "subject": "...", "html": "..." } }',
      },
      {
        method: 'POST',
        path: '/api/admin/outings/[id]/announce',
        description: 'Send event announcement email to all members. Supports custom subject and message overrides.',
        auth: 'admin',
        requestBody: '{ "testEmail": "string (optional)", "customSubject": "string (optional)", "customMessage": "string (optional)" }',
        responseExample: '{ "success": true, "results": { "sent": 45, "failed": 0, "skipped": 0 } }',
      },
      {
        method: 'GET',
        path: '/api/admin/outings/[id]/remind',
        description: 'Preview booking reminder - shows unbooked member count, reminder stats, and initial email preview HTML',
        auth: 'admin',
        responseExample: '{ "totalMembers": 45, "bookedCount": 20, "unbookedCount": 25, "willReceiveCount": 15, "emailPreview": { "subject": "...", "html": "..." } }',
      },
      {
        method: 'POST',
        path: '/api/admin/outings/[id]/remind',
        description: 'Send booking reminder emails to unbooked members. Supports custom subject and message overrides.',
        auth: 'admin',
        requestBody: '{ "testEmail": "string (optional)", "customSubject": "string (optional)", "customMessage": "string (optional)" }',
        responseExample: '{ "success": true, "results": { "sent": 15, "failed": 0, "skipped": 30 } }',
      },
      {
        method: 'DELETE',
        path: '/api/admin/outings/[id]/remind',
        description: 'Reset booking reminder logs to allow re-sending',
        auth: 'admin',
      },
    ],
  },
  {
    name: 'Admin - Bookings',
    description: 'Admin booking management',
    endpoints: [
      {
        method: 'PUT',
        path: '/api/admin/bookings/[id]',
        description: 'Update booking (admin)',
        auth: 'admin',
        requestBody: '{ "guests": [...], "memberMeal": {...}, "guestMeals": [...], "hasPaid": "boolean" }',
      },
      {
        method: 'DELETE',
        path: '/api/admin/bookings/[id]',
        description: 'Delete booking',
        auth: 'admin',
      },
      {
        method: 'POST',
        path: '/api/admin/bookings/[id]/send-reminder',
        description: 'Send payment reminder email',
        auth: 'admin',
      },
      {
        method: 'POST',
        path: '/api/admin/bookings/create-for-member',
        description: 'Create booking on behalf of member',
        auth: 'admin',
        requestBody: '{ "memberId": "string", "outingId": "string", "guests": [...] }',
      },
    ],
  },
  {
    name: 'Admin - 4-Ball Groups',
    description: 'Generate and manage 4-ball playing groups for golf outings',
    endpoints: [
      {
        method: 'GET',
        path: '/api/admin/outings/[id]/four-balls',
        description: 'Get all players and saved groups for an outing',
        auth: 'admin',
      },
      {
        method: 'POST',
        path: '/api/admin/outings/[id]/four-balls',
        description: 'Generate new groups or save rearranged groups',
        auth: 'admin',
        requestBody: '{ "action": "generate" } or { "action": "save", "groups": [...] }',
      },
      {
        method: 'DELETE',
        path: '/api/admin/outings/[id]/four-balls',
        description: 'Clear saved groups',
        auth: 'admin',
      },
    ],
  },
  {
    name: 'Admin - Competitions',
    description: 'Admin matchplay competition management',
    endpoints: [
      {
        method: 'GET',
        path: '/api/admin/competitions',
        description: 'List all competitions',
        auth: 'admin',
      },
      {
        method: 'POST',
        path: '/api/admin/competitions',
        description: 'Create competition',
        auth: 'admin',
        requestBody: '{ "name": "string", "description": "string", "entryDeadline": "date", "maxEntries": "number" }',
      },
      {
        method: 'GET',
        path: '/api/admin/competitions/[id]',
        description: 'Get competition details',
        auth: 'admin',
      },
      {
        method: 'PUT',
        path: '/api/admin/competitions/[id]',
        description: 'Update competition',
        auth: 'admin',
        requestBody: '{ "name": "string", "description": "string", ... }',
      },
      {
        method: 'DELETE',
        path: '/api/admin/competitions/[id]',
        description: 'Delete competition',
        auth: 'admin',
      },
      {
        method: 'GET',
        path: '/api/admin/competitions/[id]/entries',
        description: 'List competition entries',
        auth: 'admin',
      },
      {
        method: 'POST',
        path: '/api/admin/competitions/[id]/entries',
        description: 'Add entry (admin)',
        auth: 'admin',
        requestBody: '{ "memberId": "string" }',
      },
      {
        method: 'DELETE',
        path: '/api/admin/competitions/[id]/entries',
        description: 'Remove entry',
        auth: 'admin',
        requestBody: '{ "entryId": "string" }',
      },
      {
        method: 'POST',
        path: '/api/admin/competitions/[id]/entries/[entryId]/link',
        description: 'Link entry to member',
        auth: 'admin',
        requestBody: '{ "memberId": "string" }',
      },
      {
        method: 'POST',
        path: '/api/admin/competitions/[id]/generate-draw',
        description: 'Generate bracket draw',
        auth: 'admin',
      },
      {
        method: 'POST',
        path: '/api/admin/competitions/[id]/manual-draw',
        description: 'Create manual bracket',
        auth: 'admin',
        requestBody: '{ "matches": [{ "player1EntryId": "string", "player2EntryId": "string" }] }',
      },
      {
        method: 'PUT',
        path: '/api/admin/competitions/[id]/matches/[matchId]',
        description: 'Update match result',
        auth: 'admin',
        requestBody: '{ "winnerId": "string", "resultNotes": "string" }',
      },
      {
        method: 'DELETE',
        path: '/api/admin/competitions/[id]/matches/[matchId]',
        description: 'Clear match result',
        auth: 'admin',
      },
      {
        method: 'POST',
        path: '/api/admin/competitions/[id]/swap-players',
        description: 'Swap players in bracket',
        auth: 'admin',
        requestBody: '{ "match1Id": "string", "match2Id": "string", "player1Slot": "string", "player2Slot": "string" }',
      },
      {
        method: 'GET',
        path: '/api/admin/competitions/[id]/announce',
        description: 'Preview announcement/reminder/draw send (recipient counts)',
        auth: 'admin',
      },
      {
        method: 'POST',
        path: '/api/admin/competitions/[id]/announce',
        description: 'Send announcement, reminder, or draw notification emails. Draw emails are personalised per player with opponent details.',
        auth: 'admin',
        requestBody: '{ "type": "announcement|reminder|draw_made", "testEmail": "optional" }',
      },
      {
        method: 'DELETE',
        path: '/api/admin/competitions/[id]/announce',
        description: 'Reset announcement/reminder/draw logs for re-sending',
        auth: 'admin',
        requestBody: '{ "type": "announcement|reminder|draw_made" }',
      },
    ],
  },
  {
    name: 'Admin - Courses',
    description: 'Course library management',
    endpoints: [
      {
        method: 'GET',
        path: '/api/admin/courses',
        description: 'List all courses',
        auth: 'admin',
      },
      {
        method: 'POST',
        path: '/api/admin/courses',
        description: 'Create course',
        auth: 'admin',
        requestBody: '{ "name": "string", "location": "string", "website": "string" }',
      },
      {
        method: 'GET',
        path: '/api/admin/courses/[id]',
        description: 'Get course with tees',
        auth: 'admin',
      },
      {
        method: 'PUT',
        path: '/api/admin/courses/[id]',
        description: 'Update course incl. the member-edit lock (lock/unlock is audit-logged)',
        auth: 'admin',
        requestBody: '{ "name": "string?", "location": "string?", "locked": "boolean?" }',
      },
      {
        method: 'GET',
        path: '/api/admin/courses/activity',
        description: 'Course/tee audit trail - who added or changed what, with before/after diffs (query: ?page&limit&search&action&days)',
        auth: 'admin',
      },
      {
        method: 'DELETE',
        path: '/api/admin/courses/activity',
        description: 'Purge audit records older than N days (min 30), ?olderThanDays=180',
        auth: 'admin',
      },
      {
        method: 'DELETE',
        path: '/api/admin/courses/[id]',
        description: 'Delete course',
        auth: 'admin',
      },
      {
        method: 'GET',
        path: '/api/admin/courses/[id]/tees',
        description: 'List tees for course',
        auth: 'admin',
      },
      {
        method: 'POST',
        path: '/api/admin/courses/[id]/tees',
        description: 'Create tee set',
        auth: 'admin',
        requestBody: '{ "name": "string", "colour": "string", "par": "number", "courseRating": "number", "slopeRating": "number", "holes": [...] }',
      },
      {
        method: 'GET',
        path: '/api/admin/courses/[id]/tees/[teeId]',
        description: 'Get tee details',
        auth: 'admin',
      },
      {
        method: 'PUT',
        path: '/api/admin/courses/[id]/tees/[teeId]',
        description: 'Update tee set',
        auth: 'admin',
        requestBody: '{ "name": "string", "par": "number", "courseRating": "number", "slopeRating": "number", "holes": [...] }',
      },
      {
        method: 'DELETE',
        path: '/api/admin/courses/[id]/tees/[teeId]',
        description: 'Delete tee set',
        auth: 'admin',
      },
    ],
  },
  {
    name: 'Casual Rounds',
    description: 'Friendly games (Stableford, singles matchplay or fourball 2v2) vs players outside the society. Open to all members; every route is ownership-checked - users only ever see their own rounds.',
    endpoints: [
      {
        method: 'GET',
        path: '/api/casual-rounds',
        description: 'List your casual rounds (query: ?status=in_progress|completed&limit=n)',
        auth: 'authenticated',
      },
      {
        method: 'POST',
        path: '/api/casual-rounds',
        description: 'Create a round - snapshots course/tee and computes playing handicaps. Stableford and Strokeplay take 1-4 players (1 = a solo round); matchplay = exactly 2; fourball formats = exactly 4 in two teams of 2. The allowance field (100/95/85) applies to Stableford and Strokeplay only (matchplay 100%, fourball MP 90%, fourball stableford 85% are fixed server-side per WHS)',
        auth: 'authenticated',
        requestBody: '{ "teeId": "string", "format": "stableford|strokeplay|matchplay|fourball_matchplay|fourball_stableford", "allowance": 100, "players": [{ "name": "string", "handicapIndex": "number (-10 to 54)", "team": "1|2 (fourball only)" }] }',
      },
      {
        method: 'GET',
        path: '/api/casual-rounds/[roundId]',
        description: 'Get a round with server-computed match state / Stableford points / Strokeplay gross-net standings (a solo round returns both standings)',
        auth: 'authenticated',
      },
      {
        method: 'PATCH',
        path: '/api/casual-rounds/[roundId]',
        description: 'Complete (locks scores, stores result summary) or reopen a round',
        auth: 'authenticated',
        requestBody: '{ "action": "complete|reopen" }',
      },
      {
        method: 'DELETE',
        path: '/api/casual-rounds/[roundId]',
        description: 'Delete a round',
        auth: 'authenticated',
      },
      {
        method: 'PUT',
        path: '/api/casual-rounds/[roundId]/scores',
        description: 'Autosave partial score merge (gross 0 = picked up, null = clear)',
        auth: 'authenticated',
        requestBody: '{ "scores": [{ "position": "number (1-4)", "holes": [{ "hole": "number", "gross": "number|null" }] }] }',
      },
      {
        method: 'GET',
        path: '/api/admin/casual-rounds/stats',
        description: 'Usage reporting for admins (query: ?days=365). Returns totals, adoption %, completion %, breakdowns by format and allowance, solo vs group, a monthly trend, top courses and per-member round counts. ACTIVITY METADATA ONLY - never returns scores, results, opponents or handicaps, and does not bypass the per-round ownership checks',
        auth: 'admin',
        responseExample: '{ "days": 365, "totals": { "rounds": 10, "completed": 4, "members": 3, "adoptionPercent": 4.8, "completionPercent": 40 }, "byFormat": [{ "format": "stableford", "label": "Stableford", "count": 7 }], "byAllowance": [{ "allowance": 95, "count": 5 }], "soloVsGroup": { "solo": 2, "group": 8 }, "monthly": [{ "month": "2026-08", "label": "Aug 26", "rounds": 10 }], "topCourses": [{ "courseName": "Bearsden Golf Club", "count": 2 }], "perMember": [{ "name": "David Burke", "memberNumber": "IGS032", "rounds": 5, "completed": 3, "lastPlayed": "2026-08-10T10:49:44.584Z" }] }',
      },
    ],
  },
  {
    name: 'Admin - Menu Options',
    description: 'Global menu options library',
    endpoints: [
      {
        method: 'GET',
        path: '/api/admin/menu-options',
        description: 'List all menu options',
        auth: 'admin',
      },
      {
        method: 'POST',
        path: '/api/admin/menu-options',
        description: 'Create menu option',
        auth: 'admin',
        requestBody: '{ "type": "starter|mainCourse|dessert", "name": "string", "description": "string", "allergens": [...] }',
      },
      {
        method: 'PUT',
        path: '/api/admin/menu-options/[id]',
        description: 'Update menu option',
        auth: 'admin',
        requestBody: '{ "name": "string", "description": "string", "allergens": [...] }',
      },
      {
        method: 'DELETE',
        path: '/api/admin/menu-options/[id]',
        description: 'Delete menu option',
        auth: 'admin',
      },
    ],
  },
  {
    name: 'Admin - Settings',
    description: 'Admin account settings',
    endpoints: [
      {
        method: 'POST',
        path: '/api/admin/change-email',
        description: 'Change admin email',
        auth: 'admin',
        requestBody: '{ "newEmail": "string", "password": "string" }',
      },
      {
        method: 'POST',
        path: '/api/admin/change-password',
        description: 'Change admin password',
        auth: 'admin',
        requestBody: '{ "currentPassword": "string", "newPassword": "string" }',
      },
      {
        method: 'GET',
        path: '/api/admin/settings',
        description: 'Get admin settings',
        auth: 'admin',
      },
      {
        method: 'PUT',
        path: '/api/admin/settings',
        description: 'Update admin settings',
        auth: 'admin',
      },
      {
        method: 'GET',
        path: '/api/admin/cuts',
        description: 'Get all active handicap cuts',
        auth: 'admin',
      },
    ],
  },
]

const MethodBadge = ({ method }: { method: string }) => {
  const colors: Record<string, string> = {
    GET: 'bg-blue-500',
    POST: 'bg-green-500',
    PUT: 'bg-yellow-500',
    PATCH: 'bg-orange-500',
    DELETE: 'bg-red-500',
  }

  return (
    <span className={`${colors[method] || 'bg-gray-500'} text-white text-xs font-bold px-2 py-1 rounded min-w-[60px] inline-block text-center`}>
      {method}
    </span>
  )
}

const AuthBadge = ({ auth }: { auth: string }) => {
  const colors: Record<string, string> = {
    public: 'bg-gray-200 text-gray-700',
    authenticated: 'bg-blue-100 text-blue-700',
    admin: 'bg-purple-100 text-purple-700',
  }

  return (
    <span className={`${colors[auth] || 'bg-gray-200'} text-xs px-2 py-0.5 rounded`}>
      {auth}
    </span>
  )
}

export default async function ApiDocsPage() {
  const session = await getServerSession(authOptions)

  if (!session || session.user.role !== 'admin') {
    redirect('/auth/signin')
  }

  return (
    <div className="admin-page">
      <AdminHeader title="Golf Society API Documentation" />
      <div className="bg-club-navy text-white pb-5">
        <div className="max-w-6xl mx-auto px-4">
          <p className="text-sm">REST API reference for the Irish Golf Society booking system</p>
          <div className="mt-4 flex flex-wrap gap-2 text-sm">
            <span className="bg-gray-700 px-3 py-1 rounded">Base URL: <code>/api</code></span>
            <span className="bg-gray-700 px-3 py-1 rounded">Format: JSON</span>
            <span className="bg-gray-700 px-3 py-1 rounded">Auth: NextAuth Session</span>
          </div>
        </div>
      </div>

      {/* Legend */}
      <div className="max-w-6xl mx-auto px-4 py-4 border-b bg-white">
        <div className="flex flex-wrap gap-4 items-center text-sm">
          <span className="font-medium">Methods:</span>
          <MethodBadge method="GET" />
          <MethodBadge method="POST" />
          <MethodBadge method="PUT" />
          <MethodBadge method="PATCH" />
          <MethodBadge method="DELETE" />
          <span className="ml-4 font-medium">Auth:</span>
          <AuthBadge auth="public" />
          <AuthBadge auth="authenticated" />
          <AuthBadge auth="admin" />
        </div>
      </div>

      {/* Table of Contents */}
      <div className="max-w-6xl mx-auto px-4 py-6 bg-white border-b">
        <h2 className="text-lg font-semibold mb-3">Sections</h2>
        <div className="flex flex-wrap gap-2">
          {apiSections.map((section) => (
            <a
              key={section.name}
              href={`#${section.name.toLowerCase().replace(/[^a-z0-9]/g, '-')}`}
              className="text-sm bg-gray-100 hover:bg-gray-200 px-3 py-1 rounded transition-colors"
            >
              {section.name}
            </a>
          ))}
        </div>
      </div>

      {/* API Sections */}
      <div className="max-w-6xl mx-auto px-4 py-8">
        {apiSections.map((section) => (
          <div
            key={section.name}
            id={section.name.toLowerCase().replace(/[^a-z0-9]/g, '-')}
            className="mb-12"
          >
            <div className="border-b-2 border-gray-900 pb-2 mb-4">
              <h2 className="text-2xl font-bold">{section.name}</h2>
              <p className="text-gray-600 mt-1">{section.description}</p>
            </div>

            <div className="space-y-3">
              {section.endpoints.map((endpoint, idx) => (
                <details
                  key={idx}
                  className="bg-white border rounded-lg overflow-hidden group"
                >
                  <summary className="flex items-center gap-3 p-4 cursor-pointer hover:bg-gray-50 list-none">
                    <MethodBadge method={endpoint.method} />
                    <code className="flex-1 text-sm font-mono">{endpoint.path}</code>
                    <AuthBadge auth={endpoint.auth} />
                    <span className="text-gray-400 group-open:rotate-180 transition-transform">▼</span>
                  </summary>
                  <div className="px-4 pb-4 border-t bg-gray-50">
                    <p className="py-3 text-gray-700">{endpoint.description}</p>

                    {endpoint.requestBody && (
                      <div className="mb-3">
                        <span className="text-xs font-semibold text-gray-500 uppercase">Request Body</span>
                        <pre className="mt-1 bg-gray-800 text-green-400 p-3 rounded text-sm overflow-x-auto">
                          {endpoint.requestBody}
                        </pre>
                      </div>
                    )}

                    {endpoint.responseExample && (
                      <div>
                        <span className="text-xs font-semibold text-gray-500 uppercase">Response Example</span>
                        <pre className="mt-1 bg-gray-800 text-blue-400 p-3 rounded text-sm overflow-x-auto">
                          {endpoint.responseExample}
                        </pre>
                      </div>
                    )}
                  </div>
                </details>
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* Footer */}
      <div className="bg-gray-900 text-gray-400 py-8">
        <div className="max-w-6xl mx-auto px-4 text-center text-sm">
          <p>Irish Golf Society Booking System API</p>
          <p className="mt-1">Admin-only documentation - Do not share externally</p>
        </div>
      </div>
    </div>
  )
}
