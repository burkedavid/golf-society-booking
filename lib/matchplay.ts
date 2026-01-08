/**
 * Matchplay Competition Utilities
 *
 * Pure functions for bracket generation, seeding, and match progression.
 * Extracted for testability and reuse.
 */

export type CompetitionStatus = 'open' | 'draw_made' | 'in_progress' | 'completed' | 'cancelled' | 'archived'
export type MatchStatus = 'pending' | 'ready' | 'in_progress' | 'completed'

export interface BracketConfig {
  entryCount: number
  bracketSize: number
  byesNeeded: number
  totalRounds: number
  matchesPerRound: number[]
}

export interface MatchPosition {
  roundNumber: number
  matchNumber: number
  slot: 'player1' | 'player2'
}

export interface Entry {
  userId: string
  name: string
  handicap?: number | null
  enteredAt: Date
}

export interface MatchSlot {
  matchNumber: number
  player1Seed: number | null // null = BYE or TBD
  player2Seed: number | null
  isByeMatch: boolean
}

/**
 * Calculate the bracket size (next power of 2)
 *
 * @param entryCount Number of entries
 * @returns Bracket size (power of 2)
 *
 * @example
 * calculateBracketSize(5) // returns 8
 * calculateBracketSize(8) // returns 8
 * calculateBracketSize(9) // returns 16
 */
export function calculateBracketSize(entryCount: number): number {
  if (entryCount < 2) {
    throw new Error('At least 2 entries required')
  }
  return Math.pow(2, Math.ceil(Math.log2(entryCount)))
}

/**
 * Calculate number of BYEs needed
 *
 * @param entryCount Number of entries
 * @param bracketSize Bracket size (power of 2)
 * @returns Number of BYEs needed
 */
export function calculateByesNeeded(entryCount: number, bracketSize: number): number {
  return bracketSize - entryCount
}

/**
 * Calculate total number of rounds
 *
 * @param bracketSize Bracket size (power of 2)
 * @returns Number of rounds
 *
 * @example
 * calculateTotalRounds(8) // returns 3 (QF, SF, F)
 * calculateTotalRounds(16) // returns 4 (R16, QF, SF, F)
 */
export function calculateTotalRounds(bracketSize: number): number {
  return Math.log2(bracketSize)
}

/**
 * Calculate matches per round
 *
 * @param bracketSize Bracket size
 * @param totalRounds Number of rounds
 * @returns Array of match counts per round
 *
 * @example
 * calculateMatchesPerRound(8, 3) // returns [4, 2, 1]
 */
export function calculateMatchesPerRound(bracketSize: number, totalRounds: number): number[] {
  const matchesPerRound: number[] = []
  for (let round = 1; round <= totalRounds; round++) {
    matchesPerRound.push(bracketSize / Math.pow(2, round))
  }
  return matchesPerRound
}

/**
 * Generate complete bracket configuration
 *
 * @param entryCount Number of entries
 * @returns Complete bracket configuration
 */
export function generateBracketConfig(entryCount: number): BracketConfig {
  const bracketSize = calculateBracketSize(entryCount)
  const byesNeeded = calculateByesNeeded(entryCount, bracketSize)
  const totalRounds = calculateTotalRounds(bracketSize)
  const matchesPerRound = calculateMatchesPerRound(bracketSize, totalRounds)

  return {
    entryCount,
    bracketSize,
    byesNeeded,
    totalRounds,
    matchesPerRound
  }
}

/**
 * Get round name based on matches remaining
 *
 * @param roundNumber Current round number
 * @param totalRounds Total rounds in competition
 * @returns Human-readable round name
 */
export function getRoundName(roundNumber: number, totalRounds: number): string {
  const roundsRemaining = totalRounds - roundNumber + 1

  switch (roundsRemaining) {
    case 1: return 'Final'
    case 2: return 'Semi-Final'
    case 3: return 'Quarter-Final'
    case 4: return 'Round of 16'
    case 5: return 'Round of 32'
    case 6: return 'Round of 64'
    default: return `Round ${roundNumber}`
  }
}

/**
 * Calculate where a winner advances to in the next round
 *
 * @param currentMatchNumber Current match number (1-based)
 * @param currentRound Current round number
 * @returns Next match position with slot assignment
 *
 * @example
 * // Match 1 winner goes to Round 2, Match 1, as Player 1
 * getWinnerAdvancement(1, 1) // returns { roundNumber: 2, matchNumber: 1, slot: 'player1' }
 * // Match 2 winner goes to Round 2, Match 1, as Player 2
 * getWinnerAdvancement(2, 1) // returns { roundNumber: 2, matchNumber: 1, slot: 'player2' }
 */
export function getWinnerAdvancement(
  currentMatchNumber: number,
  currentRound: number
): MatchPosition {
  const isOddMatch = currentMatchNumber % 2 === 1
  const nextMatchNumber = Math.ceil(currentMatchNumber / 2)

  return {
    roundNumber: currentRound + 1,
    matchNumber: nextMatchNumber,
    slot: isOddMatch ? 'player1' : 'player2'
  }
}

/**
 * Seed entries by entry date (first entry = seed 1)
 *
 * @param entries Array of entries with enteredAt timestamps
 * @returns Entries sorted by seed (earliest first)
 */
export function seedEntriesByDate(entries: Entry[]): Entry[] {
  return [...entries].sort((a, b) =>
    new Date(a.enteredAt).getTime() - new Date(b.enteredAt).getTime()
  )
}

/**
 * Generate standard seeding positions for a bracket
 * This ensures top seeds don't meet until later rounds.
 *
 * Standard 8-player bracket seeding:
 * Match 1: Seed 1 vs Seed 8
 * Match 2: Seed 4 vs Seed 5
 * Match 3: Seed 3 vs Seed 6
 * Match 4: Seed 2 vs Seed 7
 *
 * This ensures if all favorites win:
 * - SF1: Seed 1 vs Seed 4
 * - SF2: Seed 3 vs Seed 2
 * - Final: Seed 1 vs Seed 2
 *
 * @param bracketSize Bracket size (must be power of 2)
 * @returns Array of seed pairings for first round
 */
export function generateSeedPositions(bracketSize: number): Array<[number, number]> {
  if (bracketSize < 2 || !Number.isInteger(Math.log2(bracketSize))) {
    throw new Error('Bracket size must be a power of 2')
  }

  // Generate bracket positions using standard seeding algorithm
  const positions = generateBracketPositions(bracketSize)
  const matches = bracketSize / 2
  const pairings: Array<[number, number]> = []

  for (let i = 0; i < matches; i++) {
    pairings.push([positions[i * 2], positions[i * 2 + 1]])
  }

  return pairings
}

/**
 * Generate bracket positions using standard seeding algorithm.
 * Uses the "fold" method to place seeds optimally.
 *
 * For 8 players, positions are: [1, 8, 4, 5, 3, 6, 2, 7]
 * Which creates matches: 1v8, 4v5, 3v6, 2v7
 */
function generateBracketPositions(bracketSize: number): number[] {
  if (bracketSize === 2) {
    return [1, 2]
  }

  // Start with seed 1
  let positions = [1]

  // Build up by doubling and "folding"
  while (positions.length < bracketSize) {
    const newSize = positions.length * 2
    const newPositions: number[] = []

    for (const pos of positions) {
      newPositions.push(pos)
      newPositions.push(newSize + 1 - pos)
    }

    positions = newPositions
  }

  return positions
}

/**
 * Generate first round match slots with proper seeding and BYEs
 * BYEs are given to top seeds
 *
 * @param entryCount Number of entries
 * @returns Array of match slots for first round
 */
export function generateFirstRoundSlots(entryCount: number): MatchSlot[] {
  const bracketSize = calculateBracketSize(entryCount)
  const byesNeeded = calculateByesNeeded(entryCount, bracketSize)
  const seedPositions = generateSeedPositions(bracketSize)

  const slots: MatchSlot[] = []

  for (let i = 0; i < seedPositions.length; i++) {
    const [seed1, seed2] = seedPositions[i]

    // BYEs go to top seeds (lowest seed numbers)
    // A match is a BYE if one of the seeds exceeds entry count
    const player1InBracket = seed1 <= entryCount
    const player2InBracket = seed2 <= entryCount

    const isByeMatch = !player1InBracket || !player2InBracket

    slots.push({
      matchNumber: i + 1,
      player1Seed: player1InBracket ? seed1 : null,
      player2Seed: player2InBracket ? seed2 : null,
      isByeMatch
    })
  }

  return slots
}

/**
 * Validate competition can generate draw
 *
 * @param entryCount Number of entries
 * @param drawAlreadyGenerated Whether draw was already generated
 * @returns Validation result
 */
export function validateDrawGeneration(
  entryCount: number,
  drawAlreadyGenerated: boolean
): { valid: boolean; error?: string } {
  if (drawAlreadyGenerated) {
    return { valid: false, error: 'Draw has already been generated' }
  }

  if (entryCount < 2) {
    return { valid: false, error: 'At least 2 entries required to generate draw' }
  }

  return { valid: true }
}

/**
 * Validate match result can be reported
 *
 * @param matchStatus Current match status
 * @param winnerId Proposed winner ID
 * @param player1Id Player 1 ID
 * @param player2Id Player 2 ID
 * @param reporterId ID of user reporting result
 * @param isAdmin Whether reporter is admin
 * @returns Validation result
 */
export function validateMatchResult(
  matchStatus: MatchStatus,
  winnerId: string,
  player1Id: string | null,
  player2Id: string | null,
  reporterId: string,
  isAdmin: boolean
): { valid: boolean; error?: string } {
  // Check match is ready
  if (matchStatus !== 'ready' && matchStatus !== 'in_progress') {
    return { valid: false, error: 'Match is not ready to be played' }
  }

  // Check reporter is participant (unless admin)
  if (!isAdmin && reporterId !== player1Id && reporterId !== player2Id) {
    return { valid: false, error: 'You are not a participant in this match' }
  }

  // Check winner is valid participant
  if (winnerId !== player1Id && winnerId !== player2Id) {
    return { valid: false, error: 'Winner must be one of the match participants' }
  }

  return { valid: true }
}

/**
 * Check if match is the final
 *
 * @param roundNumber Current round number
 * @param totalRounds Total rounds in competition
 * @returns True if this is the final match
 */
export function isFinalMatch(roundNumber: number, totalRounds: number): boolean {
  return roundNumber === totalRounds
}

/**
 * Calculate total matches in a bracket
 *
 * @param bracketSize Bracket size
 * @returns Total number of matches
 *
 * @example
 * calculateTotalMatches(8) // returns 7 (4 + 2 + 1)
 */
export function calculateTotalMatches(bracketSize: number): number {
  return bracketSize - 1
}

/**
 * Determine competition status based on match states
 *
 * @param hasDrawBeenGenerated Whether draw has been generated
 * @param completedMatchCount Number of completed matches
 * @param totalMatches Total matches in bracket
 * @param entryDeadlinePassed Whether entry deadline has passed
 * @returns Appropriate competition status
 */
export function determineCompetitionStatus(
  hasDrawBeenGenerated: boolean,
  completedMatchCount: number,
  totalMatches: number,
  entryDeadlinePassed: boolean
): CompetitionStatus {
  if (!hasDrawBeenGenerated) {
    return entryDeadlinePassed ? 'open' : 'open'
  }

  if (completedMatchCount === 0) {
    return 'draw_made'
  }

  if (completedMatchCount >= totalMatches) {
    return 'completed'
  }

  return 'in_progress'
}

/**
 * Format match result for display
 *
 * @param winnerId Winner's user ID
 * @param player1Id Player 1 ID
 * @param player2Id Player 2 ID
 * @param player1Name Player 1 name
 * @param player2Name Player 2 name
 * @param resultNotes Optional result notes
 * @returns Formatted result string
 */
export function formatMatchResult(
  winnerId: string,
  player1Id: string | null,
  player2Id: string | null,
  player1Name: string,
  player2Name: string,
  resultNotes?: string | null
): string {
  if (!player2Id) {
    return `${player1Name} (Bye)`
  }

  const winnerName = winnerId === player1Id ? player1Name : player2Name
  const loserName = winnerId === player1Id ? player2Name : player1Name

  if (resultNotes) {
    return `${winnerName} beat ${loserName} (${resultNotes})`
  }

  return `${winnerName} beat ${loserName}`
}
