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

const MEMBER_COUNT = 60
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

  // 1. Ensure we have 60 test members (create any missing ones)
  const hashedPassword = await bcrypt.hash(TEST_PASSWORD, 12)
  const members = []

  for (let i = 1; i <= MEMBER_COUNT; i++) {
    const email = `testmember${i}@test.com`
    const memberNumber = `IGS${String(i).padStart(3, '0')}`
    const name = `Test Member ${i}`

    const member = await prisma.user.upsert({
      where: { email },
      update: {},
      create: {
        email,
        passwordHash: hashedPassword,
        name,
        memberNumber,
        handicap: 10 + (i % 20),
        phone: `07700 90${String(1000 + i)}`,
      }
    })
    members.push(member)
  }
  console.log(`✅ ${members.length} test members ready`)

  // 2. Create unique course
  const timestamp = Date.now()
  const course = await prisma.course.create({
    data: {
      name: `K6 Load Test Course ${timestamp}`,
      location: 'Load Test, Scotland'
    }
  })
  console.log(`✅ Course created: ${course.name}`)

  // 3. Create tee with hole data
  const tee = await prisma.tee.create({
    data: {
      courseId: course.id,
      name: 'White',
      colour: 'white',
      gender: 'mens',
      courseRating: 72.0,
      slopeRating: 125,
      par: 72,
      holes: HOLES
    }
  })
  console.log(`✅ Tee created: ${tee.name} (par ${tee.par})`)

  // 4. Create outing dated today with unique name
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

  // 5. Set up course on outing
  await prisma.courseSetup.create({
    data: {
      outingId: outing.id,
      teeId: tee.id
    }
  })
  console.log('✅ Course setup linked to outing')

  // 6. Create bookings for all members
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

  // 7. Write config for k6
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
