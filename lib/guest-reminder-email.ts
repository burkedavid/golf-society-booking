/**
 * Guest chase-up reminder email template
 * Sent to members who indicated expected guests but haven't booked them all yet
 */

import { escapeHtml } from '@/lib/utils'
import type { EmailOverrides } from '@/lib/event-announcement-email'

export interface GuestReminderData {
  memberName: string
  outing: {
    id: string
    name: string
    eventType: string
    date: Date
    venue: string | null
    registrationDeadline: Date | null
  }
  expectedGuests: number
  actualGuests: number
  bookingId: string
}

export interface GuestReminderEmailContent {
  subject: string
  html: string
}

/**
 * Generate guest chase-up reminder email content
 */
export function getGuestReminderEmailContent(
  data: GuestReminderData,
  overrides?: EmailOverrides
): GuestReminderEmailContent {
  const firstName = data.memberName.split(' ')[0]
  const { outing } = data

  // Event type display names and colors
  const eventTypeConfig: Record<string, { name: string; accent: string }> = {
    golf_outing: { name: 'Golf Outing', accent: '#059669' },
    christmas_dinner: { name: 'Christmas Dinner', accent: '#dc2626' },
    agm: { name: 'AGM', accent: '#2563eb' },
    captains_pick: { name: "Captain's Pick", accent: '#d97706' }
  }
  const config = eventTypeConfig[outing.eventType] || eventTypeConfig.golf_outing

  // Format date
  const eventDate = new Date(outing.date).toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  })

  // Format deadline if exists
  const deadlineText = outing.registrationDeadline
    ? new Date(outing.registrationDeadline).toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'long',
        year: 'numeric'
      })
    : null

  const manageUrl = `https://igss-portal.vercel.app/manage-booking/${data.bookingId}`

  // Guest status text
  const guestStatusText = data.actualGuests === 0
    ? `We don't have any guest bookings from you yet.`
    : `We currently have ${data.actualGuests} guest${data.actualGuests !== 1 ? 's' : ''} booked for you.`

  const deadlineSection = deadlineText ? `
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin: 24px 0;">
      <tr>
        <td style="background-color: #fee2e2; border-radius: 12px; padding: 16px; text-align: center;">
          <p style="margin: 0 0 4px 0; color: #991b1b; font-size: 12px; text-transform: uppercase; letter-spacing: 0.5px;">Guest Booking Deadline</p>
          <p style="margin: 0; font-size: 18px; font-weight: 700; color: #dc2626;">${deadlineText}</p>
        </td>
      </tr>
    </table>
  ` : ''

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
                  <td style="background-color: ${config.accent}; padding: 24px 20px; text-align: center;">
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
                          \ud83d\udc65 GUEST BOOKING REMINDER
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
                <!-- Content -->
                <tr>
                  <td style="padding: 40px;">
                    <h2 style="margin: 0 0 8px 0; color: #111827; font-size: 28px; font-weight: 700;">Don't Forget Your Guests</h2>
                    <p style="margin: 0 0 24px 0; color: #6b7280; font-size: 15px;">${escapeHtml(outing.name)}</p>

                    <p style="margin: 0 0 16px 0; color: #374151; font-size: 15px; line-height: 1.6;">Hi ${escapeHtml(firstName)},</p>

                    ${overrides?.customMessage ? `<p style="margin: 0 0 24px 0; background: #f0fdf4; border-left: 4px solid ${config.accent}; padding: 12px 16px; color: #374151; font-size: 15px; line-height: 1.6;">${escapeHtml(overrides.customMessage).replace(/\n/g, '<br/>')}</p>` : ''}

                    <p style="margin: 0 0 16px 0; color: #374151; font-size: 15px; line-height: 1.6;">
                      When you booked for <strong>${escapeHtml(outing.name)}</strong>, you indicated you'd be bringing <strong>${data.expectedGuests} guest${data.expectedGuests !== 1 ? 's' : ''}</strong>. ${guestStatusText}
                    </p>

                    <!-- Event Details Box -->
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin: 24px 0; border-radius: 12px; overflow: hidden; border: 1px solid #e5e7eb;">
                      <tr>
                        <td style="background-color: #f9fafb;">
                          <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                            <tr>
                              <td style="padding: 12px 16px; border-bottom: 1px solid #e5e7eb;">
                                <span style="color: #6b7280; font-size: 12px; text-transform: uppercase; letter-spacing: 0.5px;">Event</span>
                                <p style="margin: 4px 0 0 0; color: #111827; font-size: 16px; font-weight: 600;">${escapeHtml(outing.name)}</p>
                              </td>
                            </tr>
                            <tr>
                              <td style="padding: 12px 16px; border-bottom: 1px solid #e5e7eb;">
                                <span style="color: #6b7280; font-size: 12px; text-transform: uppercase; letter-spacing: 0.5px;">Date</span>
                                <p style="margin: 4px 0 0 0; color: #111827; font-size: 15px; font-weight: 500;">${eventDate}</p>
                              </td>
                            </tr>
                            ${outing.venue ? `
                            <tr>
                              <td style="padding: 12px 16px;">
                                <span style="color: #6b7280; font-size: 12px; text-transform: uppercase; letter-spacing: 0.5px;">Venue</span>
                                <p style="margin: 4px 0 0 0; color: #111827; font-size: 15px; font-weight: 500;">${escapeHtml(outing.venue)}</p>
                              </td>
                            </tr>
                            ` : ''}
                          </table>
                        </td>
                      </tr>
                    </table>

                    ${deadlineSection}

                    <!-- CTA Button -->
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin: 28px 0;">
                      <tr>
                        <td align="center">
                          <a href="${manageUrl}" style="display: inline-block; background-color: ${config.accent}; color: #ffffff; text-decoration: none; font-size: 16px; font-weight: 600; padding: 14px 32px; border-radius: 8px;">
                            Manage My Booking
                          </a>
                        </td>
                      </tr>
                    </table>

                    <p style="margin: 24px 0 0 0; color: #374151; font-size: 15px; line-height: 1.6;">
                      If your plans have changed and you're no longer bringing guests, or you're bringing fewer than expected, please update your expected guest count. Go to 'My Bookings' on the portal, tap 'Manage' on your booking, and adjust the number.
                    </p>

                    <p style="margin: 16px 0 0 0; color: #374151; font-size: 15px; line-height: 1.6;">
                      Any questions? Just email us at ${escapeHtml(process.env.REPLY_TO_EMAIL || process.env.SECRETARY_EMAIL || '')}.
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
    subject: overrides?.customSubject || `Reminder: Don't Forget to Book Your Guests for ${outing.name}`,
    html: emailHtml
  }
}
