/**
 * Captain's Pick team announcement email templates
 * Sent when the captain announces the team: picked members get a
 * "complete your booking" email, everyone else gets a reserve-list email.
 * Reserve emails must never reveal position, counts, or the team list.
 */

import { escapeHtml } from '@/lib/utils'
import type { EmailOverrides } from '@/lib/event-announcement-email'

export interface CaptainsPickEmailData {
  memberName: string
  outing: {
    id: string
    name: string
    date: Date
    time: string | null
    venue: string | null
    memberPrice: number | null
    mealOrderingEnabled: boolean
  }
}

export interface CaptainsPickEmailContent {
  subject: string
  html: string
}

const ACCENT = '#d97706' // amber-600
const ACCENT_LIGHT = '#fef3c7' // amber-100

function formatEventDate(date: Date): string {
  return new Date(date).toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  })
}

function detailsBox(outing: CaptainsPickEmailData['outing']): string {
  const priceRow = outing.memberPrice ? `
                            <tr>
                              <td style="padding: 12px 16px;">
                                <span style="color: #6b7280; font-size: 12px; text-transform: uppercase; letter-spacing: 0.5px;">Price</span>
                                <p style="margin: 4px 0 0 0; color: #111827; font-size: 15px; font-weight: 500;">&pound;${outing.memberPrice.toFixed(2)}</p>
                              </td>
                            </tr>
  ` : ''

  return `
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
                                <p style="margin: 4px 0 0 0; color: #111827; font-size: 15px; font-weight: 500;">${formatEventDate(outing.date)}${outing.time ? ` &bull; ${escapeHtml(outing.time)}` : ''}</p>
                              </td>
                            </tr>
                            <tr>
                              <td style="padding: 12px 16px;${outing.memberPrice ? ' border-bottom: 1px solid #e5e7eb;' : ''}">
                                <span style="color: #6b7280; font-size: 12px; text-transform: uppercase; letter-spacing: 0.5px;">Venue</span>
                                <p style="margin: 4px 0 0 0; color: #111827; font-size: 15px; font-weight: 500;">${escapeHtml(outing.venue || 'TBC')}</p>
                              </td>
                            </tr>
                            ${priceRow}
                          </table>
                        </td>
                      </tr>
                    </table>
  `
}

function emailShell(badge: string, content: string): string {
  return `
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
                  <td style="background-color: ${ACCENT}; padding: 24px 20px; text-align: center;">
                    <h1 style="margin: 0; color: #ffffff; font-size: 18px; font-weight: 700;">Irish Golf Society Scotland</h1>
                    <p style="margin: 6px 0 0 0; color: rgba(255,255,255,0.9); font-size: 13px;">Est. 1994</p>
                  </td>
                </tr>
                <!-- Badge -->
                <tr>
                  <td align="center" style="padding: 0;">
                    <table role="presentation" cellspacing="0" cellpadding="0">
                      <tr>
                        <td style="background-color: ${ACCENT_LIGHT}; color: #92400e; font-size: 11px; font-weight: 700; letter-spacing: 1px; padding: 8px 16px; border-radius: 0 0 8px 8px;">
                          ${badge}
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
                <!-- Content -->
                <tr>
                  <td style="padding: 40px;">
                    ${content}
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
}

function customMessageBlock(overrides?: EmailOverrides): string {
  return overrides?.customMessage
    ? `<p style="margin: 0 0 24px 0; background: #fffbeb; border-left: 4px solid ${ACCENT}; padding: 12px 16px; color: #374151; font-size: 15px; line-height: 1.6;">${escapeHtml(overrides.customMessage).replace(/\n/g, '<br/>')}</p>`
    : ''
}

/**
 * "You've been picked" email - CTA to complete booking
 */
export function getTeamPickedEmailContent(
  data: CaptainsPickEmailData,
  overrides?: EmailOverrides
): CaptainsPickEmailContent {
  const firstName = data.memberName.split(' ')[0]
  const { outing } = data

  const bookingUrl = `https://igss-portal.vercel.app/book/${outing.id}`

  const mealNote = outing.mealOrderingEnabled
    ? `
                    <p style="margin: 0 0 24px 0; color: #374151; font-size: 15px; line-height: 1.6;">
                      When booking you'll also be asked to choose your meal for the day.
                    </p>
    `
    : ''

  const content = `
                    <h2 style="margin: 0 0 8px 0; color: #111827; font-size: 28px; font-weight: 700;">${escapeHtml(outing.name)}</h2>
                    <p style="margin: 0 0 24px 0; color: ${ACCENT}; font-size: 15px; font-weight: 600;">You've been picked for the team!</p>

                    <p style="margin: 0 0 16px 0; color: #374151; font-size: 15px; line-height: 1.6;">Hi ${escapeHtml(firstName)},</p>

                    ${customMessageBlock(overrides)}

                    <p style="margin: 0 0 24px 0; color: #374151; font-size: 15px; line-height: 1.6;">
                      Great news - the captain has picked you for <strong>${escapeHtml(outing.name)}</strong>. Congratulations!
                    </p>

                    <p style="margin: 0 0 24px 0; color: #374151; font-size: 15px; line-height: 1.6;">
                      To confirm your place, please complete your booking on the portal. <strong>Your place is only secured once you've booked and paid.</strong>
                    </p>

                    ${mealNote}

                    ${detailsBox(outing)}

                    <!-- CTA Button -->
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin: 28px 0;">
                      <tr>
                        <td align="center">
                          <a href="${bookingUrl}" style="display: inline-block; background-color: ${ACCENT}; color: #ffffff; text-decoration: none; font-size: 16px; font-weight: 600; padding: 14px 32px; border-radius: 8px;">
                            Complete Your Booking
                          </a>
                        </td>
                      </tr>
                    </table>

                    <p style="margin: 24px 0 0 0; color: #374151; font-size: 15px; line-height: 1.6;">
                      If you can no longer make it, please let the Secretary know as soon as possible so your place can be offered to a reserve.
                    </p>
  `

  return {
    subject: overrides?.customSubject || `⛳ You've been picked - ${outing.name}`,
    html: emailShell('⛳ YOU’RE IN THE TEAM', content)
  }
}

/**
 * "You're on the reserve list" email.
 * Deliberately contains NO reserve position, counts, or team list.
 */
export function getTeamReserveEmailContent(
  data: CaptainsPickEmailData,
  overrides?: EmailOverrides
): CaptainsPickEmailContent {
  const firstName = data.memberName.split(' ')[0]
  const { outing } = data

  const content = `
                    <h2 style="margin: 0 0 8px 0; color: #111827; font-size: 28px; font-weight: 700;">${escapeHtml(outing.name)}</h2>
                    <p style="margin: 0 0 24px 0; color: #6b7280; font-size: 15px; font-weight: 600;">Team selection update</p>

                    <p style="margin: 0 0 16px 0; color: #374151; font-size: 15px; line-height: 1.6;">Hi ${escapeHtml(firstName)},</p>

                    ${customMessageBlock(overrides)}

                    <p style="margin: 0 0 24px 0; color: #374151; font-size: 15px; line-height: 1.6;">
                      Thank you for putting your name forward for <strong>${escapeHtml(outing.name)}</strong>. The captain has now picked the team, and on this occasion you haven't been selected - but you're on the <strong>reserve list</strong>.
                    </p>

                    <p style="margin: 0 0 24px 0; color: #374151; font-size: 15px; line-height: 1.6;">
                      If a place opens up, we'll email you straight away - so keep an eye on your inbox.
                    </p>

                    ${detailsBox(outing)}

                    <p style="margin: 24px 0 0 0; color: #374151; font-size: 15px; line-height: 1.6;">
                      Thanks again for your interest - it's much appreciated.
                    </p>
  `

  return {
    subject: overrides?.customSubject || `${outing.name} - You're on the reserve list`,
    html: emailShell('TEAM SELECTION UPDATE', content)
  }
}
