/**
 * Migrate Handicap Cuts - Legacy to Individual Expiry System
 *
 * This script migrates existing handicapCut values from the User model
 * to the new HandicapCut table with individual expiry dates.
 *
 * Usage:
 *   node scripts/migrate-handicap-cuts.cjs              # Dry run (preview only)
 *   node scripts/migrate-handicap-cuts.cjs --execute    # Actually migrate data
 *
 * What it does:
 *   - Finds all users with handicapCut > 0
 *   - Creates individual HandicapCut records (1 per stroke)
 *   - Sets expiresAt to appliedAt + 1 year
 *   - Parses comma-separated reasons if multiple wins
 */

const { PrismaClient } = require('@prisma/client')

const prisma = new PrismaClient()

const DRY_RUN = !process.argv.includes('--execute')

async function migrateHandicapCuts() {
  console.log('========================================')
  console.log('Handicap Cuts Migration')
  console.log('========================================')
  console.log('')

  if (DRY_RUN) {
    console.log('🔍 DRY RUN MODE - No changes will be made')
    console.log('   Run with --execute to apply changes')
    console.log('')
  } else {
    console.log('⚠️  EXECUTE MODE - Changes will be applied!')
    console.log('')
  }

  // Find all users with existing cuts
  const usersWithCuts = await prisma.user.findMany({
    where: { handicapCut: { gt: 0 } },
    select: {
      id: true,
      name: true,
      handicapCut: true,
      handicapCutReason: true,
      handicapCutAt: true
    }
  })

  if (usersWithCuts.length === 0) {
    console.log('✅ No users with handicap cuts found. Nothing to migrate.')
    return
  }

  console.log(`Found ${usersWithCuts.length} user(s) with cuts to migrate:`)
  console.log('')

  let totalCutsToCreate = 0
  const migrationPlan = []

  for (const user of usersWithCuts) {
    const displayName = user.name || 'Unknown'

    const cutCount = user.handicapCut
    const appliedAt = user.handicapCutAt || new Date()
    const expiresAt = new Date(appliedAt)
    expiresAt.setFullYear(expiresAt.getFullYear() + 1)

    // Parse existing reason to split if multiple wins (comma-separated)
    const reasons = user.handicapCutReason
      ? user.handicapCutReason.split(', ').map(r => r.trim()).filter(r => r)
      : []

    console.log(`📋 ${displayName}`)
    console.log(`   Current cut: ${cutCount} stroke(s)`)
    console.log(`   Reason: ${user.handicapCutReason || '(none)'}`)
    console.log(`   Cut date: ${user.handicapCutAt ? user.handicapCutAt.toISOString().split('T')[0] : '(not set - using today)'}`)
    console.log(`   Will create ${cutCount} individual cut record(s):`)

    const cutsToCreate = []
    for (let i = 0; i < cutCount; i++) {
      const reason = reasons[i] || `Migrated from legacy system${cutCount > 1 ? ` (cut ${i + 1} of ${cutCount})` : ''}`
      cutsToCreate.push({
        userId: user.id,
        amount: 1,
        appliedAt,
        expiresAt,
        reason
      })
      console.log(`     ${i + 1}. -1 stroke, expires ${expiresAt.toISOString().split('T')[0]}, "${reason}"`)
    }

    migrationPlan.push({
      user,
      displayName,
      cutsToCreate
    })

    totalCutsToCreate += cutCount
    console.log('')
  }

  console.log('----------------------------------------')
  console.log(`Total: ${totalCutsToCreate} cut record(s) to create for ${usersWithCuts.length} user(s)`)
  console.log('----------------------------------------')
  console.log('')

  if (DRY_RUN) {
    console.log('🔍 DRY RUN COMPLETE - No changes made')
    console.log('   Run with --execute to apply these changes')
    return
  }

  // Execute the migration
  console.log('Executing migration...')
  console.log('')

  let createdCount = 0
  for (const { user, displayName, cutsToCreate } of migrationPlan) {
    try {
      // Check if cuts already exist for this user (idempotency)
      const existingCuts = await prisma.handicapCut.count({
        where: { userId: user.id }
      })

      if (existingCuts > 0) {
        console.log(`⏭️  Skipping ${displayName} - already has ${existingCuts} cut(s) in new system`)
        continue
      }

      // Create the cuts
      for (const cutData of cutsToCreate) {
        await prisma.handicapCut.create({ data: cutData })
        createdCount++
      }

      console.log(`✅ Migrated ${displayName}: ${cutsToCreate.length} cut(s) created`)
    } catch (error) {
      console.error(`❌ Error migrating ${displayName}:`, error.message)
    }
  }

  console.log('')
  console.log('========================================')
  console.log(`Migration complete! Created ${createdCount} cut record(s)`)
  console.log('========================================')
}

// Verify the new cuts match the old totals
async function verifyMigration() {
  console.log('')
  console.log('Verifying migration...')
  console.log('')

  const usersWithLegacyCuts = await prisma.user.findMany({
    where: { handicapCut: { gt: 0 } },
    select: {
      id: true,
      name: true,
      handicapCut: true
    }
  })

  let allMatch = true
  for (const user of usersWithLegacyCuts) {
    const displayName = user.name || 'Unknown'

    // Count active cuts in new system
    const now = new Date()
    const activeCuts = await prisma.handicapCut.findMany({
      where: {
        userId: user.id,
        expiresAt: { gt: now }
      }
    })
    const newTotal = activeCuts.reduce((sum, cut) => sum + cut.amount, 0)

    if (newTotal === user.handicapCut) {
      console.log(`✅ ${displayName}: Legacy=${user.handicapCut}, New=${newTotal} - MATCH`)
    } else {
      console.log(`❌ ${displayName}: Legacy=${user.handicapCut}, New=${newTotal} - MISMATCH`)
      allMatch = false
    }
  }

  console.log('')
  if (allMatch) {
    console.log('✅ All totals match! Migration verified.')
  } else {
    console.log('⚠️  Some totals do not match. Please investigate.')
  }
}

async function main() {
  try {
    await migrateHandicapCuts()

    if (!DRY_RUN) {
      await verifyMigration()
    }
  } catch (error) {
    console.error('Migration failed:', error)
    process.exit(1)
  } finally {
    await prisma.$disconnect()
  }
}

main()
