const readline = require('readline')

/**
 * Database Safety Module
 * Prevents accidental data destruction in production environments
 */

/**
 * Detects if we're running against a production database
 * Checks for indicators like:
 * - NODE_ENV === 'production'
 * - DATABASE_URL contains production keywords (neon.tech, vercel, prod)
 * - Not localhost/127.0.0.1
 */
function isProductionDatabase() {
  const dbUrl = process.env.DATABASE_URL || ''
  const nodeEnv = process.env.NODE_ENV || 'development'

  // Check NODE_ENV
  if (nodeEnv === 'production') {
    return true
  }

  // Check if DATABASE_URL contains production indicators
  const productionIndicators = [
    'neon.tech',
    'vercel.app',
    '.prod',
    '-prod.',
    'production',
    'aws.com',
    'azure.com',
    'gcp.com'
  ]

  const hasProductionIndicator = productionIndicators.some(indicator =>
    dbUrl.toLowerCase().includes(indicator)
  )

  // Check if NOT localhost
  const isLocalhost = dbUrl.includes('localhost') || dbUrl.includes('127.0.0.1')

  return hasProductionIndicator && !isLocalhost
}

/**
 * Gets the database connection info for display
 */
function getDatabaseInfo() {
  const dbUrl = process.env.DATABASE_URL || 'NOT SET'
  const nodeEnv = process.env.NODE_ENV || 'development'

  // Mask password in URL for display
  let maskedUrl = dbUrl
  if (dbUrl.includes('@')) {
    const parts = dbUrl.split('@')
    const userPass = parts[0].split(':')
    if (userPass.length >= 3) {
      maskedUrl = `${userPass[0]}:${userPass[1]}:****@${parts[1]}`
    }
  }

  return {
    environment: nodeEnv,
    databaseUrl: maskedUrl,
    isProduction: isProductionDatabase()
  }
}

/**
 * Prompts user for confirmation before proceeding
 * @param {string} message - Warning message to display
 * @returns {Promise<boolean>} - true if user confirms, false otherwise
 */
function askForConfirmation(message) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout
    })

    rl.question(`${message}\n\nType 'yes' to confirm: `, (answer) => {
      rl.close()
      resolve(answer.toLowerCase() === 'yes')
    })
  })
}

/**
 * Enforces safety check for destructive database operations
 * @param {string} operationName - Name of the operation (e.g., "db:seed", "db:reset")
 * @param {object} options - Options
 * @param {boolean} options.allowProduction - Whether to allow this in production at all
 * @param {boolean} options.requireConfirmation - Whether to require user confirmation
 * @returns {Promise<boolean>} - true if safe to proceed, false otherwise
 */
async function checkDatabaseSafety(operationName, options = {}) {
  const {
    allowProduction = false,
    requireConfirmation = true
  } = options

  const dbInfo = getDatabaseInfo()

  console.log('\n' + '='.repeat(70))
  console.log('🛡️  DATABASE SAFETY CHECK')
  console.log('='.repeat(70))
  console.log(`Operation: ${operationName}`)
  console.log(`Environment: ${dbInfo.environment}`)
  console.log(`Database: ${dbInfo.databaseUrl}`)
  console.log(`Production Database: ${dbInfo.isProduction ? '⚠️  YES' : '✅ NO'}`)
  console.log('='.repeat(70))

  // Block production if not allowed
  if (dbInfo.isProduction && !allowProduction) {
    console.error('\n❌ OPERATION BLOCKED!')
    console.error(`This operation (${operationName}) is NEVER allowed on production databases.`)
    console.error('\nReason: This operation deletes or overwrites data.')
    console.error('\nIf you need to modify production data:')
    console.error('  1. Use database migrations (npx prisma migrate dev)')
    console.error('  2. Use the admin interface to add data')
    console.error('  3. Create a custom script that uses upsert patterns')
    console.error('\nFor production seeding, use: node prisma/seed-production.js')
    console.error('\n' + '='.repeat(70) + '\n')
    return false
  }

  // Require confirmation for development too (extra safety)
  if (requireConfirmation) {
    console.log('\n⚠️  WARNING: This operation will modify or delete database data!')

    const confirmed = await askForConfirmation(
      `Are you sure you want to run '${operationName}'?`
    )

    if (!confirmed) {
      console.log('\n✋ Operation cancelled by user.\n')
      return false
    }
  }

  console.log('\n✅ Safety check passed. Proceeding...\n')
  return true
}

module.exports = {
  isProductionDatabase,
  getDatabaseInfo,
  askForConfirmation,
  checkDatabaseSafety
}
