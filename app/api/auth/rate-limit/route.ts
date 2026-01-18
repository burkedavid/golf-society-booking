import { NextRequest, NextResponse } from 'next/server'
import { checkRateLimit } from '@/lib/rate-limit'
import { extractIpAddress } from '@/lib/login-tracking'

/**
 * GET /api/auth/rate-limit
 * Check if the current IP is rate limited
 * Used by signin page to show helpful messages
 */
export async function GET(request: NextRequest) {
  const headers: Record<string, string | undefined> = {}
  request.headers.forEach((value, key) => {
    headers[key] = value
  })

  const ipAddress = extractIpAddress(headers)
  const result = await checkRateLimit(ipAddress)

  return NextResponse.json({
    allowed: result.allowed,
    remainingAttempts: result.remainingAttempts,
    blockedUntil: result.blockedUntil?.toISOString(),
    message: result.message
  })
}
