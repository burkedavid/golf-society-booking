/**
 * Competition announcement, reminder, and draw notification email templates
 * Sent to members when a new matchplay competition opens, deadline approaches, or draw is made
 */

import { escapeHtml } from '@/lib/utils'
import type { EmailOverrides } from '@/lib/event-announcement-email'

export interface CompetitionEmailData {
  memberName: string
  memberEmail: string
  competition: {
    name: string
    description: string | null
    startDate: Date
    entryDeadline: Date
    maxEntries: number | null
    currentEntries: number
  }
}

export interface ChampionEmailData {
  memberName: string
  competition: { id: string; name: string }
  winnerName: string
  runnerUpName: string
}

export interface MatchReadyEmailData {
  memberName: string
  memberEmail: string
  competition: { id: string; name: string }
  roundNumber: number
  opponent: {
    name: string
    handicap: number | null
    profileImageUrl: string | null
    phone: string | null
    email: string | null
  }
  roundDeadline: Date | null
}

export interface DrawEmailData {
  memberName: string
  memberEmail: string
  competition: { id: string; name: string; startDate: Date }
  opponent: {
    name: string
    handicap: number | null
    profileImageUrl: string | null
    phone: string | null
    email: string | null
  } | null // null = BYE
  isHome: boolean // player1 = home tie
  roundDeadline: Date | null
}

export interface CompetitionEmailContent {
  subject: string
  html: string
}

/**
 * Generate competition announcement email content
 */
export function getCompetitionAnnouncementEmailContent(
  data: CompetitionEmailData,
  overrides?: EmailOverrides
): CompetitionEmailContent {
  const firstName = data.memberName.split(' ')[0]
  const { competition } = data

  const accent = '#6366f1' // indigo
  const accentLight = '#e0e7ff'

  const startDate = new Date(competition.startDate).toLocaleDateString('en-GB', {
    month: 'long',
    year: 'numeric'
  })

  const deadlineDate = new Date(competition.entryDeadline).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  })

  const portalUrl = 'https://igss-portal.vercel.app/matchplay'

  const descriptionSection = competition.description ? `
    <p style="margin: 0 0 24px 0; color: #374151; font-size: 15px; line-height: 1.6;">${escapeHtml(competition.description)}</p>
  ` : ''

  const maxEntriesRow = competition.maxEntries ? `
    <tr>
      <td style="padding: 12px 16px;">
        <span style="color: #6b7280; font-size: 12px; text-transform: uppercase; letter-spacing: 0.5px;">Max Entries</span>
        <p style="margin: 4px 0 0 0; color: #111827; font-size: 15px; font-weight: 500;">${competition.maxEntries} places</p>
      </td>
    </tr>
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
                  <td style="background-color: ${accent}; padding: 24px 20px; text-align: center;">
                    <h1 style="margin: 0; color: #ffffff; font-size: 18px; font-weight: 700;">Irish Golf Society Scotland</h1>
                    <p style="margin: 6px 0 0 0; color: rgba(255,255,255,0.9); font-size: 13px;">Est. 1994</p>
                  </td>
                </tr>
                <!-- Badge -->
                <tr>
                  <td align="center" style="padding: 0;">
                    <table role="presentation" cellspacing="0" cellpadding="0">
                      <tr>
                        <td style="background-color: ${accentLight}; color: ${accent}; font-size: 11px; font-weight: 700; letter-spacing: 1px; padding: 8px 16px; border-radius: 0 0 8px 8px;">
                          \ud83c\udfc6 NEW MATCHPLAY COMPETITION
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
                <!-- Content -->
                <tr>
                  <td style="padding: 40px;">
                    <h2 style="margin: 0 0 8px 0; color: #111827; font-size: 28px; font-weight: 700;">${escapeHtml(competition.name)}</h2>
                    <p style="margin: 0 0 24px 0; color: #6b7280; font-size: 15px;">Entries are now open!</p>

                    <p style="margin: 0 0 16px 0; color: #374151; font-size: 15px; line-height: 1.6;">Hi ${escapeHtml(firstName)},</p>

                    ${overrides?.customMessage ? `<p style="margin: 0 0 24px 0; background: #f0fdf4; border-left: 4px solid ${accent}; padding: 12px 16px; color: #374151; font-size: 15px; line-height: 1.6;">${escapeHtml(overrides.customMessage).replace(/\n/g, '<br/>')}</p>` : ''}

                    <p style="margin: 0 0 24px 0; color: #374151; font-size: 15px; line-height: 1.6;">
                      We're excited to announce a new matchplay competition. Get your name in early to secure your place!
                    </p>

                    <p style="margin: 0 0 24px 0; color: #374151; font-size: 15px; line-height: 1.6;">
                      To enter, go to <strong>Compete</strong> on the portal and press <strong>Enter Competition</strong>.
                    </p>

                    <!-- Details Box -->
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin: 24px 0; border-radius: 12px; overflow: hidden; border: 1px solid #e5e7eb;">
                      <tr>
                        <td style="background-color: #f9fafb;">
                          <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                            <tr>
                              <td style="padding: 12px 16px; border-bottom: 1px solid #e5e7eb;">
                                <span style="color: #6b7280; font-size: 12px; text-transform: uppercase; letter-spacing: 0.5px;">Competition</span>
                                <p style="margin: 4px 0 0 0; color: #111827; font-size: 16px; font-weight: 600;">${escapeHtml(competition.name)}</p>
                              </td>
                            </tr>
                            <tr>
                              <td style="padding: 12px 16px; border-bottom: 1px solid #e5e7eb;">
                                <span style="color: #6b7280; font-size: 12px; text-transform: uppercase; letter-spacing: 0.5px;">Start Date</span>
                                <p style="margin: 4px 0 0 0; color: #111827; font-size: 15px; font-weight: 500;">${startDate}</p>
                              </td>
                            </tr>
                            <tr>
                              <td style="padding: 12px 16px; border-bottom: 1px solid #e5e7eb;">
                                <span style="color: #6b7280; font-size: 12px; text-transform: uppercase; letter-spacing: 0.5px;">Entry Deadline</span>
                                <p style="margin: 4px 0 0 0; color: #d97706; font-size: 15px; font-weight: 600;">${deadlineDate}</p>
                              </td>
                            </tr>
                            ${maxEntriesRow}
                          </table>
                        </td>
                      </tr>
                    </table>

                    ${descriptionSection}

                    <!-- Deadline Warning -->
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin: 24px 0;">
                      <tr>
                        <td style="background-color: #fef3c7; border-radius: 12px; padding: 16px; text-align: center;">
                          <p style="margin: 0 0 4px 0; color: #92400e; font-size: 12px; text-transform: uppercase; letter-spacing: 0.5px;">Entry Deadline</p>
                          <p style="margin: 0; font-size: 18px; font-weight: 700; color: #d97706;">${deadlineDate}</p>
                        </td>
                      </tr>
                    </table>

                    <!-- CTA Button -->
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin: 28px 0;">
                      <tr>
                        <td align="center">
                          <a href="${portalUrl}" style="display: inline-block; background-color: ${accent}; color: #ffffff; text-decoration: none; font-size: 16px; font-weight: 600; padding: 14px 32px; border-radius: 8px;">
                            Enter Now
                          </a>
                        </td>
                      </tr>
                    </table>

                    <p style="margin: 24px 0 0 0; color: #374151; font-size: 15px; line-height: 1.6;">
                      Good luck!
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
    subject: overrides?.customSubject || `\ud83c\udfc6 ${competition.name} - Entries Now Open!`,
    html: emailHtml
  }
}

/**
 * Generate competition reminder email content
 */
export function getCompetitionReminderEmailContent(
  data: CompetitionEmailData,
  overrides?: EmailOverrides
): CompetitionEmailContent {
  const firstName = data.memberName.split(' ')[0]
  const { competition } = data

  const accent = '#d97706' // amber
  const accentLight = '#fef3c7'

  const startDate = new Date(competition.startDate).toLocaleDateString('en-GB', {
    month: 'long',
    year: 'numeric'
  })

  const deadlineDate = new Date(competition.entryDeadline).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  })

  // Calculate days remaining
  const now = new Date()
  const deadline = new Date(competition.entryDeadline)
  const daysRemaining = Math.max(0, Math.ceil((deadline.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)))

  const portalUrl = 'https://igss-portal.vercel.app/matchplay'

  const entriesText = competition.maxEntries
    ? `${competition.currentEntries} / ${competition.maxEntries} places taken`
    : `${competition.currentEntries} entries so far`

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
                  <td style="background-color: ${accent}; padding: 24px 20px; text-align: center;">
                    <h1 style="margin: 0; color: #ffffff; font-size: 18px; font-weight: 700;">Irish Golf Society Scotland</h1>
                    <p style="margin: 6px 0 0 0; color: rgba(255,255,255,0.9); font-size: 13px;">Est. 1994</p>
                  </td>
                </tr>
                <!-- Badge -->
                <tr>
                  <td align="center" style="padding: 0;">
                    <table role="presentation" cellspacing="0" cellpadding="0">
                      <tr>
                        <td style="background-color: ${accentLight}; color: #92400e; font-size: 11px; font-weight: 700; letter-spacing: 1px; padding: 8px 16px; border-radius: 0 0 8px 8px;">
                          \u23f0 ENTRY CLOSING SOON
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
                <!-- Content -->
                <tr>
                  <td style="padding: 40px;">
                    <h2 style="margin: 0 0 8px 0; color: #111827; font-size: 28px; font-weight: 700;">${escapeHtml(competition.name)}</h2>
                    <p style="margin: 0 0 24px 0; color: #d97706; font-size: 15px; font-weight: 600;">
                      ${daysRemaining === 0 ? 'Last chance to enter!' : daysRemaining === 1 ? 'Only 1 day left to enter!' : `Only ${daysRemaining} days left to enter!`}
                    </p>

                    <p style="margin: 0 0 16px 0; color: #374151; font-size: 15px; line-height: 1.6;">Hi ${escapeHtml(firstName)},</p>

                    ${overrides?.customMessage ? `<p style="margin: 0 0 24px 0; background: #f0fdf4; border-left: 4px solid ${accent}; padding: 12px 16px; color: #374151; font-size: 15px; line-height: 1.6;">${escapeHtml(overrides.customMessage).replace(/\n/g, '<br/>')}</p>` : ''}

                    <p style="margin: 0 0 24px 0; color: #374151; font-size: 15px; line-height: 1.6;">
                      Just a reminder that the entry deadline for <strong>${escapeHtml(competition.name)}</strong> is approaching. Don't miss out!
                    </p>

                    <!-- Details Box -->
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin: 24px 0; border-radius: 12px; overflow: hidden; border: 1px solid #e5e7eb;">
                      <tr>
                        <td style="background-color: #f9fafb;">
                          <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                            <tr>
                              <td style="padding: 12px 16px; border-bottom: 1px solid #e5e7eb;">
                                <span style="color: #6b7280; font-size: 12px; text-transform: uppercase; letter-spacing: 0.5px;">Competition</span>
                                <p style="margin: 4px 0 0 0; color: #111827; font-size: 16px; font-weight: 600;">${escapeHtml(competition.name)}</p>
                              </td>
                            </tr>
                            <tr>
                              <td style="padding: 12px 16px; border-bottom: 1px solid #e5e7eb;">
                                <span style="color: #6b7280; font-size: 12px; text-transform: uppercase; letter-spacing: 0.5px;">Start Date</span>
                                <p style="margin: 4px 0 0 0; color: #111827; font-size: 15px; font-weight: 500;">${startDate}</p>
                              </td>
                            </tr>
                            <tr>
                              <td style="padding: 12px 16px; border-bottom: 1px solid #e5e7eb;">
                                <span style="color: #6b7280; font-size: 12px; text-transform: uppercase; letter-spacing: 0.5px;">Entries</span>
                                <p style="margin: 4px 0 0 0; color: #111827; font-size: 15px; font-weight: 500;">${entriesText}</p>
                              </td>
                            </tr>
                          </table>
                        </td>
                      </tr>
                    </table>

                    <!-- Urgent Deadline Box -->
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin: 24px 0;">
                      <tr>
                        <td style="background-color: #fef2f2; border: 2px solid #fca5a5; border-radius: 12px; padding: 16px; text-align: center;">
                          <p style="margin: 0 0 4px 0; color: #991b1b; font-size: 12px; text-transform: uppercase; letter-spacing: 0.5px;">Entry Deadline</p>
                          <p style="margin: 0; font-size: 20px; font-weight: 700; color: #dc2626;">${deadlineDate}</p>
                          <p style="margin: 4px 0 0 0; font-size: 13px; color: #991b1b;">
                            ${daysRemaining === 0 ? 'Today is the last day!' : daysRemaining === 1 ? '1 day remaining' : `${daysRemaining} days remaining`}
                          </p>
                        </td>
                      </tr>
                    </table>

                    <!-- CTA Button -->
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin: 28px 0;">
                      <tr>
                        <td align="center">
                          <a href="${portalUrl}" style="display: inline-block; background-color: #dc2626; color: #ffffff; text-decoration: none; font-size: 16px; font-weight: 600; padding: 14px 32px; border-radius: 8px;">
                            Enter Before It's Too Late
                          </a>
                        </td>
                      </tr>
                    </table>

                    <p style="margin: 24px 0 0 0; color: #374151; font-size: 15px; line-height: 1.6;">
                      Good luck!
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
    subject: overrides?.customSubject || `\u23f0 ${competition.name} - Entry Closing ${deadlineDate}!`,
    html: emailHtml
  }
}

/**
 * Generate competition draw notification email content
 * Personalised per player with their Round 1 opponent details
 */
export function getCompetitionDrawEmailContent(
  data: DrawEmailData,
  overrides?: EmailOverrides
): CompetitionEmailContent {
  const firstName = data.memberName.split(' ')[0]
  const { competition, opponent } = data

  const accent = '#059669' // emerald
  const accentLight = '#d1fae5'

  const portalUrl = `https://igss-portal.vercel.app/matchplay/${competition.id}`

  const deadlineText = data.roundDeadline
    ? new Date(data.roundDeadline).toLocaleDateString('en-GB', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric'
      })
    : null

  // BYE email - simplified
  if (!opponent) {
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
                  <td style="background-color: ${accent}; padding: 24px 20px; text-align: center;">
                    <h1 style="margin: 0; color: #ffffff; font-size: 18px; font-weight: 700;">Irish Golf Society Scotland</h1>
                    <p style="margin: 6px 0 0 0; color: rgba(255,255,255,0.9); font-size: 13px;">Est. 1994</p>
                  </td>
                </tr>
                <!-- Badge -->
                <tr>
                  <td align="center" style="padding: 0;">
                    <table role="presentation" cellspacing="0" cellpadding="0">
                      <tr>
                        <td style="background-color: ${accentLight}; color: ${accent}; font-size: 11px; font-weight: 700; letter-spacing: 1px; padding: 8px 16px; border-radius: 0 0 8px 8px;">
                          DRAW MADE
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
                <!-- Content -->
                <tr>
                  <td style="padding: 40px;">
                    <h2 style="margin: 0 0 8px 0; color: #111827; font-size: 28px; font-weight: 700;">${escapeHtml(competition.name)}</h2>
                    <p style="margin: 0 0 24px 0; color: ${accent}; font-size: 15px; font-weight: 600;">The draw has been made!</p>

                    <p style="margin: 0 0 16px 0; color: #374151; font-size: 15px; line-height: 1.6;">Hi ${escapeHtml(firstName)},</p>

                    ${overrides?.customMessage ? `<p style="margin: 0 0 24px 0; background: #f0fdf4; border-left: 4px solid ${accent}; padding: 12px 16px; color: #374151; font-size: 15px; line-height: 1.6;">${escapeHtml(overrides.customMessage).replace(/\n/g, '<br/>')}</p>` : ''}

                    <p style="margin: 0 0 24px 0; color: #374151; font-size: 15px; line-height: 1.6;">
                      You have a <strong>BYE</strong> in Round 1 and advance automatically to Round 2. Sit tight and wait for your next opponent!
                    </p>

                    <!-- CTA Button -->
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin: 28px 0;">
                      <tr>
                        <td align="center">
                          <a href="${portalUrl}" style="display: inline-block; background-color: ${accent}; color: #ffffff; text-decoration: none; font-size: 16px; font-weight: 600; padding: 14px 32px; border-radius: 8px;">
                            View Bracket
                          </a>
                        </td>
                      </tr>
                    </table>

                    <p style="margin: 24px 0 0 0; color: #374151; font-size: 15px; line-height: 1.6;">
                      Good luck!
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
      subject: overrides?.customSubject || `${competition.name} - You Have a BYE in Round 1`,
      html: emailHtml
    }
  }

  // Opponent email - full details
  const initials = opponent.name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)

  const profileImage = opponent.profileImageUrl
    ? `<img src="${opponent.profileImageUrl}" alt="${escapeHtml(opponent.name)}" width="80" height="80" style="width: 80px; height: 80px; border-radius: 50%; object-fit: cover; border: 3px solid ${accent};" />`
    : `<div style="width: 80px; height: 80px; border-radius: 50%; background-color: ${accentLight}; border: 3px solid ${accent}; display: inline-flex; align-items: center; justify-content: center; line-height: 80px; text-align: center;"><span style="font-size: 28px; font-weight: 700; color: ${accent};">${escapeHtml(initials)}</span></div>`

  const handicapText = opponent.handicap !== null ? `Handicap: ${opponent.handicap}` : 'Handicap: N/A'

  const phoneRow = opponent.phone
    ? `<tr><td style="padding: 6px 0;"><a href="tel:${opponent.phone}" style="color: ${accent}; text-decoration: none; font-size: 14px;">&#128222; ${escapeHtml(opponent.phone)}</a></td></tr>`
    : ''

  const emailRow = opponent.email
    ? `<tr><td style="padding: 6px 0; word-break: break-all;"><a href="mailto:${opponent.email}" style="color: ${accent}; text-decoration: none; font-size: 13px; word-break: break-all;">&#9993; ${escapeHtml(opponent.email)}</a></td></tr>`
    : ''

  const homeBadge = data.isHome
    ? `<span style="display: inline-block; background-color: #dbeafe; color: #1d4ed8; font-size: 12px; font-weight: 600; padding: 4px 12px; border-radius: 12px;">Home Tie</span>`
    : `<span style="display: inline-block; background-color: #f3f4f6; color: #6b7280; font-size: 12px; font-weight: 600; padding: 4px 12px; border-radius: 12px;">Away</span>`

  const deadlineSection = deadlineText ? `
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin: 20px 0;">
      <tr>
        <td style="background-color: #fef3c7; border-radius: 12px; padding: 12px 16px; text-align: center;">
          <p style="margin: 0 0 2px 0; color: #92400e; font-size: 11px; text-transform: uppercase; letter-spacing: 0.5px;">Round Deadline</p>
          <p style="margin: 0; font-size: 15px; font-weight: 600; color: #d97706;">${deadlineText}</p>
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
                  <td style="background-color: ${accent}; padding: 24px 20px; text-align: center;">
                    <h1 style="margin: 0; color: #ffffff; font-size: 18px; font-weight: 700;">Irish Golf Society Scotland</h1>
                    <p style="margin: 6px 0 0 0; color: rgba(255,255,255,0.9); font-size: 13px;">Est. 1994</p>
                  </td>
                </tr>
                <!-- Badge -->
                <tr>
                  <td align="center" style="padding: 0;">
                    <table role="presentation" cellspacing="0" cellpadding="0">
                      <tr>
                        <td style="background-color: ${accentLight}; color: ${accent}; font-size: 11px; font-weight: 700; letter-spacing: 1px; padding: 8px 16px; border-radius: 0 0 8px 8px;">
                          DRAW MADE
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
                <!-- Content -->
                <tr>
                  <td style="padding: 40px;">
                    <h2 style="margin: 0 0 8px 0; color: #111827; font-size: 28px; font-weight: 700;">${escapeHtml(competition.name)}</h2>
                    <p style="margin: 0 0 24px 0; color: ${accent}; font-size: 15px; font-weight: 600;">The draw has been made!</p>

                    <p style="margin: 0 0 16px 0; color: #374151; font-size: 15px; line-height: 1.6;">Hi ${escapeHtml(firstName)},</p>

                    ${overrides?.customMessage ? `<p style="margin: 0 0 24px 0; background: #f0fdf4; border-left: 4px solid ${accent}; padding: 12px 16px; color: #374151; font-size: 15px; line-height: 1.6;">${escapeHtml(overrides.customMessage).replace(/\n/g, '<br/>')}</p>` : ''}

                    <p style="margin: 0 0 24px 0; color: #374151; font-size: 15px; line-height: 1.6;">
                      Your Round 1 opponent has been drawn. Here are the details:
                    </p>

                    <!-- Opponent Card -->
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin: 24px 0; border-radius: 12px; overflow: hidden; border: 1px solid #e5e7eb;">
                      <tr>
                        <td style="background-color: #f9fafb; padding: 24px; text-align: center;">
                          ${profileImage}
                          <p style="margin: 16px 0 4px 0; color: #111827; font-size: 20px; font-weight: 700;">${escapeHtml(opponent.name)}</p>
                          <p style="margin: 0 0 8px 0; color: #6b7280; font-size: 14px;">${handicapText}</p>
                          ${homeBadge}
                          <table role="presentation" cellspacing="0" cellpadding="0" style="margin: 16px auto 0 auto;">
                            ${phoneRow}
                            ${emailRow}
                          </table>
                        </td>
                      </tr>
                    </table>

                    ${deadlineSection}

                    <!-- CTA Button -->
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin: 28px 0;">
                      <tr>
                        <td align="center">
                          <a href="${portalUrl}" style="display: inline-block; background-color: ${accent}; color: #ffffff; text-decoration: none; font-size: 16px; font-weight: 600; padding: 14px 32px; border-radius: 8px;">
                            View Full Bracket
                          </a>
                        </td>
                      </tr>
                    </table>

                    <p style="margin: 24px 0 0 0; color: #9ca3af; font-size: 13px; line-height: 1.5;">
                      Opponent contact details are also available on the portal under Compete.
                    </p>

                    <p style="margin: 16px 0 0 0; color: #374151; font-size: 15px; line-height: 1.6;">
                      Good luck!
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
    subject: overrides?.customSubject || `${competition.name} - Round 1 Draw: You vs ${opponent.name}`,
    html: emailHtml
  }
}

/**
 * Generate match ready email sent to both players when their next-round match is ready
 */
export function getMatchReadyEmailContent(
  data: MatchReadyEmailData
): CompetitionEmailContent {
  const firstName = data.memberName.split(' ')[0]
  const { competition, opponent, roundNumber } = data

  const accent = '#7c3aed' // violet
  const accentLight = '#ede9fe'

  const portalUrl = `https://igss-portal.vercel.app/matchplay/${competition.id}`

  const initials = opponent.name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)

  // Table-based initials circle (inline-flex doesn't work in most email clients)
  const profileImage = opponent.profileImageUrl
    ? `<img src="${opponent.profileImageUrl}" alt="${escapeHtml(opponent.name)}" width="80" height="80" style="width: 80px; height: 80px; border-radius: 50%; object-fit: cover; border: 3px solid ${accent};" />`
    : `<table role="presentation" cellspacing="0" cellpadding="0" style="margin: 0 auto;"><tr><td width="80" height="80" align="center" valign="middle" style="width: 80px; height: 80px; border-radius: 50%; background-color: ${accentLight}; border: 3px solid ${accent}; font-size: 28px; font-weight: 700; color: ${accent}; text-align: center;">${escapeHtml(initials)}</td></tr></table>`

  const handicapText = opponent.handicap !== null ? `Handicap: ${opponent.handicap}` : 'Handicap: N/A'

  // Large tap targets for phone links (min 44px height)
  const phoneRow = opponent.phone
    ? `<tr><td style="padding: 8px 0;"><a href="tel:${opponent.phone}" style="display: inline-block; color: ${accent}; text-decoration: none; font-size: 16px; padding: 8px 16px; background: ${accentLight}; border-radius: 8px; min-height: 44px; line-height: 28px;">&#128222; ${escapeHtml(opponent.phone)}</a></td></tr>`
    : ''

  const emailRow = opponent.email
    ? `<tr><td style="padding: 8px 0; word-break: break-all;"><a href="mailto:${opponent.email}" style="display: inline-block; color: ${accent}; text-decoration: none; font-size: 15px; padding: 8px 16px; background: ${accentLight}; border-radius: 8px; min-height: 44px; line-height: 28px; word-break: break-all;">&#9993; ${escapeHtml(opponent.email)}</a></td></tr>`
    : ''

  const deadlineText = data.roundDeadline
    ? new Date(data.roundDeadline).toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'long',
        year: 'numeric'
      })
    : null

  const deadlineSection = deadlineText ? `
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin: 20px 0;">
      <tr>
        <td style="background-color: #fef3c7; border-radius: 12px; padding: 12px 16px; text-align: center;">
          <p style="margin: 0 0 2px 0; color: #92400e; font-size: 11px; text-transform: uppercase; letter-spacing: 0.5px;">Round Deadline</p>
          <p style="margin: 0; font-size: 15px; font-weight: 600; color: #d97706;">${deadlineText}</p>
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
            <td align="center" style="padding: 20px 12px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width: 600px; background-color: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.05);">
                <!-- Header -->
                <tr>
                  <td style="background-color: ${accent}; padding: 20px 16px; text-align: center;">
                    <h1 style="margin: 0; color: #ffffff; font-size: 17px; font-weight: 700;">Irish Golf Society Scotland</h1>
                    <p style="margin: 4px 0 0 0; color: rgba(255,255,255,0.9); font-size: 12px;">Est. 1994</p>
                  </td>
                </tr>
                <!-- Badge -->
                <tr>
                  <td align="center" style="padding: 0;">
                    <table role="presentation" cellspacing="0" cellpadding="0">
                      <tr>
                        <td style="background-color: ${accentLight}; color: ${accent}; font-size: 11px; font-weight: 700; letter-spacing: 1px; padding: 8px 16px; border-radius: 0 0 8px 8px;">
                          &#9989; MATCH READY
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
                <!-- Content -->
                <tr>
                  <td style="padding: 24px 20px;">
                    <h2 style="margin: 0 0 6px 0; color: #111827; font-size: 22px; font-weight: 700;">${escapeHtml(competition.name)}</h2>
                    <p style="margin: 0 0 20px 0; color: ${accent}; font-size: 15px; font-weight: 600;">Round ${roundNumber} - Your match is ready!</p>

                    <p style="margin: 0 0 12px 0; color: #374151; font-size: 15px; line-height: 1.6;">Hi ${escapeHtml(firstName)},</p>

                    <p style="margin: 0 0 20px 0; color: #374151; font-size: 15px; line-height: 1.6;">
                      Both matches from the previous round are complete and your Round ${roundNumber} match is now ready. Please get in touch with your opponent to arrange your game.
                    </p>

                    <!-- Opponent Card -->
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin: 20px 0; border-radius: 12px; overflow: hidden; border: 1px solid #e5e7eb;">
                      <tr>
                        <td style="background-color: #f9fafb; padding: 20px 16px; text-align: center;">
                          ${profileImage}
                          <p style="margin: 14px 0 4px 0; color: #111827; font-size: 20px; font-weight: 700;">${escapeHtml(opponent.name)}</p>
                          <p style="margin: 0 0 12px 0; color: #6b7280; font-size: 14px;">${handicapText}</p>
                          <table role="presentation" cellspacing="0" cellpadding="0" style="margin: 0 auto;">
                            ${phoneRow}
                            ${emailRow}
                          </table>
                        </td>
                      </tr>
                    </table>

                    ${deadlineSection}

                    <!-- CTA Button -->
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin: 24px 0;">
                      <tr>
                        <td align="center">
                          <a href="${portalUrl}" style="display: inline-block; background-color: ${accent}; color: #ffffff; text-decoration: none; font-size: 16px; font-weight: 600; padding: 14px 32px; border-radius: 8px; min-width: 200px; text-align: center;">
                            View Bracket
                          </a>
                        </td>
                      </tr>
                    </table>

                    <p style="margin: 20px 0 0 0; color: #374151; font-size: 15px; line-height: 1.6;">
                      Good luck!
                    </p>
                  </td>
                </tr>
                <!-- Footer -->
                <tr>
                  <td style="background-color: #f9fafb; padding: 20px; border-top: 1px solid #e5e7eb;">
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
              <p style="margin: 16px 0 0 0; color: #9ca3af; font-size: 12px;">
                Questions? Email the Secretary at ${escapeHtml(process.env.REPLY_TO_EMAIL || process.env.SECRETARY_EMAIL || '')}
              </p>
            </td>
          </tr>
        </table>
      </body>
    </html>
  `

  return {
    subject: `${competition.name} - Round ${roundNumber}: You vs ${opponent.name}`,
    html: emailHtml
  }
}

/**
 * Generate champion announcement email sent to all members when the final is completed
 */
export function getChampionAnnouncementEmailContent(
  data: ChampionEmailData,
  overrides?: EmailOverrides
): CompetitionEmailContent {
  const firstName = data.memberName.split(' ')[0]
  const { competition } = data

  const accent = '#b45309' // gold/amber
  const accentLight = '#fef3c7'

  const portalUrl = `https://igss-portal.vercel.app/matchplay/${competition.id}`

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
                  <td style="background-color: ${accent}; padding: 24px 20px; text-align: center;">
                    <h1 style="margin: 0; color: #ffffff; font-size: 18px; font-weight: 700;">Irish Golf Society Scotland</h1>
                    <p style="margin: 6px 0 0 0; color: rgba(255,255,255,0.9); font-size: 13px;">Est. 1994</p>
                  </td>
                </tr>
                <!-- Badge -->
                <tr>
                  <td align="center" style="padding: 0;">
                    <table role="presentation" cellspacing="0" cellpadding="0">
                      <tr>
                        <td style="background-color: ${accentLight}; color: ${accent}; font-size: 11px; font-weight: 700; letter-spacing: 1px; padding: 8px 16px; border-radius: 0 0 8px 8px;">
                          &#127942; CHAMPION ${new Date().getFullYear()}
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
                <!-- Content -->
                <tr>
                  <td style="padding: 40px;">
                    <h2 style="margin: 0 0 8px 0; color: #111827; font-size: 28px; font-weight: 700;">${escapeHtml(competition.name)}</h2>
                    <p style="margin: 0 0 24px 0; color: ${accent}; font-size: 15px; font-weight: 600;">We have a champion!</p>

                    <p style="margin: 0 0 24px 0; color: #374151; font-size: 15px; line-height: 1.6;">Hi ${escapeHtml(firstName)},</p>

                    ${overrides?.customMessage ? `<p style="margin: 0 0 24px 0; background: #f0fdf4; border-left: 4px solid ${accent}; padding: 12px 16px; color: #374151; font-size: 15px; line-height: 1.6;">${escapeHtml(overrides.customMessage).replace(/\n/g, '<br/>')}</p>` : ''}

                    <!-- Winner Card -->
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin: 24px 0; border-radius: 12px; overflow: hidden; border: 2px solid ${accent};">
                      <tr>
                        <td style="background-color: ${accentLight}; padding: 24px; text-align: center;">
                          <p style="margin: 0 0 8px 0; font-size: 40px; line-height: 1;">&#127942;</p>
                          <p style="margin: 0 0 2px 0; color: #92400e; font-size: 12px; text-transform: uppercase; letter-spacing: 1px; font-weight: 600;">Winner</p>
                          <p style="margin: 0; color: #111827; font-size: 24px; font-weight: 700;">${escapeHtml(data.winnerName)}</p>
                        </td>
                      </tr>
                      <tr>
                        <td style="background-color: #f9fafb; padding: 16px 24px; text-align: center; border-top: 1px solid #e5e7eb;">
                          <p style="margin: 0 0 2px 0; color: #6b7280; font-size: 12px; text-transform: uppercase; letter-spacing: 0.5px;">Runner-Up</p>
                          <p style="margin: 0; color: #374151; font-size: 18px; font-weight: 600;">${escapeHtml(data.runnerUpName)}</p>
                        </td>
                      </tr>
                    </table>

                    <p style="margin: 24px 0; color: #374151; font-size: 15px; line-height: 1.6; text-align: center;">
                      Congratulations to both players on a fantastic competition!
                    </p>

                    <!-- CTA Button -->
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin: 28px 0;">
                      <tr>
                        <td align="center">
                          <a href="${portalUrl}" style="display: inline-block; background-color: ${accent}; color: #ffffff; text-decoration: none; font-size: 16px; font-weight: 600; padding: 14px 32px; border-radius: 8px;">
                            View Full Results
                          </a>
                        </td>
                      </tr>
                    </table>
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
    subject: overrides?.customSubject || `\u{1F3C6} ${competition.name} - ${data.winnerName} is the Champion!`,
    html: emailHtml
  }
}
