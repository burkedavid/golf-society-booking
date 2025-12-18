import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { Resend } from 'resend'
import { z } from 'zod'

const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null

const sendEmailSchema = z.object({
  emailType: z.enum(['welcome', 'reminder', 'final'])
})

// Email templates
function getEmailContent(
  emailType: 'welcome' | 'reminder' | 'final',
  member: { name: string; email: string; subscriptionReference: string | null }
) {
  const firstName = member.name.split(' ')[0]
  const reference = member.subscriptionReference || 'Contact Secretary'

  // Color themes per email type
  const themes = {
    welcome: { accent: '#059669', accentLight: '#d1fae5', badge: 'EARLY BIRD' },
    reminder: { accent: '#d97706', accentLight: '#fef3c7', badge: 'REMINDER' },
    final: { accent: '#dc2626', accentLight: '#fee2e2', badge: 'ACTION REQUIRED' }
  }
  const theme = themes[emailType]

  const emailWrapper = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
      </head>
      <body style="margin: 0; padding: 0; background-color: #f3f4f6; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #f3f4f6;">
          <tr>
            <td align="center" style="padding: 40px 20px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width: 600px; background-color: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.05);">
                <!-- Header -->
                <tr>
                  <td style="background-color: ${theme.accent}; padding: 32px 40px; text-align: center;">
                    <h1 style="margin: 0; color: #ffffff; font-size: 24px; font-weight: 700; letter-spacing: -0.5px;">Irish Golf Society Scotland</h1>
                    <p style="margin: 8px 0 0 0; color: rgba(255,255,255,0.9); font-size: 14px;">Est. 1985</p>
                  </td>
                </tr>
                <!-- Badge -->
                <tr>
                  <td align="center" style="padding: 0;">
                    <table role="presentation" cellspacing="0" cellpadding="0">
                      <tr>
                        <td style="background-color: ${theme.accentLight}; color: ${theme.accent}; font-size: 11px; font-weight: 700; letter-spacing: 1px; padding: 8px 16px; border-radius: 0 0 8px 8px;">
                          ${theme.badge}
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
                <!-- Content -->
                <tr>
                  <td style="padding: 40px;">
                    {{CONTENT}}
                  </td>
                </tr>
                <!-- Footer -->
                <tr>
                  <td style="background-color: #f9fafb; padding: 24px 40px; border-top: 1px solid #e5e7eb;">
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                      <tr>
                        <td style="color: #6b7280; font-size: 13px; line-height: 1.5;">
                          <p style="margin: 0 0 8px 0;"><strong style="color: #374151;">Irish Golf Society Scotland</strong></p>
                          <p style="margin: 0; color: #9ca3af; font-size: 12px;">Bringing Irish golfers together in Scotland since 1985</p>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>
              <!-- Sub-footer -->
              <p style="margin: 24px 0 0 0; color: #9ca3af; font-size: 12px;">
                Questions? Reply to this email or contact the Secretary
              </p>
            </td>
          </tr>
        </table>
      </body>
    </html>
  `

  const pricingTable = `
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin: 24px 0; border-radius: 12px; overflow: hidden; border: 1px solid #e5e7eb;">
      <tr>
        <td style="background-color: #059669; color: #ffffff; padding: 14px 20px; font-weight: 600; font-size: 13px;">Pay by</td>
        <td style="background-color: #059669; color: #ffffff; padding: 14px 20px; font-weight: 600; font-size: 13px; text-align: right;">Price</td>
        <td style="background-color: #059669; color: #ffffff; padding: 14px 20px; font-weight: 600; font-size: 13px; text-align: center; width: 80px;">Save</td>
      </tr>
      <tr>
        <td style="background-color: #ecfdf5; padding: 16px 20px; font-weight: 600; color: #059669; border-bottom: 1px solid #d1fae5;">1st April</td>
        <td style="background-color: #ecfdf5; padding: 16px 20px; text-align: right; border-bottom: 1px solid #d1fae5;">
          <span style="font-size: 24px; font-weight: 700; color: #059669;">£85</span>
        </td>
        <td style="background-color: #ecfdf5; padding: 16px 20px; text-align: center; border-bottom: 1px solid #d1fae5;">
          <span style="background-color: #059669; color: #ffffff; padding: 4px 8px; border-radius: 4px; font-size: 11px; font-weight: 700;">£20</span>
        </td>
      </tr>
      <tr>
        <td style="padding: 16px 20px; color: #374151; border-bottom: 1px solid #e5e7eb;">1st May</td>
        <td style="padding: 16px 20px; text-align: right; border-bottom: 1px solid #e5e7eb;">
          <span style="font-size: 20px; font-weight: 600; color: #374151;">£95</span>
        </td>
        <td style="padding: 16px 20px; text-align: center; border-bottom: 1px solid #e5e7eb;">
          <span style="background-color: #fef3c7; color: #d97706; padding: 4px 8px; border-radius: 4px; font-size: 11px; font-weight: 700;">£10</span>
        </td>
      </tr>
      <tr>
        <td style="padding: 16px 20px; color: #6b7280;">After 1st June</td>
        <td style="padding: 16px 20px; text-align: right;">
          <span style="font-size: 18px; font-weight: 500; color: #6b7280;">£105</span>
        </td>
        <td style="padding: 16px 20px; text-align: center;">
          <span style="color: #9ca3af; font-size: 12px;">—</span>
        </td>
      </tr>
    </table>
  `

  const referenceBox = `
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin: 28px 0;">
      <tr>
        <td style="background-color: #f9fafb; border: 2px dashed #d1d5db; border-radius: 12px; padding: 24px; text-align: center;">
          <p style="margin: 0 0 8px 0; color: #6b7280; font-size: 13px; text-transform: uppercase; letter-spacing: 0.5px;">Your Payment Reference</p>
          <p style="margin: 0; font-family: 'SF Mono', 'Monaco', 'Inconsolata', 'Roboto Mono', monospace; font-size: 28px; font-weight: 700; color: #059669; letter-spacing: 2px;">${reference}</p>
          <p style="margin: 12px 0 0 0; color: #9ca3af; font-size: 12px;">Use this exact reference for your bank transfer</p>
        </td>
      </tr>
    </table>
  `

  if (emailType === 'welcome') {
    const content = `
      <h2 style="margin: 0 0 8px 0; color: #111827; font-size: 28px; font-weight: 700;">2026 Membership</h2>
      <p style="margin: 0 0 24px 0; color: #6b7280; font-size: 15px;">Renew early and save up to £20</p>

      <p style="margin: 0 0 16px 0; color: #374151; font-size: 15px; line-height: 1.6;">Hi ${firstName},</p>

      <p style="margin: 0 0 16px 0; color: #374151; font-size: 15px; line-height: 1.6;">Happy New Year! It's time to renew your membership for 2026. The earlier you pay, the more you save:</p>

      ${pricingTable}

      <p style="margin: 24px 0 0 0; color: #374151; font-size: 15px; line-height: 1.6;">Transfer to the <strong>Irish Golf Society</strong> bank account. Contact the Secretary if you need the details.</p>

      ${referenceBox}

      <p style="margin: 0; color: #374151; font-size: 15px; line-height: 1.6;">Looking forward to seeing you on the course!</p>
    `
    return {
      subject: '2026 Membership - Early Bird Prices Now Open',
      html: emailWrapper.replace('{{CONTENT}}', content)
    }
  }

  if (emailType === 'reminder') {
    const content = `
      <h2 style="margin: 0 0 8px 0; color: #111827; font-size: 28px; font-weight: 700;">Deadline Approaching</h2>
      <p style="margin: 0 0 24px 0; color: #6b7280; font-size: 15px;">Don't miss out on the best rate</p>

      <p style="margin: 0 0 16px 0; color: #374151; font-size: 15px; line-height: 1.6;">Hi ${firstName},</p>

      <p style="margin: 0 0 16px 0; color: #374151; font-size: 15px; line-height: 1.6;">Just a friendly nudge — the early bird deadline is coming up! Pay soon to lock in the best price for your 2026 membership:</p>

      ${pricingTable}

      <p style="margin: 24px 0 0 0; color: #374151; font-size: 15px; line-height: 1.6;">Transfer to the <strong>Irish Golf Society</strong> bank account. Contact the Secretary if you need the details.</p>

      ${referenceBox}
    `
    return {
      subject: 'Reminder: Early Bird Deadline Approaching',
      html: emailWrapper.replace('{{CONTENT}}', content)
    }
  }

  // Final notice
  const finalContent = `
    <h2 style="margin: 0 0 8px 0; color: #111827; font-size: 28px; font-weight: 700;">Payment Outstanding</h2>
    <p style="margin: 0 0 24px 0; color: #6b7280; font-size: 15px;">Your 2026 membership fee is due</p>

    <p style="margin: 0 0 16px 0; color: #374151; font-size: 15px; line-height: 1.6;">Hi ${firstName},</p>

    <p style="margin: 0 0 16px 0; color: #374151; font-size: 15px; line-height: 1.6;">Our records show your 2026 membership fee is still outstanding.</p>

    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin: 24px 0;">
      <tr>
        <td style="background-color: #fee2e2; border-radius: 12px; padding: 20px; text-align: center;">
          <p style="margin: 0 0 4px 0; color: #991b1b; font-size: 13px; text-transform: uppercase; letter-spacing: 0.5px;">Amount Due</p>
          <p style="margin: 0; font-size: 36px; font-weight: 700; color: #dc2626;">£105</p>
        </td>
      </tr>
    </table>

    <p style="margin: 0 0 16px 0; color: #374151; font-size: 15px; line-height: 1.6;">Transfer to the <strong>Irish Golf Society</strong> bank account. Contact the Secretary if you need the details.</p>

    ${referenceBox}

    <p style="margin: 0; padding: 16px; background-color: #f9fafb; border-radius: 8px; color: #6b7280; font-size: 14px; line-height: 1.5;">
      Already paid? No worries — just reply to this email and we'll update your records.
    </p>
  `
  return {
    subject: '2026 Membership - Payment Outstanding',
    html: emailWrapper.replace('{{CONTENT}}', finalContent)
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)

    if (!session?.user || session.user.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id } = await params
    const body = await request.json()
    const { emailType } = sendEmailSchema.parse(body)

    // Get member
    const member = await prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        email: true,
        memberNumber: true,
        subscriptionReference: true,
        subscriptionStatus: true
      }
    })

    if (!member) {
      return NextResponse.json({ error: 'Member not found' }, { status: 404 })
    }

    if (!resend) {
      console.log('⚠️ Resend not configured - email not sent')
      return NextResponse.json({
        success: false,
        error: 'Email service not configured'
      }, { status: 500 })
    }

    // Get email content
    const { subject, html } = getEmailContent(emailType, member)

    // Send email
    const emailResult = await resend.emails.send({
      from: 'Irish Golf Society Scotland <noreply@irishgolfsocietyscotland.com>',
      to: [member.email],
      subject,
      html
    })

    console.log(`✅ Subscription email (${emailType}) sent to ${member.email}:`, emailResult)

    return NextResponse.json({
      success: true,
      message: `${emailType.charAt(0).toUpperCase() + emailType.slice(1)} email sent to ${member.name}`,
      emailResult
    })

  } catch (error) {
    console.error('Error sending subscription email:', error)

    if (error instanceof z.ZodError) {
      return NextResponse.json({
        error: 'Invalid email type',
        details: error.errors
      }, { status: 400 })
    }

    return NextResponse.json({ error: 'Failed to send email' }, { status: 500 })
  }
}
