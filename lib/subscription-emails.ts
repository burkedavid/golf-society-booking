/**
 * Shared subscription email templates and utilities
 */

import { escapeHtml } from '@/lib/utils'
import type { EmailOverrides } from '@/lib/event-announcement-email'

export type SubscriptionEmailType = 'welcome' | 'reminder' | 'final'

export interface SubscriptionEmailMember {
  name: string
  email: string
  subscriptionReference: string | null
}

export interface SubscriptionEmailContent {
  subject: string
  html: string
}

/**
 * Generate subscription email content based on type
 */
export function getSubscriptionEmailContent(
  emailType: SubscriptionEmailType,
  member: SubscriptionEmailMember,
  overrides?: EmailOverrides
): SubscriptionEmailContent {
  const firstName = member.name.split(' ')[0]
  const reference = member.subscriptionReference || 'Contact Secretary'
  const year = new Date().getFullYear()

  // Color themes per email type
  const themes = {
    welcome: { accent: '#059669', accentLight: '#d1fae5', badge: 'EARLY BIRD' },
    reminder: { accent: '#d97706', accentLight: '#fef3c7', badge: 'REMINDER' },
    final: { accent: '#dc2626', accentLight: '#fee2e2', badge: 'ACTION REQUIRED' }
  }
  const theme = themes[emailType]

  const customMessageBlock = overrides?.customMessage
    ? `<p style="margin: 0 0 24px 0; background: #f0fdf4; border-left: 4px solid ${theme.accent}; padding: 12px 16px; color: #374151; font-size: 15px; line-height: 1.6;">${escapeHtml(overrides.customMessage).replace(/\n/g, '<br/>')}</p>`
    : ''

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
                  <td style="background-color: ${theme.accent}; padding: 24px 20px; text-align: center;">
                    <h1 style="margin: 0; color: #ffffff; font-size: 18px; font-weight: 700;">Irish Golf Society Scotland</h1>
                    <p style="margin: 6px 0 0 0; color: rgba(255,255,255,0.9); font-size: 13px;">Est. 1994</p>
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

  const pricingTable = `
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin: 24px 0; border-radius: 12px; overflow: hidden; border: 1px solid #e5e7eb;">
      <tr>
        <td style="background-color: #ecfdf5; padding: 18px 20px; border-bottom: 1px solid #d1fae5;">
          <span style="color: #059669; font-weight: 700; font-size: 15px; white-space: nowrap;">1 Apr</span>
          <span style="display: block; color: #059669; font-size: 12px; margin-top: 2px;">Best price</span>
        </td>
        <td style="background-color: #ecfdf5; padding: 18px 20px; text-align: right; border-bottom: 1px solid #d1fae5;">
          <span style="font-size: 28px; font-weight: 700; color: #059669;">£90</span>
        </td>
      </tr>
      <tr>
        <td style="padding: 18px 20px; border-bottom: 1px solid #e5e7eb;">
          <span style="color: #374151; font-weight: 600; font-size: 15px; white-space: nowrap;">1 May</span>
        </td>
        <td style="padding: 18px 20px; text-align: right; border-bottom: 1px solid #e5e7eb;">
          <span style="font-size: 24px; font-weight: 600; color: #374151;">£100</span>
        </td>
      </tr>
      <tr>
        <td style="padding: 18px 20px;">
          <span style="color: #6b7280; font-weight: 500; font-size: 15px; white-space: nowrap;">After 1 Jun</span>
        </td>
        <td style="padding: 18px 20px; text-align: right;">
          <span style="font-size: 20px; font-weight: 500; color: #6b7280;">£110</span>
        </td>
      </tr>
    </table>
  `

  const referenceBox = `
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin: 28px 0;">
      <tr>
        <td style="background-color: #f9fafb; border: 2px dashed #d1d5db; border-radius: 12px; padding: 20px 16px; text-align: center;">
          <p style="margin: 0 0 8px 0; color: #6b7280; font-size: 12px; text-transform: uppercase;">Your Payment Reference</p>
          <p style="margin: 0; font-family: 'SF Mono', 'Monaco', 'Inconsolata', 'Roboto Mono', monospace; font-size: 16px; font-weight: 700; color: #059669; word-break: break-all;">${escapeHtml(reference)}</p>
          <p style="margin: 10px 0 0 0; color: #9ca3af; font-size: 11px;">Use this exact reference for your bank transfer</p>
        </td>
      </tr>
    </table>
  `

  if (emailType === 'welcome') {
    const content = `
      <h2 style="margin: 0 0 8px 0; color: #111827; font-size: 28px; font-weight: 700;">${year} Membership</h2>
      <p style="margin: 0 0 24px 0; color: #6b7280; font-size: 15px;">Renew early and save up to £20</p>

      <p style="margin: 0 0 16px 0; color: #374151; font-size: 15px; line-height: 1.6;">Hi ${escapeHtml(firstName)},</p>

      ${customMessageBlock}

      <p style="margin: 0 0 16px 0; color: #374151; font-size: 15px; line-height: 1.6;">The season is almost here! It's time to renew your membership for ${year}. The earlier you pay, the more you save:</p>

      ${pricingTable}

      <p style="margin: 24px 0 0 0; color: #374151; font-size: 15px; line-height: 1.6;">Transfer to the <strong>Irish Golf Society</strong> bank account. Contact the Secretary if you need the details.</p>

      ${referenceBox}

      <p style="margin: 0; color: #374151; font-size: 15px; line-height: 1.6;">Looking forward to seeing you on the course!</p>
    `
    return {
      subject: overrides?.customSubject || `${year} Membership - Early Bird Prices Now Open`,
      html: emailWrapper.replace('{{CONTENT}}', content)
    }
  }

  if (emailType === 'reminder') {
    const content = `
      <h2 style="margin: 0 0 8px 0; color: #111827; font-size: 28px; font-weight: 700;">Deadline Approaching</h2>
      <p style="margin: 0 0 24px 0; color: #6b7280; font-size: 15px;">Don't miss out on the best rate</p>

      <p style="margin: 0 0 16px 0; color: #374151; font-size: 15px; line-height: 1.6;">Hi ${escapeHtml(firstName)},</p>

      ${customMessageBlock}

      <p style="margin: 0 0 16px 0; color: #374151; font-size: 15px; line-height: 1.6;">Just a friendly nudge — the early bird deadline is coming up! Pay soon to lock in the best price for your ${year} membership:</p>

      ${pricingTable}

      <p style="margin: 24px 0 0 0; color: #374151; font-size: 15px; line-height: 1.6;">Transfer to the <strong>Irish Golf Society</strong> bank account. Contact the Secretary if you need the details.</p>

      ${referenceBox}
    `
    return {
      subject: overrides?.customSubject || 'Reminder: Early Bird Deadline Approaching',
      html: emailWrapper.replace('{{CONTENT}}', content)
    }
  }

  // Final notice
  const finalContent = `
    <h2 style="margin: 0 0 8px 0; color: #111827; font-size: 28px; font-weight: 700;">Payment Outstanding</h2>
    <p style="margin: 0 0 24px 0; color: #6b7280; font-size: 15px;">Your ${year} membership fee is due</p>

    <p style="margin: 0 0 16px 0; color: #374151; font-size: 15px; line-height: 1.6;">Hi ${escapeHtml(firstName)},</p>

    ${customMessageBlock}

    <p style="margin: 0 0 16px 0; color: #374151; font-size: 15px; line-height: 1.6;">Our records show your ${year} membership fee is still outstanding.</p>

    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin: 24px 0;">
      <tr>
        <td style="background-color: #fee2e2; border-radius: 12px; padding: 20px; text-align: center;">
          <p style="margin: 0 0 4px 0; color: #991b1b; font-size: 13px; text-transform: uppercase; letter-spacing: 0.5px;">Amount Due</p>
          <p style="margin: 0; font-size: 36px; font-weight: 700; color: #dc2626;">£110</p>
        </td>
      </tr>
    </table>

    <p style="margin: 0 0 16px 0; color: #374151; font-size: 15px; line-height: 1.6;">Transfer to the <strong>Irish Golf Society</strong> bank account. Contact the Secretary if you need the details.</p>

    ${referenceBox}

    <p style="margin: 0; padding: 16px; background-color: #f9fafb; border-radius: 8px; color: #6b7280; font-size: 14px; line-height: 1.5;">
      Already paid? No worries — just email us at ${escapeHtml(process.env.REPLY_TO_EMAIL || process.env.SECRETARY_EMAIL || '')} and we'll update your records.
    </p>
  `
  return {
    subject: overrides?.customSubject || `${year} Membership - Payment Outstanding`,
    html: emailWrapper.replace('{{CONTENT}}', finalContent)
  }
}

/**
 * Email type display info for UI
 */
export const EMAIL_TYPE_INFO = {
  welcome: {
    name: 'Welcome Email',
    description: 'Early bird pricing info',
    color: 'text-green-600',
    bgColor: 'bg-green-50'
  },
  reminder: {
    name: 'Reminder Email',
    description: 'Deadline approaching',
    color: 'text-amber-600',
    bgColor: 'bg-amber-50'
  },
  final: {
    name: 'Final Notice',
    description: 'Payment outstanding',
    color: 'text-red-600',
    bgColor: 'bg-red-50'
  }
} as const
