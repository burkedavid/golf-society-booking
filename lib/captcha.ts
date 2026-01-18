/**
 * Cloudflare Turnstile CAPTCHA Verification
 *
 * Turnstile is a privacy-friendly CAPTCHA alternative.
 * It only shows a challenge when suspicious behavior is detected.
 *
 * Setup:
 * 1. Go to https://dash.cloudflare.com/ -> Turnstile
 * 2. Add a new site (use your domain, or localhost for testing)
 * 3. Copy the Site Key (public) and Secret Key (private)
 * 4. Add to .env:
 *    NEXT_PUBLIC_TURNSTILE_SITE_KEY=your_site_key
 *    TURNSTILE_SECRET_KEY=your_secret_key
 */

const TURNSTILE_VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify'

export interface TurnstileVerifyResult {
  success: boolean
  error?: string
  challengeTs?: string
  hostname?: string
}

/**
 * Verify a Turnstile CAPTCHA token on the server side
 *
 * @param token - The token from the Turnstile widget (cf-turnstile-response)
 * @param remoteIp - Optional: The user's IP address for additional validation
 * @returns Verification result
 */
export async function verifyTurnstileToken(
  token: string,
  remoteIp?: string
): Promise<TurnstileVerifyResult> {
  const secretKey = process.env.TURNSTILE_SECRET_KEY

  if (!secretKey) {
    console.warn('TURNSTILE_SECRET_KEY not configured - skipping CAPTCHA verification')
    return { success: true } // Fail open if not configured (for development)
  }

  if (!token) {
    return { success: false, error: 'CAPTCHA token missing' }
  }

  try {
    const formData = new URLSearchParams()
    formData.append('secret', secretKey)
    formData.append('response', token)
    if (remoteIp) {
      formData.append('remoteip', remoteIp)
    }

    const response = await fetch(TURNSTILE_VERIFY_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: formData.toString(),
    })

    const result = await response.json()

    if (result.success) {
      return {
        success: true,
        challengeTs: result.challenge_ts,
        hostname: result.hostname,
      }
    } else {
      // Turnstile error codes: https://developers.cloudflare.com/turnstile/get-started/server-side-validation/
      const errorCodes = result['error-codes'] || []
      console.warn('Turnstile verification failed:', errorCodes)
      return {
        success: false,
        error: errorCodes.includes('invalid-input-response')
          ? 'CAPTCHA expired or invalid. Please try again.'
          : 'CAPTCHA verification failed. Please try again.',
      }
    }
  } catch (error) {
    console.error('Turnstile verification error:', error)
    // Fail open on network errors to avoid blocking legitimate users
    return { success: true }
  }
}

/**
 * Check if CAPTCHA is required based on failed attempts
 * This is called client-side to determine whether to show the widget
 */
export function shouldRequireCaptcha(failedAttempts: number): boolean {
  const CAPTCHA_THRESHOLD = 2 // Show CAPTCHA after 2 failed attempts
  return failedAttempts >= CAPTCHA_THRESHOLD
}

/**
 * Get the public site key for the Turnstile widget
 * Used in the signin page to initialize the widget
 */
export function getTurnstileSiteKey(): string | undefined {
  return process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY
}
