/**
 * Generate subscription payment references for all members
 * Format: XSURNAME-YY-XXXX (e.g., JMURPHY-26-C3D4)
 *
 * Run with: node scripts/generate-subscription-references.cjs
 * For production: node scripts/generate-subscription-references.cjs production
 */

const { PrismaClient } = require('@prisma/client')

const isProduction = process.argv[2] === 'production'

const prisma = new PrismaClient({
  datasources: {
    db: {
      url: isProduction ? process.env.DATABASE_URL_PRODUCTION : process.env.DATABASE_URL
    }
  }
})

// Generate a random 4-character alphanumeric suffix
function generateSuffix() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789' // Removed confusing chars: I, O, 0, 1
  let result = ''
  for (let i = 0; i < 4; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length))
  }
  return result
}

// Generate payment reference from name
// Format: XSURNAME-YY-XXXX (first initial + surname + year + random suffix)
function generateReference(name, year = 26) {
  const parts = name.trim().split(' ')
  const firstName = parts[0] || ''
  const surname = parts[parts.length - 1] || ''

  // First initial
  const firstInitial = firstName.charAt(0).toUpperCase()

  // Surname - remove apostrophes, spaces, hyphens, uppercase
  const cleanSurname = surname
    .replace(/['\-\s]/g, '')
    .toUpperCase()

  // Truncate if needed to keep under 16 chars total
  // Format: X + SURNAME + -YY- + XXXX = initial(1) + surname(?) + hyphen(1) + year(2) + hyphen(1) + suffix(4) = 9 + surname
  // Max 16 chars means surname max 7 chars
  const maxSurnameLength = 7
  const truncatedSurname = cleanSurname.slice(0, maxSurnameLength)

  const suffix = generateSuffix()

  return `${firstInitial}${truncatedSurname}-${year}-${suffix}`
}

async function main() {
  console.log(`\n🔧 Generating subscription references (${isProduction ? 'PRODUCTION' : 'development'})...\n`)

  // Get all users without a subscription reference
  const users = await prisma.user.findMany({
    where: {
      subscriptionReference: null
    },
    select: {
      id: true,
      name: true,
      memberNumber: true
    }
  })

  console.log(`Found ${users.length} members without references\n`)

  if (users.length === 0) {
    console.log('✅ All members already have references')
    return
  }

  // Generate unique references
  const existingRefs = new Set()
  const updates = []

  for (const user of users) {
    let reference
    let attempts = 0

    // Keep generating until we get a unique one
    do {
      reference = generateReference(user.name)
      attempts++
    } while (existingRefs.has(reference) && attempts < 10)

    existingRefs.add(reference)
    updates.push({
      id: user.id,
      name: user.name,
      memberNumber: user.memberNumber,
      reference
    })
  }

  // Preview what we'll do
  console.log('References to generate:')
  console.log('─'.repeat(60))
  for (const update of updates) {
    console.log(`  ${update.memberNumber} ${update.name.padEnd(25)} → ${update.reference}`)
  }
  console.log('─'.repeat(60))

  // Update database
  console.log('\nUpdating database...')

  for (const update of updates) {
    await prisma.user.update({
      where: { id: update.id },
      data: { subscriptionReference: update.reference }
    })
  }

  console.log(`\n✅ Generated ${updates.length} subscription references`)
}

main()
  .catch((e) => {
    console.error('Error:', e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
