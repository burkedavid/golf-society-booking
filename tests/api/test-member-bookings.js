/**
 * API Tests - Member Booking Endpoints
 *
 * Tests all booking endpoints accessible to members:
 * - POST /api/bookings - Create booking
 * - GET /api/bookings/[id] - Get booking
 * - PUT /api/bookings/[id] - Update booking
 * - DELETE /api/bookings/[id] - Delete booking
 * - PATCH /api/bookings/[id]/meals - Update meals
 * - GET /api/bookings/check - Check existing booking
 * - GET /api/outings/[outingId] - Get outing details
 */

const { PrismaClient } = require('@prisma/client')
const {
  authenticateUser,
  authenticatedRequest,
  validateResponse,
  validateError,
  makeRequest
} = require('./test-helpers')

const prisma = new PrismaClient()

async function testMemberBookings() {
  console.log('\n🧪 Testing Member Booking Endpoints\n')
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

  // Setup: Get test user and test event
  const testUser = await prisma.user.findFirst({
    where: { email: { contains: 'test' } }
  })

  if (!testUser) {
    console.log('❌ No test users found. Run test-data-setup.js first.')
    throw new Error('Test data not found')
  }

  const testEvent = await prisma.outing.findFirst({
    where: {
      name: { contains: 'TEST' },
      eventType: 'golf_outing'
    },
    include: { menu: true }
  })

  if (!testEvent) {
    console.log('❌ No test events found. Run test-data-setup.js first.')
    throw new Error('Test data not found')
  }

  console.log(`✅ Using test user: ${testUser.email}`)
  console.log(`✅ Using test event: ${testEvent.name}`)

  // Authenticate
  let memberAuth
  try {
    memberAuth = await authenticateUser(testUser.email, 'test123')
  } catch (error) {
    console.log(`❌ Failed to authenticate: ${error.message}`)
    throw error
  }

  // TEST 1: Get Outing Details
  console.log('\n📝 TEST 1: Get Outing Details (GET /api/outings/[outingId])')
  console.log('-'.repeat(60))

  const outingResponse = await makeRequest('GET', `/api/outings/${testEvent.id}`)
  recordTest('Get outing details - public access', validateResponse(outingResponse, 200, 'Outing retrieved successfully'))

  if (outingResponse.ok && outingResponse.data) {
    recordTest('Outing contains name', !!outingResponse.data.name)
    recordTest('Outing contains date', !!outingResponse.data.date)
    recordTest('Outing contains capacity', typeof outingResponse.data.capacity === 'number')
    recordTest('Outing contains menu', !!outingResponse.data.menu)
  } else {
    recordTest('Outing contains name', false)
    recordTest('Outing contains date', false)
    recordTest('Outing contains capacity', false)
    recordTest('Outing contains menu', false)
  }

  // TEST 2: Create Booking - Solo without meals
  console.log('\n📝 TEST 2: Create Booking - Solo without meals')
  console.log('-'.repeat(60))

  const bookingData1 = {
    outingId: testEvent.id,
    memberHandicap: testUser.handicap,
    guests: [],
    memberMeals: {},
    guestMeals: []
  }

  const createBookingResponse1 = await authenticatedRequest('POST', '/api/bookings', memberAuth, {
    body: bookingData1
  })

  recordTest('Create solo booking - success', validateResponse(createBookingResponse1, 201, 'Booking created successfully'))

  let booking1Id
  if (createBookingResponse1.ok && createBookingResponse1.data) {
    booking1Id = createBookingResponse1.data.id || createBookingResponse1.data.booking?.id
    recordTest('Booking has ID', !!booking1Id)
    recordTest('Booking has payment reference', !!(createBookingResponse1.data.paymentReference || createBookingResponse1.data.booking?.paymentReference))
  } else {
    recordTest('Booking has ID', false)
    recordTest('Booking has payment reference', false)
  }

  // TEST 3: Check Existing Booking
  console.log('\n📝 TEST 3: Check Existing Booking (GET /api/bookings/check)')
  console.log('-'.repeat(60))

  const checkBookingResponse = await authenticatedRequest('GET', `/api/bookings/check?outingId=${testEvent.id}`, memberAuth)
  recordTest('Check existing booking - found', validateResponse(checkBookingResponse, 200, 'Existing booking found'))

  // TEST 4: Get Booking Details
  console.log('\n📝 TEST 4: Get Booking Details (GET /api/bookings/[id])')
  console.log('-'.repeat(60))

  if (booking1Id) {
    const getBookingResponse = await authenticatedRequest('GET', `/api/bookings/${booking1Id}`, memberAuth)
    recordTest('Get booking details - success', validateResponse(getBookingResponse, 200, 'Booking retrieved successfully'))

    if (getBookingResponse.ok && getBookingResponse.data) {
      recordTest('Booking contains user info', !!getBookingResponse.data.user)
      recordTest('Booking contains outing info', !!getBookingResponse.data.outing)
      recordTest('Booking contains payment reference', !!getBookingResponse.data.paymentReference)
    } else {
      recordTest('Booking contains user info', false)
      recordTest('Booking contains outing info', false)
      recordTest('Booking contains payment reference', false)
    }
  } else {
    console.log('  ⏭️  Skipping test - no booking ID available')
    recordTest('Get booking details - success', false)
  }

  // TEST 5: Update Booking - Add guests
  console.log('\n📝 TEST 5: Update Booking - Add guests')
  console.log('-'.repeat(60))

  if (booking1Id) {
    const updateData = {
      guests: [
        { name: 'Guest One API', handicap: 18.0 },
        { name: 'Guest Two API', handicap: 22.5 }
      ],
      memberHandicap: 14.5
    }

    const updateBookingResponse = await authenticatedRequest('PUT', `/api/bookings/${booking1Id}`, memberAuth, {
      body: updateData
    })

    recordTest('Update booking - add guests', validateResponse(updateBookingResponse, 200, 'Booking updated successfully'))

    // Verify update in database
    const updatedBooking = await prisma.booking.findUnique({ where: { id: booking1Id } })
    const guests = JSON.parse(updatedBooking?.guests || '[]')
    recordTest('Guests added to booking', guests.length === 2)
    recordTest('Guest names correct', guests[0]?.name === 'Guest One API')
  } else {
    console.log('  ⏭️  Skipping test - no booking ID available')
    recordTest('Update booking - add guests', false)
  }

  // TEST 6: Create Booking with Max Guests (5)
  console.log('\n📝 TEST 6: Create Booking with Max Guests (5)')
  console.log('-'.repeat(60))

  const bookingData2 = {
    outingId: testEvent.id,
    memberHandicap: 12.0,
    guests: [
      { name: 'Guest 1', handicap: 15.0 },
      { name: 'Guest 2', handicap: 18.0 },
      { name: 'Guest 3', handicap: 20.0 },
      { name: 'Guest 4', handicap: 24.0 },
      { name: 'Guest 5', handicap: 28.0 }
    ],
    memberMeals: {},
    guestMeals: []
  }

  const createBooking2Response = await authenticatedRequest('POST', '/api/bookings', memberAuth, {
    body: bookingData2
  })

  recordTest('Create booking with 5 guests - success', validateResponse(createBooking2Response, 201, 'Booking with 5 guests created'))

  let booking2Id
  if (createBooking2Response.ok && createBooking2Response.data) {
    booking2Id = createBooking2Response.data.id || createBooking2Response.data.booking?.id
  }

  // TEST 7: Update Meals
  console.log('\n📝 TEST 7: Update Meals (PATCH /api/bookings/[id]/meals)')
  console.log('-'.repeat(60))

  if (booking1Id && testEvent.mealOrderingEnabled) {
    const mealData = {
      memberMeals: {
        mainCourse: 'Fish & Chips',
        dessert: 'Sticky Toffee Pudding'
      },
      guestMeals: [
        { mainCourse: 'Steak & Ale Pie', dessert: 'Scottish Tablet Ice Cream' },
        { mainCourse: 'Chicken Caesar Salad', dessert: 'Sticky Toffee Pudding' }
      ]
    }

    const updateMealsResponse = await authenticatedRequest('PATCH', `/api/bookings/${booking1Id}/meals`, memberAuth, {
      body: mealData
    })

    recordTest('Update meals - success', validateResponse(updateMealsResponse, 200, 'Meals updated successfully'))

    // Verify in database
    const bookingWithMeals = await prisma.booking.findUnique({ where: { id: booking1Id } })
    const memberMeals = JSON.parse(bookingWithMeals?.memberMeals || '{}')
    recordTest('Member meals updated', memberMeals.mainCourse === 'Fish & Chips')
  } else {
    console.log('  ⏭️  Skipping test - meal ordering not enabled or no booking ID')
    recordTest('Update meals - success', false)
  }

  // TEST 8: Try to Exceed Guest Limit
  console.log('\n📝 TEST 8: Try to Exceed Guest Limit (6 guests)')
  console.log('-'.repeat(60))

  const tooManyGuestsData = {
    outingId: testEvent.id,
    memberHandicap: 12.0,
    guests: [
      { name: 'Guest 1', handicap: 15.0 },
      { name: 'Guest 2', handicap: 18.0 },
      { name: 'Guest 3', handicap: 20.0 },
      { name: 'Guest 4', handicap: 24.0 },
      { name: 'Guest 5', handicap: 28.0 },
      { name: 'Guest 6', handicap: 30.0 }
    ],
    memberMeals: {},
    guestMeals: []
  }

  const tooManyGuestsResponse = await authenticatedRequest('POST', '/api/bookings', memberAuth, {
    body: tooManyGuestsData
  })

  recordTest('Reject booking with too many guests', validateError(tooManyGuestsResponse, 400, 'guests', 'Too many guests rejected'))

  // TEST 9: Unauthenticated Booking Access
  console.log('\n📝 TEST 9: Unauthenticated Booking Access')
  console.log('-'.repeat(60))

  if (booking1Id) {
    const unauthBookingResponse = await makeRequest('GET', `/api/bookings/${booking1Id}`)
    recordTest('Reject unauthenticated booking access', validateError(unauthBookingResponse, 401, 'unauthorized', 'Unauthenticated access denied'))
  } else {
    console.log('  ⏭️  Skipping test - no booking ID available')
    recordTest('Reject unauthenticated booking access', false)
  }

  // TEST 10: Delete Booking
  console.log('\n📝 TEST 10: Delete Booking (DELETE /api/bookings/[id])')
  console.log('-'.repeat(60))

  if (booking1Id) {
    const deleteResponse = await authenticatedRequest('DELETE', `/api/bookings/${booking1Id}`, memberAuth)
    recordTest('Delete booking - success', validateResponse(deleteResponse, 200, 'Booking deleted successfully'))

    // Verify deletion
    const deletedBooking = await prisma.booking.findUnique({ where: { id: booking1Id } })
    recordTest('Booking removed from database', deletedBooking === null)
  } else {
    console.log('  ⏭️  Skipping test - no booking ID available')
    recordTest('Delete booking - success', false)
  }

  // Cleanup: Delete second booking
  if (booking2Id) {
    console.log('\n🧹 Cleaning up test bookings...')
    await authenticatedRequest('DELETE', `/api/bookings/${booking2Id}`, memberAuth)
    console.log(`✅ Deleted test booking: ${booking2Id}`)
  }

  // Results Summary
  console.log('\n' + '='.repeat(60))
  console.log('📊 MEMBER BOOKING TEST RESULTS')
  console.log('='.repeat(60))
  console.log(`✅ Passed: ${testResults.passed}`)
  console.log(`❌ Failed: ${testResults.failed}`)
  console.log(`📈 Success Rate: ${Math.round((testResults.passed / (testResults.passed + testResults.failed)) * 100)}%`)
  console.log('='.repeat(60))

  return testResults
}

async function main() {
  try {
    const results = await testMemberBookings()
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

module.exports = { testMemberBookings }
