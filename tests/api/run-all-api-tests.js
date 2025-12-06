/**
 * API Test Runner - Runs All API Endpoint Tests
 *
 * Executes all API test suites in sequence and provides comprehensive report.
 */

const { testAuthAndProfile } = require('./test-auth-profile')
const { testMemberBookings } = require('./test-member-bookings')
const { testAdminMembers } = require('./test-admin-members')
const { testAdminOutingsAndBookings } = require('./test-admin-outings')
const { PrismaClient } = require('@prisma/client')

const prisma = new PrismaClient()

async function runAllAPITests() {
  console.log('\n')
  console.log('╔' + '═'.repeat(78) + '╗')
  console.log('║' + ' '.repeat(20) + 'COMPREHENSIVE API ENDPOINT TEST SUITE' + ' '.repeat(21) + '║')
  console.log('╚' + '═'.repeat(78) + '╝')
  console.log('\n')

  const startTime = Date.now()
  const allResults = []

  // Check if server is running
  console.log('🔍 Checking if development server is running...')
  try {
    const response = await fetch('http://localhost:3000')
    if (response.ok || response.status === 404) {
      console.log('✅ Development server is running\n')
    }
  } catch (error) {
    console.log('❌ Development server is not running!')
    console.log('   Please start the server with: npm run dev')
    console.log('   Then run this test suite again.\n')
    process.exit(1)
  }

  // Test Suite 1: Authentication & Profile
  try {
    console.log('\n📦 Running Test Suite 1/4: Authentication & Profile')
    const authResults = await testAuthAndProfile()
    allResults.push({
      name: 'Authentication & Profile',
      ...authResults
    })
  } catch (error) {
    console.error('❌ Auth & Profile test suite crashed:', error.message)
    allResults.push({
      name: 'Authentication & Profile',
      passed: 0,
      failed: 1,
      error: error.message
    })
  }

  // Test Suite 2: Member Bookings
  try {
    console.log('\n📦 Running Test Suite 2/4: Member Bookings')
    const bookingResults = await testMemberBookings()
    allResults.push({
      name: 'Member Bookings',
      ...bookingResults
    })
  } catch (error) {
    console.error('❌ Member Bookings test suite crashed:', error.message)
    allResults.push({
      name: 'Member Bookings',
      passed: 0,
      failed: 1,
      error: error.message
    })
  }

  // Test Suite 3: Admin Member Management
  try {
    console.log('\n📦 Running Test Suite 3/4: Admin Member Management')
    const adminMemberResults = await testAdminMembers()
    allResults.push({
      name: 'Admin Member Management',
      ...adminMemberResults
    })
  } catch (error) {
    console.error('❌ Admin Member Management test suite crashed:', error.message)
    allResults.push({
      name: 'Admin Member Management',
      passed: 0,
      failed: 1,
      error: error.message
    })
  }

  // Test Suite 4: Admin Outing & Booking Management
  try {
    console.log('\n📦 Running Test Suite 4/4: Admin Outing & Booking Management')
    const adminOutingResults = await testAdminOutingsAndBookings()
    allResults.push({
      name: 'Admin Outing & Booking Management',
      ...adminOutingResults
    })
  } catch (error) {
    console.error('❌ Admin Outing & Booking Management test suite crashed:', error.message)
    allResults.push({
      name: 'Admin Outing & Booking Management',
      passed: 0,
      failed: 1,
      error: error.message
    })
  }

  const endTime = Date.now()
  const duration = ((endTime - startTime) / 1000).toFixed(2)

  // Calculate totals
  const totalPassed = allResults.reduce((sum, r) => sum + r.passed, 0)
  const totalFailed = allResults.reduce((sum, r) => sum + r.failed, 0)
  const totalTests = totalPassed + totalFailed
  const successRate = Math.round((totalPassed / totalTests) * 100)

  // Print Final Report
  console.log('\n\n')
  console.log('╔' + '═'.repeat(78) + '╗')
  console.log('║' + ' '.repeat(25) + 'FINAL TEST REPORT' + ' '.repeat(36) + '║')
  console.log('╚' + '═'.repeat(78) + '╝')
  console.log('\n')

  console.log('📊 TEST SUITE BREAKDOWN:')
  console.log('-'.repeat(80))
  allResults.forEach((result, index) => {
    const rate = result.passed + result.failed > 0 ?
      Math.round((result.passed / (result.passed + result.failed)) * 100) : 0
    const status = result.error ? '💥 CRASHED' :
      (result.failed === 0 ? '✅ PASSED' : '⚠️  PARTIAL')

    console.log(`${index + 1}. ${result.name}`)
    console.log(`   Status: ${status}`)
    if (result.error) {
      console.log(`   Error: ${result.error}`)
    } else {
      console.log(`   Passed: ${result.passed} | Failed: ${result.failed} | Success Rate: ${rate}%`)
    }
    console.log()
  })

  console.log('═'.repeat(80))
  console.log('\n📈 OVERALL STATISTICS:')
  console.log('-'.repeat(80))
  console.log(`Total Tests Run:     ${totalTests}`)
  console.log(`Tests Passed:        ${totalPassed} ✅`)
  console.log(`Tests Failed:        ${totalFailed} ❌`)
  console.log(`Success Rate:        ${successRate}%`)
  console.log(`Execution Time:      ${duration}s`)
  console.log('-'.repeat(80))

  if (successRate === 100) {
    console.log('\n🎉 ALL TESTS PASSED! Your API is working perfectly!')
  } else if (successRate >= 90) {
    console.log('\n✅ GREAT! Most tests passed. Check the failures above.')
  } else if (successRate >= 70) {
    console.log('\n⚠️  NEEDS ATTENTION. Several tests failed.')
  } else {
    console.log('\n❌ CRITICAL. Many tests failed. Please review the API implementation.')
  }

  console.log('\n')
  console.log('═'.repeat(80))

  return {
    allResults,
    totalPassed,
    totalFailed,
    totalTests,
    successRate,
    duration
  }
}

async function main() {
  try {
    const results = await runAllAPITests()
    process.exit(results.totalFailed > 0 ? 1 : 0)
  } catch (error) {
    console.error('❌ Test runner failed:', error)
    process.exit(1)
  } finally {
    await prisma.$disconnect()
  }
}

if (require.main === module) {
  main()
}

module.exports = { runAllAPITests }
