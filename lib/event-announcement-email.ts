/**
 * Event announcement email template
 * Sent to all members when a new outing is ready for booking
 */

import { escapeHtml } from '@/lib/utils'

export interface EmailOverrides {
  customSubject?: string
  customMessage?: string
}

export interface EventAnnouncementData {
  memberName: string
  memberEmail: string
  outing: {
    name: string
    description: string | null
    eventType: string
    date: Date
    time: string | null
    venue: string | null
    memberPrice: number | null
    guestPrice: number | null
    guestsEnabled: boolean
    registrationDeadline: Date | null
  }
}

export interface EventAnnouncementEmailContent {
  subject: string
  html: string
}

/**
 * Generate event announcement email content
 */
export function getEventAnnouncementEmailContent(
  data: EventAnnouncementData,
  overrides?: EmailOverrides
): EventAnnouncementEmailContent {
  const firstName = data.memberName.split(' ')[0]
  const { outing } = data

  // Event type display names and colors
  const eventTypeConfig: Record<string, { name: string; emoji: string; accent: string; accentLight: string }> = {
    golf_outing: { name: 'Golf Outing', emoji: '\u26f3', accent: '#059669', accentLight: '#d1fae5' },
    christmas_dinner: { name: 'Christmas Dinner', emoji: '\ud83c\udf84', accent: '#dc2626', accentLight: '#fee2e2' },
    agm: { name: 'AGM', emoji: '\ud83d\udccb', accent: '#2563eb', accentLight: '#dbeafe' },
    captains_pick: { name: "Captain's Pick", emoji: '\u2b50', accent: '#d97706', accentLight: '#fef3c7' }
  }
  const config = eventTypeConfig[outing.eventType] || eventTypeConfig.golf_outing

  // Captain's Pick has a different process: members register interest, then
  // the captain picks the team - so the copy must not say "book now"
  const isCaptainsPick = outing.eventType === 'captains_pick'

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

  const portalUrl = 'https://igss-portal.vercel.app/'

  // Build optional details rows
  const timeRow = outing.time ? `
    <tr>
      <td style="padding: 12px 16px; border-bottom: 1px solid #e5e7eb;">
        <span style="color: #6b7280; font-size: 12px; text-transform: uppercase; letter-spacing: 0.5px;">Time</span>
        <p style="margin: 4px 0 0 0; color: #111827; font-size: 15px; font-weight: 500;">${escapeHtml(outing.time)}</p>
      </td>
    </tr>
  ` : ''

  const venueRow = outing.venue ? `
    <tr>
      <td style="padding: 12px 16px; border-bottom: 1px solid #e5e7eb;">
        <span style="color: #6b7280; font-size: 12px; text-transform: uppercase; letter-spacing: 0.5px;">Venue</span>
        <p style="margin: 4px 0 0 0; color: #111827; font-size: 15px; font-weight: 500;">${escapeHtml(outing.venue)}</p>
      </td>
    </tr>
  ` : ''

  const memberPriceRow = outing.memberPrice !== null ? `
    <tr>
      <td style="padding: 12px 16px;${outing.guestsEnabled && outing.guestPrice !== null ? ' border-bottom: 1px solid #e5e7eb;' : ''}">
        <span style="color: #6b7280; font-size: 12px; text-transform: uppercase; letter-spacing: 0.5px;">Member Price</span>
        <p style="margin: 4px 0 0 0; color: ${config.accent}; font-size: 20px; font-weight: 700;">\u00a3${outing.memberPrice.toFixed(2)}</p>
      </td>
    </tr>
  ` : ''

  const guestPriceRow = outing.guestsEnabled && outing.guestPrice !== null ? `
    <tr>
      <td style="padding: 12px 16px;">
        <span style="color: #6b7280; font-size: 12px; text-transform: uppercase; letter-spacing: 0.5px;">Guest Price</span>
        <p style="margin: 4px 0 0 0; color: #374151; font-size: 15px; font-weight: 500;">\u00a3${outing.guestPrice.toFixed(2)}</p>
      </td>
    </tr>
  ` : ''

  const descriptionSection = outing.description ? `
    <p style="margin: 0 0 24px 0; color: #374151; font-size: 15px; line-height: 1.6;">${escapeHtml(outing.description)}</p>
  ` : ''

  const deadlineSection = deadlineText ? `
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin: 24px 0;">
      <tr>
        <td style="background-color: #fef3c7; border-radius: 12px; padding: 16px; text-align: center;">
          <p style="margin: 0 0 4px 0; color: #92400e; font-size: 12px; text-transform: uppercase; letter-spacing: 0.5px;">${isCaptainsPick ? 'Interest Deadline' : 'Registration Deadline'}</p>
          <p style="margin: 0; font-size: 18px; font-weight: 700; color: #d97706;">${deadlineText}</p>
        </td>
      </tr>
    </table>
  ` : ''

  // Captain's Pick: explain the interest -> pick -> book process
  const captainsPickHowItWorks = isCaptainsPick ? `
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin: 24px 0; border-radius: 12px; overflow: hidden; border: 1px solid #fde68a;">
      <tr>
        <td style="background-color: #fffbeb; padding: 16px 20px;">
          <p style="margin: 0 0 8px 0; color: #92400e; font-size: 13px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px;">How Captain's Pick works</p>
          <ol style="margin: 0; padding-left: 20px; color: #374151; font-size: 14px; line-height: 1.8;">
            <li><strong>Register your interest</strong> on the portal before the deadline - this is not a booking</li>
            <li>After the deadline, <strong>the captain picks the team</strong> from everyone interested</li>
            <li>If you're picked you'll get an email to <strong>complete your booking and payment</strong></li>
            <li>Everyone else joins the <strong>reserve list</strong> - if a place opens up, we'll email you</li>
          </ol>
        </td>
      </tr>
    </table>
  ` : ''

  // Build the HTML email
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
                        <td style="background-color: ${config.accentLight}; color: ${config.accent}; font-size: 11px; font-weight: 700; letter-spacing: 1px; padding: 8px 16px; border-radius: 0 0 8px 8px;">
                          ${config.emoji} NEW ${config.name.toUpperCase()}
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
                <!-- Content -->
                <tr>
                  <td style="padding: 40px;">
                    <h2 style="margin: 0 0 8px 0; color: #111827; font-size: 28px; font-weight: 700;">${escapeHtml(outing.name)}</h2>
                    <p style="margin: 0 0 24px 0; color: #6b7280; font-size: 15px;">${isCaptainsPick ? 'Interest registration is now open!' : 'Booking is now open!'}</p>

                    <p style="margin: 0 0 16px 0; color: #374151; font-size: 15px; line-height: 1.6;">Hi ${escapeHtml(firstName)},</p>

                    ${overrides?.customMessage ? `<p style="margin: 0 0 24px 0; background: #f0fdf4; border-left: 4px solid ${config.accent}; padding: 12px 16px; color: #374151; font-size: 15px; line-height: 1.6;">${escapeHtml(overrides.customMessage).replace(/\n/g, '<br/>')}</p>` : ''}

                    <p style="margin: 0 0 24px 0; color: #374151; font-size: 15px; line-height: 1.6;">
                      ${isCaptainsPick
                        ? `We're excited to announce a new <strong>Captain's Pick</strong> event. This one works differently to a normal outing - the captain will pick the team from interested members, so put your name forward before the deadline. Here are the details:`
                        : `We're excited to announce that booking is now open for our upcoming ${config.name.toLowerCase()}. Here are the details:`}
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
                            ${timeRow}
                            ${venueRow}
                            ${memberPriceRow}
                            ${guestPriceRow}
                          </table>
                        </td>
                      </tr>
                    </table>

                    ${descriptionSection}

                    ${captainsPickHowItWorks}

                    ${deadlineSection}

                    <!-- CTA Button -->
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin: 28px 0;">
                      <tr>
                        <td align="center">
                          <a href="${portalUrl}" style="display: inline-block; background-color: ${config.accent}; color: #ffffff; text-decoration: none; font-size: 16px; font-weight: 600; padding: 14px 32px; border-radius: 8px;">
                            ${isCaptainsPick ? 'Register Your Interest' : 'Book Your Place Now'}
                          </a>
                        </td>
                      </tr>
                    </table>

                    <p style="margin: 24px 0 0 0; color: #374151; font-size: 15px; line-height: 1.6;">
                      Looking forward to seeing you there!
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
    subject: overrides?.customSubject || `${config.emoji} ${outing.name} - ${isCaptainsPick ? 'Register Your Interest!' : 'Booking Now Open!'}`,
    html: emailHtml
  }
}
