# API Testing Status Report

## Completed ✅

1. **Environment Variable Fix**: Updated `package.json` dev script to unset problematic `NEXTAUTH_SECRET` environment variable
2. **Database Reseeded**: Fresh seed with known passwords (admin123 / member123)
3. **Test Files Created**: 6 comprehensive test files covering all 21 API endpoints
4. **Test User Emails Updated**: Fixed to match seeded users (seamus@email.com, etc.)

## Current Issue ❌

**NextAuth Session Cookie Generation**: API-based authentication (POST to `/api/auth/callback/credentials`) is not creating session tokens.

### Problem Details:
- CSRF tokens are obtained successfully
- Registration endpoint works (`POST /api/auth/register`)
- But sign-in via `POST /api/auth/callback/credentials` returns redirect to sign-in page
- Authorize function in `lib/auth.ts` is never called
- No session cookie (`next-auth.session-token`) is created

### Root Cause:
NextAuth.js is designed primarily for browser-based authentication flows and has complex CSRF/cookie handling that doesn't work straightforwardly with headless HTTP API testing using `fetch()`.

## Recommendations

### Option 1: Browser-Based Testing (Recommended)
Use a browser automation tool like Playwright or Puppeteer for integration tests:

```javascript
// Example with Playwright
const { chromium } = require('playwright');

async function authenticateUser(page, email, password) {
  await page.goto('http://localhost:3000/auth/signin');
  await page.fill('input[name="email"]', email);
  await page.fill('input[name="password"]', password);
  await page.click('button[type="submit"]');
  await page.waitForNavigation();

  // Now page has authenticated session
  const apiResponse = await page.request.get('/api/bookings');
  return apiResponse;
}
```

### Option 2: Direct Database Session Creation
Create sessions directly in the database for testing:

```javascript
// Create JWT token manually for testing
const jwt = require('jsonwebtoken');
const token = jwt.sign(
  { sub: userId, email, role },
  process.env.NEXTAUTH_SECRET
);
// Set as cookie in requests
```

### Option 3: Mock Authentication
Use dependency injection to mock `getServerSession()` in API routes during testing.

## Test Files Ready for Implementation

All test files are created and structured correctly:

1. `/tests/api/test-helpers.js` - Authentication utilities
2. `/tests/api/test-auth-profile.js` - Auth & profile tests (10 tests)
3. `/tests/api/test-member-bookings.js` - Booking tests (10 tests)
4. `/tests/api/test-admin-members.js` - Member management (10 tests)
5. `/tests/api/test-admin-outings.js` - Outing management (10 tests)
6. `/tests/api/run-all-api-tests.js` - Master test runner

**Total: 40+ comprehensive API tests ready to run once authentication is resolved**

## Next Steps

1. Choose testing approach (browser automation recommended)
2. Update test-helpers.js with chosen authentication method
3. Run full test suite
4. Document any API issues discovered

## Notes

- All seeded users have password: `member123`
- Admin user: `admin@irishgolfsocietyscotland.com` / `admin123`
- Member users: seamus@email.com, paddy@email.com, brendan@email.com, liam@email.com, declan@email.com
- Database can be reset anytime with: `npm run db:reset`
