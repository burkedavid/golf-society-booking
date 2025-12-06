const { PrismaClient } = require('@prisma/client')

const prisma = new PrismaClient()

async function cleanupTestData() {
  console.log('🧹 Cleaning up test data...')
  
  try {
    // Delete in proper order to respect foreign key constraints
    
    // 1. Delete test bookings
    const deletedBookings = await prisma.booking.deleteMany({
      where: {
        user: {
          email: { contains: 'test' }
        }
      }
    })
    console.log(`✓ Deleted ${deletedBookings.count} test bookings`)
    
    // 2. Delete test menus
    const deletedMenus = await prisma.menu.deleteMany({
      where: {
        outing: {
          name: { contains: 'TEST' }
        }
      }
    })
    console.log(`✓ Deleted ${deletedMenus.count} test menus`)
    
    // 3. Delete test outings
    const deletedOutings = await prisma.outing.deleteMany({
      where: {
        name: { contains: 'TEST' }
      }
    })
    console.log(`✓ Deleted ${deletedOutings.count} test outings`)
    
    // 4. Delete test users
    const deletedUsers = await prisma.user.deleteMany({
      where: {
        email: { contains: 'test' }
      }
    })
    console.log(`✓ Deleted ${deletedUsers.count} test users`)
    
    console.log('\n✅ Test data cleanup complete!')
    
    // Verify cleanup
    const remainingTestData = {
      users: await prisma.user.count({ where: { email: { contains: 'test' } } }),
      outings: await prisma.outing.count({ where: { name: { contains: 'TEST' } } }),
      bookings: await prisma.booking.count({ where: { user: { email: { contains: 'test' } } } }),
      menus: await prisma.menu.count({ where: { outing: { name: { contains: 'TEST' } } } })
    }
    
    const totalRemaining = Object.values(remainingTestData).reduce((sum, count) => sum + count, 0)
    
    if (totalRemaining === 0) {
      console.log('✅ All test data successfully removed')
    } else {
      console.log('⚠️ Some test data may still remain:')
      Object.entries(remainingTestData).forEach(([type, count]) => {
        if (count > 0) {
          console.log(`  - ${type}: ${count}`)
        }
      })
    }
    
    return {
      deleted: {
        users: deletedUsers.count,
        outings: deletedOutings.count,
        bookings: deletedBookings.count,
        menus: deletedMenus.count
      },
      remaining: remainingTestData
    }
    
  } catch (error) {
    console.error('❌ Error during cleanup:', error)
    throw error
  }
}

async function main() {
  try {
    const result = await cleanupTestData()
    console.log('\n📊 Cleanup Summary:')
    console.log(`Deleted: ${JSON.stringify(result.deleted, null, 2)}`)
    console.log(`Remaining: ${JSON.stringify(result.remaining, null, 2)}`)
  } catch (error) {
    console.error('❌ Cleanup failed:', error)
  } finally {
    await prisma.$disconnect()
  }
}

if (require.main === module) {
  main()
}

module.exports = { cleanupTestData }