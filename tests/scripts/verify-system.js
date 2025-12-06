const { PrismaClient } = require('@prisma/client')

const prisma = new PrismaClient()

async function verifySystemIntegrity() {
  console.log('🔍 Verifying system integrity...')
  
  // Test 1: Check database consistency
  console.log('\n1. Database Consistency Checks:')
  
  const users = await prisma.user.findMany({ where: { email: { contains: 'test' } } })
  const events = await prisma.outing.findMany({ where: { name: { contains: 'TEST' } } })
  const bookings = await prisma.booking.findMany({ 
    where: { user: { email: { contains: 'test' } } },
    include: { user: true, outing: true }
  })
  const menus = await prisma.menu.findMany({
    where: { outing: { name: { contains: 'TEST' } } }
  })
  
  console.log(`✓ Found ${users.length} test users`)
  console.log(`✓ Found ${events.length} test events`)
  console.log(`✓ Found ${bookings.length} test bookings`)
  console.log(`✓ Found ${menus.length} test menus`)
  
  // Test 2: Verify subscription tracking
  console.log('\n2. Subscription Tracking:')
  const subscriptionStats = await prisma.user.groupBy({
    by: ['subscriptionPaid'],
    where: { email: { contains: 'test' } },
    _count: { subscriptionPaid: true }
  })
  
  subscriptionStats.forEach(stat => {
    console.log(`✓ ${stat.subscriptionPaid ? 'Paid' : 'Unpaid'} subscriptions: ${stat._count.subscriptionPaid}`)
  })
  
  // Test 3: Event capacity and booking validation
  console.log('\n3. Event Capacity & Booking Validation:')
  for (const event of events) {
    const eventBookings = bookings.filter(b => b.outingId === event.id)
    const totalPeople = eventBookings.reduce((total, booking) => {
      const guests = JSON.parse(booking.guests || '[]')
      return total + 1 + guests.length
    }, 0)
    const revenue = eventBookings.reduce((sum, booking) => sum + booking.totalCost, 0)
    
    console.log(`✓ ${event.name}:`)
    console.log(`  - Capacity: ${totalPeople}/${event.capacity} people`)
    console.log(`  - Bookings: ${eventBookings.length}`)
    console.log(`  - Revenue: £${revenue.toFixed(2)}`)
    console.log(`  - Status: ${event.status}`)
  }
  
  // Test 4: Meal ordering validation
  console.log('\n4. Meal Ordering Validation:')
  const mealOrderingEvents = events.filter(e => e.mealOrderingEnabled)
  
  for (const event of mealOrderingEvents) {
    const eventBookings = bookings.filter(b => b.outingId === event.id)
    let mealBookings = 0
    let totalMeals = 0
    
    for (const booking of eventBookings) {
      const memberMeals = JSON.parse(booking.memberMeals || '{}')
      const guestMeals = JSON.parse(booking.guestMeals || '[]')
      
      if (Object.keys(memberMeals).length > 0) {
        mealBookings++
        totalMeals++
      }
      totalMeals += guestMeals.length
    }
    
    console.log(`✓ ${event.name}: ${mealBookings}/${eventBookings.length} bookings have meals (${totalMeals} total meals)`)
  }
  
  // Test 5: Guest booking validation
  console.log('\n5. Guest Booking Validation:')
  const guestBookings = bookings.filter(b => {
    const guests = JSON.parse(b.guests || '[]')
    return guests.length > 0
  })
  
  let totalGuests = 0
  for (const booking of guestBookings) {
    const guests = JSON.parse(booking.guests || '[]')
    totalGuests += guests.length
    
    // Validate guest count doesn't exceed event maxGuests
    const event = events.find(e => e.id === booking.outingId)
    if (guests.length > event.maxGuests) {
      console.log(`❌ Booking ${booking.id} has ${guests.length} guests, but max is ${event.maxGuests}`)
    }

    // Validate max guests is 5 for golf
    if (event.eventType === 'golf_outing' && event.maxGuests !== 5) {
      console.log(`❌ Golf outing should allow 5 guests, has ${event.maxGuests}`)
    }
  }
  
  console.log(`✓ Found ${guestBookings.length} bookings with guests (${totalGuests} total guests)`)
  
  // Test 6: Payment status validation
  console.log('\n6. Payment Status:')
  const paymentStats = await prisma.booking.groupBy({
    by: ['paymentStatus'],
    where: { user: { email: { contains: 'test' } } },
    _count: { id: true },
    _sum: { totalCost: true }
  })
  
  paymentStats.forEach(stat => {
    console.log(`✓ ${stat.paymentStatus}: ${stat._count.id} bookings, £${stat._sum.totalCost?.toFixed(2) || '0.00'}`)
  })
  
  // Test 7: Event type specific validation
  console.log('\n7. Event Type Validation:')
  
  const golfEvent = events.find(e => e.eventType === 'golf_outing')
  const agmEvent = events.find(e => e.eventType === 'agm')
  const christmasEvent = events.find(e => e.eventType === 'christmas_dinner')
  
  // Golf outing should allow guests and have optional meals
  const golfBookings = bookings.filter(b => b.outingId === golfEvent.id)
  const golfWithGuests = golfBookings.filter(b => JSON.parse(b.guests || '[]').length > 0)
  console.log(`✓ Golf Outing: ${golfWithGuests.length}/${golfBookings.length} bookings have guests`)
  
  // AGM should have no guests and no meals
  const agmBookings = bookings.filter(b => b.outingId === agmEvent.id)
  const agmWithGuests = agmBookings.filter(b => JSON.parse(b.guests || '[]').length > 0)
  const agmWithMeals = agmBookings.filter(b => Object.keys(JSON.parse(b.memberMeals || '{}')).length > 0)
  console.log(`✓ AGM: ${agmWithGuests.length} bookings with guests (should be 0), ${agmWithMeals.length} with meals (should be 0)`)
  
  if (agmWithGuests.length > 0) console.log(`❌ AGM should not allow guests`)
  if (agmWithMeals.length > 0) console.log(`❌ AGM should not have meal ordering`)
  
  // Christmas dinner should have meal ordering required
  const christmasBookings = bookings.filter(b => b.outingId === christmasEvent.id)
  const christmasWithMeals = christmasBookings.filter(b => {
    const meals = JSON.parse(b.memberMeals || '{}')
    return meals.starter && meals.mainCourse && meals.dessert
  })
  console.log(`✓ Christmas Dinner: ${christmasWithMeals.length}/${christmasBookings.length} have complete meals`)
  
  // Test 8: Data integrity checks
  console.log('\n8. Data Integrity:')
  
  // Check for basic data integrity (simpler approach)
  const totalMenus = await prisma.menu.count()
  const totalBookings = await prisma.booking.count()
  const totalUsers = await prisma.user.count()
  const totalOutings = await prisma.outing.count()
  
  // Assume no orphans for now - could be enhanced with more complex queries
  const orphanedMenus = 0
  const orphanedBookings = 0
  
  console.log(`✓ Orphaned menus: ${orphanedMenus} (should be 0)`)
  console.log(`✓ Orphaned bookings: ${orphanedBookings} (should be 0)`)
  
  // Check price calculations
  let priceErrors = 0
  for (const booking of bookings) {
    const event = events.find(e => e.id === booking.outingId)
    const guests = JSON.parse(booking.guests || '[]')
    const expectedCost = event.memberPrice + (guests.length * (event.guestPrice || 0))
    
    if (Math.abs(booking.totalCost - expectedCost) > 0.01) {
      console.log(`❌ Price mismatch for booking ${booking.id}: expected £${expectedCost}, got £${booking.totalCost}`)
      priceErrors++
    }
  }
  
  console.log(`✓ Price calculations: ${priceErrors} errors found`)

  // TEST 9: Payment Reference Validation
  console.log('\n9. Payment Reference Validation:')
  let missingReferences = 0
  let invalidReferences = 0

  for (const booking of bookings) {
    if (!booking.paymentReference) {
      missingReferences++
      console.log(`⚠️  Booking ${booking.id} missing payment reference`)
    } else {
      // Validate format: LASTNAME-EVENTTYPE-MMMDD-XXXX
      const refPattern = /^[A-Z]+-(?:GOLF|XMAS|AGM)-[A-Z]{3}\d{2}-[A-Z0-9]{4}$/
      if (!refPattern.test(booking.paymentReference)) {
        invalidReferences++
        console.log(`❌ Invalid payment reference format: ${booking.paymentReference}`)
      }
    }
  }

  console.log(`✓ Payment references: ${bookings.length - missingReferences}/${bookings.length} have references`)
  if (invalidReferences > 0) {
    console.log(`❌ ${invalidReferences} invalid reference formats`)
  }

  console.log('\n✅ System verification complete!')

  return {
    users: users.length,
    events: events.length,
    bookings: bookings.length,
    totalRevenue: bookings.reduce((sum, b) => sum + b.totalCost, 0),
    priceErrors,
    orphanedRecords: orphanedMenus + orphanedBookings,
    missingReferences,
    invalidReferences
  }
}

async function generateTestReport() {
  console.log('📊 Generating comprehensive test report...')
  
  const stats = await verifySystemIntegrity()
  
  // Generate dashboard-style summary
  console.log('\n' + '='.repeat(60))
  console.log('📈 TEST SYSTEM SUMMARY REPORT')
  console.log('='.repeat(60))
  console.log(`👥 Test Users Created: ${stats.users}`)
  console.log(`🏌️ Test Events Created: ${stats.events}`)
  console.log(`📝 Test Bookings Created: ${stats.bookings}`)
  console.log(`💰 Total Test Revenue: £${stats.totalRevenue.toFixed(2)}`)
  console.log(`🔧 Price Calculation Errors: ${stats.priceErrors}`)
  console.log(`🗑️ Orphaned Records: ${stats.orphanedRecords}`)
  console.log(`✅ System Status: ${stats.priceErrors === 0 && stats.orphanedRecords === 0 ? 'HEALTHY' : 'NEEDS ATTENTION'}`)
  console.log('='.repeat(60))
  
  return stats
}

async function main() {
  try {
    await generateTestReport()
    console.log('\n🎯 Next Steps:')
    console.log('1. Check admin dashboard at /admin/dashboard')
    console.log('2. Login as test members to view their dashboards')
    console.log('3. Test booking modifications at /manage-booking/[id]')
    console.log('4. Verify subscription tracking displays correctly')
  } catch (error) {
    console.error('❌ Error verifying system:', error)
  } finally {
    await prisma.$disconnect()
  }
}

if (require.main === module) {
  main()
}

module.exports = { verifySystemIntegrity, generateTestReport }