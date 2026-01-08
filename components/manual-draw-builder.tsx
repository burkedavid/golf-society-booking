'use client'

import { useState, useEffect } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Users,
  GitBranch,
  Loader2,
  Check,
  AlertCircle,
  Trophy,
  ArrowRight,
  Shuffle
} from 'lucide-react'
import { useToast } from '@/components/ui/use-toast'

interface Entry {
  id: string
  userId: string | null
  placeholderName?: string | null
  placeholderHandicap?: number | null
  user: {
    id: string
    name: string
    memberNumber: string
    handicap: number | null
  } | null
}

interface MatchSlot {
  matchNumber: number
  player1Id: string | null
  player2Id: string | null
}

interface ManualDrawBuilderProps {
  competitionId: string
  entries: Entry[]
  onDrawCreated: () => void
  onCancel: () => void
}

export function ManualDrawBuilder({
  competitionId,
  entries,
  onDrawCreated,
  onCancel
}: ManualDrawBuilderProps) {
  const [isSubmitting, setIsSubmitting] = useState(false)
  const { toast } = useToast()

  // Calculate bracket structure
  const entryCount = entries.length
  const bracketSize = Math.pow(2, Math.ceil(Math.log2(entryCount)))
  const firstRoundMatches = bracketSize / 2
  const byesNeeded = bracketSize - entryCount
  const totalRounds = Math.log2(bracketSize)

  // Initialize match slots
  const [matchSlots, setMatchSlots] = useState<MatchSlot[]>(() => {
    return Array.from({ length: firstRoundMatches }, (_, i) => ({
      matchNumber: i + 1,
      player1Id: null,
      player2Id: null
    }))
  })

  // Track which players have been placed
  const placedPlayerIds = new Set<string>()
  matchSlots.forEach(match => {
    if (match.player1Id) placedPlayerIds.add(match.player1Id)
    if (match.player2Id) placedPlayerIds.add(match.player2Id)
  })

  // For unplaced players, check if either userId or entryId is placed
  const unplacedPlayers = entries.filter(e => {
    const playerId = e.userId || e.id
    return !placedPlayerIds.has(playerId)
  })

  // Count current byes
  const currentByeCount = matchSlots.reduce((count, match) => {
    if (!match.player1Id && match.player2Id) count++
    if (match.player1Id && !match.player2Id) count++
    return count
  }, 0)

  // Validation
  const allPlayersPlaced = placedPlayerIds.size === entryCount
  const correctByeCount = currentByeCount === byesNeeded
  const isValid = allPlayersPlaced && correctByeCount

  const handlePlayerSelect = (matchNumber: number, slot: 'player1' | 'player2', playerId: string | null) => {
    setMatchSlots(prev => prev.map(match => {
      if (match.matchNumber === matchNumber) {
        return {
          ...match,
          [slot === 'player1' ? 'player1Id' : 'player2Id']: playerId === 'bye' ? null : playerId
        }
      }
      return match
    }))
  }

  const handleRandomize = () => {
    const shuffled = [...entries].sort(() => Math.random() - 0.5)
    const newSlots: MatchSlot[] = []
    let playerIndex = 0

    for (let matchNum = 1; matchNum <= firstRoundMatches; matchNum++) {
      const isByeMatch = matchNum <= byesNeeded

      if (isByeMatch) {
        // Bye match - only player 1
        newSlots.push({
          matchNumber: matchNum,
          player1Id: shuffled[playerIndex++].userId,
          player2Id: null
        })
      } else {
        // Normal match
        newSlots.push({
          matchNumber: matchNum,
          player1Id: shuffled[playerIndex++].userId,
          player2Id: shuffled[playerIndex++].userId
        })
      }
    }

    setMatchSlots(newSlots)
  }

  const handleClear = () => {
    setMatchSlots(Array.from({ length: firstRoundMatches }, (_, i) => ({
      matchNumber: i + 1,
      player1Id: null,
      player2Id: null
    })))
  }

  const handleSubmit = async () => {
    if (!isValid) return

    setIsSubmitting(true)
    try {
      const response = await fetch(`/api/admin/competitions/${competitionId}/manual-draw`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ matches: matchSlots })
      })

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error || 'Failed to create draw')
      }

      toast({
        title: 'Draw created',
        description: 'The bracket has been created successfully.'
      })

      onDrawCreated()
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message,
        variant: 'destructive'
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  // Note: playerId can be either a userId or an entryId for placeholder entries
  const getPlayerName = (playerId: string | null) => {
    if (!playerId) return null
    const entry = entries.find(e => e.userId === playerId || e.id === playerId)
    return entry?.user?.name || entry?.placeholderName || 'Unknown'
  }

  const getPlayerHandicap = (playerId: string | null) => {
    if (!playerId) return null
    const entry = entries.find(e => e.userId === playerId || e.id === playerId)
    return entry?.user?.handicap ?? entry?.placeholderHandicap ?? null
  }

  // Get unique identifier for an entry (userId if registered, id if placeholder)
  const getEntryPlayerId = (entry: Entry) => entry.userId || entry.id

  // Calculate subsequent rounds preview
  const getRoundName = (roundNumber: number) => {
    const roundsFromEnd = totalRounds - roundNumber
    if (roundsFromEnd === 0) return 'Final'
    if (roundsFromEnd === 1) return 'Semi-Finals'
    if (roundsFromEnd === 2) return 'Quarter-Finals'
    const playersRemaining = Math.pow(2, roundsFromEnd + 1)
    return `Round of ${playersRemaining}`
  }

  const getMatchesInRound = (round: number) => bracketSize / Math.pow(2, round)

  return (
    <div className="space-y-6">
      {/* Header with stats */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h3 className="text-lg font-semibold">Manual Draw Builder</h3>
          <p className="text-sm text-gray-500">
            Assign players to bracket positions manually
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={handleRandomize}>
            <Shuffle className="w-4 h-4 mr-2" />
            Randomize
          </Button>
          <Button variant="outline" size="sm" onClick={handleClear}>
            Clear All
          </Button>
        </div>
      </div>

      {/* Stats badges */}
      <div className="flex flex-wrap gap-2">
        <Badge variant="outline" className="text-sm">
          <Users className="w-3 h-3 mr-1" />
          {entryCount} Players
        </Badge>
        <Badge variant="outline" className="text-sm">
          <GitBranch className="w-3 h-3 mr-1" />
          {bracketSize}-player bracket
        </Badge>
        <Badge
          variant={allPlayersPlaced ? "default" : "secondary"}
          className={`text-sm ${allPlayersPlaced ? 'bg-green-100 text-green-800' : ''}`}
        >
          {placedPlayerIds.size}/{entryCount} placed
        </Badge>
        <Badge
          variant={correctByeCount ? "default" : "secondary"}
          className={`text-sm ${correctByeCount ? 'bg-green-100 text-green-800' : ''}`}
        >
          {currentByeCount}/{byesNeeded} byes
        </Badge>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Left column: Unplaced players */}
        <Card className="lg:col-span-1">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center">
              <Users className="w-4 h-4 mr-2 text-gray-500" />
              Available Players
            </CardTitle>
            <CardDescription>
              {unplacedPlayers.length} player{unplacedPlayers.length !== 1 ? 's' : ''} to place
            </CardDescription>
          </CardHeader>
          <CardContent>
            {unplacedPlayers.length === 0 ? (
              <div className="text-center py-4 text-gray-500 text-sm">
                <Check className="w-8 h-8 mx-auto mb-2 text-green-500" />
                All players placed
              </div>
            ) : (
              <div className="space-y-2 max-h-[600px] overflow-y-auto">
                {unplacedPlayers.map(entry => {
                  const name = entry.user?.name || entry.placeholderName || 'Unknown'
                  const handicap = entry.user?.handicap ?? entry.placeholderHandicap
                  const isPlaceholder = !entry.user

                  return (
                    <div
                      key={entry.id}
                      className={`p-2 rounded-lg text-sm ${isPlaceholder ? 'bg-amber-50' : 'bg-gray-50'}`}
                    >
                      <div className={`font-medium ${isPlaceholder ? 'text-amber-700' : ''}`}>{name}</div>
                      <div className="text-xs text-gray-500">
                        {entry.user?.memberNumber || 'Placeholder'}
                        {handicap !== null && handicap !== undefined && ` • HC: ${handicap}`}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Middle column: Round 1 matches */}
        <Card className="lg:col-span-1">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center">
              <GitBranch className="w-4 h-4 mr-2 text-emerald-600" />
              {getRoundName(1)}
            </CardTitle>
            <CardDescription>
              {firstRoundMatches} matches
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4 max-h-[600px] overflow-y-auto">
              {matchSlots.map((match, index) => (
                <div key={match.matchNumber} className="border rounded-lg p-3">
                  <div className="text-xs font-medium text-gray-500 mb-2">
                    Match {match.matchNumber}
                  </div>

                  {/* Player 1 slot */}
                  <Select
                    value={match.player1Id || 'empty'}
                    onValueChange={(value) => handlePlayerSelect(match.matchNumber, 'player1', value === 'empty' ? null : value)}
                  >
                    <SelectTrigger className="mb-2">
                      <SelectValue placeholder="Select player..." />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="empty">-- Select Player --</SelectItem>
                      {match.player1Id && (
                        <SelectItem value={match.player1Id}>
                          {getPlayerName(match.player1Id)}
                        </SelectItem>
                      )}
                      {unplacedPlayers.map(entry => {
                          const playerId = getEntryPlayerId(entry)
                          const name = entry.user?.name || entry.placeholderName || 'Unknown'
                          const handicap = entry.user?.handicap ?? entry.placeholderHandicap
                          return (
                            <SelectItem key={playerId} value={playerId}>
                              {name} {handicap !== null && handicap !== undefined && `(HC: ${handicap})`}
                            </SelectItem>
                          )
                        })}
                    </SelectContent>
                  </Select>

                  <div className="text-center text-xs text-gray-400 my-1">vs</div>

                  {/* Player 2 slot */}
                  <Select
                    value={match.player2Id || 'bye'}
                    onValueChange={(value) => handlePlayerSelect(match.matchNumber, 'player2', value === 'bye' ? null : value)}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select player or BYE..." />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="bye">
                        <span className="text-gray-400">BYE</span>
                      </SelectItem>
                      {match.player2Id && (
                        <SelectItem value={match.player2Id}>
                          {getPlayerName(match.player2Id)}
                        </SelectItem>
                      )}
                      {unplacedPlayers.map(entry => {
                          const playerId = getEntryPlayerId(entry)
                          const name = entry.user?.name || entry.placeholderName || 'Unknown'
                          const handicap = entry.user?.handicap ?? entry.placeholderHandicap
                          return (
                            <SelectItem key={playerId} value={playerId}>
                              {name} {handicap !== null && handicap !== undefined && `(HC: ${handicap})`}
                            </SelectItem>
                          )
                        })}
                    </SelectContent>
                  </Select>

                  {/* Show bye indicator */}
                  {(!match.player1Id || !match.player2Id) && (match.player1Id || match.player2Id) && (
                    <div className="mt-2 text-xs text-amber-600 bg-amber-50 rounded px-2 py-1 text-center">
                      {getPlayerName(match.player1Id || match.player2Id)} advances (BYE)
                    </div>
                  )}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Right column: Subsequent rounds preview */}
        <Card className="lg:col-span-1">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center">
              <Trophy className="w-4 h-4 mr-2 text-yellow-500" />
              Bracket Preview
            </CardTitle>
            <CardDescription>
              {totalRounds} rounds total
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {/* Show subsequent rounds */}
              {Array.from({ length: totalRounds }, (_, i) => i + 1).map(round => {
                const matchesInRound = getMatchesInRound(round)
                const isRound1 = round === 1

                return (
                  <div key={round} className={`p-3 rounded-lg ${isRound1 ? 'bg-emerald-50 border border-emerald-200' : 'bg-gray-50'}`}>
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-medium text-sm">{getRoundName(round)}</span>
                      <Badge variant="outline" className="text-xs">
                        {matchesInRound} match{matchesInRound !== 1 ? 'es' : ''}
                      </Badge>
                    </div>

                    {isRound1 ? (
                      <div className="text-xs text-emerald-600">
                        Configure matches on the left
                      </div>
                    ) : (
                      <div className="space-y-1">
                        {Array.from({ length: matchesInRound }, (_, i) => {
                          // Calculate which round 1 matches feed into this
                          const feedMatch1 = round === 2 ? (i * 2) + 1 : null
                          const feedMatch2 = round === 2 ? (i * 2) + 2 : null

                          return (
                            <div key={i} className="text-xs text-gray-500 flex items-center">
                              <span className="w-16">Match {i + 1}:</span>
                              {round === 2 ? (
                                <span className="text-gray-400">
                                  Winner M{feedMatch1} vs Winner M{feedMatch2}
                                </span>
                              ) : (
                                <span className="text-gray-400">TBD vs TBD</span>
                              )}
                            </div>
                          )
                        })}
                      </div>
                    )}
                  </div>
                )
              })}

              {/* Final winner */}
              <div className="p-3 rounded-lg bg-yellow-50 border border-yellow-200 text-center">
                <Trophy className="w-6 h-6 mx-auto text-yellow-500 mb-1" />
                <div className="text-sm font-medium text-yellow-800">Champion</div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Validation messages */}
      {!isValid && (
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
          <div className="flex items-start">
            <AlertCircle className="w-5 h-5 text-amber-600 mr-2 flex-shrink-0 mt-0.5" />
            <div className="text-sm text-amber-800">
              <p className="font-medium mb-1">Please complete the draw:</p>
              <ul className="list-disc list-inside space-y-1 text-amber-700">
                {!allPlayersPlaced && (
                  <li>{entryCount - placedPlayerIds.size} player(s) still need to be placed</li>
                )}
                {!correctByeCount && (
                  <li>Need exactly {byesNeeded} bye(s), currently have {currentByeCount}</li>
                )}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* Action buttons */}
      <div className="flex justify-end gap-3 pt-4 border-t">
        <Button variant="outline" onClick={onCancel} disabled={isSubmitting}>
          Cancel
        </Button>
        <Button
          onClick={handleSubmit}
          disabled={!isValid || isSubmitting}
          className="bg-emerald-600 hover:bg-emerald-700"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              Creating Draw...
            </>
          ) : (
            <>
              <Check className="w-4 h-4 mr-2" />
              Confirm Draw
            </>
          )}
        </Button>
      </div>
    </div>
  )
}
