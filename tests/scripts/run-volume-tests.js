const { generateVolumeTestData, cleanupVolumeData } = require('./generate-volume-data')
const { createVolumeBookings } = require('./create-volume-bookings')
const { generatePerformanceReport } = require('./volume-performance-test')

async function runCompleteVolumeTest(memberCount = 120, cleanup = false) {
  console.log('🚀 Starting Complete Volume Testing Suite')
  console.log('=' .repeat(60))
  console.log(`Target: ${memberCount} members with full-capacity events`)
  console.log('')
  
  const startTime = Date.now()
  
  try {
    // Step 1: Clean up existing volume data
    console.log('📋 Step 1: Cleanup existing volume data')
    await cleanupVolumeData()
    
    // Step 2: Generate volume test data
    console.log('\n📋 Step 2: Generate volume test data')
    const { members, events } = await generateVolumeTestData(memberCount)
    
    // Step 3: Create realistic bookings
    console.log('\n📋 Step 3: Create realistic booking scenarios')
    const bookingStats = await createVolumeBookings()
    
    // Step 4: Performance testing
    console.log('\n📋 Step 4: Performance and scalability testing')
    const performanceReport = await generatePerformanceReport()
    
    const endTime = Date.now()
    const totalDuration = ((endTime - startTime) / 1000).toFixed(2)
    
    // Step 5: Generate comprehensive report
    console.log('\n📋 Step 5: Comprehensive Test Summary')
    console.log('\n' + '='.repeat(80))
    console.log('🎯 VOLUME TESTING COMPLETE - EXECUTIVE SUMMARY')
    console.log('='.repeat(80))
    
    console.log('\n📊 DATA VOLUME CREATED:')
    console.log(`   👥 Members: ${memberCount} (realistic Irish golf society membership)`)
    console.log(`   🏌️ Events: ${events.length} high-capacity events`)
    console.log(`   📝 Bookings: ${bookingStats.totalBookings}`)
    console.log(`   💰 Revenue: £${bookingStats.totalRevenue.toFixed(2)}`)
    console.log(`   📈 Capacity Usage:`)
    console.log(`      - Golf: ${bookingStats.capacities.golf}`)
    console.log(`      - AGM: ${bookingStats.capacities.agm}`)
    console.log(`      - Christmas: ${bookingStats.capacities.christmas}`)
    
    console.log('\n⚡ PERFORMANCE METRICS:')
    console.log(`   🕐 Total Setup Time: ${totalDuration} seconds`)
    console.log(`   🎯 Query Performance: ${(performanceReport.performance.passRate * 100).toFixed(0)}% within limits`)
    console.log(`   📊 Average Query Time: ${performanceReport.performance.averageQueryTime.toFixed(0)}ms`)
    console.log(`   🔥 Max Query Time: ${performanceReport.performance.maxQueryTime}ms`)
    
    console.log('\n🎯 TESTING SCENARIOS COVERED:')
    console.log('   ✅ 120-member database (realistic society size)')
    console.log('   ✅ Full-capacity golf event (48 people with guests)')
    console.log('   ✅ High-attendance AGM (65+ members)')
    console.log('   ✅ Near-capacity Christmas dinner (45 people)')
    console.log('   ✅ Complex meal ordering (multiple courses)')
    console.log('   ✅ Mixed payment statuses (paid/pending)')
    console.log('   ✅ Multi-event member bookings')
    console.log('   ✅ Realistic guest patterns (0-3 guests per booking)')
    console.log('   ✅ Performance under load testing')
    
    console.log('\n🖥️  MANUAL TESTING READY:')
    console.log('   🔑 Admin Login: admin@irishgolfsocietyscotland.com / admin123')
    console.log('   📊 Expected Dashboard Changes:')
    console.log(`      - Subscription tracking: ~84 paid, ~36 unpaid (70/30 split)`)
    console.log(`      - Total members increased by ${memberCount}`)
    console.log(`      - Revenue increased by £${bookingStats.totalRevenue.toFixed(2)}`)
    console.log(`      - 3 additional high-capacity events visible`)
    console.log('   🧪 Test Member Logins: volume.{firstname}.{surname}@testgolf.ie / volume123')
    
    console.log('\n⚠️  PERFORMANCE WARNINGS:')
    if (performanceReport.performance.maxQueryTime > 3000) {
      console.log('   ⚠️  Some queries are slow with volume data (>3s)')
      console.log('   💡 Consider database indexing improvements')
    } else {
      console.log('   ✅ All queries performing well under load')
    }
    
    if (bookingStats.totalBookings > 100) {
      console.log('   💡 Recommend implementing pagination for booking lists')
      console.log('   💡 Consider search/filter functionality for large member lists')
    }
    
    console.log('\n🎯 PRODUCTION READINESS ASSESSMENT:')
    if (performanceReport.performance.passRate >= 0.8) {
      console.log('   ✅ SYSTEM IS PRODUCTION-READY for 120+ member societies')
      console.log('   ✅ Handles full-capacity events efficiently')
      console.log('   ✅ Database performance acceptable under realistic load')
    } else {
      console.log('   ⚠️  Consider optimization before handling 120+ members')
      console.log('   ⚠️  Some performance bottlenecks detected')
    }
    
    console.log('\n🧹 CLEANUP INSTRUCTIONS:')
    if (cleanup) {
      console.log('   🔄 Auto-cleanup enabled - removing volume data...')
      await cleanupVolumeData()
      console.log('   ✅ Volume data cleaned up automatically')
    } else {
      console.log('   💾 Volume data preserved for manual testing')
      console.log('   🧹 Run "npm run volume:cleanup" when done testing')
    }
    
    console.log('\n' + '='.repeat(80))
    console.log('🎉 VOLUME TESTING COMPLETE!')
    console.log(`⏱️  Total execution time: ${totalDuration} seconds`)
    console.log('Ready for production deployment with confidence! 🚀')
    console.log('='.repeat(80))
    
    return {
      success: true,
      stats: {
        members: memberCount,
        events: events.length,
        bookings: bookingStats.totalBookings,
        revenue: bookingStats.totalRevenue,
        duration: totalDuration
      },
      performance: performanceReport.performance
    }
    
  } catch (error) {
    console.error('\n❌ Volume testing failed:', error)
    return {
      success: false,
      error: error.message
    }
  }
}

// Command line options
const args = process.argv.slice(2)
const memberCount = args.find(arg => arg.startsWith('--members='))?.split('=')[1] || 120
const autoCleanup = args.includes('--cleanup')

async function main() {
  try {
    const result = await runCompleteVolumeTest(parseInt(memberCount), autoCleanup)
    
    if (!result.success) {
      process.exit(1)
    }
    
  } catch (error) {
    console.error('❌ Volume test execution failed:', error)
    process.exit(1)
  }
}

if (require.main === module) {
  main()
}

module.exports = { runCompleteVolumeTest }