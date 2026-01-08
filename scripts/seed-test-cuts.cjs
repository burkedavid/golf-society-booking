/**
 * Test Handicap Cuts with Various Expiry States
 *
 * Creates cuts with backdated dates to test expiry logic without waiting a year.
 *
 * Usage: DATABASE_URL="..." node scripts/seed-test-cuts.cjs
 */

const { PrismaClient } = require('@prisma/client')

const prisma = new PrismaClient()

async function seedTestCuts() {
  console.log('='.repeat(60))
  console.log('SEEDING TEST HANDICAP CUTS')
  console.log('='.repeat(60))
  console.log('\nThis creates cuts with various expiry states for testing.\n')

  // Find a test member to apply cuts to
  const testMember = await prisma.user.findFirst({
    where: {
      role: 'member',
      email: { not: { contains: 'admin' } }
    },
    orderBy: { createdAt: 'asc' }
  })

  if (!testMember) {
    console.error('❌ No test member found. Run db:seed first.')
    process.exit(1)
  }

  console.log(`Found test member: ${testMember.name} (${testMember.email})`)
  console.log(`Current handicap: ${testMember.handicap}\n`)

  // Clear existing test cuts for this member
  const deleted = await prisma.handicapCut.deleteMany({
    where: {
      userId: testMember.id,
      reason: { startsWith: 'TEST:' }
    }
  })
  console.log(`Cleared ${deleted.count} existing test cuts\n`)

  const now = new Date()
  const testCuts = []

  // 1. Active cut - expires in 6 months
  const sixMonthsFromNow = new Date(now)
  sixMonthsFromNow.setMonth(sixMonthsFromNow.getMonth() + 6)
  const sixMonthsAgo = new Date(sixMonthsFromNow)
  sixMonthsAgo.setFullYear(sixMonthsAgo.getFullYear() - 1)

  testCuts.push({
    userId: testMember.id,
    amount: 1,
    appliedAt: sixMonthsAgo,
    expiresAt: sixMonthsFromNow,
    reason: 'TEST: Active cut (expires in 6 months)'
  })

  // 2. Expiring soon - expires in 5 days
  const fiveDaysFromNow = new Date(now)
  fiveDaysFromNow.setDate(fiveDaysFromNow.getDate() + 5)
  const almostOneYearAgo = new Date(fiveDaysFromNow)
  almostOneYearAgo.setFullYear(almostOneYearAgo.getFullYear() - 1)

  testCuts.push({
    userId: testMember.id,
    amount: 1,
    appliedAt: almostOneYearAgo,
    expiresAt: fiveDaysFromNow,
    reason: 'TEST: Expiring soon (5 days left)'
  })

  // 3. Already expired - expired yesterday
  const yesterday = new Date(now)
  yesterday.setDate(yesterday.getDate() - 1)
  const oneYearBeforeYesterday = new Date(yesterday)
  oneYearBeforeYesterday.setFullYear(oneYearBeforeYesterday.getFullYear() - 1)

  testCuts.push({
    userId: testMember.id,
    amount: 1,
    appliedAt: oneYearBeforeYesterday,
    expiresAt: yesterday,
    reason: 'TEST: Expired yesterday'
  })

  // 4. Expired 3 months ago
  const threeMonthsAgo = new Date(now)
  threeMonthsAgo.setMonth(threeMonthsAgo.getMonth() - 3)
  const fifteenMonthsAgo = new Date(threeMonthsAgo)
  fifteenMonthsAgo.setFullYear(fifteenMonthsAgo.getFullYear() - 1)

  testCuts.push({
    userId: testMember.id,
    amount: 1,
    appliedAt: fifteenMonthsAgo,
    expiresAt: threeMonthsAgo,
    reason: 'TEST: Expired 3 months ago'
  })

  // Create all test cuts
  console.log('Creating test cuts:\n')

  for (const cutData of testCuts) {
    const cut = await prisma.handicapCut.create({ data: cutData })
    const isExpired = cutData.expiresAt < now
    const daysUntil = Math.ceil((cutData.expiresAt - now) / (1000 * 60 * 60 * 24))

    console.log(`  ${isExpired ? '❌' : '✅'} ${cutData.reason}`)
    console.log(`     Applied: ${cutData.appliedAt.toLocaleDateString('en-GB')}`)
    console.log(`     Expires: ${cutData.expiresAt.toLocaleDateString('en-GB')} (${isExpired ? 'EXPIRED' : daysUntil + ' days'})\n`)
  }

  // Calculate effective cut (active only)
  const activeCuts = await prisma.handicapCut.findMany({
    where: {
      userId: testMember.id,
      expiresAt: { gt: now }
    }
  })

  const effectiveCut = activeCuts.reduce((sum, c) => sum + c.amount, 0)
  const allCuts = await prisma.handicapCut.count({ where: { userId: testMember.id } })

  console.log('─'.repeat(60))
  console.log('\nSUMMARY')
  console.log('─'.repeat(60))
  console.log(`Member: ${testMember.name}`)
  console.log(`Base Handicap: ${testMember.handicap}`)
  console.log(`Total Cuts in DB: ${allCuts}`)
  console.log(`Active Cuts: ${activeCuts.length}`)
  console.log(`Effective Cut: -${effectiveCut}`)
  console.log(`Playing Handicap: ${testMember.handicap - effectiveCut}`)
  console.log('\n' + '='.repeat(60))
  console.log('TEST VERIFICATION')
  console.log('='.repeat(60))
  console.log('\n1. Go to Admin > Members and edit this member')
  console.log('2. Check the "Cuts" tab shows:')
  console.log('   - 2 active cuts (6 months + 5 days)')
  console.log('   - 2 expired cuts in collapsed section')
  console.log('3. Playing handicap should show the -2 cut applied')
  console.log('4. Member profile should show 2 active cuts with expiry dates')
  console.log('5. The "5 days left" cut should show warning styling\n')
}

seedTestCuts()
  .catch((e) => {
    console.error('❌ Error:', e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
