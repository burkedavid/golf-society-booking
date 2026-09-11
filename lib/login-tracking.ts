/**
 * Login Tracking Utility
 *
 * Logs login events (successful and failed) with device/browser information.
 * Used by the NextAuth authorize callback.
 */

import { prisma } from './db'
import { UAParser } from 'ua-parser-js'

export interface LoginEventData {
  userId?: string
  email: string
  success: boolean
  failureReason?: string
  userAgent?: string
  ipAddress?: string
  isPwa?: boolean
  /** Client-reported touch screen (navigator.maxTouchPoints > 1). Distinguishes an iPad from a Mac. */
  isTouch?: boolean
}

/**
 * Parse user agent string to extract device, browser, and OS info
 */
function parseUserAgent(userAgent: string | undefined, isTouch = false) {
  if (!userAgent) {
    return {
      deviceType: 'unknown',
      browser: null,
      os: null
    }
  }

  const parser = new UAParser(userAgent)
  const device = parser.getDevice()
  const browser = parser.getBrowser()
  const os = parser.getOS()

  // Determine device type
  let deviceType = device.type || 'desktop'
  // UAParser returns undefined for desktop, 'mobile' for phones, 'tablet' for tablets
  if (!device.type) {
    deviceType = 'desktop'
  }

  // iPadOS 13+ sends a Macintosh user agent, so UAParser sees a desktop Mac.
  // A Mac with a touch screen is an iPad.
  let osName = os.name
  let osVersion = os.version
  if (deviceType === 'desktop' && isTouch && /mac os/i.test(os.name || '')) {
    deviceType = 'tablet'
    osName = 'iPadOS'
    osVersion = undefined
  }

  // Format browser string (e.g., "Chrome 120")
  const browserString = browser.name
    ? `${browser.name}${browser.version ? ' ' + browser.version.split('.')[0] : ''}`
    : null

  // Format OS string (e.g., "iOS 17", "Windows 11")
  const osString = osName
    ? `${osName}${osVersion ? ' ' + osVersion : ''}`
    : null

  return {
    deviceType,
    browser: browserString,
    os: osString
  }
}

/**
 * Log a login event (success or failure)
 *
 * This is non-blocking - it fires and forgets to avoid slowing down login.
 * Errors are logged to console but don't affect the login flow.
 */
export async function logLoginEvent(data: LoginEventData): Promise<void> {
  const { deviceType, browser, os } = parseUserAgent(data.userAgent, data.isTouch)

  // Fire-and-forget: don't await, just catch errors
  prisma.loginEvent
    .create({
      data: {
        userId: data.userId,
        email: data.email,
        success: data.success,
        failureReason: data.failureReason,
        userAgent: data.userAgent,
        deviceType,
        browser,
        os,
        isPwa: data.isPwa || false,
        ipAddress: data.ipAddress
      }
    })
    .catch((err) => {
      console.error('Failed to log login event:', err)
    })
}

/**
 * Update user's quick-access login fields after successful login
 *
 * This is also non-blocking.
 */
export async function updateUserLoginStats(userId: string): Promise<void> {
  prisma.user
    .update({
      where: { id: userId },
      data: {
        lastLoginAt: new Date(),
        loginCount: { increment: 1 }
      }
    })
    .catch((err) => {
      console.error('Failed to update user login stats:', err)
    })
}

/**
 * Extract IP address from various header formats
 * Handles both plain objects and Headers API objects
 */
export function extractIpAddress(headers: Record<string, string | undefined> | Headers): string {
  // Helper to get header value regardless of object type
  const getHeader = (name: string): string | null | undefined => {
    if (headers instanceof Headers) {
      return headers.get(name)
    }
    return (headers as Record<string, string | undefined>)[name]
  }

  // Vercel uses x-forwarded-for
  const forwarded = getHeader('x-forwarded-for')
  if (forwarded) {
    // Take the first IP in the chain (original client)
    return forwarded.split(',')[0].trim()
  }

  // Some proxies use x-real-ip
  const realIp = getHeader('x-real-ip')
  if (realIp) {
    return realIp
  }

  return 'unknown'
}

/**
 * Detect if the request is from a PWA (installed app)
 *
 * PWAs typically have specific characteristics:
 * - Sec-Fetch-Mode: navigate or same-origin
 * - Sec-Fetch-Dest: document
 * - display-mode media query (client-side only)
 *
 * For server-side, we check headers that indicate PWA behavior.
 * Note: This is not 100% accurate as PWA detection is primarily client-side.
 */
export function detectPwa(headers: Record<string, string | undefined>): boolean {
  // Check for standalone PWA indicator in referrer or custom header
  // PWAs in standalone mode have specific Sec-Fetch-Mode patterns
  const secFetchMode = headers['sec-fetch-mode']
  const secFetchDest = headers['sec-fetch-dest']

  // If running as installed PWA, the fetch mode and dest are typically:
  // mode: 'navigate', dest: 'document'
  // But this alone doesn't distinguish from normal browser navigation.

  // Most reliable: Check for our custom PWA header that we can add client-side
  // For now, return false and we'll enhance this with client-side detection
  const customPwaHeader = headers['x-pwa-mode']
  if (customPwaHeader === 'standalone') {
    return true
  }

  return false
}
