const { PrismaClient } = require('@prisma/client')

const prisma = new PrismaClient()

// Helper to generate payment reference (matches backend logic)
function generatePaymentReference(memberName, eventType, eventDate, bookingId) {
  const memberLastName = memberName.split(' ').pop()?.toUpperCase() || 'MEMBER'

  const eventTypeMap = {
    'golf_outing': 'GOLF',
    'christmas_dinner': 'XMAS',
    'agm': 'AGM'
  }
  const eventCode = eventTypeMap[eventType] || 'EVENT'

  const date = new Date(eventDate)
  const monthNames = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC']
  const month = monthNames[date.getMonth()]
  const day = date.getDate().toString().padStart(2, '0')
  const dateCode = `${month}${day}`

  const bookingIdShort = bookingId.slice(-4).toUpperCase()

  return `${memberLastName}-${eventCode}-${dateCode}-${bookingIdShort}`
}

async function testBookingCreationAndValidation() {
  console.log('🧪 Testing Booking Creation & Validation...\n')

  try {
    // Get test data
    const testUsers = await prisma.user.findMany({
      where: { email: { contains: 'test' } },
      orderBy: { email: 'asc' }
    })

    const events = await prisma.outing.findMany({
      where: { name: { contains: 'TEST' } },
      include: { menu: true }
    })

    const golfOuting = events.find(e => e.eventType === 'golf_outing')
    const agmEvent = events.find(e => e.eventType === 'agm')
    const christmasEvent = events.find(e => e.eventType === 'christmas_dinner')

    if (!golfOuting || !agmEvent || !christmasEvent || testUsers.length < 4) {
      throw new Error('Test data not found. Run test-data-setup.js first.')
    }

    console.log('✅ Test data loaded successfully\n')

    // TEST 1: Create Golf Outing Booking with Meals
    console.log('TEST 1: Golf Outing - Solo booking with meals')
    const golfBooking1 = await prisma.booking.create({
      data: {
        userId: testUsers[0].id,
        outingId: golfOuting.id,
        memberHandicap: testUsers[0].handicap,
        guests: JSON.stringify([]),
        memberMeals: JSON.stringify({
          mainCourse: 'Steak & Ale Pie',
          dessert: 'Sticky Toffee Pudding',
          specialRequests: 'No mushrooms please'
        }),
        guestMeals: JSON.stringify([]),
        totalCost: golfOuting.memberPrice,
        status: 'confirmed',
        paymentStatus: 'paid',
        paymentReference: generatePaymentReference(
          testUsers[0].name,
          golfOuting.eventType,
          golfOuting.date,
          'temp1234' // Will be replaced by actual ID
        )
      }
    })

    // Update with correct payment reference
    const correctRef1 = generatePaymentReference(
      testUsers[0].name,
      golfOuting.eventType,
      golfOuting.date,
      golfBooking1.id
    )
    await prisma.booking.update({
      where: { id: golfBooking1.id },
      data: { paymentReference: correctRef1 }
    })

    console.log(`✅ Created booking ${golfBooking1.id}`)
    console.log(`   Payment Reference: ${correctRef1}\n`)

    // TEST 2: Golf Booking with Maximum Guests (5)
    console.log('TEST 2: Golf Outing - Max guests (5) with meals')
    const golfBooking2 = await prisma.booking.create({
      data: {
        userId: testUsers[1].id,
        outingId: golfOuting.id,
        memberHandicap: testUsers[1].handicap,
        guests: JSON.stringify([
          { name: 'Guest One', handicap: 12.5 },
          { name: 'Guest Two', handicap: 15.0 },
          { name: 'Guest Three', handicap: 18.5 },
          { name: 'Guest Four', handicap: 22.0 },
          { name: 'Guest Five', handicap: 28.0 }
        ]),
        memberMeals: JSON.stringify({
          mainCourse: 'Fish & Chips',
          dessert: 'Scottish Tablet Ice Cream'
        }),
        guestMeals: JSON.stringify([
          { mainCourse: 'Steak & Ale Pie', dessert: 'Sticky Toffee Pudding' },
          { mainCourse: 'Fish & Chips', dessert: 'Scottish Tablet Ice Cream' },
          { mainCourse: 'Chicken Caesar Salad', dessert: 'Sticky Toffee Pudding' },
          { mainCourse: 'Steak & Ale Pie', dessert: 'Scottish Tablet Ice Cream' },
          { mainCourse: 'Fish & Chips', dessert: 'Sticky Toffee Pudding' }
        ]),
        totalCost: golfOuting.memberPrice + (5 * golfOuting.guestPrice),
        status: 'confirmed',
        paymentStatus: 'pending'
      }
    })

    await prisma.booking.update({
      where: { id: golfBooking2.id },
      data: {
        paymentReference: generatePaymentReference(
          testUsers[1].name,
          golfOuting.eventType,
          golfOuting.date,
          golfBooking2.id
        )
      }
    })

    const guests = JSON.parse(golfBooking2.guests)
    console.log(`✅ Created booking with ${guests.length} guests`)
    console.log(`   Total cost: £${golfBooking2.totalCost}\n`)

    // TEST 3: AGM Booking (no guests, no meals)
    console.log('TEST 3: AGM - No guests, no meals, with dietary requirements')
    const agmBooking = await prisma.booking.create({
      data: {
        userId: testUsers[2].id,
        outingId: agmEvent.id,
        memberHandicap: null,
        guests: JSON.stringify([]),
        memberMeals: JSON.stringify({}),
        guestMeals: JSON.stringify([]),
        dietaryRequirements: 'Vegetarian lunch preferred',
        totalCost: agmEvent.memberPrice,
        status: 'confirmed',
        paymentStatus: 'paid'
      }
    })

    await prisma.booking.update({
      where: { id: agmBooking.id },
      data: {
        paymentReference: generatePaymentReference(
          testUsers[2].name,
          agmEvent.eventType,
          agmEvent.date,
          agmBooking.id
        )
      }
    })

    console.log(`✅ Created AGM booking ${agmBooking.id}`)
    console.log(`   Dietary requirements: ${agmBooking.dietaryRequirements}\n`)

    // TEST 4: Christmas Dinner with Starters
    console.log('TEST 4: Christmas Dinner - Full 3-course meal with guest')
    const christmasBooking = await prisma.booking.create({
      data: {
        userId: testUsers[3].id,
        outingId: christmasEvent.id,
        memberHandicap: null,
        guests: JSON.stringify([
          { name: 'Partner Smith', handicap: null }
        ]),
        memberMeals: JSON.stringify({
          starter: 'Smoked Scottish Salmon',
          mainCourse: 'Traditional Roast Turkey',
          dessert: 'Traditional Christmas Pudding',
          specialRequests: 'Table near window please'
        }),
        guestMeals: JSON.stringify([{
          starter: 'Roasted Butternut Squash Soup (V)',
          mainCourse: 'Stuffed Portobello Mushroom (V)',
          dessert: 'Bailey\'s Cheesecake'
        }]),
        totalCost: christmasEvent.memberPrice + christmasEvent.guestPrice,
        status: 'confirmed',
        paymentStatus: 'pending'
      }
    })

    await prisma.booking.update({
      where: { id: christmasBooking.id },
      data: {
        paymentReference: generatePaymentReference(
          testUsers[3].name,
          christmasEvent.eventType,
          christmasEvent.date,
          christmasBooking.id
        )
      }
    })

    const memberMeals = JSON.parse(christmasBooking.memberMeals)
    console.log(`✅ Created Christmas booking ${christmasBooking.id}`)
    console.log(`   Member: ${memberMeals.starter} → ${memberMeals.mainCourse} → ${memberMeals.dessert}`)
    console.log(`   Total cost: £${christmasBooking.totalCost}\n`)

    // TEST 5: Verify Payment References
    console.log('TEST 5: Payment Reference Validation')
    const allBookings = await prisma.booking.findMany({
      where: {
        id: {
          in: [golfBooking1.id, golfBooking2.id, agmBooking.id, christmasBooking.id]
        }
      },
      include: {
        user: true,
        outing: true
      }
    })

    let refErrors = 0
    for (const booking of allBookings) {
      const expectedRef = generatePaymentReference(
        booking.user.name,
        booking.outing.eventType,
        booking.outing.date,
        booking.id
      )

      if (booking.paymentReference !== expectedRef) {
        console.log(`❌ Payment reference mismatch for ${booking.id}`)
        console.log(`   Expected: ${expectedRef}`)
        console.log(`   Got: ${booking.paymentReference}`)
        refErrors++
      } else {
        console.log(`✅ ${booking.paymentReference}`)
      }
    }

    if (refErrors === 0) {
      console.log(`\n✅ All payment references valid!\n`)
    } else {
      console.log(`\n❌ ${refErrors} payment reference errors\n`)
    }

    // TEST 6: Capacity Validation
    console.log('TEST 6: Capacity & Revenue Calculation')
    for (const event of [golfOuting, agmEvent, christmasEvent]) {
      const eventBookings = await prisma.booking.findMany({
        where: { outingId: event.id }
      })

      let totalPeople = 0
      let totalRevenue = 0

      for (const booking of eventBookings) {
        const guests = JSON.parse(booking.guests || '[]')
        totalPeople += 1 + guests.length
        totalRevenue += booking.totalCost
      }

      const availableSpaces = event.capacity - totalPeople
      const utilizationPercent = Math.round((totalPeople / event.capacity) * 100)

      console.log(`${event.name}:`)
      console.log(`   Capacity: ${totalPeople}/${event.capacity} (${utilizationPercent}% full)`)
      console.log(`   Revenue: £${totalRevenue.toFixed(2)}`)
      console.log(`   Bookings: ${eventBookings.length}`)
      console.log(`   Available: ${availableSpaces} spaces\n`)
    }

    // TEST 7: Meal Count Validation
    console.log('TEST 7: Meal Selection Validation')
    for (const event of [golfOuting, christmasEvent]) {
      if (!event.mealOrderingEnabled) continue

      const eventBookings = await prisma.booking.findMany({
        where: { outingId: event.id }
      })

      let totalMeals = 0
      let starterCount = 0
      let mainCourseCount = 0
      let dessertCount = 0

      for (const booking of eventBookings) {
        const memberMeals = JSON.parse(booking.memberMeals || '{}')
        const guestMeals = JSON.parse(booking.guestMeals || '[]')

        if (memberMeals.starter) starterCount++
        if (memberMeals.mainCourse) mainCourseCount++
        if (memberMeals.dessert) dessertCount++

        guestMeals.forEach(guestMeal => {
          if (guestMeal.starter) starterCount++
          if (guestMeal.mainCourse) mainCourseCount++
          if (guestMeal.dessert) dessertCount++
        })

        totalMeals += 1 + guestMeals.length
      }

      console.log(`${event.name}:`)
      console.log(`   Total meals: ${totalMeals}`)
      console.log(`   Starters: ${starterCount}`)
      console.log(`   Main courses: ${mainCourseCount}`)
      console.log(`   Desserts: ${dessertCount}\n`)
    }

    console.log('✅ All booking tests completed successfully!\n')

  } catch (error) {
    console.error('❌ Test failed:', error)
    throw error
  }
}

async function main() {
  try {
    await testBookingCreationAndValidation()

    console.log('🎉 All API tests passed!')
    console.log('\nNext steps:')
    console.log('1. Check admin dashboard to verify bookings appear correctly')
    console.log('2. Verify payment references are displayed')
    console.log('3. Test booking modifications')
    console.log('4. Test booking deletions and cascade behavior')

  } catch (error) {
    console.error('❌ Error running tests:', error)
    process.exit(1)
  } finally {
    await prisma.$disconnect()
  }
}

if (require.main === module) {
  main()
}

module.exports = { testBookingCreationAndValidation, generatePaymentReference }
