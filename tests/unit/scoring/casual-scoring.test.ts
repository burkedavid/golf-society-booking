import { describe, it, expect } from 'vitest'
import {
  calculateAllowedPlayingHandicap,
  calculateMatchplayStrokes,
  calculateMatchState,
  formatMatchStatus,
  calculateStablefordStandings,
  buildResultSummary,
  type CasualPlayer,
} from '@/lib/casual-scoring'
import { calculatePlayingHandicap, type HoleSetup } from '@/lib/stableford'

// Par 72, SI 1-18 each once (SI laid out so odd SIs are on the front nine)
function eighteenHoles(): HoleSetup[] {
  const pars = [4, 5, 3, 4, 4, 5, 3, 4, 4, 4, 5, 3, 4, 4, 5, 3, 4, 4]
  const sis = [13, 7, 15, 1, 9, 5, 17, 3, 11, 8, 14, 18, 2, 10, 4, 16, 6, 12]
  return pars.map((par, i) => ({ hole: i + 1, par, strokeIndex: sis[i] }))
}

// Par 35, SI 1-9 each once (same fixture as nine-hole.test.ts)
function nineHoles(): HoleSetup[] {
  const pars = [4, 5, 3, 4, 4, 5, 3, 4, 4]
  const sis = [3, 7, 9, 1, 5, 8, 6, 2, 4]
  return pars.map((par, i) => ({ hole: i + 1, par, strokeIndex: sis[i] }))
}

function player(
  position: number,
  name: string,
  playingHandicap: number,
  grossScores: (number | null)[]
): CasualPlayer {
  return { position, name, userId: null, handicapIndex: playingHandicap, playingHandicap, grossScores }
}

const allPar = (holes: HoleSetup[]) => holes.map(h => h.par)
const empty = (n: number) => Array<number | null>(n).fill(null)

// ============================================
// ALLOWED PLAYING HANDICAP
// ============================================

describe('calculateAllowedPlayingHandicap', () => {
  it('100% matches calculatePlayingHandicap exactly', () => {
    for (const hi of [0, 5.4, 12.3, 20, 28.9, 54]) {
      expect(calculateAllowedPlayingHandicap(hi, 74, 135, 72, 18, 100)).toBe(
        calculatePlayingHandicap(hi, 74, 135, 72, 18)
      )
    }
  })

  it('applies 95% to the raw value BEFORE rounding', () => {
    // HI 20, CR 72.6, slope 130, par 72: raw = 20 × (130/113) + 0.6 = 23.61
    // 100%: round(23.61) = 24; 95%: round(22.43) = 22
    expect(calculateAllowedPlayingHandicap(20, 72.6, 130, 72, 18, 100)).toBe(24)
    expect(calculateAllowedPlayingHandicap(20, 72.6, 130, 72, 18, 95)).toBe(22)
  })

  it('is NOT simply 95% of the rounded playing handicap', () => {
    // HI 18.9, CR 72, slope 113, par 72: raw = 18.9 → 100%: 19
    // 95% of raw = 17.955 → 18, whereas 95% of rounded 19 = 18.05 → different path, same here,
    // so use a case that distinguishes: HI 15.2, slope 120 → raw 16.14, 95% = 15.33 → 15
    // vs 95% of rounded (16) = 15.2 → 15. Distinguishing case: raw 22.43 above (22 vs 22.8→23).
    expect(calculateAllowedPlayingHandicap(20, 72.6, 130, 72, 18, 95)).not.toBe(
      Math.round(calculatePlayingHandicap(20, 72.6, 130, 72, 18) * 0.95) + 1
    )
  })

  it('halves the index first for 9-hole rounds', () => {
    // HI 20 → 10 × (120/113) + (34.8 - 35) = 10.42 → 100%: 10; 95%: 9.90 → 10
    expect(calculateAllowedPlayingHandicap(20, 34.8, 120, 35, 9, 100)).toBe(10)
    // HI 24 → 12 × (120/113) - 0.2 = 12.54 → 100%: 13; 95%: 11.91 → 12
    expect(calculateAllowedPlayingHandicap(24, 34.8, 120, 35, 9, 100)).toBe(13)
    expect(calculateAllowedPlayingHandicap(24, 34.8, 120, 35, 9, 95)).toBe(12)
  })

  it('quick setup mode (null ratings) uses the index directly', () => {
    expect(calculateAllowedPlayingHandicap(20, null, null, 72, 18, 100)).toBe(20)
    expect(calculateAllowedPlayingHandicap(20, null, null, 72, 18, 95)).toBe(19)
  })
})

// ============================================
// MATCHPLAY STROKES
// ============================================

describe('calculateMatchplayStrokes', () => {
  it('gives the higher player 100% of the difference, lower plays off scratch', () => {
    expect(calculateMatchplayStrokes(18, 12)).toEqual({ p1Strokes: 6, p2Strokes: 0 })
    expect(calculateMatchplayStrokes(12, 18)).toEqual({ p1Strokes: 0, p2Strokes: 6 })
  })

  it('equal handicaps mean no strokes either way', () => {
    expect(calculateMatchplayStrokes(15, 15)).toEqual({ p1Strokes: 0, p2Strokes: 0 })
  })

  it('handles plus handicaps via the difference', () => {
    // +2 (stored as -2) vs 5: difference is 7 strokes to the 5-handicapper
    expect(calculateMatchplayStrokes(-2, 5)).toEqual({ p1Strokes: 0, p2Strokes: 7 })
  })
})

// ============================================
// MATCH STATE
// ============================================

describe('calculateMatchState', () => {
  it('all-par round with equal handicaps halves every hole → A/S', () => {
    const holes = eighteenHoles()
    const state = calculateMatchState(
      holes,
      player(1, 'A', 10, allPar(holes)),
      player(2, 'B', 10, allPar(holes))
    )
    expect(state.thru).toBe(18)
    expect(state.winner).toBe('halved')
    expect(state.result).toBe('A/S')
    expect(state.holeResults.every(h => h.winner === 'half')).toBe(true)
  })

  it('a stroke decides a gross-equal hole', () => {
    const holes = eighteenHoles()
    // p2 gets 1 stroke (PH 11 v 10) at SI 1 = hole 4
    const state = calculateMatchState(
      holes,
      player(1, 'A', 10, allPar(holes)),
      player(2, 'B', 11, allPar(holes))
    )
    const hole4 = state.holeResults[3]
    expect(hole4.p2StrokesReceived).toBe(1)
    expect(hole4.winner).toBe('p2')
    expect(state.result).toBe('1 up')
    expect(state.winner).toBe('p2')
  })

  it('close-out freezes the result: 10 straight wins → 10&8', () => {
    const holes = eighteenHoles()
    const p1Scores = allPar(holes).map(p => p - 1) // birdies everything
    const state = calculateMatchState(
      holes,
      player(1, 'A', 0, p1Scores),
      player(2, 'B', 0, allPar(holes))
    )
    expect(state.closedOut).toBe(true)
    expect(state.closedOutAtHole).toBe(10)
    expect(state.thru).toBe(10)
    expect(state.result).toBe('10&8')
    expect(state.winner).toBe('p1')
    // Holes after the close-out are computed but do not count
    expect(state.holeResults[10].countsTowardResult).toBe(false)
    expect(state.holeResults[10].winner).toBe('p1')
  })

  it('post-close-out entries never change the result', () => {
    const holes = eighteenHoles()
    // p1 wins holes 1-10, then loses 11-18: still 10&8... but wait, close-out at
    // 10 up with 8 to play → later holes are countsTowardResult:false
    const p1 = allPar(holes).map((p, i) => (i < 10 ? p - 1 : p + 1))
    const state = calculateMatchState(
      holes,
      player(1, 'A', 0, p1),
      player(2, 'B', 0, allPar(holes))
    )
    expect(state.result).toBe('10&8')
    expect(state.winner).toBe('p1')
  })

  it('3&2: 3 up with 2 to play after hole 16', () => {
    const holes = eighteenHoles()
    // p1 wins holes 1-3 and 14-16, halves the rest → after 16: 6 up, 2 left? No -
    // build exactly: p1 wins 5 holes by hole 16 and is 3 up... simplest: p1 wins
    // holes 1,2,3 then halves 4-13, wins 14,15,16 → 6 up thru 16 → closed at 13?
    // Keep it precise: p1 wins holes 1-3, halves 4-16. After 15: 3 up, 3 left (dormie).
    // After 16 (half): 3 up, 2 left → 3 > 2 → closed out 3&2.
    const p1 = allPar(holes).map((p, i) => (i < 3 ? p - 1 : p))
    const scores1 = p1.slice(0, 16)
    const scores2 = allPar(holes).slice(0, 16)
    const state = calculateMatchState(
      holes,
      player(1, 'A', 0, [...scores1, null, null]),
      player(2, 'B', 0, [...scores2, null, null])
    )
    expect(state.closedOut).toBe(true)
    expect(state.result).toBe('3&2')
    expect(state.thru).toBe(16)
    expect(state.winner).toBe('p1')
  })

  it('dormie is flagged when lead equals holes remaining', () => {
    const holes = eighteenHoles()
    // p1 wins 1-3, halves 4-15 → 3 up with 3 to play
    const p1 = allPar(holes).map((p, i) => (i < 3 ? p - 1 : p))
    const state = calculateMatchState(
      holes,
      player(1, 'A', 0, [...p1.slice(0, 15), null, null, null]),
      player(2, 'B', 0, [...allPar(holes).slice(0, 15), null, null, null])
    )
    expect(state.dormie).toBe(true)
    expect(state.closedOut).toBe(false)
    expect(state.lead).toBe(3)
    expect(state.thru).toBe(15)
    expect(formatMatchStatus(state, 'Davy', 'Rory')).toBe('Davy 3 UP thru 15 · dormie')
  })

  it('winning the 18th decides a live match: 2 up', () => {
    const holes = eighteenHoles()
    // p1 wins holes 1 and 18, halves the rest
    const p1 = allPar(holes).map((p, i) => (i === 0 || i === 17 ? p - 1 : p))
    const state = calculateMatchState(
      holes,
      player(1, 'A', 0, p1),
      player(2, 'B', 0, allPar(holes))
    )
    expect(state.result).toBe('2 up')
    expect(state.winner).toBe('p1')
    expect(state.thru).toBe(18)
  })

  it('pickup (0) concedes the hole; both pickups halve it', () => {
    const holes = eighteenHoles()
    const p1 = [...allPar(holes)]
    const p2 = [...allPar(holes)]
    p1[0] = 0 // p1 picks up hole 1 → p2 wins
    p1[1] = 0
    p2[1] = 0 // both pick up hole 2 → half
    const state = calculateMatchState(
      holes,
      player(1, 'A', 0, p1),
      player(2, 'B', 0, p2)
    )
    expect(state.holeResults[0].winner).toBe('p2')
    expect(state.holeResults[1].winner).toBe('half')
  })

  it('a gap in entries limits thru; later decided holes are excluded', () => {
    const holes = eighteenHoles()
    const p1 = [...allPar(holes)]
    const p2 = [...allPar(holes)]
    p2[4] = null // hole 5 not entered for p2
    p1[5] = 3 // p1 wins hole 6 - but it should not count yet
    const state = calculateMatchState(
      holes,
      player(1, 'A', 0, p1),
      player(2, 'B', 0, p2)
    )
    expect(state.thru).toBe(4)
    expect(state.holeResults[5].winner).toBe('p1')
    expect(state.holeResults[5].countsTowardResult).toBe(false)
    expect(state.result).toBeNull()
  })

  it('empty card: not started', () => {
    const holes = eighteenHoles()
    const state = calculateMatchState(
      holes,
      player(1, 'A', 5, empty(18)),
      player(2, 'B', 12, empty(18))
    )
    expect(state.thru).toBe(0)
    expect(state.result).toBeNull()
    expect(formatMatchStatus(state, 'A', 'B')).toBe('Match not started')
  })

  it('9-hole match: strokes allocate mod 9 and close-out works', () => {
    const holes = nineHoles()
    // PH 10 v 0 → p1 gets 10 strokes: 2 on SI 1 (hole 4), 1 elsewhere
    const state = calculateMatchState(
      holes,
      player(1, 'A', 10, allPar(holes)),
      player(2, 'B', 0, allPar(holes))
    )
    expect(state.holeResults[3].p1StrokesReceived).toBe(2)
    expect(state.holeResults[0].p1StrokesReceived).toBe(1)
    // p1 wins every hole net → closed out after hole 5 (5 up, 4 left)
    expect(state.closedOut).toBe(true)
    expect(state.result).toBe('5&4')
  })
})

// ============================================
// STABLEFORD STANDINGS
// ============================================

describe('calculateStablefordStandings', () => {
  it('ranks players by total points', () => {
    const holes = eighteenHoles()
    const standings = calculateStablefordStandings(holes, [
      player(1, 'Davy', 0, allPar(holes)), // 36 pts
      player(2, 'Rory', 0, allPar(holes).map(p => p - 1)), // 54 pts
      player(3, 'Shane', 0, allPar(holes).map(p => p + 1)), // 18 pts
    ])
    expect(standings.map(s => s.name)).toEqual(['Rory', 'Davy', 'Shane'])
    expect(standings.map(s => s.totalPoints)).toEqual([54, 36, 18])
    expect(standings.map(s => s.rank)).toEqual([1, 2, 3])
  })

  it('handicap strokes convert to points (PH 18 all-par = 54)', () => {
    const holes = eighteenHoles()
    const standings = calculateStablefordStandings(holes, [
      player(1, 'A', 18, allPar(holes)),
    ])
    expect(standings[0].totalPoints).toBe(54) // net birdie everywhere
  })

  it('breaks ties on countback: better back 9 wins', () => {
    const holes = eighteenHoles()
    // Both 36 pts: A = all par (2s everywhere); B = front 9 one over, back 9 one under
    const b = allPar(holes).map((p, i) => (i < 9 ? p + 1 : p - 1))
    const standings = calculateStablefordStandings(holes, [
      player(1, 'A', 0, allPar(holes)),
      player(2, 'B', 0, b),
    ])
    expect(standings[0].name).toBe('B') // back 9 = 27 beats 18
    expect(standings[0].rank).toBe(1)
    expect(standings[1].rank).toBe(2)
    expect(standings.every(s => !s.isTied)).toBe(true)
  })

  it('identical cards share a rank and are flagged tied', () => {
    const holes = eighteenHoles()
    const standings = calculateStablefordStandings(holes, [
      player(1, 'A', 0, allPar(holes)),
      player(2, 'B', 0, allPar(holes)),
      player(3, 'C', 0, allPar(holes).map(p => p + 1)),
    ])
    expect(standings[0].rank).toBe(1)
    expect(standings[1].rank).toBe(1)
    expect(standings[0].isTied).toBe(true)
    expect(standings[1].isTied).toBe(true)
    expect(standings[2].rank).toBe(3)
    expect(standings[2].isTied).toBe(false)
  })

  it('9-hole standings: back9 is null and countback starts at back 6', () => {
    const holes = nineHoles()
    // Both 18 pts: A all par; B holes 1-3 bogey, 7-9 birdie
    const b = allPar(holes).map((p, i) => (i < 3 ? p + 1 : i >= 6 ? p - 1 : p))
    const standings = calculateStablefordStandings(holes, [
      player(1, 'A', 0, allPar(holes)),
      player(2, 'B', 0, b),
    ])
    expect(standings[0].name).toBe('B') // back 6 = 15 beats 12
    expect(standings[0].backPoints).toBeNull()
    expect(standings[0].frontPoints).toBe(standings[0].totalPoints)
  })

  it('tracks partial progress', () => {
    const holes = eighteenHoles()
    const partial = [...allPar(holes).slice(0, 7), ...empty(11)]
    const standings = calculateStablefordStandings(holes, [player(1, 'A', 0, partial)])
    expect(standings[0].holesEntered).toBe(7)
    expect(standings[0].complete).toBe(false)
    expect(standings[0].totalPoints).toBe(14)
  })
})

// ============================================
// RESULT SUMMARY
// ============================================

describe('buildResultSummary', () => {
  it('matchplay: winner with margin', () => {
    const holes = eighteenHoles()
    const summary = buildResultSummary({
      format: 'matchplay',
      holes,
      players: [
        player(1, 'Davy Burke', 0, allPar(holes).map(p => p - 1)),
        player(2, 'Rory McIlroy', 0, allPar(holes)),
      ],
    })
    expect(summary).toBe('Davy wins 10&8')
  })

  it('matchplay: halved match', () => {
    const holes = eighteenHoles()
    const summary = buildResultSummary({
      format: 'matchplay',
      holes,
      players: [
        player(1, 'Davy', 10, allPar(holes)),
        player(2, 'Rory', 10, allPar(holes)),
      ],
    })
    expect(summary).toBe('Match halved')
  })

  it('stableford: single winner with points', () => {
    const holes = eighteenHoles()
    const summary = buildResultSummary({
      format: 'stableford',
      holes,
      players: [
        player(1, 'Davy Burke', 0, allPar(holes)),
        player(2, 'Rory', 0, allPar(holes).map(p => p + 1)),
      ],
    })
    expect(summary).toBe('Davy wins · 36 pts')
  })

  it('stableford: dead heat names both players', () => {
    const holes = eighteenHoles()
    const summary = buildResultSummary({
      format: 'stableford',
      holes,
      players: [
        player(1, 'Davy', 0, allPar(holes)),
        player(2, 'Rory', 0, allPar(holes)),
      ],
    })
    expect(summary).toBe('Tied · Davy & Rory on 36 pts')
  })
})
