/**
 * Cleanup Test Competitions
 *
 * Finds and removes competitions created by E2E tests that weren't properly cleaned up.
 * Test competitions are identified by patterns like:
 * - Names containing "E2E", "Test", timestamps, etc.
 * - Names matching patterns from test files
 */

const { PrismaClient } = require('@prisma/client')
const prisma = new PrismaClient()

// Patterns that identify test competitions
const TEST_PATTERNS = [
  /E2E/i,
  /Test Competition/i,
  /\d{10,13}/, // Timestamps like Date.now() (10-13 digits)
  /Bracket UI/i,
  /\d+-Player Tournament/i,
  /Competition \d+/i,
  /Test \d+/i
]

async function main() {
  console.log('Looking for test competitions in database...\n')

  // Find all competitions
  const competitions = await prisma.competition.findMany({
    select: {
      id: true,
      name: true,
      status: true,
      createdAt: true,
      _count: {
        select: {
          entries: true,
          matches: true
        }
      }
    },
    orderBy: { createdAt: 'desc' }
  })

  console.log(`Found ${competitions.length} total competitions\n`)

  // Identify test competitions
  const testCompetitions = competitions.filter(comp =>
    TEST_PATTERNS.some(pattern => pattern.test(comp.name))
  )

  if (testCompetitions.length === 0) {
    console.log('No test competitions found!')
    return
  }

  console.log(`Found ${testCompetitions.length} test competitions:\n`)

  for (const comp of testCompetitions) {
    console.log(`  ID: ${comp.id}`)
    console.log(`  Name: ${comp.name}`)
    console.log(`  Status: ${comp.status}`)
    console.log(`  Entries: ${comp._count.entries}, Matches: ${comp._count.matches}`)
    console.log(`  Created: ${comp.createdAt}`)
    console.log()
  }

  // Check if --delete flag is passed
  if (process.argv.includes('--delete')) {
    console.log('Deleting test competitions...\n')

    for (const comp of testCompetitions) {
      try {
        await prisma.competition.delete({
          where: { id: comp.id }
        })
        console.log(`  Deleted: ${comp.name}`)
      } catch (error) {
        console.error(`  Failed to delete ${comp.name}: ${error.message}`)
      }
    }

    console.log('\nCleanup complete!')
  } else {
    console.log('To delete these competitions, run with --delete flag:')
    console.log('  node scripts/cleanup-test-competitions.cjs --delete')
  }
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect())
