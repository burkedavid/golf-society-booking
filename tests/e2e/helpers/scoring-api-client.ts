/**
 * Reusable API client for scoring E2E tests.
 * Authenticates via NextAuth and makes direct API calls.
 *
 * Usage:
 *   const admin = await ScoringApiClient.loginAsAdmin()
 *   const outing = await admin.createOuting({...})
 *   const member = await ScoringApiClient.loginAsMember(1)
 *   await member.confirmHandicap(outingId)
 */

const BASE = process.env.PLAYWRIGHT_BASE_URL || process.env.E2E_BASE_URL || 'http://localhost:3000'
const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL || 'admin@irishgolfsocietyscotland.com'
const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD || 'xaxvac-xAdwym-nowze3'
const MEMBER_PASSWORD = process.env.E2E_TEST_PASSWORD || 'TestPassword123'

export class ScoringApiClient {
  private cookies: string = ''
  public session: any = null

  private constructor() {}

  static async loginAsAdmin(): Promise<ScoringApiClient> {
    const client = new ScoringApiClient()
    await client.login(ADMIN_EMAIL, ADMIN_PASSWORD)
    return client
  }

  static async loginAsMember(memberIndex: number): Promise<ScoringApiClient> {
    const client = new ScoringApiClient()
    await client.login(`testmember${memberIndex}@test.com`, MEMBER_PASSWORD)
    return client
  }

  private async login(email: string, password: string) {
    // Get CSRF token
    const csrfRes = await fetch(`${BASE}/api/auth/csrf`)
    const csrfCookies = this.extractCookies(csrfRes)
    this.cookies = csrfCookies
    const { csrfToken } = await csrfRes.json()

    // Login
    const loginRes = await fetch(`${BASE}/api/auth/callback/credentials`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'Cookie': this.cookies,
      },
      body: `email=${encodeURIComponent(email)}&password=${encodeURIComponent(password)}&csrfToken=${csrfToken}&json=true`,
      redirect: 'manual',
    })
    this.cookies = this.mergeCookies(this.cookies, this.extractCookies(loginRes))

    // Follow redirect
    if (loginRes.status === 302) {
      const location = loginRes.headers.get('location')
      if (location) {
        const followRes = await fetch(location.startsWith('http') ? location : `${BASE}${location}`, {
          headers: { 'Cookie': this.cookies },
          redirect: 'manual',
        })
        this.cookies = this.mergeCookies(this.cookies, this.extractCookies(followRes))
      }
    }

    // Verify session
    const sessionRes = await this.get('/api/auth/session')
    this.session = sessionRes
    if (!this.session?.user?.id) {
      throw new Error(`Login failed for ${email}`)
    }
  }

  private extractCookies(res: Response): string {
    const setCookies = res.headers.getSetCookie?.() || []
    return setCookies.map(c => c.split(';')[0]).join('; ')
  }

  private mergeCookies(existing: string, newCookies: string): string {
    const map = new Map<string, string>()
    for (const part of existing.split('; ').filter(Boolean)) {
      const [k, ...v] = part.split('=')
      map.set(k, v.join('='))
    }
    for (const part of newCookies.split('; ').filter(Boolean)) {
      const [k, ...v] = part.split('=')
      map.set(k, v.join('='))
    }
    return Array.from(map.entries()).map(([k, v]) => `${k}=${v}`).join('; ')
  }

  async get(path: string): Promise<any> {
    const res = await fetch(`${BASE}${path}`, {
      headers: { 'Cookie': this.cookies },
    })
    if (!res.ok) {
      const text = await res.text()
      throw new Error(`GET ${path} failed (${res.status}): ${text}`)
    }
    return res.json()
  }

  async post(path: string, body: any): Promise<any> {
    const res = await fetch(`${BASE}${path}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Cookie': this.cookies,
      },
      body: JSON.stringify(body),
    })
    const data = await res.json()
    if (!res.ok) {
      throw new Error(`POST ${path} failed (${res.status}): ${JSON.stringify(data)}`)
    }
    return data
  }

  async put(path: string, body: any): Promise<any> {
    const res = await fetch(`${BASE}${path}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Cookie': this.cookies,
      },
      body: JSON.stringify(body),
    })
    const data = await res.json()
    if (!res.ok) {
      throw new Error(`PUT ${path} failed (${res.status}): ${JSON.stringify(data)}`)
    }
    return data
  }

  async patch(path: string, body: any): Promise<any> {
    const res = await fetch(`${BASE}${path}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'Cookie': this.cookies,
      },
      body: JSON.stringify(body),
    })
    const data = await res.json()
    if (!res.ok) {
      throw new Error(`PATCH ${path} failed (${res.status}): ${JSON.stringify(data)}`)
    }
    return data
  }

  async delete(path: string): Promise<any> {
    const res = await fetch(`${BASE}${path}`, {
      method: 'DELETE',
      headers: { 'Cookie': this.cookies },
    })
    if (!res.ok) {
      const text = await res.text()
      throw new Error(`DELETE ${path} failed (${res.status}): ${text}`)
    }
    return res.json().catch(() => ({}))
  }

  // ===== ADMIN OUTING OPERATIONS =====

  async createOuting(data: {
    name: string
    date: string
    time: string
    venue: string
    capacity: number
    memberPrice: number
    guestPrice: number
    status?: string
    mealOrderingEnabled?: boolean
    starterOptions?: any[]
    mainCourseOptions?: any[]
    dessertOptions?: any[]
  }) {
    return this.post('/api/admin/outings', {
      eventType: 'golf_outing',
      status: data.status || 'open',
      guestsEnabled: true,
      maxGuests: 3,
      guestLabel: 'Guest',
      registrationDeadline: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
      ...data,
    })
  }

  async updateOuting(outingId: string, data: any) {
    return this.put(`/api/admin/outings/${outingId}`, data)
  }

  async createCourse(name: string, location: string) {
    return this.post('/api/admin/courses', { name, location })
  }

  async createTee(courseId: string, teeData: any) {
    return this.post(`/api/admin/courses/${courseId}/tees`, teeData)
  }

  async setupCourse(outingId: string, teeId: string) {
    return this.post(`/api/admin/outings/${outingId}/course-setup`, { teeId })
  }

  // ===== ADMIN BOOKING =====

  async createBookingForMember(data: {
    userId: string
    outingId: string
    guests?: Array<{ name: string; handicap: number }>
    totalCost: number
    memberMeals?: any
    guestMeals?: any[]
    memberHandicap?: number | null
  }) {
    return this.post('/api/admin/bookings/create-for-member', {
      memberHandicap: data.memberHandicap ?? null,
      guests: data.guests || [],
      memberMeals: data.memberMeals || {},
      guestMeals: data.guestMeals || [],
      paymentStatus: 'paid',
      ...data,
    })
  }

  // ===== ADMIN SCORES =====

  async bulkSaveScores(outingId: string, scores: any[]) {
    return this.post(`/api/admin/outings/${outingId}/scores`, { scores })
  }

  async adminSaveCard(outingId: string, scoreId: string, holes: Array<{ holeNumber: number; grossScore: number | null }>) {
    return this.put(`/api/admin/outings/${outingId}/scorecard/${scoreId}`, { holes })
  }

  async getAdminScores(outingId: string) {
    return this.get(`/api/admin/outings/${outingId}/scores`)
  }

  async getAdminScorecards(outingId: string) {
    return this.get(`/api/admin/outings/${outingId}/scorecard`)
  }

  async getAdminLeaderboard(outingId: string) {
    return this.get(`/api/admin/outings/${outingId}/leaderboard`)
  }

  async assignPrizes(outingId: string, prizes: any) {
    return this.post(`/api/admin/outings/${outingId}/prizes`, prizes)
  }

  async getPrizes(outingId: string) {
    return this.get(`/api/admin/outings/${outingId}/prizes`)
  }

  // ===== MEMBER SCORECARD =====

  async getScorecard(outingId: string, params?: string) {
    return this.get(`/api/outings/${outingId}/scorecard${params ? '?' + params : ''}`)
  }

  async confirmHandicap(outingId: string, confirmed: boolean = true) {
    return this.post(`/api/outings/${outingId}/scorecard`, { confirmed })
  }

  async saveHoles(outingId: string, holes: Array<{ holeNumber: number; grossScore: number | null }>, opts?: { scoreId?: string; isGuest?: boolean; guestName?: string }) {
    let url = `/api/outings/${outingId}/scorecard`
    if (opts?.scoreId) url += `?scoreId=${opts.scoreId}`

    return this.put(url, {
      holes,
      version: 0,
      isComplete: holes.every(h => h.grossScore !== null),
      ...(opts?.isGuest ? { isGuest: true, guestName: opts.guestName } : {}),
    })
  }

  async submitCard(outingId: string, scoreId?: string) {
    const url = `/api/outings/${outingId}/scorecard${scoreId ? '?scoreId=' + scoreId : ''}`
    return this.patch(url, { action: 'submit' })
  }

  async getMemberLeaderboard(outingId: string) {
    return this.get(`/api/outings/${outingId}/leaderboard`)
  }

  async getPendingScorecards() {
    return this.get('/api/profile/pending-scorecards')
  }
}
