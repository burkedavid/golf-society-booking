/**
 * Stableford Scoring Calculation Utilities
 *
 * Used for member scorecard entry with real-time point calculation.
 */

// ============================================
// TYPE DEFINITIONS
// ============================================

export interface HoleSetup {
  hole: number        // 1..holeCount (9 or 18)
  par: number         // 3, 4, or 5
  strokeIndex: number // 1..holeCount, each used exactly once
  yards?: number      // optional
  name?: string       // optional, e.g., "Plateau"
}

/** Supported round lengths. Hole count is derived from tee.holes.length. */
export const VALID_HOLE_COUNTS = [9, 18] as const

/**
 * Derive the hole count from a tee (or anything carrying a holes array).
 * Falls back to 18 when holes are absent from the payload.
 */
export function getHoleCount(tee: { holes?: unknown } | null | undefined): number {
  const holes = (tee as { holes?: unknown } | null | undefined)?.holes
  return Array.isArray(holes) && holes.length === 9 ? 9 : 18
}

export interface HoleScoreData {
  holeNumber: number
  par: number
  strokeIndex: number
  grossScore: number | null  // null = picked up
  strokesReceived: number
  netScore: number | null
  points: number
}

export type EntryMethod = 'admin' | 'member'
export type ScoresStatus = 'no_scores' | 'partial' | 'complete' | 'finalized'

// ============================================
// STABLEFORD CALCULATIONS
// ============================================

/**
 * Calculate strokes received on a hole based on playing handicap and stroke index.
 *
 * @param playingHandicap - The player's playing handicap (can be negative for plus handicaps)
 * @param strokeIndex - The hole's stroke index (1-18)
 * @returns Number of strokes received (positive) or given (negative)
 *
 * @example
 * // Handicap 18 gets 1 stroke on every hole
 * calculateStrokesReceived(18, 1) // returns 1
 * calculateStrokesReceived(18, 18) // returns 1
 *
 * @example
 * // Handicap 24 gets 2 strokes on SI 1-6, 1 stroke on SI 7-18
 * calculateStrokesReceived(24, 1) // returns 2
 * calculateStrokesReceived(24, 6) // returns 2
 * calculateStrokesReceived(24, 7) // returns 1
 *
 * @example
 * // Plus handicap (-2) gives strokes on SI 1-2
 * calculateStrokesReceived(-2, 1) // returns -1
 * calculateStrokesReceived(-2, 3) // returns 0
 */
export function calculateStrokesReceived(
  playingHandicap: number,
  strokeIndex: number,
  holeCount: number = 18
): number {
  if (playingHandicap >= 0) {
    // Receives strokes (normal case)
    const fullStrokes = Math.floor(playingHandicap / holeCount)
    const extraStrokes = playingHandicap % holeCount
    return fullStrokes + (strokeIndex <= extraStrokes ? 1 : 0)
  } else {
    // Plus handicap - GIVES strokes (rare but valid)
    const strokesToGive = Math.abs(playingHandicap)
    const fullStrokes = Math.floor(strokesToGive / holeCount)
    const extraStrokes = strokesToGive % holeCount
    return -(fullStrokes + (strokeIndex <= extraStrokes ? 1 : 0))
  }
}

/**
 * Calculate Stableford points for a single hole.
 *
 * Points are awarded based on net score (gross score minus handicap strokes):
 * - 3+ over par: 0 points
 * - 2 over par (double bogey): 0 points
 * - 1 over par (bogey): 1 point
 * - Par: 2 points
 * - 1 under par (birdie): 3 points
 * - 2 under par (eagle): 4 points
 * - 3+ under par (albatross): 5 points
 *
 * @param grossScore - Player's actual strokes (null or 0 = blob/picked up = 0 points)
 * @param par - Hole par (3, 4, or 5)
 * @param strokesReceived - Handicap strokes on this hole (can be negative)
 * @returns Stableford points (0-5)
 */
export function calculateStablefordPoints(
  grossScore: number | null,
  par: number,
  strokesReceived: number
): number {
  // Picked up / blob / no score = 0 points
  // 0 is used as a sentinel value for "blob" (picked up ball)
  if (grossScore === null || grossScore === 0) return 0

  const netScore = grossScore - strokesReceived
  const netVsPar = netScore - par

  if (netVsPar >= 2) return 0      // Double bogey or worse
  if (netVsPar === 1) return 1     // Bogey
  if (netVsPar === 0) return 2     // Par
  if (netVsPar === -1) return 3    // Birdie
  if (netVsPar === -2) return 4    // Eagle
  if (netVsPar <= -3) return 5     // Albatross or better
  return 0
}

/**
 * Calculate a player's Course Handicap using the WHS 2024 formula.
 * Course Handicap = Handicap Index × (Slope Rating / 113) + (Course Rating − Par)
 *
 * Updated April 2024: Course Handicap now includes the (CR - Par) adjustment.
 * This aligns Course Handicap with Playing Handicap under WHS 2024 rules.
 *
 * @param handicapIndex - Player's official handicap index
 * @param slopeRating - Slope rating (null for Quick Setup mode)
 * @param courseRating - Course rating (optional — omit for legacy callers)
 * @param par - Course par (optional — omit for legacy callers)
 * @returns Course handicap (rounded to nearest whole number)
 */
export function calculateCourseHandicap(
  handicapIndex: number,
  slopeRating: number | null,
  courseRating?: number | null,
  par?: number,
  holeCount: number = 18
): number {
  // WHS 9-hole rounds: half the 18-hole Handicap Index, then apply the
  // 9-hole ratings (slope as rated, 9-hole CR minus 9-hole par)
  const effectiveIndex = holeCount === 9 ? handicapIndex / 2 : handicapIndex

  if (slopeRating === null) {
    return Math.round(effectiveIndex)
  }
  const base = effectiveIndex * (slopeRating / 113)
  // Apply CR-Par adjustment when both values are provided (WHS 2024)
  if (courseRating != null && par != null) {
    return Math.round(base + (courseRating - par))
  }
  return Math.round(base)
}

/**
 * Calculate playing handicap from handicap index using WHS formula.
 *
 * Formula: Playing Handicap = Handicap Index × (Slope Rating ÷ 113) + (Course Rating - Par)
 *
 * If slope/rating not available (Quick Setup mode), returns rounded handicap index.
 *
 * @param handicapIndex - Player's official handicap index
 * @param courseRating - Course rating (null for Quick Setup mode)
 * @param slopeRating - Slope rating (null for Quick Setup mode)
 * @param par - Course par
 * @returns Playing handicap (rounded to nearest whole number)
 */
export function calculatePlayingHandicap(
  handicapIndex: number,
  courseRating: number | null,
  slopeRating: number | null,
  par: number,
  holeCount: number = 18
): number {
  return Math.round(
    calculateRawPlayingHandicap(handicapIndex, courseRating, slopeRating, par, holeCount)
  )
}

/**
 * Unrounded playing handicap - same WHS formula as calculatePlayingHandicap.
 * Exposed so handicap allowances (e.g. 95% competition Stableford) can be
 * applied to the raw value before rounding, per WHS Appendix C.
 */
export function calculateRawPlayingHandicap(
  handicapIndex: number,
  courseRating: number | null,
  slopeRating: number | null,
  par: number,
  holeCount: number = 18
): number {
  // WHS 9-hole rounds: half the 18-hole Handicap Index, then apply the
  // 9-hole ratings (slope as rated, 9-hole CR minus 9-hole par)
  const effectiveIndex = holeCount === 9 ? handicapIndex / 2 : handicapIndex

  // Quick Setup mode - no slope/rating available
  // Use handicap index directly
  if (courseRating === null || slopeRating === null) {
    return effectiveIndex
  }

  // Full WHS calculation
  return effectiveIndex * (slopeRating / 113) + (courseRating - par)
}

/**
 * Get maximum score for WHS purposes (Net Double Bogey).
 * Used for showing warnings when player exceeds this.
 *
 * @param par - Hole par
 * @param strokesReceived - Handicap strokes on this hole
 * @returns Maximum score (net double bogey)
 */
export function getMaxScore(par: number, strokesReceived: number): number {
  return par + 2 + strokesReceived
}

// ============================================
// HOLE SETUP VALIDATION
// ============================================

/**
 * Validate hole setup - ensure SI uniqueness and valid pars.
 *
 * @param holes - Array of hole setups
 * @returns Validation result with any errors
 */
export function validateHoleSetup(holes: HoleSetup[]): { valid: boolean; errors: string[] } {
  const errors: string[] = []

  if (!VALID_HOLE_COUNTS.includes(holes.length as 9 | 18)) {
    errors.push('Must have exactly 9 or 18 holes')
    return { valid: false, errors }
  }

  const holeCount = holes.length
  const strokeIndexes = holes.map(h => h.strokeIndex)
  const uniqueSI = new Set(strokeIndexes)

  if (uniqueSI.size !== holeCount) {
    errors.push(`Each stroke index (1-${holeCount}) must be used exactly once`)
  }

  const missingSI: number[] = []
  for (let i = 1; i <= holeCount; i++) {
    if (!strokeIndexes.includes(i)) {
      missingSI.push(i)
    }
  }
  if (missingSI.length > 0) {
    errors.push(`Missing stroke indexes: ${missingSI.join(', ')}`)
  }

  // Validate par values
  for (const hole of holes) {
    if (![3, 4, 5].includes(hole.par)) {
      errors.push(`Hole ${hole.hole}: Par must be 3, 4, or 5`)
    }
  }

  return { valid: errors.length === 0, errors }
}

// ============================================
// SCORECARD CALCULATIONS
// ============================================

/**
 * Calculate all hole scores for a player.
 *
 * @param holes - Course hole setup
 * @param grossScores - Array of gross scores (index 0 = hole 1), 0 = blob
 * @param playingHandicap - Player's playing handicap
 * @returns Array of hole score data
 */
export function calculateAllHoleScores(
  holes: HoleSetup[],
  grossScores: (number | null)[],
  playingHandicap: number
): HoleScoreData[] {
  const holeCount = holes.length === 9 ? 9 : 18
  return holes.map((hole, index) => {
    const grossScore = grossScores[index] ?? null
    const isBlob = grossScore === 0
    const strokesReceived = calculateStrokesReceived(playingHandicap, hole.strokeIndex, holeCount)
    // Net score is null for blob or not entered
    const netScore = grossScore !== null && !isBlob ? grossScore - strokesReceived : null
    const points = calculateStablefordPoints(grossScore, hole.par, strokesReceived)

    return {
      holeNumber: hole.hole,
      par: hole.par,
      strokeIndex: hole.strokeIndex,
      grossScore,
      strokesReceived,
      netScore,
      points
    }
  })
}

/**
 * Calculate total Stableford points from hole scores.
 *
 * @param holeScores - Array of hole score data OR array of point values
 * @returns Total points
 */
export function calculateTotalPoints(holeScores: HoleScoreData[] | number[]): number {
  if (holeScores.length === 0) return 0
  if (typeof holeScores[0] === 'number') {
    return (holeScores as number[]).reduce((sum, p) => sum + p, 0)
  }
  return (holeScores as HoleScoreData[]).reduce((sum, h) => sum + h.points, 0)
}

/**
 * Calculate countback data for tiebreaker purposes.
 *
 * 18-hole rounds: back 9 → back 6 → back 3 → last hole.
 * 9-hole rounds: back 6 → back 3 → last hole (back9Points is null - a "back 9"
 * does not exist, and comparators fall through to back 6).
 *
 * @param holeScores - Array of hole score data OR array of point values (9 or 18 entries)
 * @returns Countback data
 */
export function calculateCountback(holeScores: HoleScoreData[] | number[]): {
  totalPoints: number
  back9Points: number | null
  back6Points: number
  back3Points: number
  lastHolePoints: number
} {
  const holeCount = holeScores.length
  if (!VALID_HOLE_COUNTS.includes(holeCount as 9 | 18)) {
    throw new Error('Must have exactly 9 or 18 hole scores for countback calculation')
  }

  // Handle both number arrays and HoleScoreData arrays
  const getPoints = (item: HoleScoreData | number): number => {
    return typeof item === 'number' ? item : item.points
  }

  const totalPoints = holeScores.reduce((sum: number, h) => sum + getPoints(h), 0)
  const back9Points = holeCount === 18
    ? holeScores.slice(9, 18).reduce((sum: number, h) => sum + getPoints(h), 0)
    : null
  const back6Points = holeScores.slice(holeCount - 6).reduce((sum: number, h) => sum + getPoints(h), 0)
  const back3Points = holeScores.slice(holeCount - 3).reduce((sum: number, h) => sum + getPoints(h), 0)
  const lastHolePoints = getPoints(holeScores[holeCount - 1])

  return {
    totalPoints,
    back9Points,
    back6Points,
    back3Points,
    lastHolePoints
  }
}

/**
 * Check if all holes have been entered.
 *
 * @param grossScores - Array of gross scores
 * @param holeCount - Number of holes in the round (default 18)
 * @returns True if all holes are entered (including blob as 0 or picked up as null)
 */
export function isRoundComplete(grossScores: (number | null | undefined)[], holeCount: number = 18): boolean {
  // Must have exactly holeCount entries
  if (grossScores.length !== holeCount) return false
  // Each entry must be a number (including 0 for blob) or explicitly null (picked up)
  // undefined means not yet entered
  return grossScores.every(score => score !== undefined)
}

// ============================================
// DISPLAY HELPERS
// ============================================

/**
 * Get display text for net score vs par.
 *
 * @param netScore - Net score
 * @param par - Hole par
 * @returns Display text (e.g., "Net Birdie", "Net Double Bogey")
 */
export function getNetScoreDisplay(netScore: number | null, par: number): string {
  if (netScore === null) return 'Picked up'

  const diff = netScore - par

  if (diff <= -3) return 'Net Albatross'
  if (diff === -2) return 'Net Eagle'
  if (diff === -1) return 'Net Birdie'
  if (diff === 0) return 'Net Par'
  if (diff === 1) return 'Net Bogey'
  if (diff === 2) return 'Net Double Bogey'
  return `Net +${diff}`
}

/**
 * Get CSS class for points display.
 *
 * @param points - Stableford points
 * @returns CSS class name
 */
export function getPointsClass(points: number): string {
  if (points >= 4) return 'text-purple-600 font-bold' // Eagle or better
  if (points === 3) return 'text-green-600 font-semibold' // Birdie
  if (points === 2) return 'text-blue-600' // Par
  if (points === 1) return 'text-gray-600' // Bogey
  return 'text-red-500' // Zero
}

/**
 * Format points with sign for display.
 *
 * @param points - Stableford points
 * @returns Formatted string
 */
export function formatPoints(points: number): string {
  return `${points} pt${points !== 1 ? 's' : ''}`
}

/**
 * Get display data for points (text and color class).
 * Uses golf industry standard colors:
 * - Eagle+: Gold/Orange
 * - Birdie: Red/Pink
 * - Par: White/Neutral
 * - Bogey: Light Blue
 * - Double Bogey+: Dark Blue/Navy
 *
 * @param points - Stableford points (or null)
 * @returns Object with colorClass and text
 */
export function getPointsDisplay(points: number | null): { colorClass: string; text: string } {
  if (points === null) {
    return { colorClass: 'bg-gray-100 text-gray-400', text: '-' }
  }
  if (points >= 4) return { colorClass: 'bg-amber-100 text-amber-700', text: points.toString() } // Eagle+: Gold
  if (points === 3) return { colorClass: 'bg-green-100 text-green-700', text: '3' } // Birdie: Green
  if (points === 2) return { colorClass: 'bg-gray-100 text-gray-700', text: '2' } // Par: Grey
  if (points === 1) return { colorClass: 'bg-red-50 text-red-600', text: '1' } // Bogey: Red
  return { colorClass: 'bg-red-100 text-red-700', text: '0' } // Double Bogey+: Darker Red
}

/**
 * Get colour styling based on gross score vs par (not Stableford points).
 * Used for scorecard hole cards where exact strokes over/under par are known.
 *
 * Green for good (under par), grey for par, red for bad (over par), gold for eagle+
 */
export function getScoreVsParColor(grossScore: number | null, par: number): {
  cardClass: string
  badgeClass: string
  label: string
} {
  if (grossScore === null) {
    return { cardClass: 'bg-gray-50 border-gray-200', badgeClass: 'bg-gray-100 text-gray-400', label: '' }
  }
  const diff = grossScore - par
  if (diff <= -2) return { cardClass: 'bg-amber-50 border-amber-300', badgeClass: 'bg-amber-100 text-amber-700', label: 'Eagle' }
  if (diff === -1) return { cardClass: 'bg-green-50 border-green-200', badgeClass: 'bg-green-100 text-green-700', label: 'Birdie' }
  if (diff === 0)  return { cardClass: 'bg-gray-50 border-gray-200', badgeClass: 'bg-gray-100 text-gray-700', label: 'Par' }
  if (diff === 1)  return { cardClass: 'bg-red-50 border-red-200', badgeClass: 'bg-red-50 text-red-600', label: 'Bogey' }
  if (diff === 2)  return { cardClass: 'bg-red-50 border-red-300', badgeClass: 'bg-red-100 text-red-700', label: 'Double' }
  return { cardClass: 'bg-red-100 border-red-400', badgeClass: 'bg-red-200 text-red-800', label: 'Triple+' }
}

// ============================================
// STANDARD PAR TEMPLATES
// ============================================

/**
 * Default par 72 template for quick setup.
 * Standard par distribution: 4 par 3s, 10 par 4s, 4 par 5s
 */
export const DEFAULT_PAR_TEMPLATE: HoleSetup[] = [
  { hole: 1, par: 4, strokeIndex: 7 },
  { hole: 2, par: 4, strokeIndex: 3 },
  { hole: 3, par: 5, strokeIndex: 15 },
  { hole: 4, par: 3, strokeIndex: 11 },
  { hole: 5, par: 4, strokeIndex: 1 },
  { hole: 6, par: 4, strokeIndex: 9 },
  { hole: 7, par: 3, strokeIndex: 17 },
  { hole: 8, par: 4, strokeIndex: 5 },
  { hole: 9, par: 5, strokeIndex: 13 },
  { hole: 10, par: 4, strokeIndex: 8 },
  { hole: 11, par: 4, strokeIndex: 2 },
  { hole: 12, par: 3, strokeIndex: 16 },
  { hole: 13, par: 4, strokeIndex: 12 },
  { hole: 14, par: 5, strokeIndex: 4 },
  { hole: 15, par: 3, strokeIndex: 18 },
  { hole: 16, par: 4, strokeIndex: 10 },
  { hole: 17, par: 4, strokeIndex: 6 },
  { hole: 18, par: 5, strokeIndex: 14 },
]

/**
 * Generate a standard par 72 template with typical SI distribution.
 *
 * @returns Array of 18 hole setups
 */
export function generatePar72Template(): HoleSetup[] {
  // Standard par distribution: 4 par 3s, 10 par 4s, 4 par 5s
  const pars = [4, 4, 5, 3, 4, 4, 3, 4, 5, 4, 4, 3, 4, 5, 3, 4, 4, 5]
  // Standard SI where hardest holes are spread across the round
  const strokeIndexes = [7, 3, 15, 11, 1, 9, 17, 5, 13, 8, 2, 16, 12, 4, 18, 10, 6, 14]

  return pars.map((par, index) => ({
    hole: index + 1,
    par,
    strokeIndex: strokeIndexes[index]
  }))
}

/**
 * Generate an empty hole grid for the course editor (par 4, SI unset).
 *
 * @param holeCount - 9 or 18
 */
export function generateEmptyHoles(holeCount: 9 | 18): HoleSetup[] {
  return Array.from({ length: holeCount }, (_, i) => ({
    hole: i + 1,
    par: 4,
    strokeIndex: 0
  }))
}

/**
 * Generate a par 70 template.
 *
 * @returns Array of 18 hole setups
 */
export function generatePar70Template(): HoleSetup[] {
  // Par 70: 4 par 3s, 12 par 4s, 2 par 5s
  const pars = [4, 4, 5, 3, 4, 4, 3, 4, 4, 4, 4, 3, 4, 4, 3, 4, 5, 4]
  const strokeIndexes = [7, 3, 15, 11, 1, 9, 17, 5, 13, 8, 2, 16, 12, 4, 18, 10, 6, 14]

  return pars.map((par, index) => ({
    hole: index + 1,
    par,
    strokeIndex: strokeIndexes[index]
  }))
}
