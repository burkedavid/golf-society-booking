# Multi-Tenancy Specification

## Overview

This document outlines the changes required to transform the Irish Golf Society Scotland booking application from a single-tenant system to a multi-tenant SaaS platform serving multiple golf societies.

---

## Current State Analysis

### Single-Tenant Architecture Issues

| Area | Current State | Multi-Tenancy Issue |
|------|--------------|---------------------|
| **Database** | All data in single tables, no tenant isolation | Society A can see Society B's data |
| **Authentication** | User identified by email only | Same email can't exist in multiple societies |
| **Branding** | Hardcoded "Irish Golf Society Scotland" in 50+ locations | All societies see same branding |
| **Member Numbers** | Hardcoded "IGS" prefix (e.g., IGS001) | All societies share same numbering |
| **Assets** | Single logo, manifest, icons | All societies see IGSS branding |
| **Bank Details** | Hardcoded account in `bank-transfer-modal.tsx` | All payments go to IGSS |
| **API Routes** | No tenant filtering on queries | Data leakage between tenants |
| **Sessions** | No tenant context in JWT | Can't identify which society user belongs to |

### Files with Hardcoded Branding

```
app/admin/dashboard/page.tsx          - "Irish Golf Society Scotland" header
app/dashboard/page.tsx                - Member dashboard branding
components/bank-transfer-modal.tsx    - Bank account details
components/add-member-modal.tsx       - "Irish Golf Society Scotland" text
components/excel-generator.tsx        - Excel export branding
public/manifest.json                  - PWA name & description
public/site.webmanifest              - PWA metadata
app/api/admin/members/route.ts       - "IGS" member number prefix
prisma/seed.cjs                      - "IGS" prefix in seeds
app/admin/help/page.tsx              - Help page references & email addresses
```

### Files with Hardcoded Email Addresses (Added 2026-03)

The email system hardcodes `notifications@irishgolfsocietyscotland.com` as the "from" address across **14+ API routes**:

```
lib/subscription-emails.ts           - "from" address in all 3 subscription email types
lib/event-announcement-email.ts      - "from" address in event announcements
lib/booking-reminder-email.ts        - "from" address in booking reminders
lib/competition-announcement-email.ts - "from" address in competition emails
lib/new-member-email.ts              - "from" address in welcome emails
app/api/admin/outings/[id]/announce/ - Event announcement sends
app/api/admin/outings/[id]/remind/   - Booking reminder sends
app/api/admin/competitions/[id]/announce/ - Competition announcement sends
app/api/admin/members/[id]/send-subscription-email/ - Individual subscription emails
app/api/admin/members/send-bulk-subscription-email/  - Bulk subscription emails
app/api/admin/bookings/[id]/send-reminder/ - Booking reminder emails
app/api/auth/forgot-password/        - Password reset emails
app/api/auth/register/               - Registration welcome emails
app/api/matchplay/[id]/matches/[matchId]/ - Match result notification emails
```

All 5 email templates also hardcode "Irish Golf Society Scotland" in headers and footers.

---

## Recommended Approach: Row-Level Security

### Why Row-Level Security?

| Approach | Isolation | Cost | Complexity | Recommendation |
|----------|-----------|------|------------|----------------|
| **Database per Tenant** | Complete | High (separate DBs) | High (multiple connections) | Overkill for this use case |
| **Schema per Tenant** | Strong | Medium | High (complex migrations) | Good for regulated industries |
| **Row-Level Security** | Good | Low (single DB) | Medium | **Recommended** |

Row-level security provides sufficient isolation for golf societies while keeping infrastructure simple and cost-effective.

---

## Security Model

### Multi-Tenant Security Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        AUTHENTICATION                            │
├─────────────────────────────────────────────────────────────────┤
│  1. User logs in with email + password                          │
│  2. System identifies user's society (tenantId)                 │
│  3. JWT token includes: userId, role, tenantId                  │
│  4. All API requests filtered by tenantId                       │
└─────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│                         AUTHORIZATION                            │
├─────────────────────────────────────────────────────────────────┤
│  ROLE           │ SCOPE                                          │
│  ─────────────────────────────────────────────────────────────  │
│  super_admin    │ Platform-wide: manage all societies            │
│  society_admin  │ Society-scoped: manage own society only        │
│  member         │ Society-scoped: own data + society events      │
└─────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│                       DATA ISOLATION                             │
├─────────────────────────────────────────────────────────────────┤
│  Every query MUST include: WHERE societyId = session.societyId  │
│  Cross-tenant access = SECURITY VULNERABILITY                   │
│  Prisma middleware enforces tenant filtering automatically      │
└─────────────────────────────────────────────────────────────────┘
```

### Role Hierarchy

```
super_admin (Platform Level)
├── Can access ALL societies
├── Can create/delete societies
├── Can impersonate society admins
└── Billing & subscription management

society_admin (Tenant Level)
├── Can manage OWN society only
├── Member CRUD
├── Outing/Competition management
├── Scores & leaderboards
└── Society settings & branding

member (User Level)
├── Can access OWN society only
├── View/book outings
├── Enter own scores
├── Update profile
└── View member directory
```

---

## Database Schema Changes

### New Society (Tenant) Model

```prisma
model Society {
  id                  String    @id @default(cuid())

  // Basic Info
  name                String    // "Irish Golf Society Scotland"
  slug                String    @unique // "igss" - used in URLs

  // Branding
  logoUrl             String?   // Society logo
  primaryColor        String    @default("#059669") // Theme color
  memberNumberPrefix  String    @default("MEM") // e.g., "IGS", "EGS"

  // Email Configuration (NEW - required for multi-tenant emails)
  fromEmail           String?   // "notifications@irishgolfsocietyscotland.com"
  fromName            String?   // Display name for email sender
  replyToEmail        String?   // Reply-to address for member queries
  helpEmail           String?   // Contact email shown on help pages

  // Bank Details (for payment references)
  bankAccountName     String?
  bankSortCode        String?
  bankAccountNumber   String?

  // Subscription Settings (society-level, not SaaS billing)
  subscriptionYear    Int       @default(2026)
  subscriptionAmount  Decimal?  // Annual fee amount
  subscriptionDeadline DateTime? // Payment deadline

  // Contact
  contactEmail        String?
  contactPhone        String?
  website             String?

  // SaaS Billing (platform-level)
  platformTier        String    @default("free") // free | basic | premium
  platformStatus      String    @default("active")
  platformExpiry      DateTime?

  // Turnstile/CAPTCHA (if per-society keys needed)
  turnstileSiteKey    String?
  turnstileSecretKey  String?

  // Metadata
  createdAt           DateTime  @default(now())
  updatedAt           DateTime  @updatedAt

  // Relations (all tenant-scoped data)
  users               User[]
  outings             Outing[]
  bookings            Booking[]
  competitions        Competition[]
  competitionEntries  CompetitionEntry[]
  matches             Match[]
  courses             Course[]
  tees                Tee[]
  courseSetups         CourseSetup[]
  scores              Score[]
  holeScores          HoleScore[]
  handicapCuts        HandicapCut[]
  menus               Menu[]
  systemSettings      SystemSettings?
  commonStarters      CommonStarter[]
  commonMainCourses   CommonMainCourse[]
  commonDesserts      CommonDessert[]
  loginEvents         LoginEvent[]
  subscriptionEmailLogs    SubscriptionEmailLog[]
  eventAnnouncementLogs    EventAnnouncementLog[]
  bookingReminderLogs      BookingReminderLog[]
  competitionAnnouncementLogs CompetitionAnnouncementLog[]
  passwordResetTokens PasswordResetToken[]

  @@map("societies")
}
```

### Updated User Model

```prisma
model User {
  id              String    @id @default(cuid())

  // CRITICAL: Tenant Reference
  societyId       String
  society         Society   @relation(fields: [societyId], references: [id])

  email           String    // No longer globally unique!
  passwordHash    String
  name            String
  // ... existing fields ...

  // Role now includes super_admin
  role            String    @default("member") // 'super_admin' | 'society_admin' | 'member'

  @@unique([societyId, email])  // Email unique within society only
  @@unique([societyId, memberNumber])  // Member number unique within society
  @@index([societyId])
  @@map("users")
}
```

### Add societyId to ALL Tenant-Scoped Models

Every existing model needs a `societyId` foreign key. The current codebase has **23 models** (not the original 15 estimated):

```prisma
model Outing {
  societyId    String
  society      Society @relation(fields: [societyId], references: [id])
  // ... existing fields ...
  @@index([societyId])
}

model Competition {
  societyId    String
  society      Society @relation(fields: [societyId], references: [id])
  // ... existing fields ...
  @@index([societyId])
}

model Course {
  societyId    String
  society      Society @relation(fields: [societyId], references: [id])
  // ... existing fields ...
  @@index([societyId])
}

// Apply to ALL 23 models:
//
// Core:         User, Outing, Booking, Menu, PasswordResetToken
// Meals:        CommonStarter, CommonMainCourse, CommonDessert
// Scoring:      Score, HoleScore, HandicapCut
// Courses:      Course, Tee, CourseSetup
// Matchplay:    Competition, CompetitionEntry, Match
// Email Logs:   SubscriptionEmailLog, EventAnnouncementLog,
//               BookingReminderLog, CompetitionAnnouncementLog
// System:       SystemSettings, LoginEvent
```

---

## Authentication Changes

### Updated Session Type

```typescript
// types/next-auth.d.ts
declare module "next-auth" {
  interface Session {
    user: {
      id: string
      email: string
      name: string
      role: "super_admin" | "society_admin" | "member"
      societyId: string
      societySlug: string
      societyName: string
      memberNumber: string
      handicap: number
      // ... other fields
    }
  }
}
```

### Updated Auth Options

```typescript
// lib/auth.ts
async authorize(credentials) {
  // Find user with society info
  const user = await prisma.user.findFirst({
    where: {
      email: credentials.email,
      society: { slug: credentials.societySlug } // NEW: Society context
    },
    include: { society: true }
  })

  // Return user with society context
  return {
    id: user.id,
    email: user.email,
    role: user.role,
    societyId: user.societyId,
    societySlug: user.society.slug,
    societyName: user.society.name,
    // ...
  }
}
```

---

## API Changes

### Prisma Middleware for Tenant Isolation

```typescript
// lib/prisma-middleware.ts
import { Prisma } from '@prisma/client'

// List of models that require tenant filtering
const TENANT_SCOPED_MODELS = [
  'User', 'Outing', 'Booking', 'Competition', 'Match',
  'CompetitionEntry', 'Score', 'HoleScore', 'Course', 'Tee',
  'CourseSetup', 'Menu', 'CommonStarter', 'CommonMainCourse',
  'CommonDessert', 'SystemSettings', 'PasswordResetToken'
]

prisma.$use(async (params, next) => {
  const societyId = getCurrentSocietyId() // From async context

  if (TENANT_SCOPED_MODELS.includes(params.model)) {
    // Inject societyId into all queries
    if (params.action === 'findMany' || params.action === 'findFirst') {
      params.args.where = { ...params.args.where, societyId }
    }

    if (params.action === 'create') {
      params.args.data = { ...params.args.data, societyId }
    }

    if (params.action === 'update' || params.action === 'delete') {
      params.args.where = { ...params.args.where, societyId }
    }
  }

  return next(params)
})
```

### Example API Route Update

```typescript
// BEFORE: No tenant filtering
const outings = await prisma.outing.findMany({
  orderBy: { date: 'asc' }
})

// AFTER: Automatic filtering via middleware
// OR explicit filtering:
const outings = await prisma.outing.findMany({
  where: { societyId: session.user.societyId },
  orderBy: { date: 'asc' }
})
```

---

## URL Structure Options

### Option A: Subdomain-Based (Recommended)

```
igss.golfsociety.app        → Irish Golf Society Scotland
egs.golfsociety.app         → Edinburgh Golf Society
ags.golfsociety.app         → Aberdeen Golf Society
app.golfsociety.app/admin   → Super Admin Portal
```

**Pros**: Clean URLs, clear tenant separation
**Cons**: Requires wildcard DNS, more complex hosting

### Option B: Path-Based

```
golfsociety.app/igss           → Irish Golf Society Scotland
golfsociety.app/egs            → Edinburgh Golf Society
golfsociety.app/admin          → Super Admin Portal
```

**Pros**: Simple hosting, single domain
**Cons**: Less clean URLs, potential route conflicts

### Option C: Custom Domains

```
irishgolfsociety.com           → Irish Golf Society Scotland
edinburghgolf.com              → Edinburgh Golf Society
```

**Pros**: Full white-label, professional
**Cons**: Complex DNS management, SSL per domain

---

## Branding System

### Dynamic Branding Config

```typescript
// lib/branding.ts
interface SocietyBranding {
  name: string
  shortName: string
  logoUrl: string
  primaryColor: string
  secondaryColor: string
  memberNumberPrefix: string
  bankDetails: {
    accountName: string
    sortCode: string
    accountNumber: string
  }
}

// Usage in components
const branding = useSocietyBranding()
<h1>{branding.name}</h1>
<Image src={branding.logoUrl} />
```

### Dynamic Manifest Generation

```typescript
// app/manifest.ts
export async function generateManifest(societySlug: string) {
  const society = await getSocietyBySlug(societySlug)

  return {
    name: society.name,
    short_name: society.shortName,
    theme_color: society.primaryColor,
    icons: [
      { src: society.logoUrl, sizes: "192x192" }
    ]
  }
}
```

---

## Implementation Phases

### Phase 1: Database Foundation (Week 1-2)
- [ ] Create Society model
- [ ] Add societyId to all 23 existing models
- [ ] Create migration with default society for existing data
- [ ] Update unique constraints (email per society, member number per society)
- [ ] Add database indexes for societyId columns
- [ ] Update all 4 email log models with societyId
- [ ] Update LoginEvent model with societyId

### Phase 2: Authentication & Authorization (Week 2-3)
- [ ] Update NextAuth to include societyId in session
- [ ] Create Prisma middleware for automatic tenant filtering
- [ ] Add super_admin role
- [ ] Update all 66 API routes to respect tenant context
- [ ] Add tenant verification middleware
- [ ] Update Turnstile/CAPTCHA integration for per-society keys (or shared)
- [ ] Update login tracking to scope LoginEvents by society

### Phase 3: Email System Refactor (Week 3-4)
- [ ] Create email configuration per society (fromEmail, fromName, replyTo)
- [ ] Refactor all 5 email templates to accept society branding
- [ ] Replace 14+ hardcoded `notifications@irishgolfsocietyscotland.com` references
- [ ] Replace "Irish Golf Society Scotland" in all email headers/footers
- [ ] Update subscription email system with per-society bank details & amounts
- [ ] Update event announcement emails with society branding
- [ ] Update competition announcement emails with society branding
- [ ] Update booking reminder emails with society branding
- [ ] Update new member welcome email with society branding
- [ ] Update password reset emails with society branding

### Phase 4: Dynamic Branding (Week 4-5)
- [ ] Create branding configuration system
- [ ] Replace all hardcoded "Irish Golf Society Scotland" in UI components (18+ locations)
- [ ] Replace hardcoded "IGS" member number prefix
- [ ] Dynamic logo/icon serving
- [ ] Dynamic manifest.json generation
- [ ] Dynamic bank details per society (bank-transfer-modal + subscription emails)
- [ ] Update subscription reference format to include society context
- [ ] Update payment reference format to include society context
- [ ] Update Excel export branding
- [ ] Update help page with society-specific contact info

### Phase 5: URL Structure (Week 5-6)
- [ ] Implement chosen URL strategy (subdomain/path/custom domain)
- [ ] Society detection middleware
- [ ] Login page with society selection (if needed)
- [ ] Redirect logic for wrong society access

### Phase 6: Super Admin Portal (Week 6-7)
- [ ] Society management dashboard
- [ ] Create/edit/delete societies
- [ ] View all societies' usage stats
- [ ] Cross-society login activity view
- [ ] Cross-society email send stats
- [ ] Impersonation feature (login as society admin)
- [ ] Billing/subscription management (if SaaS)

### Phase 7: Testing & Security Audit (Week 7-8)
- [ ] Penetration testing for tenant isolation
- [ ] Cross-tenant access attempt testing on all 66 API routes
- [ ] Email isolation testing (society A can't email society B members)
- [ ] Login event isolation testing
- [ ] Announcement system isolation testing
- [ ] Data migration testing
- [ ] Performance testing with multiple tenants
- [ ] Security audit of all API endpoints

---

## Migration Strategy

### Existing Data Migration

```sql
-- 1. Create societies table
CREATE TABLE societies (...);

-- 2. Insert default society for existing data
INSERT INTO societies (id, name, slug, memberNumberPrefix)
VALUES ('igss-default', 'Irish Golf Society Scotland', 'igss', 'IGS');

-- 3. Add societyId column to ALL 23 tables
ALTER TABLE users ADD COLUMN societyId VARCHAR(255);
ALTER TABLE outings ADD COLUMN societyId VARCHAR(255);
ALTER TABLE bookings ADD COLUMN societyId VARCHAR(255);
ALTER TABLE menus ADD COLUMN societyId VARCHAR(255);
ALTER TABLE scores ADD COLUMN societyId VARCHAR(255);
ALTER TABLE hole_scores ADD COLUMN societyId VARCHAR(255);
ALTER TABLE courses ADD COLUMN societyId VARCHAR(255);
ALTER TABLE tees ADD COLUMN societyId VARCHAR(255);
ALTER TABLE course_setups ADD COLUMN societyId VARCHAR(255);
ALTER TABLE handicap_cuts ADD COLUMN societyId VARCHAR(255);
ALTER TABLE competitions ADD COLUMN societyId VARCHAR(255);
ALTER TABLE competition_entries ADD COLUMN societyId VARCHAR(255);
ALTER TABLE matches ADD COLUMN societyId VARCHAR(255);
ALTER TABLE common_starters ADD COLUMN societyId VARCHAR(255);
ALTER TABLE common_main_courses ADD COLUMN societyId VARCHAR(255);
ALTER TABLE common_desserts ADD COLUMN societyId VARCHAR(255);
ALTER TABLE system_settings ADD COLUMN societyId VARCHAR(255);
ALTER TABLE password_reset_tokens ADD COLUMN societyId VARCHAR(255);
ALTER TABLE login_events ADD COLUMN societyId VARCHAR(255);
ALTER TABLE subscription_email_logs ADD COLUMN societyId VARCHAR(255);
ALTER TABLE event_announcement_logs ADD COLUMN societyId VARCHAR(255);
ALTER TABLE booking_reminder_logs ADD COLUMN societyId VARCHAR(255);
ALTER TABLE competition_announcement_logs ADD COLUMN societyId VARCHAR(255);

-- 4. Backfill ALL existing data with default society
UPDATE users SET societyId = 'igss-default';
UPDATE outings SET societyId = 'igss-default';
UPDATE bookings SET societyId = 'igss-default';
UPDATE menus SET societyId = 'igss-default';
UPDATE scores SET societyId = 'igss-default';
UPDATE hole_scores SET societyId = 'igss-default';
UPDATE courses SET societyId = 'igss-default';
UPDATE tees SET societyId = 'igss-default';
UPDATE course_setups SET societyId = 'igss-default';
UPDATE handicap_cuts SET societyId = 'igss-default';
UPDATE competitions SET societyId = 'igss-default';
UPDATE competition_entries SET societyId = 'igss-default';
UPDATE matches SET societyId = 'igss-default';
UPDATE common_starters SET societyId = 'igss-default';
UPDATE common_main_courses SET societyId = 'igss-default';
UPDATE common_desserts SET societyId = 'igss-default';
UPDATE system_settings SET societyId = 'igss-default';
UPDATE password_reset_tokens SET societyId = 'igss-default';
UPDATE login_events SET societyId = 'igss-default';
UPDATE subscription_email_logs SET societyId = 'igss-default';
UPDATE event_announcement_logs SET societyId = 'igss-default';
UPDATE booking_reminder_logs SET societyId = 'igss-default';
UPDATE competition_announcement_logs SET societyId = 'igss-default';

-- 5. Make societyId NOT NULL and add foreign keys
ALTER TABLE users ALTER COLUMN societyId SET NOT NULL;
ALTER TABLE users ADD CONSTRAINT fk_users_society
  FOREIGN KEY (societyId) REFERENCES societies(id);
```

---

## Security Checklist

### Critical Security Requirements

- [ ] **All 66 API routes** must validate societyId matches session
- [ ] **No raw SQL** without tenant filtering
- [ ] **Prisma middleware** enforces tenant isolation on all queries
- [ ] **Session validation** includes tenant check
- [ ] **File uploads** stored with tenant prefix (e.g., `societies/igss/profiles/...`)
- [ ] **Profile photos** scoped by society (currently `/api/profile/photo`)
- [ ] **Email sends** isolated - society A admin cannot email society B members
- [ ] **Announcement logs** scoped - prevents cross-society duplicate tracking confusion
- [ ] **Login events** scoped - society admins only see their own login activity
- [ ] **Member directory** isolated - `/api/members/directory` must filter by society
- [ ] **Audit logging** for cross-tenant access attempts
- [ ] **Rate limiting** per tenant to prevent resource abuse
- [ ] **Input validation** on societySlug/societyId parameters
- [ ] **Debug page** restricted to super_admin role only

### Security Testing

```typescript
// Example security test
describe('Tenant Isolation', () => {
  it('should NOT allow Society A admin to see Society B members', async () => {
    const societyAAdmin = await loginAs('admin@societya.com')
    const response = await fetch('/api/admin/members', {
      headers: { 'Authorization': `Bearer ${societyAAdmin.token}` }
    })

    const members = await response.json()

    // All returned members should belong to Society A
    members.forEach(member => {
      expect(member.societyId).toBe(societyAAdmin.societyId)
    })
  })
})
```

---

## Cost Considerations

### Infrastructure Costs (Estimate)

| Component | Single Tenant | Multi-Tenant (10 societies) |
|-----------|--------------|----------------------------|
| Database | $15/mo (Neon) | $25/mo (larger DB) |
| Hosting | $0 (Vercel free) | $20/mo (Pro for bandwidth) |
| Blob Storage | $5/mo | $10/mo |
| **Total** | ~$20/mo | ~$55/mo |

### Revenue Model Options

| Tier | Price | Features |
|------|-------|----------|
| Free | $0/mo | Up to 20 members, basic features |
| Basic | $19/mo | Up to 100 members, full features |
| Premium | $49/mo | Unlimited members, custom domain, priority support |

---

## Questions to Decide

1. **URL Strategy**: Subdomain, path-based, or custom domains?
2. **Login Flow**: Single login page with society selector, or society-specific login pages?
3. **Super Admin**: Needed immediately, or can be added later?
4. **SaaS Billing**: Self-service signup, or admin-provisioned only?
5. **Data Migration**: Keep existing IGSS as default, or fresh start?
6. **Custom Domains**: Support from day one, or future feature?

---

## Current Codebase Stats (Updated 2026-03)

| Category | Count | Notes |
|----------|-------|-------|
| **Prisma Models** | 23 | Up from ~15 when spec was first written |
| **API Routes** | 66 | All need tenant filtering |
| **Page Routes** | 28 | All need society context |
| **Database Migrations** | 27 | All need societyId backfill |
| **Email Templates** | 5 (+sub-types) | All hardcode IGSS branding |
| **Hardcoded Org Refs** | 30+ locations | Emails, UI, seeds, exports |
| **Hardcoded Email Addresses** | 14+ routes | `notifications@irishgolfsocietyscotland.com` |
| **Email Tracking Models** | 4 | All need societyId |

### Features Added Since Original Spec

These were not accounted for in the original multi-tenancy spec:

1. **Email System** (5 templates, 14+ send routes) - Biggest gap. All emails hardcode society name and from address. Each society needs its own email configuration.
2. **Subscription System** - Payment tracking, references (`SUB26-BURKE-001`), bulk email sends. References need society prefix.
3. **Announcement System** - Event + competition announcements with duplicate-prevention logs. Need society scoping.
4. **Booking Reminders** - Admin-triggered email reminders with tracking logs.
5. **Course Library** - Courses, tees, course setups. Could be shared across societies or society-scoped.
6. **Handicap Cuts** - Per-member handicap adjustments with 1-year expiry.
7. **Scorecard Entry** - Members can enter their own hole-by-hole scores.
8. **Login Tracking** - Device, browser, OS, PWA detection. Needs society scoping.
9. **Turnstile/CAPTCHA** - Cloudflare integration on login. May need per-society keys or shared.
10. **Profile Photos** - Upload endpoint. Storage needs society prefix.
11. **Member Directory** - Cross-society access must be prevented.
12. **Debug Page** - Should be restricted to super_admin only.

### Decision: Shared vs Society-Scoped Resources

Some resources could be shared across societies (reducing duplication) or scoped per society (full isolation):

| Resource | Shared? | Society-Scoped? | Recommendation |
|----------|---------|-----------------|----------------|
| Courses/Tees | Possible | Possible | **Shared** - golf courses are public knowledge |
| Common Menu Options | Possible | Possible | **Society-scoped** - different catering |
| Email Templates | Shared layout | Society branding | **Shared layout, society branding** |
| Turnstile Keys | Shared | Per-society | **Shared** - one Cloudflare account |
| Resend API Key | Shared | Per-society | **Shared** - one email provider account |

---

## Summary

Converting to multi-tenancy is a **significant undertaking** requiring:

1. **Database restructuring** - Add societyId to all 23 models
2. **Authentication overhaul** - Society context in all sessions
3. **API rewrite** - Tenant filtering on all 66 endpoints
4. **Email system refactor** - Per-society branding across 5 templates and 14+ send routes
5. **Branding system** - Replace 30+ hardcoded references
6. **Security audit** - Ensure complete data isolation

**Estimated Effort**: 7-8 weeks for a single developer (increased from original 6-8 due to email system complexity)

**Risk Level**: Medium-High (data isolation is critical, email isolation adds complexity)

**Biggest Gap**: The email system is the largest area not covered in the original spec. Every email template, every send route, and every tracking model needs society-aware branding and isolation.

**Recommendation**: Start with Phase 1 (database) and Phase 2 (auth) to establish the foundation, then tackle Phase 3 (email refactor) early since it touches the most files.
