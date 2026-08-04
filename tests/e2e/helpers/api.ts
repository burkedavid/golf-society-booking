import { BrowserContext, APIRequestContext } from '@playwright/test'

// Types for test data
export interface TestOuting {
  id: string
  name: string
  eventType: 'golf_outing' | 'agm' | 'christmas_dinner' | 'captains_pick'
  date: string
  venue: string
  capacity: number
  memberPrice: number
  guestPrice: number
  status: string
}

export interface TestBooking {
  id: string
  userId: string
  outingId: string
  totalCost: number
  paymentReference: string
}

export interface TestCompetition {
  id: string
  name: string
  status: string
}

export interface TestMember {
  id: string
  name: string
  email: string
  memberNumber: string
}

export interface TestCourse {
  id: string
  name: string
  location?: string | null
  tees?: any[]
}

/**
 * Get authenticated API request context from browser context
 */
export function getApiContext(context: BrowserContext): APIRequestContext {
  return context.request
}

// ============================================
// OUTING HELPERS
// ============================================

export interface CreateOutingOptions {
  name?: string
  eventType?: 'golf_outing' | 'agm' | 'christmas_dinner' | 'captains_pick'
  date?: Date
  venue?: string
  capacity?: number
  memberPrice?: number
  guestPrice?: number
  status?: 'draft' | 'open' | 'closed'
  mealOrderingEnabled?: boolean
  guestsEnabled?: boolean
  maxGuests?: number
  allowMemberScoreEntry?: boolean
  registrationDeadline?: Date
  /** Pass null explicitly for a TBC price (Captain's Pick interest phase) */
  memberPriceOverride?: number | null
}

/**
 * Create a test outing via API
 */
export async function createTestOuting(
  context: BrowserContext,
  options: CreateOutingOptions = {}
): Promise<TestOuting> {
  const api = getApiContext(context)
  const futureDate = new Date()
  futureDate.setDate(futureDate.getDate() + 30)

  const outingData = {
    name: options.name || `Test Outing ${Date.now()}`,
    eventType: options.eventType || 'golf_outing',
    date: (options.date || futureDate).toISOString().split('T')[0],
    time: '09:00',
    venue: options.venue || 'Test Golf Club',
    capacity: options.capacity || 40,
    memberPrice: options.memberPriceOverride !== undefined ? options.memberPriceOverride : (options.memberPrice ?? 75),
    guestPrice: options.guestPrice ?? 85,
    status: options.status || 'open',
    mealOrderingEnabled: options.mealOrderingEnabled ?? false,
    guestsEnabled: options.guestsEnabled ?? true,
    guestLabel: 'Guest',
    maxGuests: options.maxGuests ?? 5,
    registrationDeadline: (options.registrationDeadline || futureDate).toISOString().split('T')[0],
    allowMemberScoreEntry: options.allowMemberScoreEntry ?? false
  }

  const response = await api.post('/api/admin/outings', {
    data: outingData
  })

  if (!response.ok()) {
    const error = await response.text()
    throw new Error(`Failed to create test outing: ${error}`)
  }

  const result = await response.json()
  return result.outing // API returns { success: true, outing: {...} }
}

/**
 * Full update of an outing via admin API (PUT requires the full field set
 * for non-draft outings). Used e.g. to move the registration/interest
 * deadline into the past to advance a Captain's Pick outing to 'picking'.
 */
export async function updateTestOuting(
  context: BrowserContext,
  outing: { id: string; name: string; date: string; venue: string; capacity: number; memberPrice: number | null; guestPrice?: number | null },
  overrides: Record<string, unknown>
): Promise<void> {
  const api = getApiContext(context)

  const response = await api.put(`/api/admin/outings/${outing.id}`, {
    data: {
      name: outing.name,
      date: outing.date,
      time: '09:00',
      venue: outing.venue,
      capacity: outing.capacity,
      memberPrice: outing.memberPrice,
      guestPrice: outing.guestPrice ?? null,
      status: 'open',
      ...overrides
    }
  })

  if (!response.ok()) {
    throw new Error(`Failed to update test outing: ${await response.text()}`)
  }
}

/**
 * Delete a test outing via API
 */
export async function deleteTestOuting(
  context: BrowserContext,
  outingId: string
): Promise<void> {
  const api = getApiContext(context)

  const response = await api.delete(`/api/admin/outings/${outingId}`)

  if (!response.ok()) {
    console.warn(`Failed to delete outing ${outingId}: ${await response.text()}`)
  }
}

/**
 * Get all outings via API
 */
export async function getOutings(context: BrowserContext): Promise<TestOuting[]> {
  const api = getApiContext(context)
  const response = await api.get('/api/admin/outings')

  if (!response.ok()) {
    throw new Error(`Failed to get outings: ${await response.text()}`)
  }

  return await response.json()
}

// ============================================
// BOOKING HELPERS
// ============================================

export interface CreateBookingOptions {
  outingId: string
  guests?: { name: string; handicap?: number }[]
  memberMeals?: { mainCourse?: string; dessert?: string; starter?: string }
  guestMeals?: { mainCourse?: string; dessert?: string; starter?: string }[]
  totalCost?: number
}

/**
 * Create a test booking via member API
 */
export async function createTestBooking(
  context: BrowserContext,
  options: CreateBookingOptions
): Promise<TestBooking> {
  const api = getApiContext(context)

  // First, get the outing to calculate proper totalCost
  const outingResponse = await api.get(`/api/outings/${options.outingId}`)
  let memberPrice = 75
  let guestPrice = 85

  if (outingResponse.ok()) {
    const outing = await outingResponse.json()
    memberPrice = outing.memberPrice || 75
    guestPrice = outing.guestPrice || 85
  }

  const guestCount = options.guests?.length || 0
  const totalCost = options.totalCost || (memberPrice + (guestCount * guestPrice))

  const bookingData = {
    outingId: options.outingId,
    guestCount: guestCount,
    guestNames: options.guests?.map(g => g.name) || [],
    guestHandicaps: options.guests?.map(g => g.handicap || 18) || [],
    memberMeals: options.memberMeals || undefined,
    guestMeals: options.guestMeals || undefined,
    totalCost: totalCost
  }

  const response = await api.post('/api/bookings', {
    data: bookingData
  })

  if (!response.ok()) {
    const error = await response.text()
    throw new Error(`Failed to create test booking: ${error}`)
  }

  return await response.json()
}

/**
 * Delete a test booking via admin API
 */
export async function deleteTestBooking(
  context: BrowserContext,
  bookingId: string
): Promise<void> {
  const api = getApiContext(context)

  const response = await api.delete(`/api/admin/bookings/${bookingId}`)

  if (!response.ok()) {
    console.warn(`Failed to delete booking ${bookingId}: ${await response.text()}`)
  }
}

/**
 * Get bookings for an outing via admin API
 */
export async function getOutingBookings(
  context: BrowserContext,
  outingId: string
): Promise<TestBooking[]> {
  const api = getApiContext(context)
  const response = await api.get(`/api/admin/outings/${outingId}`)

  if (!response.ok()) {
    throw new Error(`Failed to get outing: ${await response.text()}`)
  }

  const outing = await response.json()
  return outing.bookings || []
}

// ============================================
// COMPETITION HELPERS
// ============================================

export interface CreateCompetitionOptions {
  name?: string
  startDate?: Date
  endDate?: Date
  entryDeadline?: Date
  maxEntries?: number
  status?: string
}

/**
 * Create a test competition via admin API
 */
export async function createTestCompetition(
  context: BrowserContext,
  options: CreateCompetitionOptions = {}
): Promise<TestCompetition> {
  const api = getApiContext(context)
  // Start date defaults to 14 days from now (to allow entry deadline before it)
  const startDate = options.startDate || new Date(Date.now() + 14 * 24 * 60 * 60 * 1000)
  const endDate = options.endDate || new Date(startDate.getTime() + 90 * 24 * 60 * 60 * 1000)
  // Entry deadline must be BEFORE start date (default to 7 days before start)
  const entryDeadline = options.entryDeadline || new Date(startDate.getTime() - 7 * 24 * 60 * 60 * 1000)

  const competitionData = {
    name: options.name || `Test Competition ${Date.now()}`,
    startDate: startDate.toISOString(),
    endDate: endDate.toISOString(),
    entryDeadline: entryDeadline.toISOString(),
    maxEntries: options.maxEntries || null,
    status: options.status || 'open'
  }

  const response = await api.post('/api/admin/competitions', {
    data: competitionData
  })

  if (!response.ok()) {
    const error = await response.text()
    throw new Error(`Failed to create test competition: ${error}`)
  }

  const result = await response.json()
  return result.competition // API returns { success: true, competition: {...} }
}

/**
 * Delete a test competition via admin API
 */
export async function deleteTestCompetition(
  context: BrowserContext,
  competitionId: string
): Promise<void> {
  const api = getApiContext(context)

  const response = await api.delete(`/api/admin/competitions/${competitionId}`)

  if (!response.ok()) {
    console.warn(`Failed to delete competition ${competitionId}: ${await response.text()}`)
  }
}

// Patterns that identify test competitions (for cleanup)
const TEST_COMPETITION_PATTERNS = [
  /E2E/i,
  /Test Competition/i,
  /\d{10,13}/, // Timestamps like Date.now()
  /Bracket UI/i,
  /\d+-Player Tournament/i,
  /Player\d? Wins/i
]

/**
 * Clean up any orphaned test competitions from previous failed runs.
 * Call this at the START of test suites to ensure clean state.
 */
export async function cleanupOrphanedTestCompetitions(
  context: BrowserContext
): Promise<number> {
  const api = getApiContext(context)

  try {
    // Get all competitions
    const response = await api.get('/api/admin/competitions')
    if (!response.ok()) {
      console.warn('Could not fetch competitions for cleanup')
      return 0
    }

    const competitions = await response.json()
    let deletedCount = 0

    // Find and delete test competitions
    for (const comp of competitions) {
      const isTestCompetition = TEST_COMPETITION_PATTERNS.some(pattern =>
        pattern.test(comp.name)
      )

      if (isTestCompetition) {
        const deleteResponse = await api.delete(`/api/admin/competitions/${comp.id}`)
        if (deleteResponse.ok()) {
          console.log(`Cleaned up orphaned test competition: ${comp.name}`)
          deletedCount++
        }
      }
    }

    if (deletedCount > 0) {
      console.log(`Cleaned up ${deletedCount} orphaned test competition(s)`)
    }

    return deletedCount
  } catch (error) {
    console.warn('Error during test competition cleanup:', error)
    return 0
  }
}

// Patterns that identify test outings (for cleanup)
const TEST_OUTING_PATTERNS = [
  /E2E/i,
  /Test Outing/i,
  /\d{10,13}/, // Timestamps
  /Scorecard Test/i
]

/**
 * Clean up any orphaned test outings from previous failed runs.
 */
export async function cleanupOrphanedTestOutings(
  context: BrowserContext
): Promise<number> {
  const api = getApiContext(context)

  try {
    const response = await api.get('/api/admin/outings')
    if (!response.ok()) {
      return 0
    }

    const outings = await response.json()
    let deletedCount = 0

    for (const outing of outings) {
      const isTestOuting = TEST_OUTING_PATTERNS.some(pattern =>
        pattern.test(outing.name)
      )

      if (isTestOuting) {
        const deleteResponse = await api.delete(`/api/admin/outings/${outing.id}`)
        if (deleteResponse.ok()) {
          console.log(`Cleaned up orphaned test outing: ${outing.name}`)
          deletedCount++
        }
      }
    }

    return deletedCount
  } catch (error) {
    console.warn('Error during test outing cleanup:', error)
    return 0
  }
}

// Patterns that identify test courses (for cleanup)
const TEST_COURSE_PATTERNS = [
  /E2E/i,
  /Test Course/i,
  /\d{10,13}/, // Timestamps
  /Scorecard Course/i
]

/**
 * Clean up any orphaned test courses from previous failed runs.
 */
export async function cleanupOrphanedTestCourses(
  context: BrowserContext
): Promise<number> {
  const api = getApiContext(context)

  try {
    const response = await api.get('/api/admin/courses')
    if (!response.ok()) {
      return 0
    }

    const result = await response.json()
    const courses = result.courses || result
    let deletedCount = 0

    for (const course of courses) {
      const isTestCourse = TEST_COURSE_PATTERNS.some(pattern =>
        pattern.test(course.name)
      )

      if (isTestCourse) {
        const deleteResponse = await api.delete(`/api/admin/courses/${course.id}`)
        if (deleteResponse.ok()) {
          console.log(`Cleaned up orphaned test course: ${course.name}`)
          deletedCount++
        }
      }
    }

    return deletedCount
  } catch (error) {
    console.warn('Error during test course cleanup:', error)
    return 0
  }
}

// ============================================
// MEMBER HELPERS
// ============================================

export interface CreateMemberOptions {
  name?: string
  email?: string
  password?: string
  handicap?: number
}

/**
 * Create a test member via admin API
 * Note: This requires admin authentication
 */
export async function createTestMember(
  context: BrowserContext,
  options: CreateMemberOptions = {}
): Promise<TestMember> {
  const api = getApiContext(context)
  const timestamp = Date.now()

  const memberData = {
    name: options.name || `Test User ${timestamp}`,
    email: options.email || `testuser${timestamp}@test.com`,
    password: options.password || process.env.E2E_TEST_PASSWORD || process.env.E2E_MEMBER_PASSWORD,
    handicap: options.handicap ?? 18
  }

  // Retry logic for transient failures (race conditions, etc.)
  const MAX_RETRIES = 3
  let lastError: Error | null = null

  for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
    try {
      const response = await api.post('/api/admin/members', {
        data: memberData
      })

      if (response.ok()) {
        return await response.json()
      }

      const errorText = await response.text()

      // If it's a unique constraint violation on email, use a different email
      if ((response.status() === 400 || response.status() === 409) && errorText.toLowerCase().includes('email already exists')) {
        memberData.email = `testuser${timestamp}-${attempt + 1}@test.com`
        continue
      }

      // For 500 errors, retry after a short delay
      if (response.status() === 500 && attempt < MAX_RETRIES - 1) {
        console.log(`createTestMember attempt ${attempt + 1} failed with 500, retrying...`)
        await new Promise(r => setTimeout(r, 500 * (attempt + 1)))
        continue
      }

      throw new Error(`Failed to create test member: ${errorText}`)
    } catch (error) {
      lastError = error as Error
      if (attempt < MAX_RETRIES - 1) {
        await new Promise(r => setTimeout(r, 500 * (attempt + 1)))
        continue
      }
    }
  }

  throw lastError || new Error('Failed to create test member after retries')
}

/**
 * Delete a test member via admin API
 */
export async function deleteTestMember(
  context: BrowserContext,
  memberId: string
): Promise<void> {
  const api = getApiContext(context)

  const response = await api.delete(`/api/admin/members/${memberId}`)

  if (!response.ok()) {
    console.warn(`Failed to delete member ${memberId}: ${await response.text()}`)
  }
}

/**
 * Search members via admin API
 */
export async function searchMembers(
  context: BrowserContext,
  query: string
): Promise<TestMember[]> {
  const api = getApiContext(context)
  const response = await api.get(`/api/admin/members/search?q=${encodeURIComponent(query)}`)

  if (!response.ok()) {
    throw new Error(`Failed to search members: ${await response.text()}`)
  }

  return await response.json()
}

// ============================================
// COURSE HELPERS
// ============================================

export interface CreateCourseOptions {
  name?: string
  location?: string
}

/**
 * Create a test course via admin API
 */
export async function createTestCourse(
  context: BrowserContext,
  options: CreateCourseOptions = {}
): Promise<TestCourse> {
  const api = getApiContext(context)
  const timestamp = Date.now()

  const courseData = {
    name: options.name || `E2E Test Course ${timestamp}`,
    location: options.location || 'Test Location, Scotland'
  }

  const response = await api.post('/api/admin/courses', {
    data: courseData
  })

  if (!response.ok()) {
    const error = await response.text()
    throw new Error(`Failed to create test course: ${error}`)
  }

  const result = await response.json()
  return result.course // API returns { course: {...} }
}

/**
 * Delete a test course via admin API
 */
export async function deleteTestCourse(
  context: BrowserContext,
  courseId: string
): Promise<void> {
  const api = getApiContext(context)

  const response = await api.delete(`/api/admin/courses/${courseId}`)

  if (!response.ok()) {
    console.warn(`Failed to delete course ${courseId}: ${await response.text()}`)
  }
}

/**
 * Get all courses via admin API
 */
export async function getCourses(context: BrowserContext): Promise<TestCourse[]> {
  const api = getApiContext(context)
  const response = await api.get('/api/admin/courses')

  if (!response.ok()) {
    throw new Error(`Failed to get courses: ${await response.text()}`)
  }

  const result = await response.json()
  return result.courses // API returns { courses: [...] }
}

export interface TestTee {
  id: string
  name: string
  courseId: string
  par: number
  courseRating?: number | null
  slopeRating?: number | null
}

export interface CreateTeeOptions {
  name?: string
  colour?: string
  gender?: 'mens' | 'ladies'
  courseRating?: number
  slopeRating?: number
  par?: number
  holeCount?: 9 | 18
}

/**
 * Generate default hole setup for a tee (18 holes by default, or 9)
 */
function generateDefaultHoles(holeCount: 9 | 18 = 18) {
  if (holeCount === 9) {
    // Par 35: SI 1-9 each used once
    const pars = [4, 5, 3, 4, 4, 5, 3, 4, 4]
    const sis = [3, 7, 9, 1, 5, 8, 6, 2, 4]
    return pars.map((par, index) => ({
      hole: index + 1,
      par,
      strokeIndex: sis[index],
      yards: 350 + (par - 4) * 80
    }))
  }
  const standardPars = [4, 4, 3, 4, 5, 4, 3, 4, 4, 4, 4, 5, 3, 4, 4, 3, 5, 4]
  return standardPars.map((par, index) => ({
    hole: index + 1,
    par,
    strokeIndex: index < 9 ? (index * 2) + 1 : ((index - 9) * 2) + 2, // Odd front 9, even back 9
    yards: 350 + (par - 4) * 80
  }))
}

/**
 * Create a tee for a course via admin API
 */
export async function createTestTee(
  context: BrowserContext,
  courseId: string,
  options: CreateTeeOptions = {}
): Promise<TestTee> {
  const api = getApiContext(context)

  const holeCount = options.holeCount ?? 18
  const teeData = {
    name: options.name || 'White',
    colour: options.colour || 'white',
    gender: options.gender || 'mens',
    courseRating: options.courseRating || (holeCount === 9 ? 35.0 : 72.0),
    slopeRating: options.slopeRating || 125,
    par: options.par || (holeCount === 9 ? 35 : 72),
    holes: generateDefaultHoles(holeCount)
  }

  const response = await api.post(`/api/admin/courses/${courseId}/tees`, {
    data: teeData
  })

  if (!response.ok()) {
    const error = await response.text()
    throw new Error(`Failed to create test tee: ${error}`)
  }

  const result = await response.json()
  return result.tee // API returns { tee: {...} }
}

/**
 * Set up course/tee for an outing via admin API
 */
export async function setupOutingCourse(
  context: BrowserContext,
  outingId: string,
  teeId: string
): Promise<void> {
  const api = getApiContext(context)

  const response = await api.post(`/api/admin/outings/${outingId}/course-setup`, {
    data: { teeId }
  })

  if (!response.ok()) {
    const error = await response.text()
    throw new Error(`Failed to setup course for outing: ${error}`)
  }
}

// ============================================
// SCORE HELPERS
// ============================================

export interface CreateScoreOptions {
  outingId: string
  playerId?: string
  guestName?: string
  totalPoints: number
  back9Points?: number
  back6Points?: number
  back3Points?: number
  lastHolePoints?: number
}

/**
 * Create a test score via admin API
 */
export async function createTestScore(
  context: BrowserContext,
  options: CreateScoreOptions
): Promise<any> {
  const api = getApiContext(context)

  const scoreData = {
    playerId: options.playerId,
    guestName: options.guestName,
    totalPoints: options.totalPoints,
    back9Points: options.back9Points,
    back6Points: options.back6Points,
    back3Points: options.back3Points,
    lastHolePoints: options.lastHolePoints
  }

  const response = await api.post(`/api/admin/outings/${options.outingId}/scores`, {
    data: scoreData
  })

  if (!response.ok()) {
    const error = await response.text()
    throw new Error(`Failed to create test score: ${error}`)
  }

  return await response.json()
}

// ============================================
// MENU HELPERS
// ============================================

export interface UpdateMenuOptions {
  outingId: string
  starters?: { name: string; description?: string }[]
  mainCourses: { name: string; description?: string }[]
  desserts: { name: string; description?: string }[]
}

/**
 * Update outing menu via admin API
 */
export async function updateOutingMenu(
  context: BrowserContext,
  options: UpdateMenuOptions
): Promise<void> {
  const api = getApiContext(context)

  const menuData = {
    starterOptions: options.starters || [],
    mainCourseOptions: options.mainCourses,
    dessertOptions: options.desserts
  }

  const response = await api.put(`/api/admin/outings/${options.outingId}/menu`, {
    data: menuData
  })

  if (!response.ok()) {
    const error = await response.text()
    throw new Error(`Failed to update menu: ${error}`)
  }
}

// ============================================
// UTILITY HELPERS
// ============================================

/**
 * Wait for a condition to be true
 */
export async function waitFor(
  condition: () => Promise<boolean>,
  timeout: number = 5000,
  interval: number = 100
): Promise<void> {
  const start = Date.now()
  while (Date.now() - start < timeout) {
    if (await condition()) return
    await new Promise(resolve => setTimeout(resolve, interval))
  }
  throw new Error('Timeout waiting for condition')
}

/**
 * Generate unique test name with timestamp
 */
export function uniqueName(prefix: string): string {
  return `${prefix} ${Date.now()}`
}

// ============================================
// SCORECARD HELPERS
// ============================================

export interface SubmitScorecardOptions {
  outingId: string
  holes: { holeNumber: number; grossScore: number | null }[]
  isComplete?: boolean
  isGuest?: boolean
  guestName?: string
  scoreId?: string
}

/**
 * Submit a scorecard via member API
 */
export async function submitScorecard(
  context: BrowserContext,
  options: SubmitScorecardOptions
): Promise<any> {
  const api = getApiContext(context)

  const scorecardData = {
    holes: options.holes,
    isComplete: options.isComplete ?? true,
    isGuest: options.isGuest ?? false,
    guestName: options.guestName
  }

  const url = options.scoreId
    ? `/api/outings/${options.outingId}/scorecard?scoreId=${options.scoreId}`
    : `/api/outings/${options.outingId}/scorecard`

  const response = await api.put(url, {
    data: scorecardData
  })

  if (!response.ok()) {
    const error = await response.text()
    throw new Error(`Failed to submit scorecard: ${error}`)
  }

  return await response.json()
}

/**
 * Confirm handicap before scorecard entry
 */
export async function confirmHandicap(
  context: BrowserContext,
  outingId: string,
  confirmed: boolean = true,
  newHandicap?: number
): Promise<any> {
  const api = getApiContext(context)

  const data: any = { confirmed }
  if (newHandicap !== undefined) {
    data.newHandicap = newHandicap
  }

  const response = await api.post(`/api/outings/${outingId}/scorecard`, {
    data
  })

  if (!response.ok()) {
    const error = await response.text()
    throw new Error(`Failed to confirm handicap: ${error}`)
  }

  return await response.json()
}

/**
 * Get scorecard data for a member
 */
export async function getScorecard(
  context: BrowserContext,
  outingId: string,
  scoreId?: string
): Promise<any> {
  const api = getApiContext(context)

  const url = scoreId
    ? `/api/outings/${outingId}/scorecard?scoreId=${scoreId}`
    : `/api/outings/${outingId}/scorecard`

  const response = await api.get(url)

  if (!response.ok()) {
    const error = await response.text()
    throw new Error(`Failed to get scorecard: ${error}`)
  }

  return await response.json()
}

/**
 * Get all scorecards for an outing (admin)
 */
export async function getOutingScorecards(
  context: BrowserContext,
  outingId: string
): Promise<any> {
  const api = getApiContext(context)

  const response = await api.get(`/api/admin/outings/${outingId}/scorecard`)

  if (!response.ok()) {
    const error = await response.text()
    throw new Error(`Failed to get outing scorecards: ${error}`)
  }

  return await response.json()
}

/**
 * Verify a scorecard (admin)
 */
export async function verifyScorecard(
  context: BrowserContext,
  outingId: string,
  scoreId: string,
  isVerified: boolean = true,
  verificationNote?: string
): Promise<any> {
  const api = getApiContext(context)

  const response = await api.patch(`/api/admin/outings/${outingId}/scorecard`, {
    data: {
      scoreId,
      isVerified,
      verificationNote
    }
  })

  if (!response.ok()) {
    const error = await response.text()
    throw new Error(`Failed to verify scorecard: ${error}`)
  }

  return await response.json()
}

/**
 * Get leaderboard for an outing (admin)
 */
export async function getLeaderboard(
  context: BrowserContext,
  outingId: string
): Promise<any> {
  const api = getApiContext(context)

  const response = await api.get(`/api/admin/outings/${outingId}/leaderboard`)

  if (!response.ok()) {
    const error = await response.text()
    throw new Error(`Failed to get leaderboard: ${error}`)
  }

  return await response.json()
}

// ============================================
// TEST DATA GENERATORS
// ============================================

/**
 * Generate hole scores for a full 18-hole round
 * Returns scores that should result in approximately the given target points
 */
export function generateHoleScores(
  targetPoints: number,
  parTemplate: number[] = [4, 4, 3, 4, 5, 4, 3, 4, 4, 4, 4, 5, 3, 4, 4, 3, 5, 4]
): { holeNumber: number; grossScore: number }[] {
  // For testing, we'll create scores that match expected outcomes
  // Par = 2 points, Bogey = 1 point, Double = 0, Birdie = 3
  // This is a simplified generator - for exact testing, provide specific scores
  return parTemplate.map((par, index) => ({
    holeNumber: index + 1,
    grossScore: par + 1 // All bogeys = 18 points (assuming no strokes received)
  }))
}

/**
 * Generate specific hole scores for testing with known outcomes
 */
export function generateTestRound(
  handicap: number,
  strokeIndexes: number[],
  desiredPointsPerHole: number[]
): { holeNumber: number; grossScore: number }[] {
  // This is a helper for advanced testing
  // For now, just generate par scores (which become 2 points + any strokes received)
  const parTemplate = [4, 4, 3, 4, 5, 4, 3, 4, 4, 4, 4, 5, 3, 4, 4, 3, 5, 4]
  return parTemplate.map((par, index) => ({
    holeNumber: index + 1,
    grossScore: par // All pars
  }))
}

// ============================================
// SYSTEM SETTINGS HELPERS
// ============================================

export interface SystemSettings {
  registrationEnabled: boolean
  maintenanceMode: boolean
}

/**
 * Get current system settings
 */
export async function getSystemSettings(
  context: BrowserContext
): Promise<SystemSettings> {
  const api = getApiContext(context)
  const response = await api.get('/api/admin/settings')

  if (!response.ok()) {
    throw new Error(`Failed to get settings: ${await response.text()}`)
  }

  return await response.json()
}

/**
 * Update system settings (admin only)
 */
export async function updateSystemSettings(
  context: BrowserContext,
  settings: Partial<SystemSettings>
): Promise<SystemSettings> {
  const api = getApiContext(context)
  const response = await api.put('/api/admin/settings', {
    data: settings
  })

  if (!response.ok()) {
    throw new Error(`Failed to update settings: ${await response.text()}`)
  }

  return await response.json()
}

/**
 * Enable or disable member registration
 */
export async function setRegistrationEnabled(
  context: BrowserContext,
  enabled: boolean
): Promise<void> {
  await updateSystemSettings(context, { registrationEnabled: enabled })
}
