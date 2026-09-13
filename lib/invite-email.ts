/**
 * Invite to join email template
 * Sent to prospective members when admin invites them
 */

import { escapeHtml } from '@/lib/utils'

export interface InviteEmailData {
  email: string
  name?: string | null
  inviteUrl: string
  expiresAt: Date
}

/**
 * Generate HTML email content for member invite
 */
export function getInviteEmailContent(data: InviteEmailData): string {
  const expiresFormatted = new Date(data.expiresAt).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  })

  const greeting = data.name ? `Hello ${escapeHtml(data.name)}` : 'Hello'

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
                        <td style="background-color: #fef3c7; color: #d97706; font-size: 11px; font-weight: 700; letter-spacing: 1px; padding: 6px 14px; border-radius: 0 0 8px 8px;">
                          YOU'RE INVITED
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
                <!-- Content -->
                <tr>
                  <td style="padding: 24px 20px;">
                    <h2 style="margin: 0 0 16px 0; color: #111827; font-size: 20px; font-weight: 700; text-align: center;">
                      Join Our Golf Society
                    </h2>

                    <p style="margin: 0 0 16px 0; color: #374151; font-size: 15px; line-height: 1.6;">
                      ${greeting},
                    </p>

                    <p style="margin: 0 0 16px 0; color: #374151; font-size: 15px; line-height: 1.6;">
                      You've been personally invited to join the Irish Golf Society Scotland. We're a friendly group of Irish golfers based in Scotland who enjoy regular outings at courses across the country.
                    </p>

                    <p style="margin: 0 0 24px 0; color: #374151; font-size: 15px; line-height: 1.6;">
                      Click the button below to create your member account and start booking outings.
                    </p>

                    <!-- CTA Button -->
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                      <tr>
                        <td align="center" style="padding: 0 0 24px 0;">
                          <a href="${data.inviteUrl}" style="display: inline-block; background-color: #059669; color: #ffffff; font-size: 16px; font-weight: 700; padding: 14px 32px; border-radius: 8px; text-decoration: none;">
                            Accept Invitation
                          </a>
                        </td>
                      </tr>
                    </table>

                    <p style="margin: 0 0 8px 0; color: #6b7280; font-size: 13px; text-align: center;">
                      Or copy and paste this link into your browser:
                    </p>
                    <p style="margin: 0 0 24px 0; background: #f9fafb; padding: 8px 10px; border: 1px solid #e5e7eb; border-radius: 6px; word-break: break-all; font-family: monospace; font-size: 11px; color: #059669; line-height: 1.4;">
                      ${data.inviteUrl}
                    </p>

                    <!-- Expiry Notice -->
                    <div style="background-color: #fef3c7; border: 1px solid #fde68a; border-radius: 8px; padding: 12px 16px;">
                      <p style="margin: 0; color: #92400e; font-size: 13px;">
                        This invitation expires on <strong>${expiresFormatted}</strong>. If it expires, please contact the society to request a new one.
                      </p>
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
                You received this email because a member of the Irish Golf Society Scotland invited you to join.
              </p>
            </td>
          </tr>
        </table>
      </body>
    </html>
  `
}
