import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { Resend } from 'resend'
import { z } from 'zod'
import crypto from 'crypto'

const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null

// Security: Hash token before storing in database
function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex')
}

const forgotPasswordSchema = z.object({
  email: z.string().email('Invalid email address')
})

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { email } = forgotPasswordSchema.parse(body)

    // Find user by email
    const user = await prisma.user.findUnique({
      where: { email: email.toLowerCase() }
    })

    // Always return success to prevent email enumeration
    const successResponse = NextResponse.json({ 
      success: true, 
      message: 'If an account exists with that email, you will receive a password reset link shortly.' 
    })

    // If user doesn't exist, still return success but don't send email
    if (!user) {
      return successResponse
    }

    // Generate secure reset token (this will be sent in the email)
    const resetToken = crypto.randomUUID()
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000) // 30 minutes

    // Security: Hash the token before storing in database
    // If database is compromised, the hashed token is useless to attackers
    const hashedToken = hashToken(resetToken)

    // Clear any existing tokens for this user
    await prisma.passwordResetToken.deleteMany({
      where: { userId: user.id }
    })

    // Create new reset token (store HASHED version in database)
    await prisma.passwordResetToken.create({
      data: {
        userId: user.id,
        token: hashedToken,  // ← Stored as hash, not plaintext!
        expiresAt
      }
    })

    // Send reset email (note: resetToken is the UNHASHED version sent to user)
    const resetUrl = `${process.env.NEXTAUTH_URL}/auth/reset-password?token=${resetToken}`

    console.log('🚀 Sending password reset email to:', user.email)
    // Security: Don't log the reset URL as it contains the plaintext token

    if (!resend) {
      console.log('⚠️ Resend not configured - email not sent')
      return successResponse
    }

    const emailResult = await resend.emails.send({
      from: 'Irish Golf Society Scotland <noreply@irishgolfsocietyscotland.com>',
      to: [user.email],
      subject: 'Reset Your Password - Irish Golf Society Scotland',
      html: `
        <!DOCTYPE html>
        <html>
          <head>
            <meta charset="utf-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <title>Reset Your Password</title>
          </head>
          <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
            <div style="background: linear-gradient(135deg, #059669, #047857); color: white; padding: 30px; text-align: center; border-radius: 10px 10px 0 0;">
              <h1 style="margin: 0; font-size: 28px;">🏌️ Irish Golf Society Scotland</h1>
              <p style="margin: 10px 0 0 0; opacity: 0.9;">Password Reset Request</p>
            </div>
            
            <div style="background: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px; border: 1px solid #e5e5e5;">
              <h2 style="color: #059669; margin-top: 0;">Reset Your Password</h2>
              
              <p>Hello <strong>${user.name}</strong>,</p>
              
              <p>We received a request to reset your password for your Irish Golf Society Scotland account. If you made this request, click the button below to reset your password:</p>
              
              <div style="text-align: center; margin: 30px 0;">
                <a href="${resetUrl}" style="background: linear-gradient(135deg, #059669, #047857); color: white; padding: 15px 30px; text-decoration: none; border-radius: 5px; font-weight: bold; display: inline-block;">
                  Reset My Password
                </a>
              </div>
              
              <p>Or copy and paste this link in your browser:</p>
              <p style="background: #fff; padding: 10px; border: 1px solid #ddd; border-radius: 4px; word-break: break-all; font-family: monospace; font-size: 14px;">
                ${resetUrl}
              </p>
              
              <div style="background: #fff3cd; border: 1px solid #ffeaa7; padding: 15px; border-radius: 5px; margin: 20px 0;">
                <p style="margin: 0; color: #856404;"><strong>⚠️ Important Security Information:</strong></p>
                <ul style="margin: 10px 0 0 0; color: #856404;">
                  <li>This link will expire in <strong>30 minutes</strong></li>
                  <li>If you didn't request this reset, please ignore this email</li>
                  <li>Your password won't be changed until you click the link above</li>
                </ul>
              </div>
              
              <hr style="border: none; border-top: 1px solid #eee; margin: 30px 0;">
              
              <p style="font-size: 14px; color: #666;">
                <strong>Need help?</strong><br>
                If you're having trouble with the button above, copy and paste the link into your web browser. 
                If you continue to have problems, please contact your golf society administrator.
              </p>
              
              <p style="font-size: 12px; color: #999; margin-top: 30px;">
                This email was sent to ${user.email} for your Irish Golf Society Scotland account (${user.memberNumber}).
              </p>
            </div>
          </body>
        </html>
      `
    })

    console.log('✅ Email sent successfully:', emailResult)

    return successResponse

  } catch (error) {
    console.error('Forgot password error:', error)
    
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Invalid email address' },
        { status: 400 }
      )
    }

    return NextResponse.json(
      { error: 'An error occurred. Please try again later.' },
      { status: 500 }
    )
  }
}