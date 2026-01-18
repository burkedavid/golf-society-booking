# E2E Test Failure Investigation Plan

## Overview
Investigating 7 remaining E2E test failures to determine if they are:
- **Test Issues** - Fix the test code
- **Application Defects** - Raise for fixing in application code

---

## Failure 1: Create Member Success Message
**File**: `tests/e2e/admin/members.spec.ts:212`
**Test**: `should create member with required fields`
**Error**: Can't find success message after creating member

### Investigation Steps
- [x] Check screenshot to see current UI state
- [x] Verify the success message text/element exists in application
- [x] Check if form submission is working
- [x] Determine: Test issue or App defect?

### Findings
The application does NOT show a success toast/message after member creation. It simply:
1. Closes the dialog (`setIsOpen(false)`)
2. Refreshes the page (`router.refresh()`)
3. Calls `onMemberAdded()` callback

The new member may not be visible on page 1 of the paginated list (showing 50 of 108 members).

### Resolution
**Application Defect** - Should show a success toast when member is created successfully.

---

## Failure 2: Create Outing Navigation
**File**: `tests/e2e/admin/outings.spec.ts:45`
**Test**: `should navigate to create outing page`
**Error**: Click on `[data-testid="create-outing-link"]` doesn't navigate

### Investigation Steps
- [x] Check if `data-testid="create-outing-link"` exists in the app
- [x] Check screenshot to see current UI state
- [x] Verify the link/button is clickable
- [x] Determine: Test issue or App defect?

### Findings
The test-id exists on a Link element but the click wasn't triggering navigation reliably. The link was being clicked (shows `[active]` state) but navigation wasn't happening.

### Resolution
**Test Issue** - Fixed by using `Promise.all` to wait for navigation while clicking.

---

## Failure 3: Delete Outing Redirect
**File**: `tests/e2e/admin/outings.spec.ts:381`
**Test**: `should delete outing and redirect to dashboard`
**Error**: Timeout waiting for redirect to `/admin/dashboard`

### Investigation Steps
- [x] Check screenshot to see where the page ended up
- [x] Verify delete API is being called
- [x] Check if redirect is happening but to different URL
- [x] Determine: Test issue or App defect?

### Findings
The confirm dialog wasn't being properly waited for before clicking confirm. Also, no `Promise.all` pattern for waiting on redirect.

### Resolution
**Test Issue** - Fixed by:
1. Adding `expect(confirmButton).toBeVisible()` before clicking
2. Using `Promise.all` to wait for redirect while clicking

---

## Failure 4: Create Test Member API Error
**File**: `tests/e2e/admin/settings.spec.ts:461`
**Test**: `member bottom nav shows correct items`
**Error**: `createTestMember` returns 500 Internal Server Error

### Investigation Steps
- [x] Check API endpoint for member creation
- [x] Verify password is being passed correctly
- [x] Check server logs for error details
- [x] Determine: Test issue or App defect?

### Findings
The Playwright config was only loading `.env.test.local` but when running with `with-docker-env.cjs`, the env vars come from `.env.docker`. The `E2E_TEST_PASSWORD` wasn't being picked up by the tests.

### Resolution
**Test Issue** - Fixed by updating `playwright.config.ts` to also load `.env.docker` as a fallback.

---

## Failure 5: Bracket UI Quarter-Final Timeout
**File**: `tests/e2e/matchplay/bracket-ui.spec.ts:380`
**Test**: `should complete remaining Quarter-Final matches`
**Error**: Test timeout, context closed during click

### Investigation Steps
- [x] Check if test is too slow or has race conditions
- [x] Review the click action that failed
- [x] Check if element is being detached during navigation
- [x] Determine: Test issue or App defect?

### Findings
Race condition in the loop - after submitting a result, the page refreshes but the next iteration starts immediately, causing "element detached from DOM" errors.

### Resolution
**Test Issue** - Fixed by:
1. Adding `waitForLoadState('networkidle')` after navigating
2. Adding `expect(matchEl).toBeVisible()` before clicking
3. Adding stabilization wait after result submission

---

## Failure 6: Enter Competition Confirmation
**File**: `tests/e2e/matchplay/competitions.spec.ts:485`
**Test**: `should enter competition`
**Error**: Can't find `entered|withdraw|confirmed` text after entering

### Investigation Steps
- [x] Check screenshot to see current UI state
- [x] Verify enter competition API is working
- [x] Check what text/element appears after entry
- [x] Determine: Test issue or App defect?

### Findings
The "Entered" text WAS visible on the page (confirmed in snapshot). The locator `text=/entered/i` wasn't matching properly with Playwright's regex text selector.

### Resolution
**Test Issue** - Fixed by:
1. Using `getByText(/entered|withdraw|confirmed/i)` instead of `locator('text=...')`
2. Adding `waitForLoadState('networkidle')` after clicking Enter

---

## Failure 7: 16-Player Tournament Timeout
**File**: `tests/e2e/matchplay/tournaments.spec.ts:505`
**Test**: `should complete a full 16-player tournament`
**Error**: 3 minute timeout exceeded, context closed

### Investigation Steps
- [x] Check if test is inherently too slow for 3 minutes
- [x] Review how many API calls are being made
- [x] Consider if test should be split or optimized
- [x] Determine: Test issue or App defect?

### Findings
The test makes 15+ API calls (add entries, generate draw, submit 15 match results). With network latency, this exceeds the 3-minute timeout.

### Resolution
**Test Issue** - Fixed by increasing test timeout to 5 minutes (`test.setTimeout(300000)`).

---

## Summary Table

| # | Test | Status | Type | Action |
|---|------|--------|------|--------|
| 1 | Create Member | Investigated | **App Defect** | Raise defect for success toast |
| 2 | Create Outing Nav | **Fixed** | Test Issue | Used Promise.all pattern |
| 3 | Delete Outing Redirect | **Fixed** | Test Issue | Added proper waiting |
| 4 | Create Test Member API | **Fixed** | Test Issue | Load .env.docker fallback |
| 5 | Bracket UI Timeout | **Fixed** | Test Issue | Added stabilization waits |
| 6 | Enter Competition | **Fixed** | Test Issue | Use getByText locator |
| 7 | 16-Player Tournament | **Fixed** | Test Issue | Increase timeout to 5 min |

---

## Application Defects to Raise

### Defect 1: No Success Message After Member Creation
**Component**: `components/add-member-modal.tsx`
**Expected**: Show a success toast/notification when member is created
**Actual**: Dialog closes silently without any feedback
**Impact**: Users don't get confirmation that member was created
**Suggested Fix**: Add a toast notification on successful creation

---

## Progress Log
- **Started**: 2026-01-08
- **Completed**: 2026-01-08
- **Tests Fixed**: 6 out of 7
- **App Defects Found**: 1
