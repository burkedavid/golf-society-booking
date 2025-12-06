const { setupTestData, createTestEvents } = require('./test-data-setup')
const { createTestBookings } = require('./test-bookings')
const { verifySystemIntegrity, generateTestReport } = require('./verify-system')
const { cleanupTestData } = require('./cleanup-test-data')

async function runFullTestSuite() {
  console.log('🚀 Starting Full End-to-End Test Suite')
  console.log('=' .repeat(60))
  
  const startTime = Date.now()
  
  try {
    // Step 1: Clean up any existing test data
    console.log('\n📋 Step 1: Initial Cleanup')
    try {
      await cleanupTestData()
    } catch (error) {
      console.log('No existing test data to clean up')
    }
    
    // Step 2: Set up test data
    console.log('\n📋 Step 2: Setting up test environment')
    await setupTestData()
    await createTestEvents()
    
    // Step 3: Create test bookings
    console.log('\n📋 Step 3: Creating test bookings')
    await createTestBookings()
    
    // Step 4: Verify system integrity
    console.log('\n📋 Step 4: Verifying system integrity')
    const stats = await generateTestReport()
    
    // Step 5: Manual testing instructions
    console.log('\n📋 Step 5: Manual Testing Instructions')
    console.log('=' .repeat(40))
    console.log('🔍 Now perform these manual tests:')
    console.log('')
    console.log('ADMIN TESTS:')
    console.log('1. Login as admin: admin@irishgolfsocietyscotland.com / admin123')
    console.log('2. Check admin dashboard shows correct statistics:')
    console.log(`   - Should show subscription status: some paid, some unpaid`)
    console.log(`   - Should show ${stats.events} upcoming events`)
    console.log(`   - Should show ${stats.bookings} total bookings`)
    console.log(`   - Should show £${stats.totalRevenue.toFixed(2)} revenue`)
    console.log('3. Check each event in admin dashboard shows correct booking counts')
    console.log('4. Visit /admin/bookings/[eventId] for each test event')
    console.log('5. Verify meal selections display correctly')
    console.log('')
    console.log('MEMBER TESTS:')
    console.log('6. Login as test.seamus@email.com / test123')
    console.log('7. Check member dashboard shows booked events')
    console.log('8. Check available events show correctly')
    console.log('9. Try to book an event (should work if registration open)')
    console.log('10. Visit /manage-booking/[bookingId] to modify a booking')
    console.log('')
    console.log('11. Repeat member tests for other test users:')
    console.log('    - test.paddy@email.com / test123 (unpaid subscription)')
    console.log('    - test.brendan@email.com / test123 (paid subscription)')  
    console.log('    - test.liam@email.com / test123 (unpaid subscription)')
    console.log('')
    console.log('SPECIFIC TESTS:')
    console.log('12. Golf Outing: Verify guests and meals display correctly')
    console.log('13. AGM: Verify no guest options, no meal options')
    console.log('14. Christmas Dinner: Verify starters, mains, desserts all work')
    console.log('15. Test booking modifications and cancellations')
    console.log('16. Verify subscription tracking in admin dashboard')
    
    const endTime = Date.now()
    const duration = ((endTime - startTime) / 1000).toFixed(2)
    
    console.log('\n✅ Automated test setup complete!')
    console.log(`⏱️ Setup completed in ${duration} seconds`)
    console.log('🎯 Ready for manual testing!')
    
    return {
      success: true,
      duration,
      stats
    }
    
  } catch (error) {
    console.error('\n❌ Test setup failed:', error)
    return {
      success: false,
      error: error.message
    }
  }
}

async function runTestAndCleanup() {
  console.log('🧪 Running full test cycle with cleanup')
  
  const result = await runFullTestSuite()
  
  if (result.success) {
    console.log('\n⏳ Waiting 30 seconds for manual testing...')
    console.log('Press Ctrl+C if you want to keep test data, or wait for auto-cleanup')
    
    // Wait for manual testing
    await new Promise(resolve => setTimeout(resolve, 30000))
    
    console.log('\n🧹 Auto-cleaning test data...')
    await cleanupTestData()
    console.log('✅ Test cycle complete!')
  }
  
  return result
}

// Export functions for individual use
module.exports = {
  runFullTestSuite,
  runTestAndCleanup
}

// Run if called directly
if (require.main === module) {
  const args = process.argv.slice(2)
  
  if (args.includes('--with-cleanup')) {
    runTestAndCleanup()
  } else {
    runFullTestSuite()
  }
}