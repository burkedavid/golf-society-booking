# Performance Optimization Opportunities

**Date:** January 2026
**Status:** Recommendations for future implementation

---

## Summary

| Priority | Category | Items | Estimated Impact |
|----------|----------|-------|------------------|
| ~~High~~ | ~~Database Indexes~~ | ~~8~~ | ✅ DONE |
| High | API Query Optimization | 4 | 30-50% less data transfer |
| ~~High~~ | ~~DB Sort~~ | ~~1~~ | ⚠️ Partial (surname needs JS) |
| Medium | Frontend Memoization | 4 | Smoother UI interactions |
| ~~Medium~~ | ~~Code Splitting~~ | ~~2~~ | ✅ DONE (~250KB saved) |
| Low | Configuration | 3 | 10-20% improvement |

---

## High Priority

### 1. Optimize API Response Payloads

#### A. Leaderboard API - Fetch Only Needed Fields

**File:** `app/api/admin/outings/[id]/leaderboard/route.ts`

**Current (fetches all user fields):**
```typescript
include: {
  player: true  // Returns 20+ fields
}
```

**Optimized:**
```typescript
include: {
  player: {
    select: {
      id: true,
      name: true,
      profileImageUrl: true
    }
  }
}
```

**Impact:** ~80% reduction in response size for leaderboard

---

#### B. Admin Members API - Remove Unnecessary Nested Data

**File:** `app/api/admin/members/route.ts`

**Issue:** Fetches full `outing` objects for every booking just to count them.

**Current:**
```typescript
include: {
  bookings: {
    include: { outing: true }  // Full outing data for counting
  }
}
```

**Optimized:**
```typescript
include: {
  _count: {
    select: { bookings: true }
  }
}
```

**Impact:** For 100 members × 10 bookings = 1000 fewer outing objects transferred

---

#### C. Competition API - Remove Redundant User Fetch

**File:** `app/api/admin/competitions/[id]/route.ts` (Lines 69-72)

**Issue:** Fetches users twice - once in entries include, once separately.

```typescript
// REDUNDANT: entries.user already fetched above
const userIds = competition.entries.filter(e => e.userId).map(e => e.userId!)
const users = await prisma.user.findMany({ where: { id: { in: userIds } } })
```

**Fix:** Remove the second query, use `entries.user` data directly.

**Impact:** Eliminates 1 database query per request

---

### ~~2. Sort in Database, Not JavaScript~~ - PARTIALLY IMPLEMENTED

**File:** `app/api/members/directory/route.ts`
**Status:** Optimized where possible (January 2026)

**What was done:**
- Added `orderBy: { name: 'asc' }` to database query for initial sorting
- JS sort still required because members are sorted by **surname** (last word in name)
- Database cannot parse surnames from "First Last" format without raw SQL

**Why JS sort is still needed:**
```
Database sort: "Adam Smith", "John Burke", "Seamus O'Sullivan"
Required sort: "Burke, John", "O'Sullivan, Seamus", "Smith, Adam"
```

**Mitigations in place:**
- Route is cached for 5 minutes (`revalidate = 300`)
- Browser caches for 2 minutes with stale-while-revalidate
- Member count is typically < 200, so JS sort is negligible

---

## Medium Priority

### 3. Add React Memoization to Heavy Components

#### A. Scores Tab - Memoize Leaderboard Calculation

**File:** `components/scores-tab.tsx`

```typescript
// Add memoization for expensive calculations
const sortedLeaderboard = useMemo(() => {
  return buildLeaderboard(scores)
}, [scores])

const prizeEligible = useMemo(() => {
  return getPodiumEligiblePlayers(sortedLeaderboard, guestsEligibleForPodium)
}, [sortedLeaderboard, guestsEligibleForPodium])
```

---

#### B. Admin Booking Page - Memoize Capacity Calculation

**File:** `components/admin-booking-page-client.tsx`

```typescript
// Currently recalculates on every render
const totalPeople = useMemo(() => {
  return outing.bookings.reduce((total, booking) => {
    const guests = JSON.parse(booking.guests || '[]')
    return total + 1 + guests.length
  }, 0)
}, [outing.bookings])
```

---

#### C. Competition Bracket - Memoize Match Organization

**File:** `components/competition-bracket.tsx`

```typescript
const matchesByRound = useMemo(() => {
  return organizeMatchesByRound(matches)
}, [matches])
```

---

### ~~4. Lazy Load Heavy Libraries~~ - IMPLEMENTED

**File:** `components/admin-booking-page-client.tsx`
**Status:** DONE (January 2026)

**What was done:**
- Replaced static imports with `next/dynamic` for PDFGenerator and ExcelGenerator
- Added loading states with animated icons while libraries load
- Set `ssr: false` since PDF/Excel generation is client-only

**Implementation:**
```typescript
const PDFGenerator = dynamic(
  () => import('@/components/pdf-generator').then(mod => ({ default: mod.PDFGenerator })),
  {
    ssr: false,
    loading: () => (
      <Button variant="outline" size="sm" disabled className="gap-2">
        <FileText className="w-4 h-4 animate-pulse" />
        <span className="hidden sm:inline">Loading...</span>
      </Button>
    )
  }
)
```

**Impact:** ~250KB removed from initial bundle - jsPDF and XLSX only load when user visits admin booking page

---

### 5. Use React.memo for List Items

**Pattern:** Wrap booking cards, score entries, and match cards.

```typescript
// components/booking-card.tsx
import { memo } from 'react'

export const BookingCard = memo(function BookingCard({ booking, onEdit }) {
  // ... existing component code
})
```

**Impact:** Prevents re-renders of unchanged list items when parent state changes

---

## Low Priority

### 6. Optimize Next.js Configuration

**File:** `next.config.js`

```javascript
const nextConfig = {
  // Existing config...

  // Add these:
  compress: true,
  productionBrowserSourceMaps: false,

  experimental: {
    optimizePackageImports: ['lucide-react', '@radix-ui/react-dialog']
  }
}
```

**Impact:** 10-20% smaller production bundle

---

### 7. Optimize Icon Imports

**Current pattern (imports all icons):**
```typescript
import * as Icons from 'lucide-react'
```

**Optimized (tree-shakeable):**
```typescript
import { Users, Calendar, Trophy } from 'lucide-react'
```

**Impact:** ~50KB savings (only include used icons)

---

### 8. Image Optimization with next/image

**File:** `components/profile-avatar.tsx`

**Current:**
```tsx
<img src={profileImageUrl} alt={name} />
```

**Optimized:**
```tsx
import Image from 'next/image'

<Image
  src={profileImageUrl}
  alt={name}
  width={40}
  height={40}
  className="rounded-full"
/>
```

**Benefits:**
- Automatic WebP conversion
- Lazy loading
- Responsive sizing
- Blur placeholder support

---

### 9. Shorten Transaction Scope

**File:** `app/api/bookings/route.ts`

**Current:** 150+ line transaction including payment reference generation.

**Opportunity:** Generate payment reference outside transaction since it's deterministic.

```typescript
// Generate reference BEFORE transaction
const paymentReference = generatePaymentReference(...)

await prisma.$transaction(async (tx) => {
  // Shorter transaction - just create booking with reference
  const booking = await tx.booking.create({
    data: { ...bookingData, paymentReference }
  })
})
```

**Impact:** Reduces database lock time

---

### 10. Increase Cache Duration for Stable Data

**File:** `app/api/members/directory/route.ts`

**Current:**
```typescript
export const revalidate = 300 // 5 minutes
```

**Optimized:**
```typescript
export const revalidate = 3600 // 1 hour (member directory rarely changes)
```

---

## Quick Wins Checklist

| Task | File | Time | Status |
|------|------|------|--------|
| ~~Add database indexes~~ | ~~`prisma/schema.prisma`~~ | ~~10 min~~ | ✅ Done |
| ~~Sort in database~~ | ~~`app/api/members/directory/route.ts`~~ | ~~5 min~~ | ⚠️ Partial (surname sort needs JS) |
| Add `select` to leaderboard API | `app/api/admin/outings/[id]/leaderboard/route.ts` | 5 min | |
| Remove redundant user fetch | `app/api/admin/competitions/[id]/route.ts` | 5 min | |
| Add `useMemo` to scores tab | `components/scores-tab.tsx` | 15 min | |
| Enable compression in next.config | `next.config.js` | 2 min | |
| Increase directory cache to 1 hour | `app/api/members/directory/route.ts` | 1 min | |

---

## Monitoring Recommendations

After implementing optimizations:

1. **Database:** Use Prisma metrics or database EXPLAIN to verify index usage
2. **Bundle:** Run `npm run build` and check `.next/analyze` for bundle sizes
3. **API:** Add timing logs to measure response times before/after
4. **Frontend:** Use React DevTools Profiler to verify reduced re-renders

---

*End of Performance Optimization Recommendations*
