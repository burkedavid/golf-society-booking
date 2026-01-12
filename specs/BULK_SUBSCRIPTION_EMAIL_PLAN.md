# Bulk Subscription Email Feature - Implementation Plan

## Overview

Add the ability for admins to send subscription reminder emails to multiple unpaid members at once, with tracking to prevent duplicate sends and a confirmation dialog showing exactly how many members will receive the email.

---

## Key Features

1. **3 Email Types**: Welcome, Reminder, Final Notice (existing templates)
2. **Only Unpaid Members**: Emails only go to members with `subscriptionPaid: false`
3. **Tracking**: Database records which emails were sent to prevent duplicates
4. **Confirmation Dialog**: Shows recipient count before sending
5. **UI Location**: Button on `/admin/members` page alongside existing subscription buttons

---

## Database Changes

### New Model: `SubscriptionEmailLog`

**File**: `prisma/schema.prisma`

```prisma
model SubscriptionEmailLog {
  id               String   @id @default(cuid())
  userId           String
  emailType        String   // "welcome" | "reminder" | "final"
  subscriptionYear Int      // Year this email pertains to (e.g., 2026)
  sentAt           DateTime @default(now())
  sentByAdminId    String?  // Admin who triggered the send
  batchId          String?  // Groups emails sent together

  user             User     @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId])
  @@index([userId, emailType, subscriptionYear])
  @@index([batchId])
  @@map("subscription_email_logs")
}
```

Add relation to User model:
```prisma
subscriptionEmailLogs SubscriptionEmailLog[]
```

---

## Files to Create/Modify

| File | Action | Purpose |
|------|--------|---------|
| `prisma/schema.prisma` | Modify | Add SubscriptionEmailLog model |
| `prisma/migrations/[timestamp]_add_subscription_email_tracking/` | Create | Migration |
| `app/api/admin/members/send-bulk-subscription-email/route.ts` | Create | GET preview + POST send |
| `components/bulk-subscription-email-button.tsx` | Create | UI with confirmation dialog |
| `app/admin/members/page.tsx` | Modify | Add button + unpaid count |
| `lib/subscription-emails.ts` | Create | Shared email templates |

---

## API Endpoint

**Path**: `/api/admin/members/send-bulk-subscription-email`

### GET - Preview
Query: `?emailType=welcome&skipAlreadySent=true`

Returns count of recipients and warnings:
```json
{
  "currentYear": 2026,
  "emailType": "welcome",
  "totalUnpaid": 45,
  "alreadySentCount": 12,
  "willReceiveCount": 33,
  "skipAlreadySent": true
}
```

### POST - Send Emails
Body: `{ emailType: "welcome" | "reminder" | "final", skipAlreadySent: boolean }`

Returns:
```json
{
  "success": true,
  "batchId": "abc123",
  "results": { "sent": 33, "failed": 0, "skipped": 12 }
}
```

---

## UI Component: `BulkSubscriptionEmailButton`

**Confirmation Dialog shows:**
- Email type selector (Welcome/Reminder/Final) with descriptions
- Checkbox: "Skip members who already received this email"
- Preview section:
  - Total unpaid members count
  - Amber warning if some already received this email type
  - Bold final count: "Will receive email: **33**"
- Send button: "Send to 33 Members"
- Success state with result counts

**Button styling**: Blue gradient matching existing subscription buttons

---

## User Flow

1. Admin clicks "Send Bulk Email" on members page
2. Dialog opens with email type dropdown (Welcome selected by default)
3. System fetches preview via GET request
4. Dialog displays:
   - "Total unpaid members: 45"
   - "Already received this email: 12" (amber warning box)
   - "Will receive email: **33**" (bold, highlighted)
5. Admin clicks "Send to 33 Members"
6. Loading spinner while sending
7. Success message: "Sent 33 emails, 0 failed"
8. Dialog auto-closes, page refreshes

---

## Safety Features

- **Preview before send**: Always shows exact recipient count
- **Duplicate prevention**: Tracks sent emails per member/type/year
- **Skip option**: Checkbox to include or exclude members who already received email
- **Rate limiting**: 100ms delay between sends to respect Resend limits
- **Batch tracking**: Groups emails for debugging/auditing
- **Year-aware**: Tracking resets each subscription year

---

## Integration Point

**File**: `app/admin/members/page.tsx`

Add button in header (after SubscriptionResetButton):
```tsx
<BulkSubscriptionEmailButton unpaidCount={unpaidCount} />
```

Query for unpaid count:
```typescript
const unpaidCount = await prisma.user.count({
  where: { role: 'member', subscriptionPaid: false }
})
```

---

## Verification Steps

1. **Database migration**
   ```bash
   npx prisma migrate dev --name add_subscription_email_tracking
   ```

2. **Test preview**
   - Open "Send Bulk Email" dialog
   - Verify counts match actual unpaid members
   - Toggle skip checkbox, verify counts update

3. **Test send (use 1-2 test members first)**
   - Send "Welcome" email
   - Check emails received in inbox
   - Check `subscription_email_logs` table has entries

4. **Test duplicate prevention**
   - Open dialog again for "Welcome"
   - Should show "Already received: X" warning
   - Toggle skip checkbox to see different counts

5. **Test paid member exclusion**
   - Mark a member as paid
   - Verify they're not in any email recipient count
