# Performance Optimization Opportunities

**Date:** January 2026
**Status:** Remaining items for future implementation

---

## Summary

| Priority | Category | Items | Estimated Impact |
|----------|----------|-------|------------------|
| Medium | Frontend Memoization | 3 remaining | Smoother UI interactions |
| Low | Configuration & Caching | 5 | 10-20% improvement |

---

## Medium Priority

### ~~1. Scores Tab - Memoize Calculations~~ - IMPLEMENTED

**File:** `components/scores-tab.tsx`
**Status:** DONE (January 2026)

**What was done:**
- Added `useMemo` for `hasUnsavedChanges` calculation
- Added `useMemo` for `scoreEntryStats` (player count, scores entered)
- Added `useMemo` for `podiumEligiblePlayers` (filtered players for prize assignment)
- Added `useMemo` for `selectedCourse` lookup
- Updated `autoAssignPodium` to use memoized `podiumEligiblePlayers`

**Impact:** Prevents unnecessary recalculations on every render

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

### 2. Use React.memo for List Items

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

### 3. Optimize Next.js Configuration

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

### 4. Optimize Icon Imports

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

### 5. Image Optimization with next/image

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

### 6. Shorten Transaction Scope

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

### 7. Increase Cache Duration for Stable Data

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

| Task | File | Priority |
|------|------|----------|
| Add `useMemo` to booking page | `components/admin-booking-page-client.tsx` | Medium |
| Add `useMemo` to bracket | `components/competition-bracket.tsx` | Medium |
| Enable compression in next.config | `next.config.js` | Low |
| Increase directory cache to 1 hour | `app/api/members/directory/route.ts` | Low |

---

## Completed Optimizations (January 2026)

| Optimization | Impact |
|--------------|--------|
| Database indexes (8 added) | Faster queries on User, Booking, CompetitionEntry, Match |
| DB sort for member directory | Partial - surname sort still needs JS |
| Leaderboard API field selection | ~80% reduction in response size |
| Competition API redundant fetch removed | 1 fewer DB query per request |
| Lazy load PDF/Excel generators | ~250KB removed from initial bundle |
| Admin Members API optimized | Removed unused outing data, select only needed booking fields |
| Scores Tab memoization | Prevents recalculations on every render |

---

*End of Performance Optimization Recommendations*
