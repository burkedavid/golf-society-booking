import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { z } from 'zod'
import bcrypt from 'bcryptjs'
import crypto from 'crypto'
import { Resend } from 'resend'
import { generateSubscriptionReference } from '@/lib/subscription'
import { verifyTurnstileToken } from '@/lib/captcha'
import { getNewMemberEmailContent } from '@/lib/new-member-email'

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex')
}

const registerSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  name: z.string().min(1, 'Full name is required'),
  handicap: z.number().min(0).max(54, 'Handicap must be between 0 and 54'),
  phone: z.string().min(1, 'Phone number is required'),
  placeOfBirth: z.string().optional(),
  homeGolfClub: z.string().optional(),
  proposingMember: z.string().optional(),
  membershipType: z.enum(['full', 'associate']).default('full'), // full = Irish-born, associate = non-Irish
  captchaToken: z.string().optional(),
  inviteToken: z.string().optional()
})

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const validatedData = registerSchema.parse(body)

    // If invite token provided, validate it and bypass registration check
    let inviteRecord: any = null
    if (validatedData.inviteToken) {
      const hashedToken = hashToken(validatedData.inviteToken)
      inviteRecord = await prisma.inviteToken.findUnique({
        where: { token: hashedToken }
      })

      if (!inviteRecord || inviteRecord.status !== 'pending' || inviteRecord.expiresAt < new Date()) {
        return NextResponse.json(
          { error: 'Your invitation has expired or is no longer valid. Please contact the society for a new invite.' },
          { status: 400 }
        )
      }

      // Enforce email match
      const normalizedEmail = validatedData.email.toLowerCase()
      if (normalizedEmail !== inviteRecord.email.toLowerCase()) {
        return NextResponse.json(
          { error: 'The email address must match the one on your invitation' },
          { status: 400 }
        )
      }
    } else {
      // No invite token — check if public registration is enabled
      const settings = await prisma.systemSettings.findFirst()
      if (settings && !settings.registrationEnabled) {
        return NextResponse.json(
          { error: 'New member registration is currently disabled' },
          { status: 403 }
        )
      }
    }

    // Get IP address for CAPTCHA verification
    const forwardedFor = request.headers.get('x-forwarded-for')
    const realIp = request.headers.get('x-real-ip')
    const ipAddress = forwardedFor?.split(',')[0]?.trim() || realIp || 'unknown'

    // Verify CAPTCHA token if provided (required when Turnstile is configured)
    if (validatedData.captchaToken) {
      const captchaResult = await verifyTurnstileToken(validatedData.captchaToken, ipAddress)
      if (!captchaResult.success) {
        console.log('Registration CAPTCHA verification failed:', captchaResult.error)
        return NextResponse.json(
          { error: captchaResult.error || 'Security verification failed. Please try again.' },
          { status: 400 }
        )
      }
    } else if (process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY) {
      // CAPTCHA is configured but no token provided - reject the request
      return NextResponse.json(
        { error: 'Security verification required. Please complete the CAPTCHA.' },
        { status: 400 }
      )
    }

    // Normalize email to lowercase for consistent lookups
    const normalizedEmail = validatedData.email.toLowerCase()

    // Check if email already exists
    const existingUser = await prisma.user.findUnique({
      where: { email: normalizedEmail }
    })

    if (existingUser) {
      return NextResponse.json({
        error: 'An account with this email already exists. If you\'ve forgotten your password, please use the "Forgot Password" link on the Sign In tab.'
      }, { status: 409 })
    }

    // Hash password
    const passwordHash = await bcrypt.hash(validatedData.password, 12)

    // Use transaction to generate member number atomically
    const newMember = await prisma.$transaction(async (tx) => {
      // Get the highest member number within the transaction
      const lastMember = await tx.user.findFirst({
        where: { 
          role: 'member',
          memberNumber: {
            startsWith: 'IGS'
          }
        },
        orderBy: { memberNumber: 'desc' },
        select: { memberNumber: true }
      })

      let nextNumber = 1
      if (lastMember?.memberNumber) {
        try {
          const lastNumber = parseInt(lastMember.memberNumber.replace('IGS', ''))
          nextNumber = lastNumber + 1
        } catch {
          // If parsing fails, start from 1
          nextNumber = 1
        }
      }

      const memberNumber = `IGS${nextNumber.toString().padStart(3, '0')}`

      // Get current subscription year (use current year, or next year if late in the year)
      const currentYear = new Date().getFullYear()
      const subscriptionYear = currentYear

      // Generate subscription reference with new format: SUB26-BURKE-001
      const subscriptionReference = generateSubscriptionReference(
        validatedData.name,
        memberNumber,
        subscriptionYear
      )

      // Create new member atomically with unique member number
      return await tx.user.create({
        data: {
          email: normalizedEmail,
          passwordHash,
          name: validatedData.name,
          handicap: validatedData.handicap,
          phone: validatedData.phone,
          placeOfBirth: validatedData.placeOfBirth || null,
          homeGolfClub: validatedData.homeGolfClub || null,
          proposingMember: validatedData.proposingMember || null,
          memberNumber,
          role: 'member',
          membershipType: validatedData.membershipType, // full or associate
          subscriptionYear,
          subscriptionReference
        }
      })
    })

    // Mark invite as used if this was an invite registration
    if (inviteRecord) {
      await prisma.inviteToken.update({
        where: { id: inviteRecord.id },
        data: {
          status: 'used',
          usedAt: new Date(),
          usedByUserId: newMember.id
        }
      })
    }

    // Send notification email to secretary
    if (process.env.SECRETARY_EMAIL && process.env.RESEND_API_KEY) {
      try {
        const resend = new Resend(process.env.RESEND_API_KEY)

        await resend.emails.send({
          from: 'Irish Golf Society Scotland <notifications@irishgolfsocietyscotland.com>',
          to: process.env.SECRETARY_EMAIL,
          replyTo: process.env.REPLY_TO_EMAIL || process.env.SECRETARY_EMAIL,
          subject: `New Member Registration: ${newMember.name} (${newMember.memberNumber})`,
          html: getNewMemberEmailContent({
            name: newMember.name,
            email: newMember.email,
            phone: newMember.phone || '',
            memberNumber: newMember.memberNumber,
            membershipType: newMember.membershipType,
            handicap: newMember.handicap,
            placeOfBirth: newMember.placeOfBirth,
            homeGolfClub: newMember.homeGolfClub,
            proposingMember: newMember.proposingMember,
            createdAt: newMember.createdAt
          })
        })

        console.log(`New member notification sent to secretary for ${newMember.memberNumber}`)
      } catch (emailError) {
        // Log but don't fail registration if email fails
        console.error('Failed to send new member notification email:', emailError)
      }
    }

    // Return member without password hash
    const { passwordHash: _, ...memberWithoutPassword } = newMember

    return NextResponse.json({ 
      success: true,
      message: 'Registration successful! You can now sign in.',
      member: memberWithoutPassword
    }, { status: 201 })

  } catch (error) {
    console.error('Error creating member:', error)
    
    if (error instanceof z.ZodError) {
      return NextResponse.json({ 
        error: 'Validation failed', 
        details: error.errors 
      }, { status: 400 })
    }

    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
} 