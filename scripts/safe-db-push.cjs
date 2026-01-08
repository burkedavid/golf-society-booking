const { execSync } = require('child_process')
const { checkDatabaseSafety } = require('../lib/db-safety.cjs')

/**
 * Safe wrapper for 'npx prisma db push'
 *
 * WARNING: This command bypasses migrations and should only be used in development
 * For production, always use: npx prisma migrate deploy
 */
async function safeDbPush() {
  // Safety check - block production, require confirmation for development
  const isSafe = await checkDatabaseSafety('npx prisma db push', {
    allowProduction: false,
    requireConfirmation: true
  })

  if (!isSafe) {
    process.exit(1)
  }

  console.log('\n📦 Running: npx prisma db push\n')

  try {
    execSync('npx prisma db push', {
      stdio: 'inherit',
      cwd: process.cwd()
    })

    console.log('\n✅ Database schema pushed successfully!')
    console.log('\n⚠️  Remember: This bypasses migrations.')
    console.log('   For production, use: npx prisma migrate deploy\n')

  } catch (error) {
    console.error('\n❌ Error running db push:', error.message)
    process.exit(1)
  }
}

if (require.main === module) {
  safeDbPush()
}

module.exports = { safeDbPush }
