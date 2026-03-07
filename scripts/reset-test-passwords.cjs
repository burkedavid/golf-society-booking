/**
 * Create/Reset Test Member Accounts
 *
 * This script creates Test Member 1 through Test Member 30 if they don't exist,
 * and resets all test member passwords to a common password for E2E testing.
 *
 * Usage: node scripts/reset-test-passwords.cjs
 */

const { PrismaClient } = require('@prisma/client')
const bcrypt = require('bcryptjs')
require('dotenv').config({ path: '.env.local' })
require('dotenv').config({ path: '.env' })

const prisma = new PrismaClient()

// The password all test members will be set to (from environment variable)
const TEST_PASSWORD = process.env.E2E_TEST_PASSWORD || process.env.E2E_MEMBER_PASSWORD
if (!TEST_PASSWORD) {
  console.error('❌ Error: E2E_TEST_PASSWORD or E2E_MEMBER_PASSWORD must be set in .env')
  process.exit(1)
}

// Number of test members to create
const NUM_TEST_MEMBERS = 30

async function main() {
  console.log('🔑 Creating/Resetting test member accounts...\n')

  // Hash the password
  const hashedPassword = await bcrypt.hash(TEST_PASSWORD, 12)

  // Get the highest existing member number to continue from
  const existingMembers = await prisma.user.findMany({
    select: { memberNumber: true },
    orderBy: { memberNumber: 'desc' }
  })

  // Find highest IGS number
  let highestNum = 5 // Start after IGS005 (the seeded members)
  for (const member of existingMembers) {
    if (member.memberNumber) {
      const match = member.memberNumber.match(/IGS(\d+)/)
      if (match) {
        const num = parseInt(match[1])
        if (num > highestNum) highestNum = num
      }
    }
  }

  let created = 0
  let updated = 0

  // Create or update Test Member 1 through Test Member 30
  for (let i = 1; i <= NUM_TEST_MEMBERS; i++) {
    const email = `testmember${i}@test.com`
    const name = `Test Member ${i}`

    // Check if user exists
    const existing = await prisma.user.findUnique({
      where: { email }
    })

    if (existing) {
      // Update password
      await prisma.user.update({
        where: { email },
        data: { passwordHash: hashedPassword }
      })
      console.log(`  ✅ ${name} - password reset`)
      updated++
    } else {
      // Create new test member
      highestNum++
      const memberNumber = `IGS${String(highestNum).padStart(3, '0')}`

      // Random handicap between 5 and 28
      const handicap = Math.floor(Math.random() * 24) + 5

      await prisma.user.create({
        data: {
          email,
          name,
          passwordHash: hashedPassword,
          memberNumber,
          handicap,
          role: 'member'
        }
      })
      console.log(`  ✨ ${name} (${memberNumber}) - CREATED with handicap ${handicap}`)
      created++
    }
  }

  console.log('\n' + '='.repeat(50))
  console.log(`📊 Summary:`)
  console.log(`   Created: ${created} new test members`)
  console.log(`   Updated: ${updated} existing test members`)
  console.log(`   Password: (from E2E_TEST_PASSWORD env var)`)
  console.log('='.repeat(50))
  console.log('\n✨ Test members ready for E2E testing!')
}

main()
  .catch((e) => {
    console.error('❌ Error:', e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
