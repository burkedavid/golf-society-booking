/**
 * Score Verification Script
 *
 * Recalculates every point from scratch and compares against DB values.
 * Catches any calculation bugs in the scoring pipeline.
 *
 * Usage: node tests/load/verify-scores.cjs
 */

const { PrismaClient } = require('@prisma/client')
const path = require('path')
const fs = require('fs')

require('dotenv').config({ path: path.resolve(__dirname, '../../.env.local') })
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') })

const prisma = new PrismaClient()

// ============================================
// DUPLICATE OF lib/stableford.ts calculations
// Independently reimplemented to catch bugs
// ============================================

function calculateStrokesReceived(playingHandicap, strokeIndex) {
  if (playingHandicap >= 0) {
    const fullStrokes = Math.floor(playingHandicap / 18)
    const extraStrokes = playingHandicap % 18
    return fullStrokes + (strokeIndex <= extraStrokes ? 1 : 0)
  } else {
    const strokesToGive = Math.abs(playingHandicap)
    const fullStrokes = Math.floor(strokesToGive / 18)
    const extraStrokes = strokesToGive % 18
    return -(fullStrokes + (strokeIndex <= extraStrokes ? 1 : 0))
  }
}

function calculateStablefordPoints(grossScore, par, strokesReceived) {
  if (grossScore === null || grossScore === 0) return 0
  const netScore = grossScore - strokesReceived
  const netVsPar = netScore - par
  if (netVsPar >= 2) return 0
  if (netVsPar === 1) return 1
  if (netVsPar === 0) return 2
  if (netVsPar === -1) return 3
  if (netVsPar === -2) return 4
  if (netVsPar <= -3) return 5
  return 0
}

function calculatePlayingHandicap(handicapIndex, courseRating, slopeRating, par) {
  if (courseRating === null || slopeRating === null) {
    return Math.round(handicapIndex)
  }
  const rawHandicap = handicapIndex * (slopeRating / 113) + (courseRating - par)
  return Math.round(rawHandicap)
}

async function main() {
  console.log('🔍 Verifying all scores from load test...\n')

  // Read config to get outing ID
  const configPath = path.resolve(__dirname, 'load-test-config.json')
  if (!fs.existsSync(configPath)) {
    console.error('❌ load-test-config.json not found. Run setup first.')
    process.exit(1)
  }
  const config = JSON.parse(fs.readFileSync(configPath, 'utf-8'))
  const outingId = config.outingId

  // Get outing with course setup
  const outing = await prisma.outing.findUnique({
    where: { id: outingId },
    include: {
      courseSetup: {
        include: { tee: true }
      }
    }
  })

  if (!outing || !outing.courseSetup) {
    console.error('❌ Outing or course setup not found')
    process.exit(1)
  }

  const tee = outing.courseSetup.tee
  const holeSetup = tee.holes // JSON array of { hole, par, strokeIndex, yards }
  const courseRating = tee.courseRating
  const slopeRating = tee.slopeRating
  const par = tee.par

  console.log(`Outing: ${outing.name}`)
  console.log(`Course: par ${par}, slope ${slopeRating}, rating ${courseRating}`)
  console.log('')

  // Get all scores with hole scores and player info
  const scores = await prisma.score.findMany({
    where: { outingId },
    include: {
      holeScores: {
        orderBy: { holeNumber: 'asc' }
      },
      player: {
        select: { id: true, name: true, handicap: true }
      }
    },
    orderBy: { totalPoints: 'desc' }
  })

  // Fetch all active handicap cuts for verification
  const allCuts = await prisma.handicapCut.findMany({
    where: {
      expiresAt: { gt: new Date() },
      userId: { in: scores.filter(s => s.player).map(s => s.player.id) }
    },
    select: { userId: true, amount: true }
  })
  // Build cuts lookup: userId -> total cut amount
  const cutsMap = {}
  for (const cut of allCuts) {
    cutsMap[cut.userId] = (cutsMap[cut.userId] || 0) + cut.amount
  }
  const membersWithCuts = Object.keys(cutsMap).length
  console.log(`Found ${scores.length} scorecards to verify`)
  console.log(`Active handicap cuts: ${allCuts.length} cuts on ${membersWithCuts} members\n`)

  let totalErrors = 0
  let totalWarnings = 0
  let totalHolesChecked = 0
  let blobCount = 0
  let nullCount = 0
  let cutsVerified = 0

  for (const score of scores) {
    const playerName = score.player?.name || score.guestName || 'Unknown'
    const holeScores = score.holeScores
    let scoreErrors = []
    let scoreWarnings = []

    // ============================================
    // Check 1: Must have exactly 18 hole scores
    // ============================================
    if (holeScores.length !== 18) {
      scoreErrors.push(`Expected 18 holes, got ${holeScores.length}`)
    }

    // ============================================
    // Check 2: Playing handicap calculation (with cuts!)
    // ============================================
    if (score.player) {
      const rawHandicap = score.player.handicap || 0
      const effectiveCut = cutsMap[score.player.id] || 0
      const adjustedHandicap = rawHandicap - effectiveCut
      const expectedPH = calculatePlayingHandicap(
        adjustedHandicap,
        courseRating,
        slopeRating,
        par
      )
      if (effectiveCut > 0) cutsVerified++

      if (score.playingHandicap !== expectedPH) {
        scoreErrors.push(
          `Playing handicap: DB=${score.playingHandicap}, Expected=${expectedPH} ` +
          `(HI=${rawHandicap}, Cut=${effectiveCut}, Adjusted=${adjustedHandicap}, ` +
          `CR=${courseRating}, SR=${slopeRating}, Par=${par})`
        )
      }
    }

    // ============================================
    // Check 3: Each hole's calculations
    // ============================================
    let recalcTotalPoints = 0

    for (const hole of holeScores) {
      totalHolesChecked++
      const setup = holeSetup.find(h => h.hole === hole.holeNumber)

      if (!setup) {
        scoreErrors.push(`Hole ${hole.holeNumber}: No course setup found`)
        continue
      }

      // Check par matches
      if (hole.par !== setup.par) {
        scoreErrors.push(`Hole ${hole.holeNumber}: par DB=${hole.par}, Course=${setup.par}`)
      }

      // Check stroke index matches
      if (hole.strokeIndex !== setup.strokeIndex) {
        scoreErrors.push(`Hole ${hole.holeNumber}: SI DB=${hole.strokeIndex}, Course=${setup.strokeIndex}`)
      }

      // Recalculate strokes received
      const expectedStrokes = calculateStrokesReceived(score.playingHandicap, setup.strokeIndex)
      if (hole.strokesReceived !== expectedStrokes) {
        scoreErrors.push(
          `Hole ${hole.holeNumber}: strokesReceived DB=${hole.strokesReceived}, ` +
          `Expected=${expectedStrokes} (PH=${score.playingHandicap}, SI=${setup.strokeIndex})`
        )
      }

      // Track blobs and nulls
      if (hole.grossScore === 0) blobCount++
      if (hole.grossScore === null) nullCount++

      // Recalculate points
      const expectedPoints = calculateStablefordPoints(hole.grossScore, setup.par, expectedStrokes)
      if (hole.points !== expectedPoints) {
        scoreErrors.push(
          `Hole ${hole.holeNumber}: points DB=${hole.points}, Expected=${expectedPoints} ` +
          `(gross=${hole.grossScore}, par=${setup.par}, strokes=${expectedStrokes})`
        )
      }

      // Check net score
      const isBlob = hole.grossScore === 0
      const expectedNet = (hole.grossScore !== null && !isBlob)
        ? hole.grossScore - expectedStrokes
        : null
      if (hole.netScore !== expectedNet) {
        scoreErrors.push(
          `Hole ${hole.holeNumber}: netScore DB=${hole.netScore}, Expected=${expectedNet} ` +
          `(gross=${hole.grossScore}, strokes=${expectedStrokes}, isBlob=${isBlob})`
        )
      }

      // Accumulate for total check
      recalcTotalPoints += (expectedPoints ?? 0)
    }

    // ============================================
    // Check 4: Total points
    // ============================================
    if (score.totalPoints !== recalcTotalPoints) {
      scoreErrors.push(
        `totalPoints DB=${score.totalPoints}, Recalculated=${recalcTotalPoints}`
      )
    }

    // ============================================
    // Check 5: Countback calculations
    // ============================================
    if (holeScores.length === 18) {
      const points = holeScores.map(h => h.points ?? 0)

      const back9 = points.slice(9, 18).reduce((a, b) => a + b, 0)
      const back6 = points.slice(12, 18).reduce((a, b) => a + b, 0)
      const back3 = points.slice(15, 18).reduce((a, b) => a + b, 0)
      const lastHole = points[17]

      if (score.back9Points !== back9) {
        scoreErrors.push(`back9Points DB=${score.back9Points}, Expected=${back9}`)
      }
      if (score.back6Points !== back6) {
        scoreErrors.push(`back6Points DB=${score.back6Points}, Expected=${back6}`)
      }
      if (score.back3Points !== back3) {
        scoreErrors.push(`back3Points DB=${score.back3Points}, Expected=${back3}`)
      }
      if (score.lastHolePoints !== lastHole) {
        scoreErrors.push(`lastHolePoints DB=${score.lastHolePoints}, Expected=${lastHole}`)
      }
    }

    // ============================================
    // Check 6: Points range validation
    // ============================================
    for (const hole of holeScores) {
      if (hole.points !== null && (hole.points < 0 || hole.points > 5)) {
        scoreErrors.push(`Hole ${hole.holeNumber}: points ${hole.points} out of range [0-5]`)
      }
      if (hole.grossScore !== null && hole.grossScore !== 0 && (hole.grossScore < 1 || hole.grossScore > 20)) {
        scoreErrors.push(`Hole ${hole.holeNumber}: grossScore ${hole.grossScore} out of range [1-20]`)
      }
    }

    // ============================================
    // Check 7: Blob handling
    // ============================================
    for (const hole of holeScores) {
      if (hole.grossScore === 0) {
        // Blob should have 0 points and null net score
        if (hole.points !== 0) {
          scoreErrors.push(`Hole ${hole.holeNumber}: Blob has points=${hole.points}, expected 0`)
        }
        if (hole.netScore !== null) {
          scoreErrors.push(`Hole ${hole.holeNumber}: Blob has netScore=${hole.netScore}, expected null`)
        }
      }
    }

    // ============================================
    // Report
    // ============================================
    if (scoreErrors.length > 0) {
      console.log(`❌ ${playerName} (PH ${score.playingHandicap}, Total ${score.totalPoints}pts):`)
      scoreErrors.forEach(e => console.log(`   ERROR: ${e}`))
      totalErrors += scoreErrors.length
    }
    if (scoreWarnings.length > 0) {
      console.log(`⚠️  ${playerName}:`)
      scoreWarnings.forEach(w => console.log(`   WARN: ${w}`))
      totalWarnings += scoreWarnings.length
    }
    if (scoreErrors.length === 0 && scoreWarnings.length === 0) {
      // One-line pass
      const holesSummary = holeScores.map(h =>
        h.grossScore === null ? '-' : h.grossScore === 0 ? 'X' : h.grossScore
      ).join(',')
      console.log(
        `✅ ${playerName.padEnd(16)} PH:${String(score.playingHandicap).padStart(2)} ` +
        `Pts:${String(score.totalPoints).padStart(2)} ` +
        `B9:${String(score.back9Points).padStart(2)} ` +
        `B6:${String(score.back6Points).padStart(2)} ` +
        `B3:${String(score.back3Points).padStart(2)} ` +
        `L1:${String(score.lastHolePoints).padStart(1)} ` +
        `[${holesSummary}]`
      )
    }
  }

  // ============================================
  // Summary
  // ============================================
  console.log('\n========================================')
  console.log('VERIFICATION SUMMARY')
  console.log('========================================')
  console.log(`Scorecards checked: ${scores.length}`)
  console.log(`Total holes checked: ${totalHolesChecked}`)
  console.log(`Blobs (grossScore=0): ${blobCount}`)
  console.log(`Not entered (null): ${nullCount}`)
  console.log(`Members with cuts verified: ${cutsVerified}`)
  console.log(`Errors: ${totalErrors}`)
  console.log(`Warnings: ${totalWarnings}`)

  if (totalErrors === 0) {
    console.log('\n✅ ALL SCORES VERIFIED CORRECTLY!')
  } else {
    console.log(`\n❌ FOUND ${totalErrors} ERRORS — SCORING IS BROKEN!`)
    process.exit(1)
  }
}

main()
  .catch((e) => {
    console.error('❌ Verification failed:', e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
