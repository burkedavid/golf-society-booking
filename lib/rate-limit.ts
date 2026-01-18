/**
 * Rate Limiting for Login Attempts
 *
 * Prevents brute force attacks by limiting login attempts per IP address.
 * Uses the existing LoginEvent table for tracking.
 */

import { prisma } from './db'

// Configuration
const MAX_ATTEMPTS = 5           // Max failed attempts before blocking
const WINDOW_MINUTES = 15        // Time window to count attempts
const BLOCK_DURATION_MINUTES = 15 // How long to block after exceeding limit

export interface RateLimitResult {
  allowed: boolean
  remainingAttempts: number
  blockedUntil?: Date
  message?: string
}

/**
 * Check if an IP address is rate limited
 *
 * @param ipAddress - The IP address to check
 * @returns RateLimitResult with allowed status and details
 */
export async function checkRateLimit(ipAddress: string): Promise<RateLimitResult> {
  // Skip rate limiting for unknown IPs (development/testing)
  if (!ipAddress || ipAddress === 'unknown') {
    return { allowed: true, remainingAttempts: MAX_ATTEMPTS }
  }

  const windowStart = new Date(Date.now() - WINDOW_MINUTES * 60 * 1000)

  try {
    // Count failed login attempts from this IP in the time window
    const failedAttempts = await prisma.loginEvent.count({
      where: {
        ipAddress,
        success: false,
        createdAt: { gte: windowStart }
      }
    })

    if (failedAttempts >= MAX_ATTEMPTS) {
      // Find the most recent failed attempt to calculate block duration
      const lastAttempt = await prisma.loginEvent.findFirst({
        where: {
          ipAddress,
          success: false,
          createdAt: { gte: windowStart }
        },
        orderBy: { createdAt: 'desc' }
      })

      const blockedUntil = lastAttempt
        ? new Date(lastAttempt.createdAt.getTime() + BLOCK_DURATION_MINUTES * 60 * 1000)
        : new Date(Date.now() + BLOCK_DURATION_MINUTES * 60 * 1000)

      // Check if still blocked
      if (blockedUntil > new Date()) {
        const minutesRemaining = Math.ceil((blockedUntil.getTime() - Date.now()) / 60000)
        return {
          allowed: false,
          remainingAttempts: 0,
          blockedUntil,
          message: `Too many failed login attempts. Please try again in ${minutesRemaining} minute${minutesRemaining !== 1 ? 's' : ''}.`
        }
      }
    }

    const remainingAttempts = Math.max(0, MAX_ATTEMPTS - failedAttempts)
    return { allowed: true, remainingAttempts }

  } catch (error) {
    // If rate limiting fails, allow the attempt (fail open for usability)
    console.error('Rate limit check failed:', error)
    return { allowed: true, remainingAttempts: MAX_ATTEMPTS }
  }
}

/**
 * Get rate limit status for display (e.g., in login tracking UI)
 */
export async function getRateLimitStatus(ipAddress: string): Promise<{
  failedAttempts: number
  isBlocked: boolean
  blockedUntil?: Date
}> {
  const windowStart = new Date(Date.now() - WINDOW_MINUTES * 60 * 1000)

  const failedAttempts = await prisma.loginEvent.count({
    where: {
      ipAddress,
      success: false,
      createdAt: { gte: windowStart }
    }
  })

  const isBlocked = failedAttempts >= MAX_ATTEMPTS

  let blockedUntil: Date | undefined
  if (isBlocked) {
    const lastAttempt = await prisma.loginEvent.findFirst({
      where: {
        ipAddress,
        success: false,
        createdAt: { gte: windowStart }
      },
      orderBy: { createdAt: 'desc' }
    })
    if (lastAttempt) {
      blockedUntil = new Date(lastAttempt.createdAt.getTime() + BLOCK_DURATION_MINUTES * 60 * 1000)
    }
  }

  return { failedAttempts, isBlocked, blockedUntil }
}

/**
 * Clean up old login events (optional - for maintenance)
 * Keeps events for 30 days for audit trail
 */
export async function cleanupOldLoginEvents(): Promise<number> {
  const cutoff = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) // 30 days

  const result = await prisma.loginEvent.deleteMany({
    where: {
      createdAt: { lt: cutoff }
    }
  })

  return result.count
}
