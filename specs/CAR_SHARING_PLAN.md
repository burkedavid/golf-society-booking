# Car Sharing Implementation Plan

## Overview
Allow members to offer spare car seats when booking outings, and other members can search for and claim available seats based on proximity to their location.

---

## Phase 1: Data Model Changes

### New Fields on User Model
```prisma
postcode        String?   // e.g., "EH12 5AB"
latitude        Float?    // Geocoded from postcode
longitude       Float?    // Geocoded from postcode
```

### New Fields on Booking Model
```prisma
offeringLift    Boolean   @default(false)
availableSeats  Int?      // 1-4 seats available
pickupPostcode  String?   // Could default from user profile
pickupLatitude  Float?
pickupLongitude Float?
pickupNotes     String?   // e.g., "Park & Ride car park", "Outside Tesco"
```

### New Model: LiftRequest
```prisma
model LiftRequest {
  id           String    @id @default(cuid())
  bookingId    String    // The booking offering the lift
  passengerId  String    // The member requesting the seat
  status       String    // 'pending' | 'accepted' | 'declined' | 'cancelled'
  message      String?   // Optional message from passenger
  createdAt    DateTime  @default(now())
  respondedAt  DateTime?

  booking      Booking   @relation(fields: [bookingId], references: [id], onDelete: Cascade)
  passenger    User      @relation(fields: [passengerId], references: [id], onDelete: Cascade)

  @@map("lift_requests")
}
```

---

## Phase 2: Profile Enhancement

### Add to Profile Page
- Postcode field (already have address fields pattern)
- Auto-geocode postcode to lat/lng on save (use free geocoding API)
- Helper text: "Used for car sharing features"

### Geocoding Options (Free)
- **postcodes.io** - Free UK postcode API, no key required
- **Nominatim (OpenStreetMap)** - Free, rate-limited
- Store lat/lng to avoid repeated API calls

---

## Phase 3: Booking Flow Enhancement

### When Member Books an Outing
Add optional "Car Sharing" section after guest selection:

1. **Toggle**: "I can offer a lift to this event"
2. **If toggled on, show**:
   - Number of seats available (1-4 dropdown)
   - Pickup location (defaults to profile postcode, editable)
   - Pickup notes (free text, optional)

### Data Flow
- On booking submit, geocode pickup postcode if different from profile
- Store lift offer details with booking

---

## Phase 4: Find a Lift Feature

### New Page: `/outing/[id]/lifts`
Accessible from outing detail page for members who haven't booked yet or have booked without a car.

### UI Components

**Search Panel:**
- Input: "Your postcode" (pre-filled from profile if set)
- Button: "Find Lifts"
- Radius filter: 5/10/15/25 miles

**Map Display (OpenLayers):**
- Centered on user's entered postcode
- Pins for each available lift offer
- Pin popup shows:
  - Driver name (with profile photo)
  - Pickup location/notes
  - Seats available
  - Distance from user
  - "Request Seat" button

**List View (alternative/alongside map):**
- Sorted by distance
- Same info as pins
- Mobile-friendly

### Distance Calculation
- Haversine formula for crow-flies distance
- Calculate server-side or client-side
- Filter results within selected radius

---

## Phase 5: Lift Request Flow

### Passenger Requests Seat
1. Click "Request Seat" on map pin or list item
2. Optional message field: "Hi, I'm coming from Leith..."
3. Submit creates LiftRequest with status 'pending'
4. Driver receives notification (future: email/push)

### Driver Responds
**New section in booking confirmation or dedicated page:**
- List of pending requests
- For each: Passenger name, their postcode, distance, message
- Actions: Accept / Decline
- On accept:
  - Update LiftRequest status
  - Decrement availableSeats on booking
  - Notify passenger

### Automatic Seat Management
- When `availableSeats` reaches 0, lift offer no longer shows on map
- If passenger cancels, seat is returned
- If driver cancels booking, all lift requests are cancelled

---

## Phase 6: My Lifts Dashboard

### For Drivers (offering lifts)
Section showing:
- Which outings they're offering lifts for
- Pending requests to respond to
- Accepted passengers (with contact details)

### For Passengers (requesting lifts)
Section showing:
- Pending requests awaiting response
- Accepted lifts with driver details
- Option to cancel request/booking

### Location
Could be:
- New page `/member/lifts`
- Tab in "My Golf" section
- Section on outing detail page

---

## Technical Components

### API Endpoints
```
GET  /api/outings/[id]/lifts          // Get all lift offers for an outing
POST /api/outings/[id]/lifts/request  // Request a seat
GET  /api/profile/lift-requests       // My requests (given and received)
PUT  /api/lift-requests/[id]          // Accept/decline request
DELETE /api/lift-requests/[id]        // Cancel request
```

### OpenLayers Integration
- Add `ol` package to dependencies
- Create reusable `<LiftMap />` component
- Tile layer: OpenStreetMap (free)
- Marker layer for lift offers
- Popup overlay for details

### Postcode Geocoding Service
```typescript
// lib/geocode.ts
async function geocodePostcode(postcode: string): Promise<{lat: number, lng: number} | null>
```
- Use postcodes.io for UK postcodes
- Cache results in database to minimize API calls

---

## UI/UX Considerations

### Mobile First
- Map should be touch-friendly
- List view as primary on small screens
- Map as secondary/expandable

### Privacy
- Only show first part of postcode on public listing? (e.g., "EH12" not "EH12 5AB")
- Full details only after request accepted
- Driver can set custom pickup point different from home

### Empty States
- "No lifts available for this outing yet"
- "Be the first to offer a lift!"

---

## Implementation Order

1. **Database**: Add fields to User and Booking, create LiftRequest model
2. **Profile**: Add postcode field with geocoding
3. **Booking**: Add lift offer section to booking flow
4. **API**: Create lift-related endpoints
5. **Map Component**: Build OpenLayers component
6. **Find Lifts Page**: Search + map + request flow
7. **Driver Response**: Accept/decline UI
8. **My Lifts**: Dashboard for managing lifts
9. **Notifications**: Email alerts for requests/responses (future)

---

## Edge Cases & Validation Rules

### High Priority

**Race condition on seats**
- Use Prisma transaction when accepting lift requests
- Check `availableSeats > 0` within transaction before accepting
- Decrement seat count atomically
```typescript
await prisma.$transaction(async (tx) => {
  const booking = await tx.booking.findUnique({ where: { id: bookingId } })
  if (!booking || booking.availableSeats < 1) {
    throw new Error('No seats available')
  }
  await tx.booking.update({
    where: { id: bookingId },
    data: { availableSeats: { decrement: 1 } }
  })
  await tx.liftRequest.update({
    where: { id: requestId },
    data: { status: 'accepted', respondedAt: new Date() }
  })
})
```

**Unique constraint on request**
- Prevent duplicate requests from same passenger to same booking
- Add to LiftRequest model:
```prisma
@@unique([bookingId, passengerId])
```

**Driver can't request own lift**
- Validate in API: `passengerId !== booking.userId`
- Return 400 error: "You cannot request a lift from yourself"

### Medium Priority

**Passenger must be booked for the outing**
- Decision: Should passengers need their own booking first?
- Option A: Yes - they must book, then find a lift (simpler, ensures commitment)
- Option B: No - they can request lift first, then book (more flexible)
- **Recommendation**: Option A - validate `passenger has booking for same outing`

**Passenger already has accepted lift**
- Check if passenger already has `status: 'accepted'` LiftRequest for this outing
- Prevent requesting multiple lifts for same event
- Allow cancelling existing to request different one

**Booking cancellation cascade**
- When driver cancels booking:
  1. All related LiftRequests set to `status: 'cancelled'`
  2. Send notification emails to affected passengers
  3. Return seats don't matter (booking gone)
- Implement in booking cancellation API, not just DB cascade

**Passenger cancellation**
- When passenger cancels their lift request:
  1. If `status: 'accepted'`, increment `availableSeats` on booking
  2. If `status: 'pending'`, just delete/cancel
  3. Notify driver of cancellation

**Request deadline**
- Add `liftRequestDeadline` field to Outing? Or use global 48-hour rule?
- Validate: `outing.date - 48 hours > now()`
- Show countdown on UI: "Lift requests close in X hours"
- After deadline: hide "Request Seat" button, show "Requests closed"

**Notification emails**
- Essential for feature to work - users won't check app constantly
- Email triggers:
  - New lift request received (to driver)
  - Request accepted (to passenger) - include driver contact details
  - Request declined (to passenger)
  - Request cancelled by passenger (to driver)
  - Booking cancelled by driver (to all accepted passengers)
- Use existing email infrastructure or add SendGrid/Resend

### Low Priority

**Privacy: contact details timing**
- Before acceptance: Show only first half of postcode (EH12), no phone/email
- After acceptance: Full contact details visible to both parties
- Document this clearly in UI

**Geocoding error handling**
- If postcodes.io fails:
  - Show error message: "Could not find postcode, please check and try again"
  - Allow manual lat/lng entry? (probably overkill)
  - Fallback to Nominatim?
- If postcode not found:
  - Clear error state, don't save invalid coords
  - Prevent booking with lift offer if geocoding fails

**Mobile map considerations**
- List view as default on mobile (< 640px)
- Map available via toggle button
- Touch-friendly markers (min 44px tap target)
- Pinch-to-zoom enabled

---

## Updated LiftRequest Model

```prisma
model LiftRequest {
  id           String    @id @default(cuid())
  bookingId    String    // The booking offering the lift
  passengerId  String    // The member requesting the seat
  status       String    // 'pending' | 'accepted' | 'declined' | 'cancelled'
  message      String?   // Optional message from passenger
  createdAt    DateTime  @default(now())
  respondedAt  DateTime?

  booking      Booking   @relation(fields: [bookingId], references: [id], onDelete: Cascade)
  passenger    User      @relation(fields: [passengerId], references: [id], onDelete: Cascade)

  @@unique([bookingId, passengerId])  // Prevent duplicate requests
  @@index([passengerId])              // Query passenger's requests
  @@index([bookingId])                // Query booking's requests
  @@map("lift_requests")
}
```

---

## Questions to Consider

1. **Should drivers see passenger contact details before accepting?** (phone/email)
   - Recommendation: No, only after accepting (privacy)
2. **Should there be a deadline for lift requests?** (e.g., 48 hours before event)
   - Recommendation: Yes, 48 hours before outing date
3. **What happens if driver's booking is cancelled?** (auto-notify passengers)
   - Handled above: cascade cancel + email notifications
4. **Should we show driving route/estimated pickup time?** (adds complexity)
   - Recommendation: No, keep it simple - just distance
5. **Multiple pickup points per driver?** (e.g., "I can pick up in Leith or city centre")
   - Recommendation: No, single pickup point per booking (can mention alternatives in notes)
