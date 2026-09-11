import { NextAuthOptions } from 'next-auth'
import CredentialsProvider from 'next-auth/providers/credentials'
import bcrypt from 'bcryptjs'
import { prisma, withRetry } from './db'
import { getEffectiveCut } from './handicap-cuts'
import { logLoginEvent, updateUserLoginStats, extractIpAddress } from './login-tracking'
import { checkRateLimit } from './rate-limit'
import { verifyTurnstileToken } from './captcha'

export const authOptions: NextAuthOptions = {
  providers: [
    CredentialsProvider({
      name: 'credentials',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
        // PWA status passed from signin page for login tracking analytics
        isPwa: { label: 'Is PWA', type: 'text' },
        // Touch-screen flag so iPads (desktop-class UA) are classified as tablets
        isTouch: { label: 'Is Touch', type: 'text' },
        // CAPTCHA token for bot protection (required after 2 failed attempts)
        captchaToken: { label: 'CAPTCHA Token', type: 'text' }
      },
      async authorize(credentials, req) {
        if (!credentials?.email || !credentials?.password) {
          return null
        }

        // Extract headers for login tracking
        const headers = req?.headers as Record<string, string | undefined> || {}
        const userAgent = headers['user-agent']
        const ipAddress = extractIpAddress(headers)
        // PWA status is passed from the signin page (more reliable than header detection)
        const isPwa = credentials.isPwa === 'true'
        const isTouch = credentials.isTouch === 'true'

        // Check rate limit BEFORE processing login
        const rateLimitResult = await checkRateLimit(ipAddress)
        if (!rateLimitResult.allowed) {
          console.log(`🚫 Rate limited: ${ipAddress} - ${rateLimitResult.message}`)
          // Log the blocked attempt
          try {
            logLoginEvent({
              email: credentials.email,
              success: false,
              failureReason: 'Rate limited',
              userAgent,
              ipAddress,
              isPwa,
              isTouch
            })
          } catch (err) {
            console.error('Login tracking error (non-blocking):', err)
          }
          return null
        }

        // Verify CAPTCHA if token provided (required after 2 failed attempts)
        const captchaToken = credentials.captchaToken
        if (captchaToken) {
          const captchaResult = await verifyTurnstileToken(captchaToken, ipAddress)
          if (!captchaResult.success) {
            console.log(`🤖 CAPTCHA failed: ${ipAddress} - ${captchaResult.error}`)
            try {
              logLoginEvent({
                email: credentials.email,
                success: false,
                failureReason: 'CAPTCHA failed',
                userAgent,
                ipAddress,
                isPwa,
                isTouch
              })
            } catch (err) {
              console.error('Login tracking error (non-blocking):', err)
            }
            return null
          }
          console.log(`✅ CAPTCHA verified: ${ipAddress}`)
        }

        const normalizedEmail = credentials.email.toLowerCase()

        const user = await withRetry(() => prisma.user.findUnique({
          where: {
            email: normalizedEmail
          }
        }))

        if (!user) {
          // Log failed login - use generic message to hide whether email exists
          try {
            logLoginEvent({
              email: credentials.email,
              success: false,
              failureReason: 'Invalid credentials',
              userAgent,
              ipAddress,
              isPwa,
              isTouch
            })
          } catch (err) {
            console.error('Login tracking error (non-blocking):', err)
          }
          return null
        }

        const isPasswordValid = await bcrypt.compare(
          credentials.password,
          user.passwordHash
        )

        if (!isPasswordValid) {
          // Log failed login - use generic message to hide whether email exists
          try {
            logLoginEvent({
              email: credentials.email,  // Don't include userId to hide that user exists
              success: false,
              failureReason: 'Invalid credentials',
              userAgent,
              ipAddress,
              isPwa,
              isTouch
            })
          } catch (err) {
            console.error('Login tracking error (non-blocking):', err)
          }
          return null
        }

        // Log successful login (wrapped in try-catch to never break auth)
        try {
          logLoginEvent({
            userId: user.id,
            email: user.email,
            success: true,
            userAgent,
            ipAddress,
            isPwa,
            isTouch
          })
          updateUserLoginStats(user.id)
        } catch (err) {
          console.error('Login tracking error (non-blocking):', err)
        }

        // Calculate effective cut from new HandicapCut table
        // Wrap in withRetry — if Neon is cold, the user lookup may succeed but this fails,
        // causing login to return null ("Invalid credentials") despite correct password
        const effectiveCut = await withRetry(() => getEffectiveCut(user.id))

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
          memberNumber: user.memberNumber,
          handicap: user.handicap,
          handicapCut: effectiveCut, // Now calculated from HandicapCut table
          phone: user.phone,
          profileImageUrl: user.profileImageUrl,
          homeGolfClub: user.homeGolfClub
        }
      }
    })
  ],
  session: {
    strategy: 'jwt',
    maxAge: 30 * 24 * 60 * 60, // 30 days - makes cookie persistent on mobile
  },
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        // Initial login - set token from user object
        token.role = user.role
        token.memberNumber = user.memberNumber
        token.handicap = user.handicap
        token.handicapCut = user.handicapCut // Already calculated in authorize()
        token.phone = user.phone
        token.profileImageUrl = user.profileImageUrl
        token.homeGolfClub = user.homeGolfClub
      } else if (token.sub) {
        // Subsequent requests - refresh from DB at most every 5 minutes
        // With 40 phones polling, this reduces JWT DB queries from 80/min to ~8/5min
        const lastRefresh = (token.lastDbRefresh as number) || 0
        const fiveMinutes = 5 * 60 * 1000
        if (Date.now() - lastRefresh > fiveMinutes) {
          try {
            const freshUser = await withRetry(() => prisma.user.findUnique({
              where: { id: token.sub },
              select: { handicap: true, phone: true, email: true, profileImageUrl: true, homeGolfClub: true }
            }))
            if (freshUser) {
              token.handicap = freshUser.handicap
              token.handicapCut = await getEffectiveCut(token.sub)
              token.phone = freshUser.phone
              token.email = freshUser.email
              token.profileImageUrl = freshUser.profileImageUrl
              token.homeGolfClub = freshUser.homeGolfClub
            }
            token.lastDbRefresh = Date.now()
          } catch {
            // DB unavailable (Neon cold start, connection limit) — keep existing token values
            // User stays logged in with slightly stale data rather than being kicked out
          }
        }
      }
      return token
    },
    async session({ session, token }) {
      if (token) {
        session.user.id = token.sub!
        session.user.role = token.role as string
        session.user.memberNumber = token.memberNumber as string
        session.user.handicap = token.handicap as number
        session.user.handicapCut = token.handicapCut as number // Calculated from HandicapCut table
        session.user.phone = token.phone as string | null
        session.user.profileImageUrl = token.profileImageUrl as string | null
        session.user.homeGolfClub = token.homeGolfClub as string | null
      }
      return session
    }
  },
  pages: {
    signIn: '/auth/signin',
  }
} 