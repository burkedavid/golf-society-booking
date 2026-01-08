const { PrismaClient } = require('@prisma/client')

const prisma = new PrismaClient()

/**
 * Cleanup script for orphaned E2E test outings
 * Deletes outings with names matching E2E test patterns
 */
async function cleanupTestOutings() {
  console.log('\n🧹 Cleaning up orphaned E2E test outings...')
  console.log('=' .repeat(50))

  try {
    // Find all E2E test outings
    const testOutings = await prisma.outing.findMany({
      where: {
        OR: [
          { name: { startsWith: 'E2E' } },
          { name: { startsWith: 'Draft Outing' } },
          { name: { contains: 'Test Outing' } }
        ]
      },
      select: { id: true, name: true }
    })

    console.log(`\n📊 Found ${testOutings.length} orphaned test outings:`)
    testOutings.forEach(o => console.log(`   - ${o.name}`))

    if (testOutings.length === 0) {
      console.log('\n✅ No orphaned test outings to clean up!')
      await prisma.$disconnect()
      return
    }

    const outingIds = testOutings.map(o => o.id)

    // Delete related data in correct order
    console.log('\n🗑️  Deleting related data...')

    // Delete scores for these outings
    const deletedScores = await prisma.score.deleteMany({
      where: { outingId: { in: outingIds } }
    })
    console.log(`   - Deleted ${deletedScores.count} scores`)

    // Delete bookings for these outings
    const deletedBookings = await prisma.booking.deleteMany({
      where: { outingId: { in: outingIds } }
    })
    console.log(`   - Deleted ${deletedBookings.count} bookings`)

    // Delete menus for these outings
    const deletedMenus = await prisma.menu.deleteMany({
      where: { outingId: { in: outingIds } }
    })
    console.log(`   - Deleted ${deletedMenus.count} menus`)

    // Delete the outings themselves
    const deletedOutings = await prisma.outing.deleteMany({
      where: { id: { in: outingIds } }
    })
    console.log(`   - Deleted ${deletedOutings.count} outings`)

    console.log('\n✅ Cleanup complete!')

  } catch (error) {
    console.error('\n❌ Error during cleanup:', error.message)
    process.exit(1)
  } finally {
    await prisma.$disconnect()
  }
}

cleanupTestOutings()
