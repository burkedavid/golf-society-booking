/**
 * Generate subscription payment references for all members
 * Format: XSURNAME-XXXX (e.g., JMURPHY-C3D4)
 *
 * Run with: node scripts/generate-subscription-references.cjs
 * For production: node scripts/generate-subscription-references.cjs production
 * To regenerate all: node scripts/generate-subscription-references.cjs [production] --regenerate
 */

const { PrismaClient } = require('@prisma/client')

const isProduction = process.argv.includes('production')
const regenerateAll = process.argv.includes('--regenerate')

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
// Format: XSURNAME-XXXX (first initial + surname + random suffix)
function generateReference(name) {
  const parts = name.trim().split(' ')
  const firstName = parts[0] || ''
  const surname = parts[parts.length - 1] || ''

  // First initial
  const firstInitial = firstName.charAt(0).toUpperCase()

  // Surname - remove apostrophes, spaces, hyphens, uppercase
  const cleanSurname = surname
    .replace(/['\-\s]/g, '')
    .toUpperCase()

  // Truncate surname to max 8 chars to keep total under 14 chars
  // Format: X + SURNAME + - + XXXX = initial(1) + surname(8) + hyphen(1) + suffix(4) = 14 max
  const maxSurnameLength = 8
  const truncatedSurname = cleanSurname.slice(0, maxSurnameLength)

  const suffix = generateSuffix()

  return `${firstInitial}${truncatedSurname}-${suffix}`
}

async function main() {
  console.log(`\n🔧 Generating subscription references (${isProduction ? 'PRODUCTION' : 'development'})${regenerateAll ? ' - REGENERATING ALL' : ''}...\n`)

  // Get users based on mode
  const users = await prisma.user.findMany({
    where: regenerateAll ? {} : { subscriptionReference: null },
    select: {
      id: true,
      name: true,
      memberNumber: true,
      subscriptionReference: true
    }
  })

  const usersToUpdate = regenerateAll
    ? users
    : users.filter(u => !u.subscriptionReference)

  console.log(`Found ${usersToUpdate.length} members ${regenerateAll ? 'to regenerate' : 'without references'}\n`)

  if (usersToUpdate.length === 0) {
    console.log('✅ All members already have references')
    return
  }

  // Generate unique references
  const existingRefs = new Set()
  const updates = []

  for (const user of usersToUpdate) {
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
      reference,
      oldReference: user.subscriptionReference
    })
  }

  // Preview what we'll do
  console.log('References to generate:')
  console.log('─'.repeat(70))
  for (const update of updates) {
    const oldRef = update.oldReference ? ` (was: ${update.oldReference})` : ''
    console.log(`  ${update.memberNumber} ${update.name.padEnd(25)} → ${update.reference}${oldRef}`)
  }
  console.log('─'.repeat(70))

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
