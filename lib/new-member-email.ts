/**
 * New member registration email template
 * Sent to the secretary when a new member signs up
 */

import { escapeHtml } from '@/lib/utils'

export interface NewMemberEmailData {
  name: string
  email: string
  phone: string
  memberNumber: string
  membershipType: string
  handicap: number
  placeOfBirth?: string | null
  homeGolfClub?: string | null
  proposingMember?: string | null
  createdAt: Date
}

/**
 * Generate HTML email content for new member notification
 */
export function getNewMemberEmailContent(member: NewMemberEmailData): string {
  const registeredAt = new Date(member.createdAt).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  })

  const membershipLabel = member.membershipType === 'full' ? 'Full Member' : 'Associate Member'
  const membershipBadgeStyle = member.membershipType === 'full'
    ? 'background-color: #d1fae5; color: #059669;'
    : 'background-color: #fef3c7; color: #d97706;'

  // Build optional fields
  const optionalFields: string[] = []

  if (member.placeOfBirth) {
    optionalFields.push(`
      <div style="padding: 12px 0; border-bottom: 1px solid #f3f4f6;">
        <div style="color: #6b7280; font-size: 12px; margin-bottom: 4px;">Place of Birth</div>
        <div style="color: #111827; font-size: 15px; font-weight: 500;">${escapeHtml(member.placeOfBirth)}</div>
      </div>
    `)
  }

  if (member.homeGolfClub) {
    optionalFields.push(`
      <div style="padding: 12px 0; border-bottom: 1px solid #f3f4f6;">
        <div style="color: #6b7280; font-size: 12px; margin-bottom: 4px;">Home Golf Club</div>
        <div style="color: #111827; font-size: 15px; font-weight: 500;">${escapeHtml(member.homeGolfClub)}</div>
      </div>
    `)
  }

  if (member.proposingMember) {
    optionalFields.push(`
      <div style="padding: 12px 0; border-bottom: 1px solid #f3f4f6;">
        <div style="color: #6b7280; font-size: 12px; margin-bottom: 4px;">Referred By</div>
        <div style="color: #111827; font-size: 15px; font-weight: 500;">${escapeHtml(member.proposingMember)}</div>
      </div>
    `)
  }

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
            <td align="center" style="padding: 20px 12px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width: 500px; background-color: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.05);">
                <!-- Header -->
                <tr>
                  <td style="background-color: #059669; padding: 20px 16px; text-align: center;">
                    <h1 style="margin: 0; color: #ffffff; font-size: 17px; font-weight: 700;">Irish Golf Society Scotland</h1>
                    <p style="margin: 4px 0 0 0; color: rgba(255,255,255,0.9); font-size: 12px;">Est. 1994</p>
                  </td>
                </tr>
                <!-- Badge -->
                <tr>
                  <td align="center" style="padding: 0;">
                    <table role="presentation" cellspacing="0" cellpadding="0">
                      <tr>
                        <td style="background-color: #d1fae5; color: #059669; font-size: 11px; font-weight: 700; letter-spacing: 1px; padding: 6px 14px; border-radius: 0 0 8px 8px;">
                          NEW MEMBER
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
                <!-- Content -->
                <tr>
                  <td style="padding: 24px 20px;">
                    <!-- Member Name Header -->
                    <div style="text-align: center; margin-bottom: 20px;">
                      <h2 style="margin: 0 0 4px 0; color: #111827; font-size: 22px; font-weight: 700;">${escapeHtml(member.name)}</h2>
                      <div style="display: inline-block; padding: 4px 12px; border-radius: 9999px; font-size: 12px; font-weight: 600; ${membershipBadgeStyle}">
                        ${membershipLabel}
                      </div>
                    </div>

                    <!-- Quick Stats Row -->
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-bottom: 20px;">
                      <tr>
                        <td width="50%" style="padding: 12px; background-color: #f9fafb; border-radius: 8px 0 0 8px; text-align: center;">
                          <div style="color: #6b7280; font-size: 11px; text-transform: uppercase; margin-bottom: 4px;">Member #</div>
                          <div style="color: #059669; font-size: 18px; font-weight: 700;">${escapeHtml(member.memberNumber)}</div>
                        </td>
                        <td width="50%" style="padding: 12px; background-color: #f9fafb; border-radius: 0 8px 8px 0; text-align: center; border-left: 2px solid #ffffff;">
                          <div style="color: #6b7280; font-size: 11px; text-transform: uppercase; margin-bottom: 4px;">Handicap</div>
                          <div style="color: #111827; font-size: 18px; font-weight: 700;">${member.handicap}</div>
                        </td>
                      </tr>
                    </table>

                    <!-- Contact Details Card -->
                    <div style="background-color: #f9fafb; border-radius: 12px; padding: 16px; margin-bottom: 16px;">
                      <div style="color: #374151; font-size: 12px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 12px;">Contact Details</div>

                      <div style="padding-bottom: 12px; border-bottom: 1px solid #e5e7eb;">
                        <div style="color: #6b7280; font-size: 12px; margin-bottom: 4px;">Email</div>
                        <a href="mailto:${member.email}" style="color: #059669; font-size: 15px; font-weight: 500; text-decoration: none; word-break: break-all;">${escapeHtml(member.email)}</a>
                      </div>

                      <div style="padding-top: 12px;">
                        <div style="color: #6b7280; font-size: 12px; margin-bottom: 4px;">Phone</div>
                        <a href="tel:${member.phone}" style="color: #059669; font-size: 15px; font-weight: 500; text-decoration: none;">${escapeHtml(member.phone)}</a>
                      </div>
                    </div>

                    <!-- Additional Details Card (if any) -->
                    ${optionalFields.length > 0 ? `
                    <div style="background-color: #f9fafb; border-radius: 12px; padding: 16px; margin-bottom: 16px;">
                      <div style="color: #374151; font-size: 12px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 8px;">Additional Info</div>
                      ${optionalFields.join('')}
                    </div>
                    ` : ''}

                    <!-- Registered Time -->
                    <div style="text-align: center; color: #9ca3af; font-size: 13px;">
                      Registered ${registeredAt}
                    </div>

                  </td>
                </tr>
                <!-- Footer -->
                <tr>
                  <td style="background-color: #f9fafb; padding: 16px 20px; border-top: 1px solid #e5e7eb;">
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                      <tr>
                        <td style="text-align: center;">
                          <p style="margin: 0 0 4px 0; color: #374151; font-size: 13px; font-weight: 600;">Irish Golf Society Scotland</p>
                          <p style="margin: 0; color: #9ca3af; font-size: 11px;">Bringing Irish golfers together in Scotland since 1994</p>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>
              <!-- Sub-footer -->
              <p style="margin: 16px 0 0 0; color: #9ca3af; font-size: 11px; text-align: center;">
                Automated notification from the membership system
              </p>
            </td>
          </tr>
        </table>
      </body>
    </html>
  `
}
