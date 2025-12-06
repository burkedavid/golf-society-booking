# Golf Society Booking System - Testing Guide

This guide provides comprehensive, re-runnable testing procedures for the Golf Society Booking System.

## Quick Start

### Run Full Test Suite
```bash
# Set up test data and run comprehensive tests
npm run test:full

# Or run with auto-cleanup after 30 seconds
npm run test:full -- --with-cleanup
```

### Individual Test Scripts

```bash
# 1. Set up test environment (users + events)
node scripts/test-data-setup.js

# 2. Create diverse test bookings
node scripts/test-bookings.js

# 3. Verify system integrity
node scripts/verify-system.js

# 4. Clean up all test data
node scripts/cleanup-test-data.js
```

## Test Data Overview

### Test Users Created
- **test.seamus@email.com** / test123 (Subscription: ✓ Paid, HC: 12.5)
- **test.paddy@email.com** / test123 (Subscription: ✗ Unpaid, HC: 18.0)
- **test.brendan@email.com** / test123 (Subscription: ✓ Paid, HC: 8.2)
- **test.liam@email.com** / test123 (Subscription: ✗ Unpaid, HC: 24.8)

### Test Events Created

#### 1. Golf Outing - St Andrews Links
- **Type**: Golf Outing
- **Date**: September 15, 2025
- **Capacity**: 16 players
- **Pricing**: £125 member / £140 guest
- **Features**: Meal ordering enabled, up to 3 guests
- **Menu**: 3 main courses, 2 desserts

#### 2. AGM Event
- **Type**: Annual General Meeting  
- **Date**: September 20, 2025
- **Capacity**: 25 attendees
- **Pricing**: £15 member only
- **Features**: No guests, no meal ordering, dietary requirements field

#### 3. Christmas Dinner
- **Type**: Christmas Dinner
- **Date**: December 14, 2025
- **Capacity**: 40 diners
- **Pricing**: £85 member / £95 partner/spouse
- **Features**: Required meal ordering with starters, up to 1 guest
- **Menu**: 3 starters, 4 main courses, 3 desserts

### Test Bookings Scenarios

#### Golf Outing Bookings:
- **Test Seamus**: Solo booking with meals (£125)
- **Test Paddy**: 2 guests + meals (£405) - Payment pending
- **Test Brendan**: 1 guest + meals (£265)

#### AGM Bookings:
- **Test Seamus**: With dietary requirements (£15)
- **Test Brendan**: Standard booking (£15)  
- **Test Liam**: Gluten-free requirements (£15) - Payment pending

#### Christmas Dinner Bookings:
- **Test Seamus**: With partner + full 3-course meals (£180)
- **Test Paddy**: Solo booking + full meals (£85) - Payment pending
- **Test Brendan**: With partner + vegetarian options (£180)

## Manual Testing Checklist

### 🔧 Admin Dashboard Tests

1. **Login as Admin**
   - URL: `/admin/dashboard`
   - Credentials: `admin@irishgolfsocietyscotland.com` / `admin123`

2. **Verify Statistics Cards**
   - [ ] Total Outings: Shows correct count
   - [ ] Total Members: Shows test + real members
   - [ ] Total Bookings: Shows correct count  
   - [ ] Total Revenue: Shows correct amount
   - [ ] **Paid Subscriptions**: Shows X/Y format with percentage

3. **Event Management**
   - [ ] All 3 test events appear in upcoming events
   - [ ] Booking progress bars show correct fill levels
   - [ ] Revenue calculations are accurate
   - [ ] Event-specific icons display correctly (Golf=Trophy, AGM=UserCheck, Christmas=TreePine)

4. **Booking Details**
   - [ ] Click "Manage" on each event
   - [ ] Verify member details display correctly
   - [ ] Guest information shows properly
   - [ ] Meal selections are readable
   - [ ] Payment statuses are accurate

### 👥 Member Dashboard Tests

#### Test Seamus (Paid Subscription)
1. **Login**: `test.seamus@email.com` / `test123`
2. **Dashboard Checks**:
   - [ ] Shows 3 upcoming bookings in "My Event Bookings"
   - [ ] Available events excludes already booked events
   - [ ] Subscription status indicators work
   - [ ] Handicap displays correctly (12.5)

3. **Booking Details**:
   - [ ] Golf booking shows guest details and meals
   - [ ] AGM booking shows dietary requirements
   - [ ] Christmas booking shows 3-course meal selections

#### Test Paddy (Unpaid Subscription)  
1. **Login**: `test.paddy@email.com` / `test123`
2. **Verify**:
   - [ ] Shows payment pending status
   - [ ] Golf booking shows 2 guests with meals
   - [ ] Christmas booking shows solo dining

#### Test Brendan (Paid Subscription)
1. **Login**: `test.brendan@email.com` / `test123` 
2. **Verify**:
   - [ ] All bookings show "paid" status
   - [ ] Vegetarian meal choices display correctly
   - [ ] Handicap shows 8.2

#### Test Liam (Unpaid Subscription)
1. **Login**: `test.liam@email.com` / `test123`
2. **Verify**:
   - [ ] Only has AGM booking
   - [ ] Dietary requirements show
   - [ ] Available events show golf and Christmas options

### 🎯 Event Type Specific Tests

#### Golf Outing Validation
- [ ] Allows up to 3 guests per booking
- [ ] Meal ordering is optional
- [ ] Handicap field is required
- [ ] Guest handicaps are captured
- [ ] Progress bar includes member + all guests

#### AGM Validation  
- [ ] No guest options available
- [ ] No meal ordering interface
- [ ] Dietary requirements field present
- [ ] No handicap fields shown
- [ ] Pricing shows member-only

#### Christmas Dinner Validation
- [ ] Starter, main, and dessert selection required
- [ ] Maximum 1 guest allowed
- [ ] Guest gets same meal selection interface
- [ ] Special requests field available
- [ ] Partner/spouse labeling used

### 💰 Booking Management Tests

1. **For each booking, test**:
   - [ ] Visit `/manage-booking/[bookingId]` 
   - [ ] Modify guest count (where applicable)
   - [ ] Change meal selections
   - [ ] Update special requirements
   - [ ] Verify price recalculations

2. **Payment Status**:
   - [ ] Paid bookings show confirmation
   - [ ] Pending payments show bank details
   - [ ] Total costs calculate correctly

### 🧮 System Integrity Verification

Run the verification script:
```bash
node scripts/verify-system.js
```

**Expected Results**:
- [ ] ✅ All price calculations correct
- [ ] ✅ No orphaned database records  
- [ ] ✅ Subscription tracking accurate
- [ ] ✅ Event capacity calculations correct
- [ ] ✅ Meal ordering validation working
- [ ] ✅ Guest count restrictions enforced

## Cleanup and Re-running

### Clean Up Test Data
```bash
node scripts/cleanup-test-data.js
```

### Re-run Tests
The entire test suite is designed to be re-runnable:
1. Automatically cleans up previous test data
2. Creates fresh test environment
3. Can be run multiple times safely
4. No conflicts with production data (all test data prefixed)

## Performance Testing

### Load Testing Scenarios
- Multiple concurrent bookings
- High-capacity events  
- Complex meal combinations
- Bulk subscription updates

### Expected Response Times
- Dashboard load: < 2 seconds
- Booking creation: < 3 seconds  
- Admin event view: < 1 second
- Member dashboard: < 2 seconds

## Troubleshooting

### Common Issues
1. **"Test events not found"**: Run `test-data-setup.js` first
2. **Price calculation errors**: Check event pricing vs booking totals
3. **Database connection issues**: Verify DATABASE_URL in `.env`
4. **Orphaned records**: Run cleanup script and verify

### Debug Commands
```bash
# Check database connections
npx prisma db pull

# View current test data
npx prisma studio

# Reset database (⚠️ DANGER - loses all data)
npx prisma db push --force-reset
```

## Success Criteria

A successful end-to-end test should show:
- ✅ All test data creates without errors
- ✅ Admin dashboard displays accurate statistics  
- ✅ Member dashboards show personalized data
- ✅ All event types behave correctly
- ✅ Booking management works properly
- ✅ Payment tracking is accurate
- ✅ Subscription tracking displays correctly
- ✅ System verification passes all checks
- ✅ Cleanup removes all test data

The system is production-ready when all manual and automated tests pass consistently.