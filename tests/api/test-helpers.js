/**
 * API Testing Helper Utilities
 *
 * Provides authentication, HTTP request helpers, and common test utilities
 * for testing API endpoints with actual HTTP requests.
 */

const BASE_URL = process.env.BASE_URL || 'http://localhost:3000'

/**
 * Make HTTP request with proper error handling
 */
async function makeRequest(method, path, options = {}) {
  const url = `${BASE_URL}${path}`

  const config = {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...options.headers
    }
  }

  if (options.body) {
    config.body = JSON.stringify(options.body)
  }

  if (options.cookies) {
    config.headers['Cookie'] = options.cookies
  }

  try {
    const response = await fetch(url, config)

    let data
    const contentType = response.headers.get('content-type')
    if (contentType && contentType.includes('application/json')) {
      data = await response.json()
    } else {
      data = await response.text()
    }

    return {
      status: response.status,
      ok: response.ok,
      headers: response.headers,
      data
    }
  } catch (error) {
    console.error(`Request failed: ${method} ${path}`, error.message)
    throw error
  }
}

/**
 * Extract session cookie from response headers
 */
function extractSessionCookie(headers) {
  const setCookie = headers.get('set-cookie')
  if (!setCookie) return null

  // Extract the session cookie (next-auth.session-token or __Secure-next-auth.session-token)
  const sessionMatch = setCookie.match(/(next-auth\.session-token|__Secure-next-auth\.session-token)=([^;]+)/)
  if (sessionMatch) {
    return `${sessionMatch[1]}=${sessionMatch[2]}`
  }

  return null
}

/**
 * Authenticate as a user and get session cookie
 * Uses NextAuth's credentials provider signin flow
 */
async function authenticateUser(email, password) {
  console.log(`🔐 Authenticating as ${email}...`)

  // Step 1: Get CSRF token
  const csrfResponse = await fetch(`${BASE_URL}/api/auth/csrf`)
  if (!csrfResponse.ok) {
    throw new Error('Failed to get CSRF token')
  }
  const csrfData = await csrfResponse.json()
  const csrfToken = csrfData.csrfToken

  // Step 2: Submit credentials to NextAuth
  // NextAuth expects form data, not JSON
  const formData = new URLSearchParams()
  formData.append('email', email)
  formData.append('password', password)
  formData.append('csrfToken', csrfToken)
  formData.append('json', 'true')

  const signInResponse = await fetch(`${BASE_URL}/api/auth/callback/credentials`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded'
    },
    body: formData.toString(),
    redirect: 'manual' // Don't follow redirects automatically
  })

  // NextAuth returns a redirect on success
  if (signInResponse.status !== 302 && signInResponse.status !== 200) {
    const errorText = await signInResponse.text()
    throw new Error(`Authentication failed with status ${signInResponse.status}: ${errorText}`)
  }

  // Extract all cookies from Set-Cookie header
  // In Node.js fetch API, we need to use getSetCookie() or iterate headers
  const setCookieHeaders = []
  signInResponse.headers.forEach((value, key) => {
    if (key.toLowerCase() === 'set-cookie') {
      setCookieHeaders.push(value)
    }
  })

  if (setCookieHeaders.length === 0) {
    throw new Error('No cookies received after authentication')
  }

  // Build cookie string with all session-related cookies
  const sessionCookies = setCookieHeaders
    .map(cookie => cookie.split(';')[0]) // Get just the key=value part
    .join('; ')

  if (!sessionCookies) {
    throw new Error('No session cookie received')
  }

  console.log(`✅ Authenticated as ${email}`)

  return {
    email,
    sessionCookie: sessionCookies,
    csrfToken
  }
}

/**
 * Make authenticated request with session cookie
 */
async function authenticatedRequest(method, path, auth, options = {}) {
  return makeRequest(method, path, {
    ...options,
    cookies: auth.sessionCookie
  })
}

/**
 * Test helper to validate response structure
 */
function validateResponse(response, expectedStatus, description) {
  const passed = response.status === expectedStatus

  if (passed) {
    console.log(`  ✅ ${description}`)
  } else {
    console.log(`  ❌ ${description}`)
    console.log(`     Expected status ${expectedStatus}, got ${response.status}`)
    if (response.data) {
      console.log(`     Response:`, JSON.stringify(response.data, null, 2))
    }
  }

  return passed
}

/**
 * Test helper to validate error response
 */
function validateError(response, expectedStatus, expectedErrorMessage, description) {
  const statusMatches = response.status === expectedStatus
  const messageMatches = expectedErrorMessage ?
    (typeof response.data === 'object' ?
      response.data.error?.toLowerCase().includes(expectedErrorMessage.toLowerCase()) :
      response.data?.toLowerCase().includes(expectedErrorMessage.toLowerCase())
    ) : true

  const passed = statusMatches && messageMatches

  if (passed) {
    console.log(`  ✅ ${description}`)
  } else {
    console.log(`  ❌ ${description}`)
    if (!statusMatches) {
      console.log(`     Expected status ${expectedStatus}, got ${response.status}`)
    }
    if (!messageMatches) {
      console.log(`     Expected error message containing "${expectedErrorMessage}"`)
      console.log(`     Got:`, response.data)
    }
  }

  return passed
}

/**
 * Sleep utility for rate limiting tests
 */
function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms))
}

/**
 * Generate random email for testing
 */
function generateTestEmail() {
  return `test-${Date.now()}-${Math.random().toString(36).substr(2, 9)}@test.com`
}

/**
 * Generate random member number
 */
function generateMemberNumber() {
  return `TEST${Math.floor(Math.random() * 10000).toString().padStart(4, '0')}`
}

module.exports = {
  BASE_URL,
  makeRequest,
  authenticateUser,
  authenticatedRequest,
  validateResponse,
  validateError,
  extractSessionCookie,
  sleep,
  generateTestEmail,
  generateMemberNumber
}
