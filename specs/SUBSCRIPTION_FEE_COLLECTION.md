# Subscription Fee Collection Enhancement

## Overview

Streamline the collection of yearly membership fees via bank transfer by adding payment references, member visibility, and admin tools.

---

## Current System

### Database Fields (User model)
- `subscriptionPaid` - Boolean (paid/unpaid)
- `subscriptionYear` - Integer (e.g., 2025)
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

**Format:** `SURNAME-SUBS-YEAR-XXXX`

**Examples:**
- `OSULLIVAN-SUBS-2025-A7B2`
- `MURPHY-SUBS-2025-C3D4`
- `SMITH-SUBS-2025-E5F6`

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
|  2025 Membership          PAID   |
|  -------------------------------- |
|  Paid on: 15 Jan 2025            |
|  Thank you for your support!     |
+----------------------------------+
```

**When Unpaid:**
```
+----------------------------------+
|  2025 Membership        UNPAID   |
|  -------------------------------- |
|  Amount Due: £50                 |
|                                  |
|  Bank Transfer Details:          |
|  Account: Irish Golf Society     |
|  Sort Code: 12-34-56             |
|  Account No: 12345678            |
|                                  |
|  Reference: MURPHY-SUBS-2025-C3D4|
|  [Copy Reference]                |
|                                  |
|  Please use the exact reference  |
|  so we can match your payment.   |
+----------------------------------+
```

**Features:**
- Clear paid/unpaid status with colored badge
- Bank details with copy-to-clipboard for reference
- Consistent UX with outing booking payments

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
- `subscriptionFee` - Amount (e.g., £50)
- `bankAccountName` - e.g., "Irish Golf Society Scotland"
- `bankSortCode` - e.g., "12-34-56"
- `bankAccountNumber` - e.g., "12345678"
- `subscriptionReminderText` - Custom message for reminders

**Benefits:**
- Centralized configuration
- Easy to update bank details
- No hardcoding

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
  subscriptionFee       Decimal @default(50)
  bankAccountName       String?
  bankSortCode          String?
  bankAccountNumber     String?
  subscriptionReminder  String? // Custom reminder text
}
```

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
|  2025 Membership                                 |
|  ------------------------------------------------|
|  Status: [SUBS DUE] (red badge)                  |
|                                                  |
|  Amount: £50                                     |
|                                                  |
|  Pay by Bank Transfer:                           |
|  ┌────────────────────────────────────────────┐  |
|  │  Account: Irish Golf Society Scotland      │  |
|  │  Sort Code: 12-34-56                       │  |
|  │  Account No: 12345678                      │  |
|  │                                            │  |
|  │  Reference: MURPHY-SUBS-2025-C3D4          │  |
|  │  [Copy Reference]                          │  |
|  └────────────────────────────────────────────┘  |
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
   |  reference MURPHY-SUBS-2025-C3D4?        |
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
|  2025 Membership                                 |
|  ------------------------------------------------|
|  Status: [PENDING] (yellow/amber badge)          |
|                                                  |
|  Your payment is being verified.                 |
|  Submitted: 15 Jan 2025 at 14:32                 |
|                                                  |
|  Reference used: MURPHY-SUBS-2025-C3D4           |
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
|  2025 Membership                                 |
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
| John Murphy | MURPHY-SUBS-2025-C3D4 | 15 Jan 14:32 | [Confirm] [Reject] |
| Mary Smith | SMITH-SUBS-2025-E5F6 | 15 Jan 16:45 | [Confirm] [Reject] |

**Confirm Action:**
- Sets `subscriptionPaid = true`
- Sets `subscriptionPaidDate = now`
- Clears pending status

**Reject Action:**
- Sets status back to UNPAID
- Optional: Add note explaining why (e.g., "Payment not found")
- Member sees they need to try again

---

### Database Changes

```prisma
model User {
  // Existing fields
  subscriptionPaid         Boolean   @default(false)
  subscriptionYear         Int       @default(2025)
  subscriptionPaidDate     DateTime?

  // New fields
  subscriptionStatus       String    @default("unpaid") // "unpaid", "pending", "paid"
  subscriptionReference    String?   // Unique payment reference
  subscriptionPendingDate  DateTime? // When member clicked "I've Paid"
}
```

**Note:** We keep `subscriptionPaid` for backwards compatibility and quick queries, but `subscriptionStatus` drives the UI.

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
   - Format: `SURNAME-SUBS-YEAR-XXXX`

---

## Notes

- No money flows through the application - all payments via bank transfer
- Payment references must be unique and easy to type/copy
- Consider sending reminders at strategic times (start of year, before first outing)
- Could integrate with existing email system used for booking confirmations
- The "pending" state prevents members repeatedly clicking "I've Paid"
- Admin can still manually toggle paid status for edge cases
