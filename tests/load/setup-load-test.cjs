/**
 * Load Test Setup Script
 *
 * Creates outing, course, tee, course setup, and bookings for all test members.
 * Outputs a JSON config file for k6 to consume.
 *
 * Usage: node tests/load/setup-load-test.cjs
 * Requires: Local Docker DB running, seeded with test data
 */

const { PrismaClient } = require('@prisma/client')
const bcrypt = require('bcryptjs')
const path = require('path')
const fs = require('fs')

// Load env vars
require('dotenv').config({ path: path.resolve(__dirname, '../../.env.local') })
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') })

const prisma = new PrismaClient()

const MEMBER_COUNT = parseInt(process.env.LOAD_TEST_USERS || '60', 10)
const TEST_PASSWORD = process.env.E2E_TEST_PASSWORD || process.env.E2E_MEMBER_PASSWORD
const ADMIN_EMAIL = 'admin@irishgolfsocietyscotland.com'

// Standard course setup
const STANDARD_PARS = [4, 4, 3, 4, 5, 4, 3, 4, 4, 4, 4, 5, 3, 4, 4, 3, 5, 4]
const HOLES = STANDARD_PARS.map((par, i) => ({
  hole: i + 1,
  par,
  strokeIndex: i < 9 ? (i * 2) + 1 : ((i - 9) * 2) + 2,
  yards: 350 + (par - 4) * 80
}))

async function main() {
  console.log('🔧 Setting up load test data...\n')

  if (!TEST_PASSWORD) {
    console.error('❌ E2E_TEST_PASSWORD must be set in .env or .env.local')
    process.exit(1)
  }

  // 1. Ensure we have 60 test members — find existing, create missing
  const hashedPassword = await bcrypt.hash(TEST_PASSWORD, 12)
  const members = []

  // Find highest existing member number to avoid collisions
  const allUsers = await prisma.user.findMany({
    select: { memberNumber: true },
    orderBy: { memberNumber: 'desc' }
  })
  const existingNumbers = new Set(allUsers.map(u => u.memberNumber))

  let nextNumber = 100 // Start high for new load test members

  for (let i = 1; i <= MEMBER_COUNT; i++) {
    const email = `testmember${i}@test.com`

    // Check if this test member already exists
    const existing = await prisma.user.findUnique({ where: { email } })
    if (existing) {
      members.push(existing)
      continue
    }

    // Find a free member number
    let memberNumber
    do {
      memberNumber = `IGS${String(nextNumber).padStart(3, '0')}`
      nextNumber++
    } while (existingNumbers.has(memberNumber))
    existingNumbers.add(memberNumber)

    // Unique handicap: spread from 2 to 36 (0.6 increment per member)
    const handicap = Math.round(2 + (i - 1) * (34 / 59))

    const member = await prisma.user.create({
      data: {
        email,
        passwordHash: hashedPassword,
        name: `Test Member ${i}`,
        memberNumber,
        handicap,
        phone: `07700 90${String(1000 + i)}`,
      }
    })
    members.push(member)
  }

  // Update existing members to have unique handicaps too
  for (let i = 0; i < members.length; i++) {
    const handicap = Math.round(2 + i * (34 / 59))
    if (members[i].handicap !== handicap) {
      await prisma.user.update({
        where: { id: members[i].id },
        data: { handicap }
      })
      members[i].handicap = handicap
    }
  }
  const uniqueHC = new Set(members.map(m => m.handicap))
  console.log(`✅ ${members.length} test members ready (${uniqueHC.size} unique handicaps, range ${Math.min(...members.map(m=>m.handicap))}-${Math.max(...members.map(m=>m.handicap))})`)

  // 2. Apply handicap cuts to ~15 members (every 4th member)
  //    This tests the cut-adjusted playing handicap path
  let cutCount = 0
  for (let i = 0; i < members.length; i += 4) {
    const member = members[i]
    const cutAmount = (i % 8 === 0) ? 2 : 1 // Some members have 2 cuts, some 1

    // Delete any existing cuts for this member first
    await prisma.handicapCut.deleteMany({ where: { userId: member.id } })

    // Create cut(s)
    for (let c = 0; c < cutAmount; c++) {
      await prisma.handicapCut.create({
        data: {
          userId: member.id,
          amount: 1,
          reason: `Load test cut ${c + 1} - ${member.name}`,
          appliedAt: new Date(),
          expiresAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000), // 1 year
        }
      })
      cutCount++
    }
  }
  console.log(`✅ ${cutCount} handicap cuts applied to ${Math.ceil(members.length / 4)} members`)

  // 3. Create unique course with challenging tee
  //    Higher slope (135) and course rating above par (74) to stress the WHS formula
  const timestamp = Date.now()
  const course = await prisma.course.create({
    data: {
      name: `K6 Load Test Course ${timestamp}`,
      location: 'Load Test, Scotland'
    }
  })
  console.log(`✅ Course created: ${course.name}`)

  // 4. Create tee — courseRating 74 and par 72 means +2 playing handicap adjustment
  const tee = await prisma.tee.create({
    data: {
      courseId: course.id,
      name: 'White',
      colour: 'white',
      gender: 'mens',
      courseRating: 74.0,
      slopeRating: 135,
      par: 72,
      holes: HOLES
    }
  })
  console.log(`✅ Tee created: ${tee.name} (par ${tee.par}, CR ${tee.courseRating}, SR ${tee.slopeRating})`)

  // 5. Create outing dated today with unique name
  const today = new Date()
  const dateStr = today.toISOString().split('T')[0]
  const deadline = new Date(today)
  deadline.setDate(deadline.getDate() + 1)

  const outing = await prisma.outing.create({
    data: {
      name: `K6 Load Test ${timestamp}`,
      eventType: 'golf_outing',
      date: today,
      time: '09:00',
      venue: 'Load Test Golf Club',
      capacity: 100,
      memberPrice: 75,
      guestPrice: 85,
      status: 'open',
      allowMemberScoreEntry: true,
      memberEntryDeadline: deadline,
      showLiveLeaderboard: true,
    }
  })
  console.log(`✅ Outing created: ${outing.name}`)

  // 6. Set up course on outing
  await prisma.courseSetup.create({
    data: {
      outingId: outing.id,
      teeId: tee.id
    }
  })
  console.log('✅ Course setup linked to outing')

  // 7. Create bookings for all members
  let bookingCount = 0
  for (const member of members) {
    await prisma.booking.create({
      data: {
        userId: member.id,
        outingId: outing.id,
        guests: '[]',
        totalCost: 75,
        paymentStatus: 'paid',
      }
    })
    bookingCount++
  }
  console.log(`✅ ${bookingCount} bookings created`)

  // 8. Write config for k6
  const config = {
    baseUrl: 'http://localhost:3000',
    outingId: outing.id,
    password: TEST_PASSWORD,
    memberCount: MEMBER_COUNT,
    members: members.map((m, i) => ({
      email: `testmember${i + 1}@test.com`,
      id: m.id,
      handicap: m.handicap,
    })),
    holes: HOLES,
    courseId: course.id,
    teeId: tee.id,
  }

  const configPath = path.resolve(__dirname, 'load-test-config.json')
  fs.writeFileSync(configPath, JSON.stringify(config, null, 2))
  console.log(`\n✅ Config written to ${configPath}`)

  console.log('\n========================================')
  console.log('🚀 Load test ready!')
  console.log('========================================')
  console.log(`\nOuting ID: ${outing.id}`)
  console.log(`Members:   ${MEMBER_COUNT}`)
  console.log(`\nRun: k6 run tests/load/scorecard-load-test.js`)
}

main()
  .catch((e) => {
    console.error('❌ Setup failed:', e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
