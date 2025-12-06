/**
 * API Tests - Admin Outing Management Endpoints
 *
 * Tests all admin outing management endpoints:
 * - GET /api/admin/outings - List outings
 * - POST /api/admin/outings - Create outing
 * - PUT /api/admin/outings/[id] - Update outing
 * - DELETE /api/admin/outings/[id] - Delete outing
 * - PUT /api/admin/outings/[id]/menu - Update menu
 * - GET /api/admin/bookings/[id] - Get booking
 * - PUT /api/admin/bookings/[id] - Update booking
 * - DELETE /api/admin/bookings/[id] - Delete booking
 */

const { PrismaClient } = require('@prisma/client')
const {
  authenticateUser,
  authenticatedRequest,
  validateResponse,
  validateError
} = require('./test-helpers')

const prisma = new PrismaClient()

async function testAdminOutingsAndBookings() {
  console.log('\n🧪 Testing Admin Outing & Booking Management Endpoints\n')
  console.log('='.repeat(60))

  let testResults = {
    passed: 0,
    failed: 0,
    tests: []
  }

  const recordTest = (name, passed) => {
    testResults.tests.push({ name, passed })
    if (passed) testResults.passed++
    else testResults.failed++
  }

  // Setup: Get admin user
  const adminUser = await prisma.user.findFirst({
    where: { role: 'admin' }
  })

  if (!adminUser) {
    throw new Error('Admin user not found')
  }

  console.log(`✅ Using admin user: ${adminUser.email}`)

  // Authenticate as admin
  let adminAuth
  try {
    adminAuth = await authenticateUser(adminUser.email, 'admin123')
  } catch (error) {
    console.log(`❌ Failed to authenticate admin: ${error.message}`)
    throw error
  }

  // TEST 1: List All Outings
  console.log('\n📝 TEST 1: List All Outings (GET /api/admin/outings)')
  console.log('-'.repeat(60))

  const listOutingsResponse = await authenticatedRequest('GET', '/api/admin/outings', adminAuth)
  recordTest('List outings - admin access', validateResponse(listOutingsResponse, 200, 'Outings list retrieved'))

  if (listOutingsResponse.ok && Array.isArray(listOutingsResponse.data)) {
    recordTest('Outings list is array', true)
    recordTest('Outings have required fields', listOutingsResponse.data.length === 0 || (listOutingsResponse.data[0].name && listOutingsResponse.data[0].eventType))
  } else {
    recordTest('Outings list is array', false)
    recordTest('Outings have required fields', false)
  }

  // TEST 2: Create Golf Outing
  console.log('\n📝 TEST 2: Create Golf Outing (POST /api/admin/outings)')
  console.log('-'.repeat(60))

  const golfOutingData = {
    name: 'API TEST Golf Outing',
    description: 'Created via API test',
    eventType: 'golf_outing',
    date: new Date('2025-10-15T09:00:00Z').toISOString(),
    time: '09:00',
    venue: 'Test Golf Club, Scotland',
    capacity: 20,
    memberPrice: 100.00,
    guestPrice: 120.00,
    maxGuests: 5,
    guestLabel: 'Guest',
    registrationDeadline: new Date('2025-10-10T23:59:59Z').toISOString(),
    mealOrderingEnabled: true,
    mealOrderingRequired: false,
    mealOrderingDeadline: new Date('2025-10-12T23:59:59Z').toISOString(),
    status: 'open'
  }

  const createGolfResponse = await authenticatedRequest('POST', '/api/admin/outings', adminAuth, {
    body: golfOutingData
  })

  recordTest('Create golf outing - success', validateResponse(createGolfResponse, 201, 'Golf outing created successfully'))

  let golfOutingId
  if (createGolfResponse.ok && createGolfResponse.data) {
    golfOutingId = createGolfResponse.data.id
    recordTest('Created outing has ID', !!golfOutingId)
    recordTest('Outing event type correct', createGolfResponse.data.eventType === 'golf_outing')
  } else {
    recordTest('Created outing has ID', false)
    recordTest('Outing event type correct', false)
  }

  // TEST 3: Update Outing
  console.log('\n📝 TEST 3: Update Outing (PUT /api/admin/outings/[id])')
  console.log('-'.repeat(60))

  if (golfOutingId) {
    const updateOutingData = {
      name: 'UPDATED API TEST Golf Outing',
      capacity: 24,
      memberPrice: 110.00
    }

    const updateOutingResponse = await authenticatedRequest('PUT', `/api/admin/outings/${golfOutingId}`, adminAuth, {
      body: { ...golfOutingData, ...updateOutingData }
    })

    recordTest('Update outing - success', validateResponse(updateOutingResponse, 200, 'Outing updated successfully'))

    // Verify in database
    const updatedOuting = await prisma.outing.findUnique({ where: { id: golfOutingId } })
    recordTest('Outing name updated', updatedOuting?.name === updateOutingData.name)
    recordTest('Outing capacity updated', updatedOuting?.capacity === updateOutingData.capacity)
  } else {
    console.log('  ⏭️  Skipping test - no outing ID available')
    recordTest('Update outing - success', false)
  }

  // TEST 4: Add/Update Menu
  console.log('\n📝 TEST 4: Add/Update Menu (PUT /api/admin/outings/[id]/menu)')
  console.log('-'.repeat(60))

  if (golfOutingId) {
    const menuData = {
      starterOptions: [],
      mainCourseOptions: [
        { id: 'fish-chips', name: 'Fish & Chips', description: 'Classic fish and chips', allergens: ['fish', 'gluten'] },
        { id: 'steak-pie', name: 'Steak Pie', description: 'Traditional steak pie', allergens: ['gluten', 'dairy'] }
      ],
      dessertOptions: [
        { id: 'sticky-toffee', name: 'Sticky Toffee Pudding', description: 'Warm pudding with toffee sauce', allergens: ['dairy', 'gluten'] }
      ]
    }

    const updateMenuResponse = await authenticatedRequest('PUT', `/api/admin/outings/${golfOutingId}/menu`, adminAuth, {
      body: menuData
    })

    recordTest('Update menu - success', validateResponse(updateMenuResponse, 200, 'Menu updated successfully'))

    // Verify menu in database
    const outingWithMenu = await prisma.outing.findUnique({
      where: { id: golfOutingId },
      include: { menu: true }
    })
    recordTest('Menu created in database', outingWithMenu?.menu !== null)
  } else {
    console.log('  ⏭️  Skipping test - no outing ID available')
    recordTest('Update menu - success', false)
  }

  // TEST 5: Create Booking for Testing Admin Booking Endpoints
  console.log('\n📝 TEST 5: Create Test Booking')
  console.log('-'.repeat(60))

  const testUser = await prisma.user.findFirst({
    where: { email: { contains: 'test' }, role: 'member' }
  })

  let testBookingId
  if (golfOutingId && testUser) {
    const testBooking = await prisma.booking.create({
      data: {
        userId: testUser.id,
        outingId: golfOutingId,
        memberHandicap: 18.0,
        guests: JSON.stringify([]),
        memberMeals: JSON.stringify({}),
        guestMeals: JSON.stringify([]),
        totalCost: 100.00,
        status: 'confirmed',
        paymentStatus: 'pending',
        paymentReference: 'TEST-GOLF-OCT15-ABCD'
      }
    })
    testBookingId = testBooking.id
    recordTest('Test booking created', true)
  } else {
    console.log('  ⏭️  Skipping test - no outing or user available')
    recordTest('Test booking created', false)
  }

  // TEST 6: Get Booking as Admin
  console.log('\n📝 TEST 6: Get Booking as Admin (GET /api/admin/bookings/[id])')
  console.log('-'.repeat(60))

  if (testBookingId) {
    const getBookingResponse = await authenticatedRequest('GET', `/api/admin/bookings/${testBookingId}`, adminAuth)
    recordTest('Get booking as admin - success', validateResponse(getBookingResponse, 200, 'Booking retrieved successfully'))

    if (getBookingResponse.ok && getBookingResponse.data) {
      recordTest('Booking contains user info', !!getBookingResponse.data.user)
      recordTest('Booking contains outing info', !!getBookingResponse.data.outing)
    } else {
      recordTest('Booking contains user info', false)
      recordTest('Booking contains outing info', false)
    }
  } else {
    console.log('  ⏭️  Skipping test - no booking ID available')
    recordTest('Get booking as admin - success', false)
  }

  // TEST 7: Update Booking as Admin
  console.log('\n📝 TEST 7: Update Booking as Admin (PUT /api/admin/bookings/[id])')
  console.log('-'.repeat(60))

  if (testBookingId) {
    const updateBookingData = {
      paymentStatus: 'paid',
      memberMeals: JSON.stringify({
        mainCourse: 'Fish & Chips',
        dessert: 'Sticky Toffee Pudding'
      })
    }

    const updateBookingResponse = await authenticatedRequest('PUT', `/api/admin/bookings/${testBookingId}`, adminAuth, {
      body: updateBookingData
    })

    recordTest('Update booking as admin - success', validateResponse(updateBookingResponse, 200, 'Booking updated successfully'))

    // Verify in database
    const updatedBooking = await prisma.booking.findUnique({ where: { id: testBookingId } })
    recordTest('Booking payment status updated', updatedBooking?.paymentStatus === 'paid')
  } else {
    console.log('  ⏭️  Skipping test - no booking ID available')
    recordTest('Update booking as admin - success', false)
  }

  // TEST 8: Create AGM Event (no guests, no meals)
  console.log('\n📝 TEST 8: Create AGM Event')
  console.log('-'.repeat(60))

  const agmEventData = {
    name: 'API TEST AGM 2025',
    description: 'Annual General Meeting via API',
    eventType: 'agm',
    date: new Date('2025-11-20T14:00:00Z').toISOString(),
    time: '14:00',
    venue: 'Hilton Glasgow',
    capacity: 30,
    memberPrice: 15.00,
    guestPrice: null,
    maxGuests: 0,
    guestLabel: '',
    registrationDeadline: new Date('2025-11-18T23:59:59Z').toISOString(),
    mealOrderingEnabled: false,
    status: 'open'
  }

  const createAGMResponse = await authenticatedRequest('POST', '/api/admin/outings', adminAuth, {
    body: agmEventData
  })

  recordTest('Create AGM event - success', validateResponse(createAGMResponse, 201, 'AGM event created successfully'))

  let agmEventId
  if (createAGMResponse.ok && createAGMResponse.data) {
    agmEventId = createAGMResponse.data.id
    recordTest('AGM event has no guests allowed', createAGMResponse.data.maxGuests === 0)
    recordTest('AGM event has no meal ordering', createAGMResponse.data.mealOrderingEnabled === false)
  } else {
    recordTest('AGM event has no guests allowed', false)
    recordTest('AGM event has no meal ordering', false)
  }

  // TEST 9: Delete Booking as Admin
  console.log('\n📝 TEST 9: Delete Booking as Admin (DELETE /api/admin/bookings/[id])')
  console.log('-'.repeat(60))

  if (testBookingId) {
    const deleteBookingResponse = await authenticatedRequest('DELETE', `/api/admin/bookings/${testBookingId}`, adminAuth)
    recordTest('Delete booking as admin - success', validateResponse(deleteBookingResponse, 200, 'Booking deleted successfully'))

    // Verify deletion
    const deletedBooking = await prisma.booking.findUnique({ where: { id: testBookingId } })
    recordTest('Booking removed from database', deletedBooking === null)
  } else {
    console.log('  ⏭️  Skipping test - no booking ID available')
    recordTest('Delete booking as admin - success', false)
  }

  // TEST 10: Delete Outings
  console.log('\n📝 TEST 10: Delete Outings (DELETE /api/admin/outings/[id])')
  console.log('-'.repeat(60))

  if (golfOutingId) {
    const deleteGolfResponse = await authenticatedRequest('DELETE', `/api/admin/outings/${golfOutingId}`, adminAuth)
    recordTest('Delete golf outing - success', validateResponse(deleteGolfResponse, 200, 'Golf outing deleted successfully'))

    // Verify deletion and cascade
    const deletedOuting = await prisma.outing.findUnique({ where: { id: golfOutingId } })
    const orphanedMenu = await prisma.menu.findFirst({ where: { outingId: golfOutingId } })
    recordTest('Outing removed from database', deletedOuting === null)
    recordTest('Menu cascade deleted', orphanedMenu === null)
  } else {
    console.log('  ⏭️  Skipping test - no outing ID available')
    recordTest('Delete golf outing - success', false)
  }

  if (agmEventId) {
    await authenticatedRequest('DELETE', `/api/admin/outings/${agmEventId}`, adminAuth)
    console.log('🧹 Cleaned up AGM event')
  }

  // Results Summary
  console.log('\n' + '='.repeat(60))
  console.log('📊 ADMIN OUTING & BOOKING MANAGEMENT TEST RESULTS')
  console.log('='.repeat(60))
  console.log(`✅ Passed: ${testResults.passed}`)
  console.log(`❌ Failed: ${testResults.failed}`)
  console.log(`📈 Success Rate: ${Math.round((testResults.passed / (testResults.passed + testResults.failed)) * 100)}%`)
  console.log('='.repeat(60))

  return testResults
}

async function main() {
  try {
    const results = await testAdminOutingsAndBookings()
    process.exit(results.failed > 0 ? 1 : 0)
  } catch (error) {
    console.error('❌ Test suite failed:', error)
    process.exit(1)
  } finally {
    await prisma.$disconnect()
  }
}

if (require.main === module) {
  main()
}

module.exports = { testAdminOutingsAndBookings }
