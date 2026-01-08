import { BrowserContext, APIRequestContext } from '@playwright/test'

// Types for test data
export interface TestOuting {
  id: string
  name: string
  eventType: 'golf_outing' | 'agm' | 'christmas_dinner'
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
  eventType?: 'golf_outing' | 'agm' | 'christmas_dinner'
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
    memberPrice: options.memberPrice ?? 75,
    guestPrice: options.guestPrice ?? 85,
    status: options.status || 'open',
    mealOrderingEnabled: options.mealOrderingEnabled ?? false,
    guestsEnabled: options.guestsEnabled ?? true,
    guestLabel: 'Guest',
    maxGuests: options.maxGuests ?? 5,
    registrationDeadline: futureDate.toISOString().split('T')[0],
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
 * Create a test member via registration API
 * Note: This uses the public registration endpoint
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
    password: options.password || 'Test123!@#',
    handicap: options.handicap || 18
  }

  const response = await api.post('/api/auth/register', {
    data: memberData
  })

  if (!response.ok()) {
    const error = await response.text()
    throw new Error(`Failed to create test member: ${error}`)
  }

  return await response.json()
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
