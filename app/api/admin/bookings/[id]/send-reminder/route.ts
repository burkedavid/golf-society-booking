import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { Resend } from 'resend'
import { formatDateUK, escapeHtml } from '@/lib/utils'

const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null

function getPaymentReminderEmail(
  member: { name: string; email: string },
  booking: {
    totalCost: number
    costOverride: number | null
    paymentReference: string | null
    createdAt: Date
  },
  outing: {
    name: string
    date: Date
    venue: string | null
    eventType: string
  }
) {
  const firstName = member.name.split(' ')[0]
  const reference = booking.paymentReference || 'Contact Secretary'
  const amountDue = booking.costOverride ?? booking.totalCost
  const eventDate = formatDateUK(outing.date)
  const bookingDate = formatDateUK(booking.createdAt)

  // Event type display name
  const eventTypeNames: Record<string, string> = {
    'golf_outing': 'Golf Outing',
    'christmas_dinner': 'Christmas Dinner',
    'agm': 'AGM',
    'captains_pick': "Captain's Pick"
  }
  const eventTypeName = eventTypeNames[outing.eventType] || 'Event'

  const emailHtml = `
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
                  <td style="background-color: #059669; padding: 24px 20px; text-align: center;">
                    <h1 style="margin: 0; color: #ffffff; font-size: 18px; font-weight: 700;">Irish Golf Society Scotland</h1>
                    <p style="margin: 6px 0 0 0; color: rgba(255,255,255,0.9); font-size: 13px;">Est. 1994</p>
                  </td>
                </tr>
                <!-- Badge -->
                <tr>
                  <td align="center" style="padding: 0;">
                    <table role="presentation" cellspacing="0" cellpadding="0">
                      <tr>
                        <td style="background-color: #fef3c7; color: #d97706; font-size: 11px; font-weight: 700; letter-spacing: 1px; padding: 8px 16px; border-radius: 0 0 8px 8px;">
                          FRIENDLY REMINDER
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
                <!-- Content -->
                <tr>
                  <td style="padding: 40px;">
                    <h2 style="margin: 0 0 8px 0; color: #111827; font-size: 28px; font-weight: 700;">Payment Reminder</h2>
                    <p style="margin: 0 0 24px 0; color: #6b7280; font-size: 15px;">Outstanding balance for your booking</p>

                    <p style="margin: 0 0 16px 0; color: #374151; font-size: 15px; line-height: 1.6;">Hi ${escapeHtml(firstName)},</p>

                    <p style="margin: 0 0 16px 0; color: #374151; font-size: 15px; line-height: 1.6;">Just a friendly reminder that we haven't yet received payment for your booking. Here are the details:</p>

                    <!-- Event Details Box -->
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin: 24px 0; border-radius: 12px; overflow: hidden; border: 1px solid #e5e7eb;">
                      <tr>
                        <td style="background-color: #f9fafb; padding: 20px;">
                          <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                            <tr>
                              <td style="padding: 8px 0; border-bottom: 1px solid #e5e7eb;">
                                <span style="color: #6b7280; font-size: 13px;">Event</span>
                                <p style="margin: 4px 0 0 0; color: #111827; font-size: 16px; font-weight: 600;">${escapeHtml(outing.name)}</p>
                              </td>
                            </tr>
                            <tr>
                              <td style="padding: 8px 0; border-bottom: 1px solid #e5e7eb;">
                                <span style="color: #6b7280; font-size: 13px;">Type</span>
                                <p style="margin: 4px 0 0 0; color: #111827; font-size: 15px;">${eventTypeName}</p>
                              </td>
                            </tr>
                            <tr>
                              <td style="padding: 8px 0; border-bottom: 1px solid #e5e7eb;">
                                <span style="color: #6b7280; font-size: 13px;">Date</span>
                                <p style="margin: 4px 0 0 0; color: #111827; font-size: 15px;">${eventDate}</p>
                              </td>
                            </tr>
                            ${outing.venue ? `
                            <tr>
                              <td style="padding: 8px 0; border-bottom: 1px solid #e5e7eb;">
                                <span style="color: #6b7280; font-size: 13px;">Venue</span>
                                <p style="margin: 4px 0 0 0; color: #111827; font-size: 15px;">${escapeHtml(outing.venue)}</p>
                              </td>
                            </tr>
                            ` : ''}
                            <tr>
                              <td style="padding: 8px 0;">
                                <span style="color: #6b7280; font-size: 13px;">Booked On</span>
                                <p style="margin: 4px 0 0 0; color: #111827; font-size: 15px;">${bookingDate}</p>
                              </td>
                            </tr>
                          </table>
                        </td>
                      </tr>
                    </table>

                    <!-- Amount Due -->
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin: 24px 0;">
                      <tr>
                        <td style="background-color: #fef3c7; border-radius: 12px; padding: 20px; text-align: center;">
                          <p style="margin: 0 0 4px 0; color: #92400e; font-size: 13px; text-transform: uppercase; letter-spacing: 0.5px;">Amount Due</p>
                          <p style="margin: 0; font-size: 36px; font-weight: 700; color: #d97706;">£${amountDue.toFixed(2)}</p>
                        </td>
                      </tr>
                    </table>

                    <p style="margin: 24px 0 16px 0; color: #374151; font-size: 15px; line-height: 1.6;">Please transfer to the <strong>Irish Golf Society Scotland</strong> bank account. Contact the Secretary if you need the bank details.</p>

                    <!-- Payment Reference -->
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin: 28px 0;">
                      <tr>
                        <td style="background-color: #f9fafb; border: 2px dashed #d1d5db; border-radius: 12px; padding: 20px 16px; text-align: center;">
                          <p style="margin: 0 0 8px 0; color: #6b7280; font-size: 12px; text-transform: uppercase;">Your Payment Reference</p>
                          <p style="margin: 0; font-family: 'SF Mono', 'Monaco', 'Inconsolata', 'Roboto Mono', monospace; font-size: 16px; font-weight: 700; color: #059669; word-break: break-all;">${escapeHtml(reference)}</p>
                          <p style="margin: 10px 0 0 0; color: #9ca3af; font-size: 11px;">Use this exact reference for your bank transfer</p>
                        </td>
                      </tr>
                    </table>

                    <!-- Admin Mistake Note -->
                    <p style="margin: 24px 0 0 0; padding: 16px; background-color: #ecfdf5; border-radius: 8px; color: #065f46; font-size: 14px; line-height: 1.5;">
                      <strong>Already paid or think this is a mistake?</strong><br>
                      No worries at all! Just email us at ${escapeHtml(process.env.REPLY_TO_EMAIL || process.env.SECRETARY_EMAIL || '')} and let us know — we'll get it sorted right away.
                    </p>
                  </td>
                </tr>
                <!-- Footer -->
                <tr>
                  <td style="background-color: #f9fafb; padding: 24px 40px; border-top: 1px solid #e5e7eb;">
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                      <tr>
                        <td style="color: #6b7280; font-size: 13px; line-height: 1.5;">
                          <p style="margin: 0 0 8px 0;"><strong style="color: #374151;">Irish Golf Society Scotland</strong></p>
                          <p style="margin: 0; color: #9ca3af; font-size: 12px;">Bringing Irish golfers together in Scotland since 1994</p>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>
              <!-- Sub-footer -->
              <p style="margin: 24px 0 0 0; color: #9ca3af; font-size: 12px;">
                Questions? Email the Secretary at ${escapeHtml(process.env.REPLY_TO_EMAIL || process.env.SECRETARY_EMAIL || '')}
              </p>
            </td>
          </tr>
        </table>
      </body>
    </html>
  `

  return {
    subject: `Payment Reminder: ${outing.name} - £${amountDue.toFixed(2)}`,
    html: emailHtml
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

    const { id: bookingId } = await params

    // Get booking with user and outing details
    const booking = await prisma.booking.findUnique({
      where: { id: bookingId },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            memberNumber: true
          }
        },
        outing: {
          select: {
            id: true,
            name: true,
            date: true,
            venue: true,
            eventType: true
          }
        }
      }
    })

    if (!booking) {
      return NextResponse.json({ error: 'Booking not found' }, { status: 404 })
    }

    if (!resend) {
      console.log('⚠️ Resend not configured - email not sent')
      return NextResponse.json({
        success: false,
        error: 'Email service not configured'
      }, { status: 500 })
    }

    // Get email content
    const { subject, html } = getPaymentReminderEmail(
      booking.user,
      {
        totalCost: booking.totalCost,
        costOverride: booking.costOverride,
        paymentReference: booking.paymentReference,
        createdAt: booking.createdAt
      },
      booking.outing
    )

    // Send email
    const replyTo = process.env.REPLY_TO_EMAIL || process.env.SECRETARY_EMAIL
    const emailResult = await resend.emails.send({
      from: 'Irish Golf Society Scotland <notifications@irishgolfsocietyscotland.com>',
      to: [booking.user.email],
      replyTo: replyTo ? [replyTo] : undefined,
      subject,
      html
    })

    console.log(`✅ Payment reminder email sent to ${booking.user.email} for booking ${bookingId}:`, emailResult)

    return NextResponse.json({
      success: true,
      message: `Payment reminder sent to ${booking.user.name}`,
      emailResult
    })

  } catch (error) {
    console.error('Error sending payment reminder email:', error)
    return NextResponse.json({ error: 'Failed to send email' }, { status: 500 })
  }
}
