const { PrismaClient } = require('@prisma/client')
const { execSync } = require('child_process')
const { checkDatabaseSafety } = require('../lib/db-safety.cjs')

const prisma = new PrismaClient()

async function resetToSeedData() {
  // Safety check - block production, require confirmation for development
  const isSafe = await checkDatabaseSafety('npm run db:reset', {
    allowProduction: false,
    requireConfirmation: true
  })

  if (!isSafe) {
    await prisma.$disconnect()
    process.exit(1)
  }

  console.log('🔄 Resetting database to clean seed data...')
  console.log('=' .repeat(50))

  try {
    // Step 1: Show current state
    console.log('📊 Current database state:')
    const currentUsers = await prisma.user.count()
    const currentOutings = await prisma.outing.count() 
    const currentBookings = await prisma.booking.count()
    const currentMenus = await prisma.menu.count()
    
    console.log(`   Users: ${currentUsers}`)
    console.log(`   Outings: ${currentOutings}`)
    console.log(`   Bookings: ${currentBookings}`)
    console.log(`   Menus: ${currentMenus}`)
    
    // Step 2: Force reset database
    console.log('\n🗑️  Dropping all data...')
    console.log('   Running: npx prisma db push --force-reset')
    execSync('npx prisma db push --force-reset', { 
      stdio: ['pipe', 'pipe', 'pipe'],
      cwd: process.cwd()
    })
    console.log('   ✅ Database reset complete')
    
    // Step 3: Re-seed with clean data
    console.log('\n🌱 Re-seeding with clean data...')
    console.log('   Running: npm run db:seed')
    const seedOutput = execSync('npm run db:seed', { 
      encoding: 'utf-8',
      cwd: process.cwd()
    })
    console.log('   ✅ Seeding complete')
    
    // Step 4: Verify final state
    console.log('\n✅ Final clean state:')
    const finalUsers = await prisma.user.count()
    const finalOutings = await prisma.outing.count()
    const finalBookings = await prisma.booking.count()
    const finalMenus = await prisma.menu.count()
    
    console.log(`   👥 Users: ${finalUsers} (1 admin + 5 members)`)
    console.log(`   🏌️ Outings: ${finalOutings} (seed events only)`)
    console.log(`   📝 Bookings: ${finalBookings} (clean slate)`)
    console.log(`   🍽️ Menus: ${finalMenus} (for seed events)`)
    
    console.log('\n🎯 Available Login Credentials:')
    console.log('   Admin: admin@irishgolfsocietyscotland.com / admin123')
    console.log('   Members: seamus@email.com, paddy@email.com, brendan@email.com,')
    console.log('           liam@email.com, declan@email.com (all with password: member123)')
    
    console.log('\n🚀 Database successfully reset to clean seed state!')
    
  } catch (error) {
    console.error('❌ Error resetting database:', error.message)
    process.exit(1)
  } finally {
    await prisma.$disconnect()
  }
}

if (require.main === module) {
  resetToSeedData()
}

module.exports = { resetToSeedData }