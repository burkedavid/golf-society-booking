/**
 * Leaderboard and Prize Utilities
 *
 * Pure functions for position calculation, countback comparison,
 * and prize eligibility. Extracted for testability and reuse.
 */

export interface ScoreData {
  id: string
  playerId: string | null
  playerName: string
  isGuest: boolean
  totalPoints: number | null
  back9Points: number | null
  back6Points: number | null
  back3Points: number | null
  lastHolePoints: number | null
  didNotPlay: boolean
  isWinner?: boolean
  isRunnerUp?: boolean
  isThird?: boolean
  isBestGuest?: boolean
}

export interface LeaderboardEntry extends ScoreData {
  position: number
  displayPosition: string
  isTied: boolean
  countbackString: string | null
}

export interface PrizeAssignments {
  winnerId: string | null
  runnerUpId: string | null
  thirdId: string | null
  bestGuestId: string | null
  longestDriveId: string | null
  nearestPinId: string | null
}

// ============================================================================
// ORDINAL FORMATTING
// ============================================================================

/**
 * Get ordinal suffix for a number (st, nd, rd, th)
 *
 * @param n Number to get suffix for
 * @returns Suffix string
 *
 * @example
 * getOrdinalSuffix(1) // returns 'st'
 * getOrdinalSuffix(2) // returns 'nd'
 * getOrdinalSuffix(3) // returns 'rd'
 * getOrdinalSuffix(4) // returns 'th'
 * getOrdinalSuffix(11) // returns 'th'
 * getOrdinalSuffix(21) // returns 'st'
 */
export function getOrdinalSuffix(n: number): string {
  const suffixes = ['th', 'st', 'nd', 'rd']
  const remainder100 = n % 100

  // 11th, 12th, 13th are exceptions
  if (remainder100 >= 11 && remainder100 <= 13) {
    return 'th'
  }

  const remainder10 = n % 10
  return suffixes[remainder10] || 'th'
}

/**
 * Format position with ordinal suffix and tie indicator
 *
 * @param position Position number
 * @param isTied Whether player is tied
 * @returns Formatted position string
 *
 * @example
 * formatPosition(1, false) // returns '1st'
 * formatPosition(1, true) // returns 'T1st'
 * formatPosition(3, false) // returns '3rd'
 */
export function formatPosition(position: number, isTied: boolean): string {
  if (position <= 0) return '-'
  const suffix = getOrdinalSuffix(position)
  return isTied ? `T${position}${suffix}` : `${position}${suffix}`
}

// ============================================================================
// COUNTBACK COMPARISON
// ============================================================================

/**
 * Compare two scores using countback rules.
 * Returns positive if a > b, negative if a < b, 0 if equal.
 *
 * Order: Total Points → Back 9 → Back 6 → Back 3 → Last Hole
 *
 * @param a First score
 * @param b Second score
 * @returns Comparison result (positive = a wins, negative = b wins)
 */
export function compareScoresWithCountback(a: ScoreData, b: ScoreData): number {
  // Compare total points first
  const totalDiff = (b.totalPoints ?? 0) - (a.totalPoints ?? 0)
  if (totalDiff !== 0) return totalDiff

  // Prize assignments override countback — admin has the physical scorecards
  // and their decision is final. Only applies when same total points.
  const prizeRank = (s: ScoreData) => {
    if (s.isWinner) return 1
    if (s.isRunnerUp) return 2
    if (s.isThird) return 3
    if (s.isBestGuest) return 3 // best guest = equivalent to 3rd for sort
    return 4
  }
  const prizeDiff = prizeRank(a) - prizeRank(b)
  if (prizeDiff !== 0) return prizeDiff

  // Then countback fields in order (for non-prize players)
  const back9Diff = (b.back9Points ?? 0) - (a.back9Points ?? 0)
  if (back9Diff !== 0) return back9Diff

  const back6Diff = (b.back6Points ?? 0) - (a.back6Points ?? 0)
  if (back6Diff !== 0) return back6Diff

  const back3Diff = (b.back3Points ?? 0) - (a.back3Points ?? 0)
  if (back3Diff !== 0) return back3Diff

  return (b.lastHolePoints ?? 0) - (a.lastHolePoints ?? 0)
}

/**
 * Check if two scores are exactly equal (including countback)
 *
 * @param a First score
 * @param b Second score
 * @returns True if scores are exactly equal
 */
export function areScoresEqual(a: ScoreData, b: ScoreData): boolean {
  return compareScoresWithCountback(a, b) === 0
}

/**
 * Format countback values as a string for display
 *
 * @param back9 Back 9 points
 * @param back6 Back 6 points
 * @param back3 Back 3 points
 * @param lastHole Last hole points
 * @returns Formatted countback string or null if no data
 */
export function formatCountbackString(
  back9: number | null,
  back6: number | null,
  back3: number | null,
  lastHole: number | null
): string | null {
  if (back9 === null && back6 === null && back3 === null && lastHole === null) {
    return null
  }

  // 9-hole rounds have no back 9 - show the three-slot form
  if (back9 === null) {
    return `${back6 ?? '-'} / ${back3 ?? '-'} / ${lastHole ?? '-'}`
  }

  return `${back9} / ${back6 ?? '-'} / ${back3 ?? '-'} / ${lastHole ?? '-'}`
}

/**
 * Check if countback data is complete
 *
 * @param score Score to check
 * @returns True if all countback fields are filled
 */
export function hasCompleteCountback(score: ScoreData): boolean {
  // back9Points is intentionally null for 9-hole rounds (no back 9 exists),
  // so completeness is judged on the fields every round length shares
  return (
    score.back6Points !== null &&
    score.back3Points !== null &&
    score.lastHolePoints !== null
  )
}

// ============================================================================
// LEADERBOARD CALCULATION
// ============================================================================

/**
 * Sort scores for leaderboard display
 *
 * @param scores Array of scores to sort
 * @returns Sorted array (does not mutate original)
 */
export function sortScoresForLeaderboard(scores: ScoreData[]): ScoreData[] {
  // Filter out DNS players (totalPoints handled via ?? 0 in sort)
  const scoredPlayers = scores.filter(s => !s.didNotPlay)

  return [...scoredPlayers].sort(compareScoresWithCountback)
}

/**
 * Calculate positions for a sorted leaderboard
 * Handles ties correctly (same score = same position)
 *
 * @param sortedScores Pre-sorted array of scores
 * @returns Array with position information
 */
export function calculatePositions(sortedScores: ScoreData[]): LeaderboardEntry[] {
  let currentPosition = 1

  return sortedScores.map((score, index) => {
    const prevScore = sortedScores[index - 1]
    const nextScore = sortedScores[index + 1]

    // Tied if equal to previous OR next score
    const tiedWithPrev = prevScore ? areScoresEqual(score, prevScore) : false
    const tiedWithNext = nextScore ? areScoresEqual(score, nextScore) : false
    const isTied = tiedWithPrev || tiedWithNext

    // Update position only if not tied with previous
    if (!tiedWithPrev && index > 0) {
      currentPosition = index + 1
    }

    return {
      ...score,
      position: currentPosition,
      displayPosition: formatPosition(currentPosition, isTied),
      isTied,
      countbackString: formatCountbackString(
        score.back9Points,
        score.back6Points,
        score.back3Points,
        score.lastHolePoints
      )
    }
  })
}

/**
 * Build complete leaderboard from scores
 *
 * @param scores All scores for an outing
 * @returns Complete leaderboard with positions and DNS players at end
 */
export function buildLeaderboard(scores: ScoreData[]): LeaderboardEntry[] {
  const sorted = sortScoresForLeaderboard(scores)
  const leaderboard = calculatePositions(sorted)

  // Add DNS players at the end, sorted by name for stable ordering
  const dnsPlayers = scores.filter(s => s.didNotPlay).sort((a, b) => a.playerName.localeCompare(b.playerName))
  dnsPlayers.forEach(score => {
    leaderboard.push({
      ...score,
      position: 0,
      displayPosition: '-',
      isTied: false,
      countbackString: null
    })
  })

  return leaderboard
}

// ============================================================================
// TIE DETECTION
// ============================================================================

/**
 * Find ties at specific positions (for prize warnings)
 *
 * @param leaderboard Calculated leaderboard
 * @param positions Positions to check for ties
 * @returns Array of tie information
 */
export function findTiesAtPositions(
  leaderboard: LeaderboardEntry[],
  positions: number[]
): Array<{ position: number; players: string[]; needsCountback: boolean }> {
  const ties: Array<{ position: number; players: string[]; needsCountback: boolean }> = []

  for (const pos of positions) {
    const playersAtPosition = leaderboard.filter(l => l.position === pos && !l.didNotPlay)

    if (playersAtPosition.length > 1) {
      const needsCountback = playersAtPosition.some(
        p => !p.countbackString || p.countbackString.includes('-')
      )

      ties.push({
        position: pos,
        players: playersAtPosition.map(p => p.playerName),
        needsCountback
      })
    }
  }

  return ties
}

// ============================================================================
// PRIZE ELIGIBILITY
// ============================================================================

/**
 * Get players eligible for podium prizes (1st, 2nd, 3rd)
 *
 * @param leaderboard Calculated leaderboard
 * @param guestsEligibleForPodium Whether guests can win podium prizes
 * @returns Array of eligible player IDs in order of preference
 */
export function getPodiumEligiblePlayers(
  leaderboard: LeaderboardEntry[],
  guestsEligibleForPodium: boolean
): LeaderboardEntry[] {
  return leaderboard.filter(entry => {
    if (entry.didNotPlay) return false
    if (entry.totalPoints === null) return false
    if (!guestsEligibleForPodium && entry.isGuest) return false
    return true
  })
}

/**
 * Get players eligible for Best Guest prize
 *
 * @param leaderboard Calculated leaderboard
 * @returns Array of guest entries sorted by score
 */
export function getBestGuestEligiblePlayers(leaderboard: LeaderboardEntry[]): LeaderboardEntry[] {
  return leaderboard.filter(entry => {
    if (entry.didNotPlay) return false
    if (entry.totalPoints === null) return false
    if (!entry.isGuest) return false
    return true
  })
}

/**
 * Auto-suggest prize assignments based on leaderboard
 *
 * @param leaderboard Calculated leaderboard
 * @param guestsEligibleForPodium Whether guests can win podium prizes
 * @returns Suggested prize assignments
 */
export function suggestPrizeAssignments(
  leaderboard: LeaderboardEntry[],
  guestsEligibleForPodium: boolean
): Partial<PrizeAssignments> {
  const podiumEligible = getPodiumEligiblePlayers(leaderboard, guestsEligibleForPodium)
  const guests = getBestGuestEligiblePlayers(leaderboard)

  return {
    winnerId: podiumEligible[0]?.id ?? null,
    runnerUpId: podiumEligible[1]?.id ?? null,
    thirdId: podiumEligible[2]?.id ?? null,
    bestGuestId: guests[0]?.id ?? null,
    // longestDrive and nearestPin are manual - no auto-suggestion
    longestDriveId: null,
    nearestPinId: null
  }
}

/**
 * Validate prize assignments
 *
 * @param assignments Prize assignments to validate
 * @param leaderboard Leaderboard to validate against
 * @param scoresFinalized Whether scores are finalized
 * @param guestsEligibleForPodium Whether guests can win podium prizes (optional, defaults to true)
 * @returns Validation result
 */
export function validatePrizeAssignments(
  assignments: Partial<PrizeAssignments>,
  leaderboard: LeaderboardEntry[],
  scoresFinalized: boolean,
  guestsEligibleForPodium: boolean = true
): { valid: boolean; errors: string[] } {
  const errors: string[] = []

  if (scoresFinalized) {
    errors.push('Scores are finalized and prizes cannot be changed')
    return { valid: false, errors }
  }

  const validIds = new Set(leaderboard.map(l => l.id))
  const scoreMap = new Map(leaderboard.map(l => [l.id, l]))

  // Check each assignment is a valid score ID
  const prizeFields: (keyof PrizeAssignments)[] = [
    'winnerId', 'runnerUpId', 'thirdId', 'bestGuestId', 'longestDriveId', 'nearestPinId'
  ]

  for (const field of prizeFields) {
    const value = assignments[field]
    if (value && !validIds.has(value)) {
      errors.push(`Invalid score ID for ${field}`)
    }
  }

  // Check bestGuest is actually a guest
  if (assignments.bestGuestId) {
    const bestGuest = scoreMap.get(assignments.bestGuestId)
    if (bestGuest && !bestGuest.isGuest) {
      errors.push('Best Guest prize must be assigned to a guest')
    }
  }

  // Check guests can't win podium if not eligible
  if (!guestsEligibleForPodium) {
    const podiumAssignments = [
      { id: assignments.winnerId, position: '1st' },
      { id: assignments.runnerUpId, position: '2nd' },
      { id: assignments.thirdId, position: '3rd' }
    ]

    for (const { id, position } of podiumAssignments) {
      if (id) {
        const entry = scoreMap.get(id)
        if (entry?.isGuest) {
          errors.push(`Guest cannot be assigned ${position} place - guests are not eligible for podium`)
        }
      }
    }
  }

  // Check for duplicate assignments (same person can't win multiple podium prizes)
  const podiumIds = [assignments.winnerId, assignments.runnerUpId, assignments.thirdId].filter(Boolean)
  const uniquePodiumIds = new Set(podiumIds)
  if (podiumIds.length !== uniquePodiumIds.size) {
    errors.push('Same player cannot win multiple podium positions')
  }

  return {
    valid: errors.length === 0,
    errors
  }
}

// ============================================================================
// SCORE STATUS
// ============================================================================

export type ScoresStatus = 'no_scores' | 'partial' | 'complete'

/**
 * Determine scores status for an outing
 *
 * @param scoresEntered Number of scores entered
 * @param totalPlayers Total players expected
 * @returns Status string
 */
export function determineScoresStatus(
  scoresEntered: number,
  totalPlayers: number
): ScoresStatus {
  if (scoresEntered === 0) return 'no_scores'
  if (scoresEntered >= totalPlayers) return 'complete'
  return 'partial'
}

/**
 * Calculate completion percentage for scores
 *
 * @param scoresEntered Number of scores entered
 * @param totalPlayers Total players expected
 * @returns Percentage (0-100)
 */
export function calculateCompletionPercentage(
  scoresEntered: number,
  totalPlayers: number
): number {
  if (totalPlayers === 0) return 0
  return Math.round((scoresEntered / totalPlayers) * 100)
}
