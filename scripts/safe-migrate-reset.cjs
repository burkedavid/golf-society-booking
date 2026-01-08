const { execSync } = require('child_process')
const { checkDatabaseSafety } = require('../lib/db-safety.cjs')

/**
 * Safe wrapper for 'npx prisma migrate reset'
 *
 * EXTREMELY DANGEROUS: This command:
 * - Deletes ALL data in your database
 * - Drops all tables
 * - Reapplies all migrations from scratch
 * - Runs seed scripts
 *
 * NEVER run this in production!
 */
async function safeMigrateReset() {
  // Safety check - block production, require confirmation for development
  const isSafe = await checkDatabaseSafety('npx prisma migrate reset', {
    allowProduction: false,
    requireConfirmation: true
  })

  if (!isSafe) {
    process.exit(1)
  }

  console.log('\n🔄 Running: npx prisma migrate reset')
  console.log('\n⚠️  This will:')
  console.log('   1. DELETE ALL DATA in your database')
  console.log('   2. Drop all tables')
  console.log('   3. Reapply migrations from scratch')
  console.log('   4. Run seed scripts\n')

  try {
    execSync('npx prisma migrate reset --force', {
      stdio: 'inherit',
      cwd: process.cwd()
    })

    console.log('\n✅ Database reset complete!')
    console.log('   All migrations reapplied and database seeded.\n')

  } catch (error) {
    console.error('\n❌ Error running migrate reset:', error.message)
    process.exit(1)
  }
}

if (require.main === module) {
  safeMigrateReset()
}

module.exports = { safeMigrateReset }
