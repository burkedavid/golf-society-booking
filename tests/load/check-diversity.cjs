const { PrismaClient } = require('@prisma/client')
const path = require('path')
const fs = require('fs')
require('dotenv').config({ path: path.resolve(__dirname, '../../.env.local') })
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') })

const prisma = new PrismaClient()

async function main() {
  // Handicap distribution
  const members = await prisma.user.findMany({
    where: { email: { startsWith: 'testmember' } },
    select: { email: true, handicap: true },
    orderBy: { email: 'asc' }
  })
  const handicaps = members.map(m => m.handicap)
  const unique = new Set(handicaps)
  console.log('=== HANDICAP DISTRIBUTION ===')
  console.log(`Range: ${Math.min(...handicaps)} - ${Math.max(...handicaps)}`)
  console.log(`Unique: ${unique.size} out of ${members.length} members`)
  const dist = {}
  handicaps.forEach(h => { dist[h] = (dist[h] || 0) + 1 })
  console.log('Counts:', JSON.stringify(dist, null, 0))

  // Handicap cuts
  const cuts = await prisma.handicapCut.findMany({
    where: { user: { email: { startsWith: 'testmember' } } },
    include: { user: { select: { email: true, handicap: true } } }
  })
  console.log(`\n=== HANDICAP CUTS ===`)
  console.log(`Total cuts: ${cuts.length}`)
  if (cuts.length > 0) {
    cuts.forEach(c => console.log(`  ${c.user.email}: -${c.amount} (${c.reason})`))
  } else {
    console.log('  NONE — no cuts applied to any test member!')
  }

  // Playing handicaps from load test
  const configPath = path.resolve(__dirname, 'load-test-config.json')
  if (fs.existsSync(configPath)) {
    const config = JSON.parse(fs.readFileSync(configPath, 'utf-8'))
    const scores = await prisma.score.findMany({
      where: { outingId: config.outingId },
      include: { player: { select: { email: true, handicap: true } } },
      orderBy: { playingHandicap: 'asc' }
    })
    const phs = scores.map(s => s.playingHandicap)
    const uniquePH = new Set(phs)
    console.log(`\n=== PLAYING HANDICAPS (from load test) ===`)
    console.log(`Range: ${Math.min(...phs)} - ${Math.max(...phs)}`)
    console.log(`Unique: ${uniquePH.size} out of ${scores.length}`)

    // Show duplicates
    const phDist = {}
    phs.forEach(p => { phDist[p] = (phDist[p] || 0) + 1 })
    const dupes = Object.entries(phDist).filter(([,c]) => c > 1)
    if (dupes.length > 0) {
      console.log('Duplicated playing handicaps:', dupes.map(([ph,c]) => `PH ${ph} (${c}x)`).join(', '))
    }
  }

  await prisma.$disconnect()
}

main().catch(e => { console.error(e); process.exit(1) })
