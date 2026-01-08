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
```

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

  // Bank Details (for payment references)
  bankAccountName     String?
  bankSortCode        String?
  bankAccountNumber   String?

  // Contact
  contactEmail        String?
  contactPhone        String?
  website             String?

  // Subscription (for SaaS billing)
  subscriptionTier    String    @default("free") // free | basic | premium
  subscriptionStatus  String    @default("active")
  subscriptionExpiry  DateTime?

  // Metadata
  createdAt           DateTime  @default(now())
  updatedAt           DateTime  @updatedAt

  // Relations (all tenant-scoped data)
  users               User[]
  outings             Outing[]
  competitions        Competition[]
  courses             Course[]
  systemSettings      SystemSettings?
  commonStarters      CommonStarter[]
  commonMainCourses   CommonMainCourse[]
  commonDesserts      CommonDessert[]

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

Every existing model needs a `societyId` foreign key:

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

// Apply to: Booking, Menu, Score, HoleScore, Match, CompetitionEntry,
// Tee, CourseSetup, CommonStarter, CommonMainCourse, CommonDessert,
// PasswordResetToken, SystemSettings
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
- [ ] Add societyId to all existing models
- [ ] Create migration with default society for existing data
- [ ] Update unique constraints (email per society, member number per society)
- [ ] Add database indexes for societyId columns

### Phase 2: Authentication & Authorization (Week 2-3)
- [ ] Update NextAuth to include societyId in session
- [ ] Create Prisma middleware for automatic tenant filtering
- [ ] Add super_admin role
- [ ] Update all API routes to respect tenant context
- [ ] Add tenant verification middleware

### Phase 3: Dynamic Branding (Week 3-4)
- [ ] Create branding configuration system
- [ ] Replace all hardcoded "Irish Golf Society Scotland" references
- [ ] Replace hardcoded "IGS" member number prefix
- [ ] Dynamic logo/icon serving
- [ ] Dynamic manifest.json generation
- [ ] Dynamic bank details per society

### Phase 4: URL Structure (Week 4-5)
- [ ] Implement chosen URL strategy (subdomain/path/custom domain)
- [ ] Society detection middleware
- [ ] Login page with society selection (if needed)
- [ ] Redirect logic for wrong society access

### Phase 5: Super Admin Portal (Week 5-6)
- [ ] Society management dashboard
- [ ] Create/edit/delete societies
- [ ] View all societies' usage stats
- [ ] Impersonation feature (login as society admin)
- [ ] Billing/subscription management (if SaaS)

### Phase 6: Testing & Security Audit (Week 6-7)
- [ ] Penetration testing for tenant isolation
- [ ] Cross-tenant access attempt testing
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

-- 3. Add societyId column to all tables
ALTER TABLE users ADD COLUMN societyId VARCHAR(255);
ALTER TABLE outings ADD COLUMN societyId VARCHAR(255);
-- ... repeat for all tenant-scoped tables

-- 4. Backfill existing data with default society
UPDATE users SET societyId = 'igss-default';
UPDATE outings SET societyId = 'igss-default';
-- ... repeat for all tables

-- 5. Make societyId NOT NULL and add foreign keys
ALTER TABLE users ALTER COLUMN societyId SET NOT NULL;
ALTER TABLE users ADD CONSTRAINT fk_users_society
  FOREIGN KEY (societyId) REFERENCES societies(id);
```

---

## Security Checklist

### Critical Security Requirements

- [ ] **Every API route** must validate societyId matches session
- [ ] **No raw SQL** without tenant filtering
- [ ] **Prisma middleware** enforces tenant isolation on all queries
- [ ] **Session validation** includes tenant check
- [ ] **File uploads** stored with tenant prefix (e.g., `societies/igss/profiles/...`)
- [ ] **Audit logging** for cross-tenant access attempts
- [ ] **Rate limiting** per tenant to prevent resource abuse
- [ ] **Input validation** on societySlug/societyId parameters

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

## Summary

Converting to multi-tenancy is a **significant undertaking** requiring:

1. **Database restructuring** - Add societyId to every table
2. **Authentication overhaul** - Society context in all sessions
3. **API rewrite** - Tenant filtering on every endpoint
4. **Branding system** - Replace 50+ hardcoded references
5. **Security audit** - Ensure complete data isolation

**Estimated Effort**: 6-8 weeks for a single developer

**Risk Level**: Medium-High (data isolation is critical)

**Recommendation**: Start with Phase 1 (database) and Phase 2 (auth) to establish the foundation, then incrementally add branding and features.
