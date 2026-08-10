import { describe, it, expect } from 'vitest'
import {
  calculateAllowedPlayingHandicap,
  calculateMatchplayStrokes,
  calculateMatchState,
  formatMatchStatus,
  calculateStablefordStandings,
  buildResultSummary,
  walkMatch,
  calculateFourballStrokes,
  calculateFourballMatchState,
  calculateFourballStandings,
  formatFourballStatus,
  teamLabel,
  displayNames,
  initialsLabels,
  buildHandicapWorkings,
  isFourball,
  isMatchFormat,
  isStrokeplay,
  isPointsFormat,
  isAllowanceSelectable,
  allowsSolo,
  minPlayersForFormat,
  maxPlayersForFormat,
  formatLabel,
  strokeplayHoleScore,
  calculateStrokeplayStandings,
  type CasualPlayer,
  type MatchSide,
} from '@/lib/casual-scoring'
import {
  calculatePlayingHandicap,
  calculateStablefordPoints,
  type HoleSetup,
} from '@/lib/stableford'

// Par 72, SI 1-18 each once (SI laid out so odd SIs are on the front nine)
function eighteenHoles(): HoleSetup[] {
  const pars = [4, 5, 3, 4, 4, 5, 3, 4, 4, 4, 5, 3, 4, 4, 5, 3, 4, 4]
  const sis = [13, 7, 15, 1, 9, 5, 17, 3, 11, 8, 14, 18, 2, 10, 4, 16, 6, 12]
  return pars.map((par, i) => ({ hole: i + 1, par, strokeIndex: sis[i] }))
}

// Par 36, SI 1-9 each once (same fixture as nine-hole.test.ts)
function nineHoles(): HoleSetup[] {
  const pars = [4, 5, 3, 4, 4, 5, 3, 4, 4]
  const sis = [3, 7, 9, 1, 5, 8, 6, 2, 4]
  return pars.map((par, i) => ({ hole: i + 1, par, strokeIndex: sis[i] }))
}

function player(
  position: number,
  name: string,
  playingHandicap: number,
  grossScores: (number | null)[],
  team?: 1 | 2
): CasualPlayer {
  return { position, name, userId: null, handicapIndex: playingHandicap, playingHandicap, grossScores, team }
}

/** Four players: positions 1-2 = team 1, 3-4 = team 2. */
function fourball(
  holes: { hole: number; par: number; strokeIndex: number }[],
  phs: [number, number, number, number],
  scores: [(number | null)[], (number | null)[], (number | null)[], (number | null)[]]
): CasualPlayer[] {
  const names = ['Davy Burke', 'Joe Bloggs', 'Bob Hope', 'Pat Cash']
  return phs.map((ph, i) =>
    player(i + 1, names[i], ph, scores[i], i < 2 ? 1 : 2)
  )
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

// ============================================
// FOURBALL (2v2 BETTER BALL)
// ============================================

describe('format helpers', () => {
  it('classifies formats', () => {
    expect(isFourball('fourball_matchplay')).toBe(true)
    expect(isFourball('fourball_stableford')).toBe(true)
    expect(isFourball('matchplay')).toBe(false)
    expect(isMatchFormat('matchplay')).toBe(true)
    expect(isMatchFormat('fourball_matchplay')).toBe(true)
    expect(isMatchFormat('fourball_stableford')).toBe(false)
    expect(isMatchFormat('stableford')).toBe(false)
  })
})

describe('fourball 90%/85% allowance maths', () => {
  it('applies 90% to the RAW course handicap before rounding', () => {
    // Raw CH 17.3 (slope 113, CR = par): x0.9 = 15.57 -> 16.
    // 90% of the ROUNDED CH (17) would give 15.3 -> 15 - the wrong path.
    expect(calculateAllowedPlayingHandicap(17.3, 72, 113, 72, 18, 90)).toBe(16)
  })

  it('R&A worked example: course handicaps 10/28/21/40 at 90%', () => {
    // slope 113 + CR = par makes raw CH = HI exactly
    const phs = [10, 28, 21, 40].map(hi =>
      calculateAllowedPlayingHandicap(hi, 72, 113, 72, 18, 90)
    )
    expect(phs).toEqual([9, 25, 19, 36])
  })

  it('85% for better-ball stableford', () => {
    // Raw 22.12 (HI 20, slope 125): x0.85 = 18.80 -> 19
    expect(calculateAllowedPlayingHandicap(20, 72, 125, 72, 18, 85)).toBe(19)
  })

  it('quick-setup (null ratings) uses the index directly through the allowance', () => {
    expect(calculateAllowedPlayingHandicap(20, null, null, 72, 18, 90)).toBe(18)
    expect(calculateAllowedPlayingHandicap(20, null, null, 72, 18, 85)).toBe(17)
  })
})

describe('calculateFourballStrokes (reduce to lowest)', () => {
  it('R&A worked example: PHs 9/25/19/36 -> strokes 0/16/10/27', () => {
    const strokes = calculateFourballStrokes([
      { position: 1, playingHandicap: 9 },
      { position: 2, playingHandicap: 25 },
      { position: 3, playingHandicap: 19 },
      { position: 4, playingHandicap: 36 },
    ])
    expect(strokes.get(1)).toBe(0)
    expect(strokes.get(2)).toBe(16)
    expect(strokes.get(3)).toBe(10)
    expect(strokes.get(4)).toBe(27)
  })

  it('plus-handicap lowest: PHs -2/5/8/12 -> strokes 0/7/10/14', () => {
    const strokes = calculateFourballStrokes([
      { position: 1, playingHandicap: -2 },
      { position: 2, playingHandicap: 5 },
      { position: 3, playingHandicap: 8 },
      { position: 4, playingHandicap: 12 },
    ])
    expect(strokes.get(1)).toBe(0)
    expect(strokes.get(2)).toBe(7)
    expect(strokes.get(3)).toBe(10)
    expect(strokes.get(4)).toBe(14)
  })
})

describe('walkMatch (shared walker)', () => {
  const w = (winners: (MatchSide | 'half' | null)[]) => walkMatch(winners)

  it('close-out freezes counting', () => {
    const winners: (MatchSide | 'half' | null)[] = Array(18).fill('a')
    const walk = w(winners)
    expect(walk.result).toBe('10&8')
    expect(walk.closedOutAtHole).toBe(10)
    expect(walk.countsTowardResult[9]).toBe(true)
    expect(walk.countsTowardResult[10]).toBe(false)
  })

  it('gap stops thru', () => {
    const winners: (MatchSide | 'half' | null)[] = ['a', 'half', null, 'b', ...Array(14).fill(null)]
    const walk = w(winners)
    expect(walk.thru).toBe(2)
    expect(walk.countsTowardResult[3]).toBe(false)
    expect(walk.result).toBeNull()
  })

  it('level after all holes is A/S', () => {
    const walk = w(Array(18).fill('half'))
    expect(walk.winner).toBe('halved')
    expect(walk.result).toBe('A/S')
  })
})

describe('calculateFourballMatchState', () => {
  it('better net ball wins the hole; strokes fall at SI holes', () => {
    const holes = eighteenHoles()
    // PHs 18/0 (team 1) vs 0/0 (team 2): p1 gets 18 strokes -> 1 everywhere.
    // All-par golf: team 1 better ball = net 3 on every hole -> wins every hole -> 10&8.
    const players = fourball(holes, [18, 0, 0, 0], [
      allPar(holes), allPar(holes), allPar(holes), allPar(holes),
    ])
    const state = calculateFourballMatchState(holes, players)
    expect(state.strokes.find(s => s.position === 1)?.strokes).toBe(18)
    expect(state.holeResults[0].balls[0].strokesReceived).toBe(1)
    expect(state.holeResults[0].winner).toBe('team1')
    expect(state.holeResults[0].balls[0].counts).toBe(true)
    expect(state.holeResults[0].balls[1].counts).toBe(false)
    expect(state.result).toBe('10&8')
    expect(state.winner).toBe('team1')
    expect(state.closedOutAtHole).toBe(10)
  })

  it('a partner pickup leaves the other ball carrying the team', () => {
    const holes = eighteenHoles()
    const p1 = [...allPar(holes)]
    p1[0] = 0 // p1 picks up hole 1; p2 (partner) has par -> team 1 still halves
    const players = fourball(holes, [0, 0, 0, 0], [p1, allPar(holes), allPar(holes), allPar(holes)])
    const state = calculateFourballMatchState(holes, players)
    expect(state.holeResults[0].winner).toBe('half')
    expect(state.holeResults[0].balls[0].counts).toBe(false)
    expect(state.holeResults[0].balls[1].counts).toBe(true)
  })

  it('a team with no ball loses; all four pickups halve the hole', () => {
    const holes = eighteenHoles()
    const t1a = [...allPar(holes)]; const t1b = [...allPar(holes)]
    const t2a = [...allPar(holes)]; const t2b = [...allPar(holes)]
    t1a[0] = 0; t1b[0] = 0 // team 1 no ball on hole 1 -> team 2 wins
    t1a[1] = 0; t1b[1] = 0; t2a[1] = 0; t2b[1] = 0 // nobody has a ball on hole 2 -> half
    const players = fourball(holes, [0, 0, 0, 0], [t1a, t1b, t2a, t2b])
    const state = calculateFourballMatchState(holes, players)
    expect(state.holeResults[0].winner).toBe('team2')
    expect(state.holeResults[1].winner).toBe('half')
  })

  it('hole is undecided until all four grosses are entered', () => {
    const holes = eighteenHoles()
    const t2b = [...allPar(holes)]
    t2b[0] = null
    const players = fourball(holes, [0, 0, 0, 0], [allPar(holes), allPar(holes), allPar(holes), t2b])
    const state = calculateFourballMatchState(holes, players)
    expect(state.holeResults[0].winner).toBeNull()
    expect(state.thru).toBe(0)
  })

  it('identical team nets flag both balls as counting', () => {
    const holes = eighteenHoles()
    const players = fourball(holes, [0, 0, 0, 0], [
      allPar(holes), allPar(holes), allPar(holes), allPar(holes),
    ])
    const state = calculateFourballMatchState(holes, players)
    expect(state.holeResults[0].balls.every(b => b.counts)).toBe(true)
  })

  it('9-hole fourball: mod-9 strokes and close-out', () => {
    const holes = nineHoles()
    // PHs 10/0 vs 0/0 -> p1 gets 10 strokes: 2 on SI 1 (hole 4), 1 elsewhere
    const players = fourball(holes, [10, 0, 0, 0], [
      allPar(holes), allPar(holes), allPar(holes), allPar(holes),
    ])
    const state = calculateFourballMatchState(holes, players)
    expect(state.holeResults[3].balls[0].strokesReceived).toBe(2)
    expect(state.holeResults[0].balls[0].strokesReceived).toBe(1)
    expect(state.result).toBe('5&4')
  })

  it('formatFourballStatus uses team labels and plural verb', () => {
    const holes = eighteenHoles()
    const win = fourball(holes, [18, 0, 0, 0], [
      allPar(holes), allPar(holes), allPar(holes), allPar(holes),
    ])
    const state = calculateFourballMatchState(holes, win)
    expect(formatFourballStatus(state, teamLabel(win, 1), teamLabel(win, 2))).toBe(
      'Davy & Joe win 10&8'
    )

    const live = fourball(holes, [18, 0, 0, 0], [
      [...allPar(holes).slice(0, 7), ...empty(11)],
      [...allPar(holes).slice(0, 7), ...empty(11)],
      [...allPar(holes).slice(0, 7), ...empty(11)],
      [...allPar(holes).slice(0, 7), ...empty(11)],
    ])
    const liveState = calculateFourballMatchState(holes, live)
    expect(formatFourballStatus(liveState, teamLabel(live, 1), teamLabel(live, 2))).toBe(
      'Davy & Joe 7 UP thru 7'
    )
  })
})

describe('calculateFourballStandings (better-ball stableford)', () => {
  it('team hole points = better of the pair; totals rank teams', () => {
    const holes = eighteenHoles()
    // Team 1: PH 18 all-par (3 pts/hole) + PH 0 all-par (2 pts) -> team 3/hole = 54
    // Team 2: two PH 0 all-par -> 2/hole = 36
    const players = fourball(holes, [18, 0, 0, 0], [
      allPar(holes), allPar(holes), allPar(holes), allPar(holes),
    ])
    const standings = calculateFourballStandings(holes, players)
    expect(standings[0].name).toBe('Davy & Joe')
    expect(standings[0].totalPoints).toBe(54)
    expect(standings[0].rank).toBe(1)
    expect(standings[1].totalPoints).toBe(36)
    expect(standings[1].rank).toBe(2)
    // p1's ball counts everywhere on team 1
    expect(standings[0].countingPositions[0]).toEqual([1])
    // team 2's identical points -> both positions count
    expect(standings[1].countingPositions[0]).toEqual([3, 4])
  })

  it('partner pickup: the other ball counts', () => {
    const holes = eighteenHoles()
    const p2 = [...allPar(holes)]
    p2[0] = 0
    const players = fourball(holes, [0, 0, 0, 0], [allPar(holes), p2, allPar(holes), allPar(holes)])
    const standings = calculateFourballStandings(holes, players)
    const team1 = standings.find(s => s.team === 1)!
    expect(team1.holePoints[0]).toBe(2)
    expect(team1.countingPositions[0]).toEqual([1])
  })

  it('countback breaks a team tie on the back 9', () => {
    const holes = eighteenHoles()
    // Both teams 36 pts: team 1 all par; team 2 front bogeys, back birdies
    const t2 = allPar(holes).map((p, i) => (i < 9 ? p + 1 : p - 1))
    const players = fourball(holes, [0, 0, 0, 0], [allPar(holes), allPar(holes), t2, t2])
    const standings = calculateFourballStandings(holes, players)
    expect(standings[0].team).toBe(2) // back 9 = 27 beats 18
    expect(standings[0].isTied).toBe(false)
  })

  it('9-hole team standings have null backPoints', () => {
    const holes = nineHoles()
    const players = fourball(holes, [0, 0, 0, 0], [
      allPar(holes), allPar(holes), allPar(holes), allPar(holes),
    ])
    const standings = calculateFourballStandings(holes, players)
    expect(standings[0].backPoints).toBeNull()
    expect(standings[0].frontPoints).toBe(standings[0].totalPoints)
  })

  it('holesEntered counts holes where BOTH partners entered', () => {
    const holes = eighteenHoles()
    const partial = [...allPar(holes).slice(0, 5), ...empty(13)]
    const players = fourball(holes, [0, 0, 0, 0], [
      allPar(holes), partial, allPar(holes), allPar(holes),
    ])
    const standings = calculateFourballStandings(holes, players)
    expect(standings.find(s => s.team === 1)!.holesEntered).toBe(5)
    expect(standings.find(s => s.team === 1)!.complete).toBe(false)
    expect(standings.find(s => s.team === 2)!.holesEntered).toBe(18)
  })
})

describe('fourball result summaries', () => {
  it('matchplay win', () => {
    const holes = eighteenHoles()
    const players = fourball(holes, [18, 0, 0, 0], [
      allPar(holes), allPar(holes), allPar(holes), allPar(holes),
    ])
    expect(buildResultSummary({ format: 'fourball_matchplay', holes, players })).toBe(
      'Davy & Joe win 10&8'
    )
  })

  it('matchplay halved', () => {
    const holes = eighteenHoles()
    const players = fourball(holes, [0, 0, 0, 0], [
      allPar(holes), allPar(holes), allPar(holes), allPar(holes),
    ])
    expect(buildResultSummary({ format: 'fourball_matchplay', holes, players })).toBe('Match halved')
  })

  it('stableford win and tie', () => {
    const holes = eighteenHoles()
    const win = fourball(holes, [18, 0, 0, 0], [
      allPar(holes), allPar(holes), allPar(holes), allPar(holes),
    ])
    expect(buildResultSummary({ format: 'fourball_stableford', holes, players: win })).toBe(
      'Davy & Joe win · 54 pts'
    )
    const tie = fourball(holes, [0, 0, 0, 0], [
      allPar(holes), allPar(holes), allPar(holes), allPar(holes),
    ])
    expect(buildResultSummary({ format: 'fourball_stableford', holes, players: tie })).toBe(
      'Tied · 36 pts each'
    )
  })
})

describe('buildHandicapWorkings', () => {
  const roundBase = (format: string, allowance: number, players: CasualPlayer[]) => ({
    format,
    allowance,
    courseRating: 72,
    slopeRating: 113,
    par: 72,
    holes: eighteenHoles(),
    players,
  })

  it('fourball matchplay: full chain with reduction to lowest', () => {
    const holes = eighteenHoles()
    // HIs 10/28/21/40 at slope 113, CR = par: raw CH = HI; 90% PHs = 9/25/19/36
    const players = fourball(holes, [9, 25, 19, 36], [empty(18), empty(18), empty(18), empty(18)])
    players.forEach((p, i) => { p.handicapIndex = [10, 28, 21, 40][i] })
    const rows = buildHandicapWorkings(roundBase('fourball_matchplay', 90, players))
    expect(rows.map(r => r.strokes)).toEqual([0, 16, 10, 27])
    expect(rows[0].reduction).toBe(9)
    expect(rows[1].allowancePercent).toBe(90)
    expect(rows[1].rawCourseHandicap).toBeCloseTo(28)
    expect(rows[1].allowedRaw).toBeCloseTo(25.2)
    expect(rows[1].allowedHandicap).toBe(25)
  })

  it('fourball stableford: no reduction, strokes = own 85% PH', () => {
    const holes = eighteenHoles()
    const players = fourball(holes, [17, 0, 9, 5], [empty(18), empty(18), empty(18), empty(18)])
    const rows = buildHandicapWorkings(roundBase('fourball_stableford', 85, players))
    expect(rows[0].reduction).toBeNull()
    expect(rows[0].strokes).toBe(17)
    expect(rows[0].allowancePercent).toBe(85)
  })

  it('singles matchplay: reduction to the lower player', () => {
    const holes = eighteenHoles()
    const players = [
      player(1, 'A', 12, empty(18)),
      player(2, 'B', 18, empty(18)),
    ]
    const rows = buildHandicapWorkings(roundBase('matchplay', 100, players))
    expect(rows.map(r => r.strokes)).toEqual([0, 6])
    expect(rows[0].reduction).toBe(12)
  })

  it('quick-setup fallback matches creation maths (CR=par, slope=113)', () => {
    const holes = eighteenHoles()
    const players = [player(1, 'A', 20, empty(18)), player(2, 'B', 5, empty(18))]
    const rows = buildHandicapWorkings({
      format: 'stableford', allowance: 100,
      courseRating: null, slopeRating: null, par: 72, holes, players,
    })
    expect(rows[0].rawCourseHandicap).toBeCloseTo(20)
    expect(rows[0].strokes).toBe(20)
  })
})

describe('displayNames (bar/chip labels)', () => {
  it('uses bare first names when they are unique', () => {
    expect(displayNames(['Davy Burke', 'Joe Bloggs'])).toEqual(['Davy', 'Joe'])
  })

  it('keeps the distinguishing token when first names clash (generic wizard names)', () => {
    expect(displayNames(['Player 2', 'Player 3', 'Player 4'])).toEqual([
      'Player 2',
      'Player 3',
      'Player 4',
    ])
  })

  it('disambiguates real-name clashes with a surname initial', () => {
    expect(displayNames(['John Smith', 'John Murphy'])).toEqual(['John S.', 'John M.'])
  })

  it('mixed: only the clashing names are expanded', () => {
    expect(displayNames(['Dee Burke', 'Player 2', 'Player 3'])).toEqual([
      'Dee',
      'Player 2',
      'Player 3',
    ])
  })

  it('single-token clashes are left alone (nothing to disambiguate with)', () => {
    expect(displayNames(['Bob', 'Bob'])).toEqual(['Bob', 'Bob'])
  })

  it('teamLabel disambiguates across BOTH teams, not just within a pair', () => {
    const holes = eighteenHoles()
    const names = ['Dee Burke', 'Player 2', 'Player 3', 'Player 4']
    const players = names.map((name, i) =>
      player(i + 1, name, 10, empty(18), i < 2 ? 1 : 2)
    )
    expect(teamLabel(players, 1)).toBe('Dee & Player 2')
    expect(teamLabel(players, 2)).toBe('Player 3 & Player 4')
    void holes
  })
})

describe('initialsLabels (maximum-compression labels)', () => {
  it('turns multi-word names into initials', () => {
    expect(initialsLabels(['David Burke', 'Joe Bloggs'])).toEqual(['DB', 'JB'])
  })

  it('keeps numeric tokens whole (generic wizard names)', () => {
    expect(initialsLabels(['Player 2', 'Player 3', 'Player 12'])).toEqual(['P2', 'P3', 'P12'])
  })

  it('single-word names stay as they are', () => {
    expect(initialsLabels(['Dee', 'Player 2'])).toEqual(['Dee', 'P2'])
  })

  it('falls back to (disambiguated) first names when initials collide', () => {
    // Both would be "DB" - distinct first names are enough
    expect(initialsLabels(['David Burke', 'Dee Burke'])).toEqual(['David', 'Dee'])
  })

  it('falls back to the full name when even first names collide', () => {
    expect(initialsLabels(['John Smith', 'John Sanders'])).toEqual([
      'John Smith',
      'John Sanders',
    ])
  })

  it('teamLabel initials style: "DB & JB" vs "BH & PC"', () => {
    const players = fourball(eighteenHoles(), [10, 10, 10, 10], [
      empty(18), empty(18), empty(18), empty(18),
    ])
    expect(teamLabel(players, 1, 'initials')).toBe('DB & JB')
    expect(teamLabel(players, 2, 'initials')).toBe('BH & PC')
    // Default style is unchanged for lists and stored results
    expect(teamLabel(players, 1)).toBe('Davy & Joe')
  })
})

// ============================================
// STROKEPLAY (MEDAL)
// ============================================

describe('strokeplayHoleScore (net double bogey cap)', () => {
  it('a played hole is never capped', () => {
    expect(strokeplayHoleScore(4, 4, 0)).toMatchObject({ score: 4, net: 4, capped: false })
    // A genuine high score stands - only pickups are capped
    expect(strokeplayHoleScore(9, 4, 0)).toMatchObject({ score: 9, net: 9, capped: false })
  })

  it('a pickup scores par + 2 + shots received', () => {
    expect(strokeplayHoleScore(0, 4, 0)).toMatchObject({ score: 6, net: 6, capped: true })
    expect(strokeplayHoleScore(0, 4, 1)).toMatchObject({ score: 7, net: 6, capped: true })
    expect(strokeplayHoleScore(0, 5, 2)).toMatchObject({ score: 9, net: 7, capped: true })
  })

  it('an unplayed hole has no score', () => {
    expect(strokeplayHoleScore(null, 4, 1)).toMatchObject({ score: null, net: null, capped: false })
    expect(strokeplayHoleScore(undefined, 4, 1)).toMatchObject({ score: null, net: null })
  })

  it('every capped hole is exactly net double bogey, so it scores 0 points', () => {
    // The invariant that keeps the medal and Stableford engines consistent:
    // a pickup is 0 points, and the cap is the score that yields 0 points.
    for (const par of [3, 4, 5]) {
      for (const shots of [0, 1, 2, 3]) {
        const hole = strokeplayHoleScore(0, par, shots)
        expect(hole.net! - par, `par ${par} + ${shots} shots`).toBe(2)
        expect(calculateStablefordPoints(0, par, shots)).toBe(0)
      }
    }
  })
})

describe('calculateStrokeplayStandings', () => {
  it('scratch player: gross = net = par', () => {
    const holes = eighteenHoles()
    const [row] = calculateStrokeplayStandings(holes, [player(1, 'Davy', 0, allPar(holes))])
    expect(row.grossTotal).toBe(72)
    expect(row.netTotal).toBe(72)
    expect(row.parTotal).toBe(72)
    expect(row.vsPar).toBe(0)
    expect(row.cappedCount).toBe(0)
    expect(row.complete).toBe(true)
  })

  it('net = gross - playing handicap', () => {
    const holes = eighteenHoles()
    const [row] = calculateStrokeplayStandings(holes, [player(1, 'Davy', 18, allPar(holes))])
    expect(row.grossTotal).toBe(72)
    expect(row.netTotal).toBe(54)
    expect(row.vsPar).toBe(-18)
  })

  it('SOLO cross-check: one card drives both engines (PH 22, all pars)', () => {
    // The core requirement: a solo round shows points AND gross/net from the
    // same hole scores. PH 22 = 1 shot everywhere + a 2nd on SI 1-4:
    // 14 holes x 3 pts + 4 holes x 4 pts = 58 pts; gross 72 - 22 = net 50.
    const holes = eighteenHoles()
    const solo = [player(1, 'Davy', 22, allPar(holes))]
    const [medal] = calculateStrokeplayStandings(holes, solo)
    const [points] = calculateStablefordStandings(holes, solo)
    expect(medal.grossTotal).toBe(72)
    expect(medal.netTotal).toBe(50)
    expect(points.totalPoints).toBe(58)
    expect(medal.rank).toBe(1)
    expect(medal.isTied).toBe(false)
  })

  it('front/back splits, and back is null on a 9-hole card', () => {
    const eighteen = eighteenHoles()
    const [row] = calculateStrokeplayStandings(eighteen, [player(1, 'Davy', 0, allPar(eighteen))])
    expect(row.frontGross).toBe(36)
    expect(row.backGross).toBe(36)

    const nine = nineHoles() // pars sum to 36, despite the fixture comment
    const [nineRow] = calculateStrokeplayStandings(nine, [player(1, 'Davy', 0, allPar(nine))])
    expect(nineRow.frontGross).toBe(36)
    expect(nineRow.backGross).toBeNull()
    expect(nineRow.backNet).toBeNull()
  })

  it('a pickup is capped into the totals and flagged', () => {
    const holes = eighteenHoles() // hole 1 = par 4, SI 13
    const scratch = allPar(holes)
    scratch[0] = 0 // picked up
    const [row] = calculateStrokeplayStandings(holes, [player(1, 'Davy', 0, scratch)])
    expect(row.holeGross[0]).toBe(6) // 4 + 2 + 0 shots
    expect(row.holeCapped[0]).toBe(true)
    expect(row.cappedCount).toBe(1)
    expect(row.grossTotal).toBe(74) // 72 - 4 + 6
    expect(row.netTotal).toBe(74)

    // With a shot on that hole the cap grows but the net stays net-double
    const shots = allPar(holes)
    shots[0] = 0
    const [withShots] = calculateStrokeplayStandings(holes, [player(1, 'Davy', 18, shots)])
    expect(withShots.holeGross[0]).toBe(7) // 4 + 2 + 1 shot
    expect(withShots.grossTotal).toBe(75)
    expect(withShots.netTotal).toBe(57) // 75 - 18
  })

  it('part-finished cards report only the holes entered', () => {
    const holes = eighteenHoles()
    const partial: (number | null)[] = [...allPar(holes).slice(0, 5), ...empty(13)]
    const [row] = calculateStrokeplayStandings(holes, [player(1, 'Davy', 0, partial)])
    expect(row.holesEntered).toBe(5)
    expect(row.complete).toBe(false)
    expect(row.grossTotal).toBe(20) // 4+5+3+4+4
    expect(row.parTotal).toBe(20)
    expect(row.vsPar).toBe(0)
  })
})

describe('strokeplay countback', () => {
  it('lower net wins', () => {
    const holes = eighteenHoles()
    const rows = calculateStrokeplayStandings(holes, [
      player(1, 'Davy Burke', 0, allPar(holes)),
      player(2, 'Rory Bloggs', 5, allPar(holes)),
    ])
    expect(rows[0].name).toBe('Rory Bloggs') // net 67 beats 72
    expect(rows[0].rank).toBe(1)
    expect(rows[1].rank).toBe(2)
  })

  it('equal totals are split on the back 9 (lower wins)', () => {
    const holes = eighteenHoles()
    const a = allPar(holes); a[0] = 5; a[17] = 3  // +1 front, -1 back  -> back 9 = 35
    const b = allPar(holes); b[0] = 3; b[17] = 5  // -1 front, +1 back  -> back 9 = 37
    const rows = calculateStrokeplayStandings(holes, [
      player(1, 'Davy Burke', 0, a),
      player(2, 'Rory Bloggs', 0, b),
    ])
    expect(rows[0].netTotal).toBe(72)
    expect(rows[1].netTotal).toBe(72)
    expect(rows[0].name).toBe('Davy Burke')
    expect(rows[0].isTied).toBe(false)
    expect(rows[0].rank).toBe(1)
    expect(rows[1].rank).toBe(2)
  })

  it('a genuinely identical card is a tie, not a float artefact', () => {
    // PH 7 gives fractional segment deductions (7 x 6/18 = 2.333...) - a bare
    // !== on those floats would report a false non-tie
    const holes = eighteenHoles()
    const rows = calculateStrokeplayStandings(holes, [
      player(1, 'Davy Burke', 7, allPar(holes)),
      player(2, 'Rory Bloggs', 7, allPar(holes)),
    ])
    expect(rows[0].isTied).toBe(true)
    expect(rows[1].isTied).toBe(true)
    expect(rows[0].rank).toBe(1)
    expect(rows[1].rank).toBe(1)
  })

  it('unfinished cards rank below finished ones however good the running net', () => {
    const holes = eighteenHoles()
    const rows = calculateStrokeplayStandings(holes, [
      player(1, 'Davy Burke', 0, [...allPar(holes).slice(0, 3), ...empty(15)]), // running net 12
      player(2, 'Rory Bloggs', 0, allPar(holes)), // finished on 72
    ])
    expect(rows[0].name).toBe('Rory Bloggs')
    expect(rows[0].complete).toBe(true)
    expect(rows[1].complete).toBe(false)
  })
})

describe('buildResultSummary - strokeplay and solo', () => {
  const holes = eighteenHoles()

  it('strokeplay names the winner with net and gross', () => {
    expect(buildResultSummary({
      format: 'strokeplay',
      holes,
      players: [
        player(1, 'Davy Burke', 0, allPar(holes)),
        player(2, 'Rory Bloggs', 5, allPar(holes)),
      ],
    })).toBe('Rory wins · net 67 (gross 72)')
  })

  it('strokeplay ties report the shared net', () => {
    expect(buildResultSummary({
      format: 'strokeplay',
      holes,
      players: [
        player(1, 'Davy Burke', 7, allPar(holes)),
        player(2, 'Rory Bloggs', 7, allPar(holes)),
      ],
    })).toBe('Tied · Davy & Rory on net 65')
  })

  it('a solo round reports both numbers, chosen format first', () => {
    const solo = [player(1, 'Davy Burke', 22, allPar(holes))]
    expect(buildResultSummary({ format: 'strokeplay', holes, players: solo }))
      .toBe('Davy · net 50 (gross 72) · 58 pts')
    expect(buildResultSummary({ format: 'stableford', holes, players: solo }))
      .toBe('Davy · 58 pts · net 50 (gross 72)')
  })
})

describe('format predicates and labels', () => {
  it('strokeplay is neither a match nor a points format', () => {
    expect(isStrokeplay('strokeplay')).toBe(true)
    expect(isMatchFormat('strokeplay')).toBe(false)
    expect(isFourball('strokeplay')).toBe(false)
    expect(isPointsFormat('strokeplay')).toBe(false)
    expect(isPointsFormat('stableford')).toBe(true)
    expect(isPointsFormat('fourball_stableford')).toBe(true)
  })

  it('only the individual formats are solo-capable and allowance-selectable', () => {
    expect(allowsSolo('stableford')).toBe(true)
    expect(allowsSolo('strokeplay')).toBe(true)
    expect(allowsSolo('matchplay')).toBe(false)
    expect(allowsSolo('fourball_matchplay')).toBe(false)
    expect(isAllowanceSelectable('stableford')).toBe(true)
    expect(isAllowanceSelectable('strokeplay')).toBe(true)
    expect(isAllowanceSelectable('fourball_stableford')).toBe(false)
  })

  it('player counts per format', () => {
    expect(minPlayersForFormat('stableford')).toBe(1)
    expect(minPlayersForFormat('strokeplay')).toBe(1)
    expect(minPlayersForFormat('matchplay')).toBe(2)
    expect(minPlayersForFormat('fourball_stableford')).toBe(4)
    expect(maxPlayersForFormat('matchplay')).toBe(2)
    expect(maxPlayersForFormat('strokeplay')).toBe(4)
  })

  it('formatLabel is the single source of format copy', () => {
    expect(formatLabel('strokeplay', 85)).toBe('Strokeplay 85%')
    expect(formatLabel('stableford', 95)).toBe('Stableford 95%')
    expect(formatLabel('stableford', 100, 'short')).toBe('Stableford')
    expect(formatLabel('matchplay', 100)).toBe('Matchplay')
    expect(formatLabel('fourball_matchplay', 90, 'short')).toBe('Fourball MP 90%')
    expect(formatLabel('fourball_stableford', 85)).toBe('Fourball Stableford 85%')
  })
})
