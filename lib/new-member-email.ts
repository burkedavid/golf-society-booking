/**
 * New member registration email template
 * Sent to the secretary when a new member signs up
 */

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

  // Build optional fields rows
  const optionalRows: string[] = []

  if (member.placeOfBirth) {
    optionalRows.push(`
      <tr>
        <td style="padding: 12px 16px; color: #6b7280; font-size: 14px; border-bottom: 1px solid #f3f4f6;">Place of Birth</td>
        <td style="padding: 12px 16px; color: #111827; font-size: 14px; font-weight: 500; border-bottom: 1px solid #f3f4f6;">${member.placeOfBirth}</td>
      </tr>
    `)
  }

  if (member.homeGolfClub) {
    optionalRows.push(`
      <tr>
        <td style="padding: 12px 16px; color: #6b7280; font-size: 14px; border-bottom: 1px solid #f3f4f6;">Home Golf Club</td>
        <td style="padding: 12px 16px; color: #111827; font-size: 14px; font-weight: 500; border-bottom: 1px solid #f3f4f6;">${member.homeGolfClub}</td>
      </tr>
    `)
  }

  if (member.proposingMember) {
    optionalRows.push(`
      <tr>
        <td style="padding: 12px 16px; color: #6b7280; font-size: 14px; border-bottom: 1px solid #f3f4f6;">Referred By</td>
        <td style="padding: 12px 16px; color: #111827; font-size: 14px; font-weight: 500; border-bottom: 1px solid #f3f4f6;">${member.proposingMember}</td>
      </tr>
    `)
  }

  const adminUrl = process.env.NEXTAUTH_URL || 'https://irishgolfsocietyscotland.com'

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
                  <td style="background-color: #059669; padding: 24px 20px; text-align: center;">
                    <h1 style="margin: 0; color: #ffffff; font-size: 18px; font-weight: 700;">Irish Golf Society Scotland</h1>
                    <p style="margin: 6px 0 0 0; color: rgba(255,255,255,0.9); font-size: 13px;">Est. 1985</p>
                  </td>
                </tr>
                <!-- Badge -->
                <tr>
                  <td align="center" style="padding: 0;">
                    <table role="presentation" cellspacing="0" cellpadding="0">
                      <tr>
                        <td style="background-color: #d1fae5; color: #059669; font-size: 11px; font-weight: 700; letter-spacing: 1px; padding: 8px 16px; border-radius: 0 0 8px 8px;">
                          NEW MEMBER
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
                <!-- Content -->
                <tr>
                  <td style="padding: 40px;">
                    <h2 style="margin: 0 0 8px 0; color: #111827; font-size: 20px; font-weight: 600;">New Member Registration</h2>
                    <p style="margin: 0 0 24px 0; color: #6b7280; font-size: 15px; line-height: 1.5;">
                      A new member has joined the Irish Golf Society Scotland.
                    </p>

                    <!-- Member Details Table -->
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin: 24px 0; border-radius: 12px; overflow: hidden; border: 1px solid #e5e7eb;">
                      <tr style="background-color: #f9fafb;">
                        <td colspan="2" style="padding: 12px 16px; color: #374151; font-size: 13px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.5px; border-bottom: 1px solid #e5e7eb;">
                          Member Details
                        </td>
                      </tr>
                      <tr>
                        <td style="padding: 12px 16px; color: #6b7280; font-size: 14px; border-bottom: 1px solid #f3f4f6; width: 40%;">Full Name</td>
                        <td style="padding: 12px 16px; color: #111827; font-size: 14px; font-weight: 500; border-bottom: 1px solid #f3f4f6;">${member.name}</td>
                      </tr>
                      <tr>
                        <td style="padding: 12px 16px; color: #6b7280; font-size: 14px; border-bottom: 1px solid #f3f4f6;">Email</td>
                        <td style="padding: 12px 16px; color: #111827; font-size: 14px; font-weight: 500; border-bottom: 1px solid #f3f4f6;">
                          <a href="mailto:${member.email}" style="color: #059669; text-decoration: none;">${member.email}</a>
                        </td>
                      </tr>
                      <tr>
                        <td style="padding: 12px 16px; color: #6b7280; font-size: 14px; border-bottom: 1px solid #f3f4f6;">Phone</td>
                        <td style="padding: 12px 16px; color: #111827; font-size: 14px; font-weight: 500; border-bottom: 1px solid #f3f4f6;">
                          <a href="tel:${member.phone}" style="color: #059669; text-decoration: none;">${member.phone}</a>
                        </td>
                      </tr>
                      <tr>
                        <td style="padding: 12px 16px; color: #6b7280; font-size: 14px; border-bottom: 1px solid #f3f4f6;">Member Number</td>
                        <td style="padding: 12px 16px; color: #111827; font-size: 14px; font-weight: 600; border-bottom: 1px solid #f3f4f6;">${member.memberNumber}</td>
                      </tr>
                      <tr>
                        <td style="padding: 12px 16px; color: #6b7280; font-size: 14px; border-bottom: 1px solid #f3f4f6;">Membership Type</td>
                        <td style="padding: 12px 16px; border-bottom: 1px solid #f3f4f6;">
                          <span style="display: inline-block; padding: 4px 10px; border-radius: 9999px; font-size: 12px; font-weight: 600; ${
                            member.membershipType === 'full'
                              ? 'background-color: #d1fae5; color: #059669;'
                              : 'background-color: #fef3c7; color: #d97706;'
                          }">
                            ${membershipLabel}
                          </span>
                        </td>
                      </tr>
                      <tr>
                        <td style="padding: 12px 16px; color: #6b7280; font-size: 14px; border-bottom: 1px solid #f3f4f6;">Handicap</td>
                        <td style="padding: 12px 16px; color: #111827; font-size: 14px; font-weight: 500; border-bottom: 1px solid #f3f4f6;">${member.handicap}</td>
                      </tr>
                      ${optionalRows.join('')}
                      <tr>
                        <td style="padding: 12px 16px; color: #6b7280; font-size: 14px;">Registered</td>
                        <td style="padding: 12px 16px; color: #111827; font-size: 14px; font-weight: 500;">${registeredAt}</td>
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
                          <p style="margin: 0; color: #9ca3af; font-size: 12px;">Bringing Irish golfers together in Scotland since 1985</p>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>
              <!-- Sub-footer -->
              <p style="margin: 24px 0 0 0; color: #9ca3af; font-size: 12px;">
                This is an automated notification from the membership system.
              </p>
            </td>
          </tr>
        </table>
      </body>
    </html>
  `
}
