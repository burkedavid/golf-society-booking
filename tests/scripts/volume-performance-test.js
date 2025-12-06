const { PrismaClient } = require('@prisma/client')

const prisma = new PrismaClient()

async function measureQueryPerformance() {
  console.log('⚡ Testing database query performance with volume data...')
  
  const tests = []
  
  // Test 1: Admin Dashboard Query Performance
  console.log('1. Admin Dashboard Queries:')
  
  const startDashboard = Date.now()
  
  const allOutings = await prisma.outing.findMany({
    include: {
      bookings: {
        include: {
          user: true
        }
      },
      _count: {
        select: {
          bookings: true
        }
      }
    },
    orderBy: {
      date: 'desc'
    }
  })
  
  const totalMembers = await prisma.user.count({
    where: {
      role: 'member'
    }
  })
  
  const totalBookings = await prisma.booking.count()
  
  const totalRevenue = await prisma.booking.aggregate({
    _sum: {
      totalCost: true
    }
  })
  
  const subscriptionStats = await prisma.user.groupBy({
    by: ['subscriptionPaid'],
    where: {
      role: 'member'
    },
    _count: {
      subscriptionPaid: true
    }
  })
  
  const dashboardTime = Date.now() - startDashboard
  console.log(`   ✓ Admin dashboard queries: ${dashboardTime}ms`)
  console.log(`   ✓ Found ${allOutings.length} events, ${totalMembers} members, ${totalBookings} bookings`)
  tests.push({ name: 'Admin Dashboard', time: dashboardTime, status: dashboardTime < 3000 ? 'PASS' : 'SLOW' })
  
  // Test 2: Member Dashboard Query Performance
  console.log('2. Member Dashboard Queries:')
  
  // Get a random volume member
  const sampleMember = await prisma.user.findFirst({
    where: { email: { contains: 'volume.' } }
  })
  
  if (sampleMember) {
    const startMember = Date.now()
    
    const memberBookings = await prisma.booking.findMany({
      where: {
        userId: sampleMember.id
      },
      include: {
        outing: true
      },
      orderBy: {
        createdAt: 'desc'
      }
    })
    
    // Filter for upcoming events (simulate member dashboard logic)
    const now = new Date()
    const upcomingBookings = memberBookings.filter(booking => new Date(booking.outing.date) >= now)
    
    const memberTime = Date.now() - startMember
    console.log(`   ✓ Member dashboard queries: ${memberTime}ms`)
    console.log(`   ✓ Found ${memberBookings.length} total bookings, ${upcomingBookings.length} upcoming`)
    tests.push({ name: 'Member Dashboard', time: memberTime, status: memberTime < 1000 ? 'PASS' : 'SLOW' })
  }
  
  // Test 3: Event Booking List Performance
  console.log('3. Event Booking List Queries:')
  
  const volumeEvents = await prisma.outing.findMany({
    where: { name: { contains: 'VOLUME TEST' } }
  })
  
  for (const event of volumeEvents) {
    const startEvent = Date.now()
    
    const eventBookings = await prisma.booking.findMany({
      where: { outingId: event.id },
      include: {
        user: true,
        outing: true
      },
      orderBy: {
        createdAt: 'desc'
      }
    })
    
    // Calculate people count (simulate admin booking page logic)
    const totalPeople = eventBookings.reduce((total, booking) => {
      const guests = JSON.parse(booking.guests || '[]')
      return total + 1 + guests.length
    }, 0)
    
    const eventTime = Date.now() - startEvent
    console.log(`   ✓ ${event.name}: ${eventTime}ms (${eventBookings.length} bookings, ${totalPeople} people)`)
    tests.push({ 
      name: `Event: ${event.eventType}`, 
      time: eventTime, 
      status: eventTime < 2000 ? 'PASS' : 'SLOW',
      bookings: eventBookings.length,
      people: totalPeople
    })
  }
  
  // Test 4: Search/Filter Performance
  console.log('4. Search and Filter Performance:')
  
  const startSearch = Date.now()
  
  // Simulate searching for members by name
  const nameSearch = await prisma.user.findMany({
    where: {
      AND: [
        { role: 'member' },
        { name: { contains: 'John', mode: 'insensitive' } }
      ]
    },
    orderBy: { name: 'asc' }
  })
  
  // Simulate filtering members by subscription status
  const subscriptionFilter = await prisma.user.findMany({
    where: {
      AND: [
        { role: 'member' },
        { subscriptionPaid: true }
      ]
    },
    orderBy: { memberNumber: 'asc' }
  })
  
  const searchTime = Date.now() - startSearch
  console.log(`   ✓ Member search queries: ${searchTime}ms`)
  console.log(`   ✓ Name search: ${nameSearch.length} results, Subscription filter: ${subscriptionFilter.length} results`)
  tests.push({ name: 'Search/Filter', time: searchTime, status: searchTime < 1500 ? 'PASS' : 'SLOW' })
  
  // Test 5: Complex Aggregation Performance
  console.log('5. Complex Aggregation Queries:')
  
  const startAgg = Date.now()
  
  // Revenue by event type
  const revenueByEventType = await prisma.booking.groupBy({
    by: ['outingId'],
    _sum: { totalCost: true },
    _count: { id: true }
  })
  
  // Payment status summary
  const paymentSummary = await prisma.booking.groupBy({
    by: ['paymentStatus'],
    _sum: { totalCost: true },
    _count: { id: true }
  })
  
  const aggTime = Date.now() - startAgg
  console.log(`   ✓ Aggregation queries: ${aggTime}ms`)
  tests.push({ name: 'Aggregations', time: aggTime, status: aggTime < 1000 ? 'PASS' : 'SLOW' })
  
  return tests
}

async function testUIScaling() {
  console.log('\n🖥️  Testing UI Scaling Scenarios...')
  
  // Get statistics for UI scaling assessment
  const volumeStats = await prisma.user.count({
    where: { email: { contains: 'volume.' } }
  })
  
  const volumeBookings = await prisma.booking.count({
    where: { user: { email: { contains: 'volume.' } } }
  })
  
  const events = await prisma.outing.findMany({
    where: { name: { contains: 'VOLUME TEST' } },
    include: {
      bookings: {
        include: { user: true }
      }
    }
  })
  
  console.log('UI Scaling Test Scenarios:')
  console.log('=' .repeat(30))
  
  for (const event of events) {
    const totalPeople = event.bookings.reduce((total, booking) => {
      const guests = JSON.parse(booking.guests || '[]')
      return total + 1 + guests.length
    }, 0)
    
    const bookingsWithMeals = event.bookings.filter(booking => {
      const meals = JSON.parse(booking.memberMeals || '{}')
      return Object.keys(meals).length > 0
    }).length
    
    console.log(`${event.eventType.toUpperCase()}:`)
    console.log(`  📝 Bookings: ${event.bookings.length}`)
    console.log(`  👥 Total People: ${totalPeople}/${event.capacity}`)
    console.log(`  🍽️  Meal Orders: ${bookingsWithMeals}`)
    console.log(`  💰 Revenue: £${event.bookings.reduce((sum, b) => sum + b.totalCost, 0).toFixed(2)}`)
    
    // UI scaling concerns
    const concerns = []
    if (event.bookings.length > 30) concerns.push('Long booking list')
    if (totalPeople > 40) concerns.push('Large capacity display')
    if (bookingsWithMeals > 25) concerns.push('Many meal details')
    
    if (concerns.length > 0) {
      console.log(`  ⚠️  UI Concerns: ${concerns.join(', ')}`)
    } else {
      console.log(`  ✅ UI should handle well`)
    }
    console.log('')
  }
  
  return {
    totalMembers: volumeStats,
    totalBookings: volumeBookings,
    events: events.map(e => ({
      type: e.eventType,
      bookings: e.bookings.length,
      capacity: e.capacity,
      revenue: e.bookings.reduce((sum, b) => sum + b.totalCost, 0)
    }))
  }
}

async function generatePerformanceReport() {
  console.log('📊 Generating Volume Performance Report...')
  
  const queryTests = await measureQueryPerformance()
  const uiScaling = await testUIScaling()
  
  console.log('\n' + '='.repeat(60))
  console.log('📈 VOLUME PERFORMANCE TEST REPORT')
  console.log('='.repeat(60))
  
  console.log('\n🚀 QUERY PERFORMANCE RESULTS:')
  console.log('-'.repeat(40))
  queryTests.forEach(test => {
    const status = test.status === 'PASS' ? '✅' : '⚠️'
    console.log(`${status} ${test.name}: ${test.time}ms`)
    if (test.bookings) console.log(`    (${test.bookings} bookings, ${test.people} people)`)
  })
  
  const slowQueries = queryTests.filter(t => t.status === 'SLOW')
  if (slowQueries.length > 0) {
    console.log(`\n⚠️  SLOW QUERIES (${slowQueries.length}):`)
    slowQueries.forEach(q => console.log(`   - ${q.name}: ${q.time}ms`))
  } else {
    console.log('\n✅ All queries performing within acceptable limits')
  }
  
  console.log('\n🖥️  UI SCALING ASSESSMENT:')
  console.log('-'.repeat(40))
  console.log(`📊 Data Volume:`)
  console.log(`   - Total Members: ${uiScaling.totalMembers}`)
  console.log(`   - Total Bookings: ${uiScaling.totalBookings}`)
  console.log(`   - Events Tested: ${uiScaling.events.length}`)
  
  console.log('\n📋 RECOMMENDATIONS:')
  console.log('-'.repeat(40))
  
  const maxQueryTime = Math.max(...queryTests.map(t => t.time))
  if (maxQueryTime > 3000) {
    console.log('⚠️  Consider database indexing improvements')
    console.log('⚠️  Implement query optimization for large datasets')
  }
  
  if (uiScaling.totalBookings > 100) {
    console.log('✅ Implement pagination for long booking lists')
    console.log('✅ Consider lazy loading for event details')
    console.log('✅ Add search/filter capabilities for member management')
  }
  
  const largeEvents = uiScaling.events.filter(e => e.bookings > 30)
  if (largeEvents.length > 0) {
    console.log('✅ Large events detected - ensure collapsible booking details')
    console.log('✅ Consider export functionality for booking management')
  }
  
  console.log('\n🎯 PRODUCTION READINESS:')
  console.log('-'.repeat(40))
  const passRate = queryTests.filter(t => t.status === 'PASS').length / queryTests.length
  console.log(`Query Performance: ${(passRate * 100).toFixed(0)}% within limits`)
  
  if (passRate >= 0.8 && maxQueryTime < 5000) {
    console.log('✅ SYSTEM READY for production volumes')
  } else {
    console.log('⚠️  Consider optimization before production deployment')
  }
  
  console.log('='.repeat(60))
  
  return {
    queryTests,
    uiScaling,
    performance: {
      passRate,
      maxQueryTime,
      averageQueryTime: queryTests.reduce((sum, t) => sum + t.time, 0) / queryTests.length
    }
  }
}

async function main() {
  try {
    const report = await generatePerformanceReport()
    console.log('\n🧪 Volume performance testing complete!')
    console.log('Check the report above for detailed performance metrics and recommendations.')
  } catch (error) {
    console.error('❌ Error running performance tests:', error)
  } finally {
    await prisma.$disconnect()
  }
}

if (require.main === module) {
  main()
}

module.exports = { 
  measureQueryPerformance,
  testUIScaling,
  generatePerformanceReport
}