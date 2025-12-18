# Subscription Fee Collection Enhancement

## Overview

Streamline the collection of yearly membership fees via bank transfer by adding payment references, member visibility, and admin tools.

---

## Current System

### Database Fields (User model) - Current
- `subscriptionPaid` - Boolean (paid/unpaid) → **will be replaced by `subscriptionStatus` enum**
- `subscriptionYear` - Integer (e.g., 2026)
- `subscriptionPaidDate` - DateTime (when marked as paid)

### Existing Admin Features
- Toggle paid/unpaid per member (click the checkmark/X icon)
- Filter members by paid/unpaid status
- "Start New Year" button resets all members to unpaid
- Dashboard shows "Subs Paid: X/Y" count

---

## Proposed Enhancements

### 1. Payment References (High Priority)

Generate unique references for each member's subscription payment:

**Format:** `XSURNAME-26-XXXX` (first initial + surname, max 16 chars for bank compatibility)

**Examples:**
- `JMURPHY-26-C3D4` (John Murphy)
- `MSMITH-26-E5F6` (Mary Smith)
- `SOSULLIVAN-26-A7` (Seamus O'Sullivan)

**Benefits:**
- Admin can easily match bank statement entries to members
- Eliminates guesswork when payments arrive
- Reference can be stored in database for verification

**Implementation:**
- Add `subscriptionReference` field to User model
- Generate on yearly reset or on-demand
- Display to members and admins

---

### 2. Member Dashboard - Subscription Card

Add a card to the member dashboard showing their subscription status:

**When Paid:**
```
+----------------------------------+
|  2026 Membership          PAID   |
|  -------------------------------- |
|  Paid on: 15 Jan 2025            |
|  Thank you for your support!     |
+----------------------------------+
```

**When Unpaid:**
```
+----------------------------------+
|  2026 Membership        UNPAID   |
|  -------------------------------- |
|  Amount Due: £85 (before 1 Apr)  |
|                                  |
|  Your payment reference:         |
|  JMURPHY-26-C3D4                 |
|  [Copy Reference]                |
|                                  |
|  Contact the Secretary for       |
|  bank transfer details.          |
|                                  |
|  Please use the exact reference  |
|  so we can match your payment.   |
+----------------------------------+
```

**Features:**
- Clear paid/unpaid status with colored badge
- Payment reference with copy-to-clipboard
- Dynamic pricing based on current date

---

### 3. Bulk Email Reminders

Admin tool to send payment reminders to unpaid members.

**UI Location:** Admin Members page

**Options:**
- "Send Reminder to All Unpaid" button
- Or select specific members and "Send Reminder to Selected"

**Email Content:**
- Personalised greeting
- Bank transfer details
- Their unique payment reference
- Amount due
- Deadline (if applicable)

**Tracking:**
- Add `subscriptionReminderSentDate` field
- Show in admin list who has been reminded and when
- Prevent spamming with "Last reminded: X days ago"

---

### 4. Export Unpaid Members List

**Feature:** Download CSV of unpaid members

**Columns:**
- Name
- Email
- Phone
- Member Number
- Payment Reference
- Last Reminder Sent

**Use Case:**
- Manual follow-up via WhatsApp or phone
- Import to spreadsheet for tracking
- Share with committee members

---

### 5. Subscription Settings (Admin)

New settings section for subscription configuration:

**Fields:**
- `subscriptionYear` - Current subscription year (e.g., 2026)
- `subscriptionReminderText` - Custom message for reminders

Note: Bank details handled offline - members contact Secretary.

---

### 6. "I've Paid" Button (Optional/Lower Priority)

Allow members to indicate they've made a payment:

**Flow:**
1. Member clicks "I've Transferred Payment"
2. Status changes to "Pending Verification" (yellow badge)
3. Admin receives notification or sees in dashboard
4. Admin checks bank statement
5. Admin confirms → status becomes "Paid" (green)
6. Or admin rejects → status reverts to "Unpaid" with note

**Benefits:**
- Reduces back-and-forth communication
- Members feel acknowledged
- Admin has queue of payments to verify

**Database:**
- Add `subscriptionStatus` enum: `unpaid`, `pending`, `paid`
- Or use existing boolean + new `subscriptionPending` boolean

---

## Database Changes Summary

### User Model Additions
```prisma
subscriptionReference      String?   // Unique payment reference
subscriptionReminderSent   DateTime? // Last reminder sent date
```

### New Settings Model (or extend existing)
```prisma
model SocietySettings {
  id                    String  @id @default(cuid())
  subscriptionYear      Int     @default(2026)
  subscriptionReminder  String? // Custom reminder text
}
```

Note: Bank details not stored in system - members contact Secretary directly.

---

## Implementation Priority

| Priority | Feature | Effort | Impact |
|----------|---------|--------|--------|
| 1 | Payment References | Low | High |
| 2 | Member Subscription Card | Medium | High |
| 3 | Bulk Email Reminders | Medium | High |
| 4 | Export CSV | Low | Medium |
| 5 | Subscription Settings | Low | Medium |
| 6 | "I've Paid" Button | Medium | Low |

---

## Member Subscription Flow (Recommended Implementation)

### Overview

A simple 3-state flow that members and admins can easily understand:

```
UNPAID (Red) → PENDING (Yellow) → PAID (Green)
```

### State 1: Subs Due (UNPAID)

**What the member sees in their Profile:**

```
+--------------------------------------------------+
|  2026 Membership                                 |
|  ------------------------------------------------|
|  Status: [SUBS DUE] (red badge)                  |
|                                                  |
|  Amount: £85 (pay by 1 Apr to save £20)          |
|                                                  |
|  Your payment reference:                         |
|  JMURPHY-26-C3D4  [Copy]                         |
|                                                  |
|  Contact the Secretary for bank details.         |
|                                                  |
|  [I've Made Payment]                             |
+--------------------------------------------------+
```

**Visual Indicators:**
- Red "SUBS DUE" badge in profile header
- Could show subtle indicator on bottom nav (red dot on Profile icon)
- Dashboard could show reminder card at top

---

### State 2: Awaiting Confirmation (PENDING)

**When member clicks "I've Made Payment":**

1. Confirmation dialog appears:
   ```
   +------------------------------------------+
   |  Confirm Payment Submitted               |
   |  ----------------------------------------|
   |  Have you transferred £50 using          |
   |  reference JMURPHY-26-C3D4?        |
   |                                          |
   |  The committee will verify your payment  |
   |  and update your membership status.      |
   |                                          |
   |  [Cancel]              [Yes, I've Paid]  |
   +------------------------------------------+
   ```

2. Status changes to PENDING

**What the member sees after clicking:**

```
+--------------------------------------------------+
|  2026 Membership                                 |
|  ------------------------------------------------|
|  Status: [PENDING] (yellow/amber badge)          |
|                                                  |
|  Your payment is being verified.                 |
|  Submitted: 15 Jan 2025 at 14:32                 |
|                                                  |
|  Reference used: JMURPHY-26-C3D4           |
|                                                  |
|  If you haven't paid yet, please transfer £50    |
|  using the reference above.                      |
+--------------------------------------------------+
```

**What admin sees:**
- Member appears in "Pending Verification" filter/list
- Dashboard shows count: "3 payments to verify"
- Can click to verify or reject

---

### State 3: Paid (CONFIRMED)

**What the member sees:**

```
+--------------------------------------------------+
|  2026 Membership                                 |
|  ------------------------------------------------|
|  Status: [PAID] (green badge with checkmark)     |
|                                                  |
|  Confirmed: 16 Jan 2025                          |
|                                                  |
|  Thank you for your continued support!           |
+--------------------------------------------------+
```

**Visual Indicators:**
- Green "PAID" badge with checkmark
- No more reminder indicators
- Clean profile view

---

### Admin Verification Flow

**Admin Dashboard - New Card:**
```
+------------------------------------------+
|  Subscriptions to Verify           [3]   |
|  ----------------------------------------|
|  Members awaiting payment confirmation   |
|                                          |
|  [View Pending]                          |
+------------------------------------------+
```

**Admin Members Page - Pending Filter:**

| Member | Reference | Submitted | Actions |
|--------|-----------|-----------|---------|
| John Murphy | JMURPHY-26-C3D4 | 15 Jan 14:32 | [Confirm] [Reject] |
| Mary Smith | MSMITH-26-E5F6 | 15 Jan 16:45 | [Confirm] [Reject] |

**Confirm Action:**
- Sets `subscriptionStatus = 'paid'`
- Sets `subscriptionPaidDate = now`
- Clears `subscriptionPendingDate`

**Reject Action:**
- Sets status back to UNPAID
- Optional: Add note explaining why (e.g., "Payment not found")
- Member sees they need to try again

---

### Database Changes

```prisma
model User {
  // Replace subscriptionPaid boolean with status enum
  subscriptionStatus       String    @default("unpaid") // "unpaid", "pending", "paid"
  subscriptionYear         Int       @default(2026)
  subscriptionPaidDate     DateTime? // When admin confirmed payment
  subscriptionReference    String?   // Unique payment reference
  subscriptionPendingDate  DateTime? // When member clicked "I've Paid"
}
```

**Migration:** Remove `subscriptionPaid` boolean, use `subscriptionStatus` as single source of truth. Query `status === 'paid'` instead of boolean check.

---

### API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/profile/subscription` | GET | Get member's subscription status |
| `/api/profile/subscription/mark-paid` | POST | Member marks as pending |
| `/api/admin/members/[id]/subscription/verify` | POST | Admin confirms payment |
| `/api/admin/members/[id]/subscription/reject` | POST | Admin rejects (back to unpaid) |
| `/api/admin/members/pending-subscriptions` | GET | List all pending verifications |

---

### UI Components

| Component | Location | Purpose |
|-----------|----------|---------|
| `SubscriptionCard` | Profile page | Shows status, bank details, "I've Paid" button |
| `SubscriptionBadge` | Profile header | Colored badge (red/yellow/green) |
| `PendingSubscriptionsCard` | Admin dashboard | Count + link to verify |
| `SubscriptionVerifyDialog` | Admin members | Confirm/reject pending payments |

---

### Implementation Steps

1. **Database Migration**
   - Add `subscriptionStatus`, `subscriptionReference`, `subscriptionPendingDate`
   - Generate references for existing members

2. **Profile Page - Subscription Card**
   - Create `SubscriptionCard` component
   - Show appropriate state (due/pending/paid)
   - Add "I've Made Payment" button

3. **API - Member Mark Paid**
   - Create endpoint for member to mark as pending
   - Update status and timestamp

4. **Admin Dashboard - Pending Count**
   - Add card showing pending verification count
   - Link to filtered member list

5. **Admin Members - Verify/Reject**
   - Add filter for "Pending" status
   - Add confirm/reject buttons
   - Update status on action

6. **Payment Reference Generation**
   - Generate on new year reset
   - Format: `XSURNAME-YY-XXXX` (first initial + surname)

---

---

## Early Bird Pricing & Email Reminders

### Tiered Pricing Structure

Encourage early payment with graduated pricing:

| Deadline | Price | Saving |
|----------|-------|--------|
| By 1st April | £85 | £20 off |
| By 1st May | £95 | £10 off |
| After 1st June | £105 | Full price |

### Database Fields

```prisma
model SocietySettings {
  // Existing fields...

  // Tiered pricing
  earlyBirdPrice1      Decimal   @default(85)   // By April
  earlyBirdDeadline1   DateTime?               // 1st April
  earlyBirdPrice2      Decimal   @default(95)   // By May
  earlyBirdDeadline2   DateTime?               // 1st May
  standardPrice        Decimal   @default(105)  // After June
}
```

### Email Templates

#### 1. Welcome/Initial Email (January/February)

**Subject:** 2026 Membership Fees - Early Bird Prices Available

```
Hi {name},

Happy New Year from Irish Golf Society Scotland!

It's time to renew your membership for 2026. Pay early and save:

   Pay by 1st April  →  £85
   Pay by 1st May    →  £95
   After 1st June    →  £105

Please transfer funds to the Irish Golf Society bank account.
Contact the Secretary if you don't have the bank details.

Your payment reference: {XSURNAME-26-XXXX}

Please use this exact reference so we can match your payment.

Looking forward to seeing you on the course!

Irish Golf Society Scotland
```

#### 2. Reminder Email (Approaching Deadline)

**Subject:** Reminder: Pay by {deadline} to save £{amount}

```
Hi {name},

Just a friendly reminder - the early bird deadline is approaching!

Pay by {deadline} to get the discounted rate of £{price}.
After this date, the fee increases to £{next_price}.

Please transfer funds to the Irish Golf Society bank account.
Contact the Secretary if you don't have the bank details.

Your payment reference: {XSURNAME-26-XXXX}

Thanks,
Irish Golf Society Scotland
```

#### 3. Final Reminder (Unpaid After June)

**Subject:** 2026 Membership - Payment Outstanding

```
Hi {name},

Our records show your 2025 membership fee (£105) is still outstanding.

Please transfer funds to the Irish Golf Society bank account.
Contact the Secretary if you don't have the bank details.

Your payment reference: {XSURNAME-26-XXXX}

If you've already paid, please let us know and we'll update your records.

Thanks,
Irish Golf Society Scotland
```

### Admin Email Controls

**Location:** Admin Members page

**Actions:**
- "Send Welcome Email to All" - Beginning of year
- "Send Reminder to Unpaid" - Before each deadline
- "Send to Selected Members" - Individual follow-up

**Tracking:**
- `lastReminderSent` - DateTime per member
- `reminderCount` - Number of reminders sent this year
- Prevent spam: "Last sent X days ago" warning

### Dynamic Price Display

Member's subscription card shows current applicable price:

```typescript
function getCurrentPrice(settings: SocietySettings): number {
  const now = new Date()
  if (now <= settings.earlyBirdDeadline1) return settings.earlyBirdPrice1  // On or before 1 Apr
  if (now <= settings.earlyBirdDeadline2) return settings.earlyBirdPrice2  // On or before 1 May
  return settings.standardPrice  // After 1 June
}
```

### Implementation Steps

#### Phase 1: Database & Foundation
1. **Migration**: Add new fields to User model
   - `subscriptionStatus` (enum: unpaid/pending/paid)
   - `subscriptionReference` (unique payment ref)
   - `subscriptionPendingDate`
   - Remove/migrate `subscriptionPaid` boolean

2. **Generate references** for existing members (`JMURPHY-26-C3D4` format)

---

#### Phase 2: Single Member Email (Test Mode)
3. **API endpoint**: `POST /api/admin/members/[id]/send-subscription-email`
4. **Email templates**: Welcome, Reminder, Final (HTML like password reset)
5. **Admin UI**: Add email button/dropdown on member rows
6. **Test** on yourself

---

#### Phase 3: Member Dashboard
7. **Subscription card** on member profile (status, reference, "I've Paid" button)
8. **Dynamic pricing** display based on current date
9. **API**: `POST /api/profile/subscription/mark-paid` (member marks as pending)

---

#### Phase 4: Admin Verification
10. **Pending filter** on admin members page
11. **Verify/Reject buttons** for pending payments
12. **Dashboard card** showing "X payments to verify"

---

#### Phase 5: Bulk Send
13. **"Send to All Unpaid"** button
14. **Confirmation dialog** with count
15. **Tracking**: reminder count, last sent date per member

---

**Recommended starting point:** Phase 1 + 2 - gets you sending test emails quickly.

---

## Development & Testing Approach

### Phase 1: Single Member Email (Test Mode)

Build the ability to send emails one member at a time for testing.

**Admin Members Page - Add email button per member:**

```
| Name        | Email              | Subs   | Actions              |
|-------------|--------------------| -------|----------------------|
| John Murphy | john@email.com     | UNPAID | [✉️] [Edit] [Toggle] |
| Mary Smith  | mary@email.com     | PAID   | [✉️] [Edit] [Toggle] |
```

**API Endpoint:**
```
POST /api/admin/members/[id]/send-subscription-email
Body: { emailType: 'welcome' | 'reminder' | 'final' }
```

**Email Type Dropdown:**
```
[Send Email ▼]
  → Welcome (Early Bird Prices)
  → Reminder (Deadline Approaching)
  → Final Notice (Payment Outstanding)
```

**Test Flow:**
1. Find yourself in the member list
2. Click envelope icon
3. Select email type
4. Check your inbox
5. Tweak template if needed, repeat

**Implementation Steps:**
1. Create `/api/admin/members/[id]/send-subscription-email` endpoint
2. Add email button/dropdown to member rows on admin members page
3. Create HTML email templates (similar to password reset)
4. Test on yourself first

---

### Phase 2: Bulk Send (After Testing)

Once templates are tested and approved:

**UI Elements:**
- "Send to All Unpaid" button at top of members page
- Filter to show only unpaid members first
- Confirmation dialog: "Send welcome email to 23 unpaid members?"

**Safety Features:**
- Preview count before sending
- Confirmation required
- Progress indicator during send
- Summary: "23 emails sent, 2 failed"

**Bulk API Endpoint:**
```
POST /api/admin/members/send-bulk-subscription-email
Body: {
  emailType: 'welcome' | 'reminder' | 'final',
  memberIds: string[] | 'all_unpaid'
}
```

---

### Phase 3: Tracking & History

This is a friendly golf society - multiple reminders are expected and welcome!

**Database Fields (per member):**
```prisma
subscriptionEmailsSent    Int       @default(0)  // Count this year
lastSubscriptionEmail     DateTime?              // When last sent
lastSubscriptionEmailType String?                // welcome/reminder/final
```

**Admin Visibility:**
- Show "Last emailed: 3 days ago" on member row
- Show count: "Reminders sent: 3"
- Filter: "Not yet emailed this year"

**Friendly Reminders:**
- Multiple reminders are fine - it's a social club!
- No hard limits on sending
- Just show history so admin knows who's been contacted
- Typical schedule: Welcome in Jan, reminders before each deadline, follow-ups as needed

---

## Notes

- No money flows through the application - all payments via bank transfer
- Payment references must be unique and easy to type/copy
- Consider sending reminders at strategic times (start of year, before first outing)
- Could integrate with existing email system used for booking confirmations
- The "pending" state prevents members repeatedly clicking "I've Paid"
- Admin can still manually toggle paid status for edge cases
- **Bank details**: Never shown in app or emails - members contact Secretary for bank details
