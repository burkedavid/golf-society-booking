/**
 * Reset Test Member Passwords
 *
 * This script resets passwords for test members (testmember1, testmember2, etc.)
 * to a common password for E2E testing.
 *
 * Usage: node scripts/reset-test-passwords.cjs
 */

const { PrismaClient } = require('@prisma/client')
const bcrypt = require('bcryptjs')

const prisma = new PrismaClient()

// The password all test members will be set to
const TEST_PASSWORD = 'TestPassword123'

async function main() {
  console.log('🔑 Resetting test member passwords...\n')

  // Hash the new password
  const hashedPassword = await bcrypt.hash(TEST_PASSWORD, 12)

  // Find all users with "testmember" in their email or name (case insensitive)
  const testUsers = await prisma.user.findMany({
    where: {
      OR: [
        { email: { contains: 'testmember', mode: 'insensitive' } },
        { name: { contains: 'testmember', mode: 'insensitive' } },
        { email: { contains: 'e2etest', mode: 'insensitive' } },
        { name: { contains: 'E2E Test', mode: 'insensitive' } }
      ]
    },
    select: {
      id: true,
      email: true,
      name: true,
      memberNumber: true
    }
  })

  if (testUsers.length === 0) {
    console.log('No test members found matching patterns:')
    console.log('  - email contains "testmember"')
    console.log('  - name contains "testmember"')
    console.log('  - email contains "e2etest"')
    console.log('  - name contains "E2E Test"')
    console.log('\nTo create test members, run: npm run db:seed')
    return
  }

  console.log(`Found ${testUsers.length} test member(s):\n`)

  // Update each user's password
  for (const user of testUsers) {
    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: hashedPassword }
    })

    console.log(`  ✅ ${user.name} (${user.email}) - password reset`)
  }

  console.log(`\n✨ All ${testUsers.length} test member passwords reset to: "${TEST_PASSWORD}"`)
  console.log('\nYou can now use these credentials for E2E testing.')
}

main()
  .catch((e) => {
    console.error('❌ Error resetting passwords:', e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
