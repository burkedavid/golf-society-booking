import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { z } from 'zod'
import bcrypt from 'bcryptjs'
import { generateSubscriptionReference } from '@/lib/subscription'
import { verifyTurnstileToken } from '@/lib/captcha'

const registerSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  name: z.string().min(1, 'Full name is required'),
  handicap: z.number().min(0).max(54, 'Handicap must be between 0 and 54').optional(),
  phone: z.string().optional(),
  placeOfBirth: z.string().optional(),
  homeGolfClub: z.string().optional(),
  proposingMember: z.string().optional(),
  membershipType: z.enum(['full', 'associate']).default('full'), // full = Irish-born, associate = non-Irish
  captchaToken: z.string().optional()
})

export async function POST(request: NextRequest) {
  try {
    // Check if registration is enabled
    const settings = await prisma.systemSettings.findFirst()
    if (settings && !settings.registrationEnabled) {
      return NextResponse.json(
        { error: 'New member registration is currently disabled' },
        { status: 403 }
      )
    }

    const body = await request.json()
    const validatedData = registerSchema.parse(body)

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

    // Check if email already exists
    const existingUser = await prisma.user.findUnique({
      where: { email: validatedData.email }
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
          email: validatedData.email,
          passwordHash,
          name: validatedData.name,
          handicap: validatedData.handicap || 28.0,
          phone: validatedData.phone || null,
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