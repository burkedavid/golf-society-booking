# E2E Test Defects

Defects discovered during E2E test development. Each entry includes the test, what was expected, what actually happened, and a screenshot reference.

---

## DEF-001: Member Directory page renders blank on initial load

**Test**: `member/directory.spec.ts` — all tests
**Severity**: Medium
**Expected**: `/member/directory` should render the directory heading and member list
**Actual**: Page shows blank white screen. The page is client-side rendered (fetches from `/api/members/directory`) but doesn't render content before the test timeout.
**Screenshot**: `test-results/member-directory-*/test-failed-1.png` — blank white page
**Root cause**: Client-side fetch with `useEffect` may be slow or failing silently. No loading indicator visible.
**Possible fix**: Add a loading skeleton/spinner, or investigate if the API call is failing.

---

## DEF-002: `/outings/[id]` returns 404 — no standalone outing detail page

**Test**: `member/outing-detail.spec.ts` — display outing detail
**Severity**: Low (informational)
**Expected**: `/outings/{outingId}` should show outing details to members
**Actual**: Returns Next.js 404 "This page could not be found"
**Screenshot**: `test-results/member-outing-detail-*/test-failed-1.png` — 404 page
**Root cause**: `/app/outings/[id]/page.tsx` does not exist. Only sub-routes `/outings/[id]/leaderboard` and `/outings/[id]/scoring-group` exist.
**Note**: Not necessarily a bug — members view outings on the dashboard. Tests updated to test leaderboard/scoring-group instead.

---

## DEF-003: `/outings/[id]` accessible without authentication

**Test**: `member/outing-detail.spec.ts` — should require authentication
**Severity**: Low
**Expected**: Unauthenticated access to `/outings/{id}` should redirect to signin
**Actual**: Returns 404 instead of redirect (because the page doesn't exist per DEF-002)
**Note**: Not a security issue since the page doesn't exist.

---

## DEF-004: Member My Golf page renders blank on initial load

**Test**: `member/my-golf.spec.ts` — performance stats section
**Severity**: Medium
**Expected**: `/member/my-golf` should render "My Golf" heading, stats strip (Played, Avg Pts, etc.)
**Actual**: Blank white page at time of screenshot
**Screenshot**: `test-results/member-my-golf-*/test-failed-1.png` — blank white page
**Root cause**: Server-side rendered page but may have slow DB queries or the component tree fails to hydrate in time. The heading "My Golf" is in the page but doesn't render before timeout.
**Note**: Needs investigation — page works manually in browser but fails under test load.

---

## DEF-005: Profile page missing "subscription" text

**Test**: `member/profile.spec.ts` — should show subscription status
**Severity**: Low
**Expected**: Profile page should show subscription/membership status
**Actual**: Neither "subscription" nor "membership" text found on the profile page
**Screenshot**: `test-results/member-profile-*/test-failed-1.png`
**Note**: The profile page may not display subscription info — test expectation may need adjusting if this is by design.

---

## DEF-006: Admin Settings page has no registration toggle

**Test**: `admin/settings-page.spec.ts` — should show registration toggle
**Severity**: Low (test expectation mismatch)
**Expected**: Settings page shows registration enable/disable toggle
**Actual**: Settings page only shows "Change Email Address" and "Change Password" sections. Registration toggle is on a different page or accessed via API only.
**Screenshot**: `test-results/admin-settings-page-*/test-failed-1.png` — shows email + password sections only
**Note**: Registration toggle exists on the system settings API but is not exposed on the `/admin/settings` UI page. Test updated to remove this assertion.

---

## DEF-007: Admin Logins page — stats cards don't show expected labels

**Test**: `admin/logins.spec.ts` — should show login events, stats cards, device info
**Severity**: Low
**Expected**: Login activity page shows stats cards and device/browser information
**Actual**: Some locators don't match the actual card labels
**Note**: Needs screenshot inspection — may be label mismatch between test and actual UI.

---

## DEF-008: Menu Options page shows empty sections despite seeded data

**Test**: `admin/menu-options.spec.ts` — starter/main/dessert sections
**Severity**: Low (test data mismatch)
**Expected**: Seeded menu options (Soup, Chicken, Ice Cream etc.) visible on the page
**Actual**: Page shows "No starters added yet", "No main courses added yet", "No desserts added yet"
**Screenshot**: `test-results/admin-menu-options-*/test-failed-1.png`
**Root cause**: The seeded data goes into `CommonStarter`, `CommonMainCourse`, `CommonDessert` tables. The Menu Options page may query a different table or the seed didn't run against the current local DB.
**Note**: Run `npm run db:seed:local` to re-seed menu option data.

---

## DEF-009: Manage Booking page — payment reference not visible

**Test**: `member/manage-booking.spec.ts` — should show payment reference
**Severity**: Low
**Expected**: Manage booking page shows payment reference for the booking
**Actual**: Text matching `/reference|payment/i` not found
**Note**: May be a locator issue — payment reference might use different text or be behind a details expand.

---

## DEF-010: Admin Invites — invite list regex mismatch

**Test**: `admin/invites.spec.ts` — should show invite list or empty state
**Severity**: Low (test bug)
**Expected**: Page shows invite entries or empty state
**Actual**: The regex `/@|pending|accepted|expired/i` was invalid in Playwright's text selector. Fixed to use proper text matching.
**Status**: FIXED in test code

---

## DEF-011: Admin Settings page accessible by non-admin members

**Test**: `admin/settings-page.spec.ts` — should be accessible only to admin
**Severity**: Medium (security)
**Expected**: Member accessing `/admin/settings` should be redirected to `/auth/signin`
**Actual**: Member sees the full admin settings page (Change Email, Change Password)
**Screenshot**: `test-results/admin-settings-page-*/test-failed-1.png` — shows settings page with member auth
**Root cause**: The `/admin/settings` page may not check session role on the server side.

---

## DEF-012: Admin Menu Options page accessible by non-admin members

**Test**: `admin/menu-options.spec.ts` — should be accessible only to admin
**Severity**: Medium (security)
**Expected**: Member accessing `/admin/menu-options` should be redirected to `/auth/signin`
**Actual**: Member can view the menu options page
**Root cause**: Missing server-side auth guard on the page.

---

## DEF-013: Member Directory page accessible without authentication

**Test**: `member/directory.spec.ts` — should require authentication
**Severity**: Medium (security)
**Expected**: Unauthenticated user accessing `/member/directory` should be redirected to `/auth/signin`
**Actual**: Page loads without redirect (shows blank due to DEF-001, but no auth check)
**Root cause**: Missing server-side auth guard.

---

## DEF-014: Admin Invites page heading uses non-standard element

**Test**: `admin/invites.spec.ts` — should display invites page
**Severity**: Low
**Expected**: Page heading "Invitations" is in an `h1` or `h2` element
**Actual**: The heading text "Invitations" is visible but not in a standard `h1`/`h2` tag, or the filter doesn't match
**Note**: The text IS visible on the page. Test locator may need to be less strict.

---

## Summary

| ID | Severity | Component | Status |
|----|----------|-----------|--------|
| DEF-001 | Medium | Member Directory | Open — investigate slow client-side render |
| DEF-002 | Low | Outing Detail | By design — no standalone page |
| DEF-003 | Low | Outing Detail | N/A (page doesn't exist) |
| DEF-004 | Medium | My Golf | Open — investigate blank render under load |
| DEF-005 | Low | Profile | Open — verify if subscription info should show |
| DEF-006 | Low | Admin Settings | By design — registration toggle not on this page |
| DEF-007 | Low | Admin Logins | Open — locator mismatch |
| DEF-008 | Low | Menu Options | Open — seed data may not be loaded |
| DEF-009 | Low | Manage Booking | Open — locator needs adjustment |
| DEF-010 | Low | Admin Invites | FIXED |
| DEF-011 | **Medium** | Admin Settings | **FIXED** — added server-side auth guard |
| DEF-012 | **Medium** | Menu Options | **FIXED** — added server-side auth guard |
| DEF-013 | Medium | Member Directory | Open — client page renders, API returns 401 but no redirect |
| DEF-014 | Low | Admin Invites | Open — heading element mismatch |
| DEF-015 | **Medium** | Admin Help | **FIXED** — added server-side auth guard |
| DEF-016 | **Medium** | Create Outing | **FIXED** — added server-side auth guard |
| DEF-017 | **Medium** | Create Competition | **FIXED** — added server-side auth guard |
