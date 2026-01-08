const { PrismaClient } = require('@prisma/client')
const { checkDatabaseSafety } = require('../lib/db-safety.cjs')

const prisma = new PrismaClient()

/**
 * Manual cleanup script - deletes all data in correct order
 * Useful when safety system blocks db:reset on production-like databases
 */
async function manualCleanup() {
  // Safety check
  const isSafe = await checkDatabaseSafety('manual-cleanup.js', {
    allowProduction: true,  // Allow but require confirmation
    requireConfirmation: true
  })

  if (!isSafe) {
    await prisma.$disconnect()
    process.exit(1)
  }

  console.log('\n🧹 Starting manual cleanup...')
  console.log('=' .repeat(50))

  try {
    // Show current state
    const users = await prisma.user.count()
    const bookings = await prisma.booking.count()
    const outings = await prisma.outing.count()
    const menus = await prisma.menu.count()

    console.log('\n📊 Current database state:')
    console.log(`   Users: ${users}`)
    console.log(`   Bookings: ${bookings}`)
    console.log(`   Outings: ${outings}`)
    console.log(`   Menus: ${menus}`)

    // Delete in correct order (respecting foreign keys)
    console.log('\n🗑️  Deleting data in safe order...')

    console.log('   1. Deleting bookings...')
    await prisma.booking.deleteMany({})

    console.log('   2. Deleting menus...')
    await prisma.menu.deleteMany({})

    console.log('   3. Deleting outings...')
    await prisma.outing.deleteMany({})

    console.log('   4. Deleting users...')
    await prisma.user.deleteMany({})

    console.log('   5. Deleting common menu options...')
    await prisma.commonStarter.deleteMany({})
    await prisma.commonMainCourse.deleteMany({})
    await prisma.commonDessert.deleteMany({})

    console.log('\n✅ All data deleted!')

    // Verify empty state
    const finalUsers = await prisma.user.count()
    const finalBookings = await prisma.booking.count()
    const finalOutings = await prisma.outing.count()
    const finalMenus = await prisma.menu.count()

    console.log('\n📊 Final database state:')
    console.log(`   Users: ${finalUsers}`)
    console.log(`   Bookings: ${finalBookings}`)
    console.log(`   Outings: ${finalOutings}`)
    console.log(`   Menus: ${finalMenus}`)

    console.log('\n🎯 Database is now clean and ready for production seed!')

  } catch (error) {
    console.error('\n❌ Error during cleanup:', error.message)
    process.exit(1)
  } finally {
    await prisma.$disconnect()
  }
}

if (require.main === module) {
  manualCleanup()
}

module.exports = { manualCleanup }
