/**
 * Load Test Cleanup Script
 *
 * Removes all K6 load test outings, courses, and related data.
 * Safe to run multiple times.
 *
 * Usage: node tests/load/cleanup-load-test.cjs
 */

const { PrismaClient } = require('@prisma/client')
const path = require('path')
const fs = require('fs')

require('dotenv').config({ path: path.resolve(__dirname, '../../.env.local') })
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') })

const prisma = new PrismaClient()

async function main() {
  console.log('🧹 Cleaning up load test data...\n')

  // Find all K6 load test outings
  const outings = await prisma.outing.findMany({
    where: { name: { startsWith: 'K6 Load Test' } },
    select: { id: true, name: true }
  })

  if (outings.length === 0) {
    console.log('No load test outings found.')
    return
  }

  for (const outing of outings) {
    console.log(`Deleting outing: ${outing.name}`)

    // Delete in order: holeScores → scores → bookings → courseSetup → outing
    const scores = await prisma.score.findMany({
      where: { outingId: outing.id },
      select: { id: true }
    })

    if (scores.length > 0) {
      await prisma.holeScore.deleteMany({
        where: { scoreId: { in: scores.map(s => s.id) } }
      })
      console.log(`  Deleted hole scores for ${scores.length} scorecards`)

      await prisma.score.deleteMany({ where: { outingId: outing.id } })
      console.log(`  Deleted ${scores.length} scores`)
    }

    await prisma.booking.deleteMany({ where: { outingId: outing.id } })
    console.log('  Deleted bookings')

    await prisma.courseSetup.deleteMany({ where: { outingId: outing.id } })
    console.log('  Deleted course setup')

    await prisma.outing.delete({ where: { id: outing.id } })
    console.log('  Deleted outing')
  }

  // Delete K6 load test courses
  const courses = await prisma.course.findMany({
    where: { name: { startsWith: 'K6 Load Test Course' } },
    select: { id: true, name: true }
  })

  for (const course of courses) {
    await prisma.tee.deleteMany({ where: { courseId: course.id } })
    await prisma.course.delete({ where: { id: course.id } })
    console.log(`Deleted course: ${course.name}`)
  }

  // Clean up config file
  const configPath = path.resolve(__dirname, 'load-test-config.json')
  if (fs.existsSync(configPath)) {
    fs.unlinkSync(configPath)
    console.log('\nDeleted load-test-config.json')
  }

  console.log('\n✅ Cleanup complete!')
}

main()
  .catch((e) => {
    console.error('❌ Cleanup failed:', e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
