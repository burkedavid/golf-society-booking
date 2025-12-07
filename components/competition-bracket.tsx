'use client'

import { useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import {
  Trophy,
  User,
  Clock,
  CheckCircle2,
  Crown,
  ChevronRight,
  Loader2,
  RotateCcw,
  Edit2,
  Swords
} from 'lucide-react'
import { formatDateUK } from '@/lib/utils'
import { useToast } from '@/components/ui/use-toast'

interface Player {
  id: string
  name: string
  memberNumber: string | null
  handicap: number | null
  profileImageUrl?: string | null
}

interface Match {
  id: string
  roundNumber: number
  matchNumber: number
  player1Id: string | null
  player2Id: string | null
  winnerId: string | null
  resultNotes: string | null
  status: string
  roundDeadline: string | null
  scheduledDate: string | null
  completedAt: string | null
  player1: Player | null
  player2: Player | null
  winner: Player | null
}

interface CompetitionBracketProps {
  competitionId: string
  matches: Match[]
  status: string
  isAdmin?: boolean
  currentUserId?: string
  onMatchUpdate?: () => void
}

export function CompetitionBracket({
  competitionId,
  matches,
  status,
  isAdmin = false,
  currentUserId,
  onMatchUpdate
}: CompetitionBracketProps) {
  const [selectedMatch, setSelectedMatch] = useState<Match | null>(null)
  const [resultDialogOpen, setResultDialogOpen] = useState(false)
  const [editResultDialogOpen, setEditResultDialogOpen] = useState(false)
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isResetting, setIsResetting] = useState(false)
  const [selectedWinner, setSelectedWinner] = useState<string | null>(null)
  const [resultNotes, setResultNotes] = useState('')
  const { toast } = useToast()

  // Group matches by round
  const rounds = matches.reduce((acc, match) => {
    if (!acc[match.roundNumber]) {
      acc[match.roundNumber] = []
    }
    acc[match.roundNumber].push(match)
    return acc
  }, {} as Record<number, Match[]>)

  const totalRounds = Object.keys(rounds).length

  const getRoundName = (roundNumber: number) => {
    const roundsFromEnd = totalRounds - roundNumber

    if (roundsFromEnd === 0) return 'Final'
    if (roundsFromEnd === 1) return 'Semi-Finals'
    if (roundsFromEnd === 2) return 'Quarter-Finals'

    // For earlier rounds, calculate the "Round of X" based on how many players remain
    // Round of 16, 32, 64, 128, etc.
    const playersRemaining = Math.pow(2, roundsFromEnd + 1)
    return `Round of ${playersRemaining}`
  }

  const getMatchStatusBadge = (match: Match) => {
    if (match.winnerId) {
      return <Badge className="bg-green-500 text-xs">Complete</Badge>
    }
    if (match.status === 'bye') {
      return <Badge className="bg-gray-400 text-xs">Bye</Badge>
    }
    if (!match.player1Id || !match.player2Id) {
      return <Badge className="bg-gray-300 text-xs">Awaiting</Badge>
    }
    if (match.status === 'in_progress') {
      return <Badge className="bg-blue-500 text-xs">In Progress</Badge>
    }
    return <Badge className="bg-yellow-500 text-xs">Pending</Badge>
  }

  const canReportResult = (match: Match) => {
    // Must have both players
    if (!match.player1Id || !match.player2Id) return false
    // Already completed
    if (match.winnerId) return false
    // Must be in an active competition
    if (status !== 'draw_made' && status !== 'in_progress') return false

    // Admin can always report
    if (isAdmin) return true

    // Players can report their own matches
    if (currentUserId === match.player1Id || currentUserId === match.player2Id) {
      return true
    }

    return false
  }

  const handleMatchClick = (match: Match) => {
    if (canReportResult(match)) {
      setSelectedMatch(match)
      setSelectedWinner(null)
      setResultNotes('')
      setResultDialogOpen(true)
    }
  }

  const handleSubmitResult = async () => {
    if (!selectedMatch || !selectedWinner) return

    setIsSubmitting(true)
    try {
      // Both admin and members use the same endpoint - admin check is done server-side
      const endpoint = `/api/matchplay/${competitionId}/matches/${selectedMatch.id}`

      const response = await fetch(endpoint, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          winnerId: selectedWinner,
          resultNotes: resultNotes || undefined
        })
      })

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error || 'Failed to submit result')
      }

      toast({
        title: 'Result submitted',
        description: 'The match result has been recorded. Refreshing...'
      })

      setResultDialogOpen(false)
      setSelectedMatch(null)

      // Use full page reload to ensure bracket updates, preserving bracket tab
      setTimeout(() => {
        window.location.hash = 'bracket'
        window.location.reload()
      }, 500)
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

  // Admin: Open edit result dialog for completed match
  const handleEditResultClick = (match: Match) => {
    setSelectedMatch(match)
    setSelectedWinner(match.winnerId)
    setResultNotes(match.resultNotes || '')
    setEditResultDialogOpen(true)
  }

  // Admin: Submit corrected result
  const handleCorrectResult = async () => {
    if (!selectedMatch || !selectedWinner) return

    setIsSubmitting(true)
    try {
      const response = await fetch(`/api/admin/competitions/${competitionId}/matches/${selectedMatch.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          winnerId: selectedWinner,
          resultNotes: resultNotes || undefined
        })
      })

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error || 'Failed to update result')
      }

      toast({
        title: 'Result corrected',
        description: 'The match result has been updated. Refreshing...'
      })

      setEditResultDialogOpen(false)
      setSelectedMatch(null)

      setTimeout(() => {
        window.location.hash = 'bracket'
        window.location.reload()
      }, 500)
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

  // Admin: Reset match result
  const handleResetResult = async () => {
    if (!selectedMatch) return

    setIsResetting(true)
    try {
      const response = await fetch(`/api/admin/competitions/${competitionId}/matches/${selectedMatch.id}`, {
        method: 'DELETE'
      })

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error || 'Failed to reset result')
      }

      toast({
        title: 'Result reset',
        description: 'The match result has been cleared. Refreshing...'
      })

      setResetConfirmOpen(false)
      setEditResultDialogOpen(false)
      setSelectedMatch(null)

      setTimeout(() => {
        window.location.hash = 'bracket'
        window.location.reload()
      }, 500)
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message,
        variant: 'destructive'
      })
    } finally {
      setIsResetting(false)
    }
  }

  const PlayerSlot = ({ player, isWinner, isBye }: { player: Player | null, isWinner: boolean, isBye: boolean }) => {
    if (isBye) {
      return (
        <div className="flex items-center justify-between p-2 bg-gray-100 rounded text-gray-400 text-sm">
          <span>BYE</span>
        </div>
      )
    }

    if (!player) {
      return (
        <div className="flex items-center justify-between p-2 bg-gray-50 rounded border border-dashed border-gray-300 text-gray-400 text-sm">
          <span>TBD</span>
        </div>
      )
    }

    return (
      <div className={`flex items-center justify-between p-2 rounded text-sm ${
        isWinner
          ? 'bg-green-100 border-2 border-green-500'
          : 'bg-white border border-gray-200'
      }`}>
        <div className="flex items-center space-x-2">
          {isWinner && <Crown className="w-3 h-3 text-green-600" />}
          <span className={isWinner ? 'font-semibold text-green-800' : ''}>
            {player.name}
          </span>
          {player.handicap !== null && (
            <span className="text-xs text-gray-500">({player.handicap})</span>
          )}
        </div>
        {player.memberNumber && (
          <span className="text-xs text-gray-400">{player.memberNumber}</span>
        )}
      </div>
    )
  }

  const MatchCard = ({ match }: { match: Match }) => {
    const isClickable = canReportResult(match)
    const isBye = match.status === 'bye' || (!match.player2Id && match.player1Id && match.winnerId === match.player1Id)

    return (
      <div
        className={`bg-white rounded-lg shadow-sm border p-2 mb-2 ${
          isClickable
            ? 'cursor-pointer hover:shadow-md hover:border-purple-300 transition-all'
            : ''
        }`}
        onClick={() => isClickable && handleMatchClick(match)}
      >
        <div className="flex items-center justify-between mb-1">
          <span className="text-xs text-gray-500">Match {match.matchNumber}</span>
          {getMatchStatusBadge(match)}
        </div>
        <div className="space-y-1">
          <PlayerSlot
            player={match.player1}
            isWinner={match.winnerId === match.player1?.id}
            isBye={false}
          />
          {isBye ? (
            <PlayerSlot player={null} isWinner={false} isBye={true} />
          ) : (
            <PlayerSlot
              player={match.player2}
              isWinner={match.winnerId === match.player2?.id}
              isBye={false}
            />
          )}
        </div>
        {match.resultNotes && (
          <p className="text-xs text-gray-500 mt-1 italic">{match.resultNotes}</p>
        )}
        {match.roundDeadline && !match.winnerId && (
          <div className="flex items-center text-xs text-gray-400 mt-1">
            <Clock className="w-3 h-3 mr-1" />
            <span>Due: {formatDateUK(new Date(match.roundDeadline))}</span>
          </div>
        )}
        {isClickable && (
          <div className="mt-2 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium py-2 px-3 rounded-md flex items-center justify-center transition-colors">
            <Swords className="w-4 h-4 mr-2" />
            <span>Report Result</span>
          </div>
        )}
        {/* Admin edit button for completed matches */}
        {isAdmin && match.winnerId && (
          <div className="flex items-center justify-end mt-1">
            <Button
              variant="ghost"
              size="sm"
              className="h-6 px-2 text-xs text-gray-500 hover:text-purple-600"
              onClick={(e) => {
                e.stopPropagation()
                handleEditResultClick(match)
              }}
            >
              <Edit2 className="w-3 h-3 mr-1" />
              Edit Result
            </Button>
          </div>
        )}
      </div>
    )
  }

  if (matches.length === 0) {
    return (
      <Card className="bg-white/90">
        <CardContent className="py-12 text-center">
          <Trophy className="w-12 h-12 mx-auto mb-4 text-gray-300" />
          <h3 className="text-lg font-semibold text-gray-700 mb-2">No Draw Yet</h3>
          <p className="text-gray-500 text-sm">
            The draw has not been generated for this competition.
          </p>
        </CardContent>
      </Card>
    )
  }

  return (
    <>
      <div className="overflow-x-auto">
        <div className="flex space-x-4 min-w-max p-4">
          {Object.entries(rounds)
            .sort(([a], [b]) => parseInt(a) - parseInt(b))
            .map(([roundNumber, roundMatches]) => (
              <div key={roundNumber} className="w-64 flex-shrink-0">
                <div className="text-center mb-3">
                  <h3 className="font-semibold text-gray-700">
                    {getRoundName(parseInt(roundNumber))}
                  </h3>
                  <p className="text-xs text-gray-500">
                    {roundMatches.length} match{roundMatches.length !== 1 ? 'es' : ''}
                  </p>
                </div>
                <div className="space-y-2">
                  {roundMatches
                    .sort((a, b) => a.matchNumber - b.matchNumber)
                    .map(match => (
                      <MatchCard key={match.id} match={match} />
                    ))}
                </div>
              </div>
            ))}
        </div>
      </div>

      {/* Result Dialog */}
      <Dialog open={resultDialogOpen} onOpenChange={setResultDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Report Match Result</DialogTitle>
            <DialogDescription>
              Select the winner and optionally add notes about the match.
            </DialogDescription>
          </DialogHeader>

          {selectedMatch && (
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label>Select Winner</Label>
                <div className="space-y-2">
                  {selectedMatch.player1 && (
                    <div
                      className={`p-3 border rounded-lg cursor-pointer transition-all ${
                        selectedWinner === selectedMatch.player1.id
                          ? 'border-purple-500 bg-purple-50'
                          : 'border-gray-200 hover:border-purple-300'
                      }`}
                      onClick={() => setSelectedWinner(selectedMatch.player1!.id)}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-2">
                          <User className="w-4 h-4 text-gray-400" />
                          <span className="font-medium">{selectedMatch.player1.name}</span>
                          {selectedMatch.player1.handicap !== null && (
                            <span className="text-sm text-gray-500">
                              (Handicap: {selectedMatch.player1.handicap})
                            </span>
                          )}
                        </div>
                        {selectedWinner === selectedMatch.player1.id && (
                          <CheckCircle2 className="w-5 h-5 text-purple-600" />
                        )}
                      </div>
                    </div>
                  )}
                  {selectedMatch.player2 && (
                    <div
                      className={`p-3 border rounded-lg cursor-pointer transition-all ${
                        selectedWinner === selectedMatch.player2.id
                          ? 'border-purple-500 bg-purple-50'
                          : 'border-gray-200 hover:border-purple-300'
                      }`}
                      onClick={() => setSelectedWinner(selectedMatch.player2!.id)}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-2">
                          <User className="w-4 h-4 text-gray-400" />
                          <span className="font-medium">{selectedMatch.player2.name}</span>
                          {selectedMatch.player2.handicap !== null && (
                            <span className="text-sm text-gray-500">
                              (Handicap: {selectedMatch.player2.handicap})
                            </span>
                          )}
                        </div>
                        {selectedWinner === selectedMatch.player2.id && (
                          <CheckCircle2 className="w-5 h-5 text-purple-600" />
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="resultNotes">Result Notes (optional)</Label>
                <Textarea
                  id="resultNotes"
                  value={resultNotes}
                  onChange={(e) => setResultNotes(e.target.value)}
                  placeholder="e.g., 3&2, 19th hole, walkover..."
                  rows={2}
                />
                <p className="text-xs text-gray-500">
                  Add the match score or any relevant notes
                </p>
              </div>
            </div>
          )}

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setResultDialogOpen(false)}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button
              onClick={handleSubmitResult}
              disabled={!selectedWinner || isSubmitting}
              className="bg-purple-600 hover:bg-purple-700"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Submitting...
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4 mr-2" />
                  Submit Result
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Admin Edit Result Dialog */}
      <Dialog open={editResultDialogOpen} onOpenChange={setEditResultDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Match Result</DialogTitle>
            <DialogDescription>
              Correct the winner or reset the result entirely.
            </DialogDescription>
          </DialogHeader>

          {selectedMatch && (
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label>Select Winner</Label>
                <div className="space-y-2">
                  {selectedMatch.player1 && (
                    <div
                      className={`p-3 border rounded-lg cursor-pointer transition-all ${
                        selectedWinner === selectedMatch.player1.id
                          ? 'border-purple-500 bg-purple-50'
                          : 'border-gray-200 hover:border-purple-300'
                      }`}
                      onClick={() => setSelectedWinner(selectedMatch.player1!.id)}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-2">
                          <User className="w-4 h-4 text-gray-400" />
                          <span className="font-medium">{selectedMatch.player1.name}</span>
                          {selectedMatch.player1.handicap !== null && (
                            <span className="text-sm text-gray-500">
                              (Handicap: {selectedMatch.player1.handicap})
                            </span>
                          )}
                        </div>
                        {selectedWinner === selectedMatch.player1.id && (
                          <CheckCircle2 className="w-5 h-5 text-purple-600" />
                        )}
                      </div>
                    </div>
                  )}
                  {selectedMatch.player2 && (
                    <div
                      className={`p-3 border rounded-lg cursor-pointer transition-all ${
                        selectedWinner === selectedMatch.player2.id
                          ? 'border-purple-500 bg-purple-50'
                          : 'border-gray-200 hover:border-purple-300'
                      }`}
                      onClick={() => setSelectedWinner(selectedMatch.player2!.id)}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-2">
                          <User className="w-4 h-4 text-gray-400" />
                          <span className="font-medium">{selectedMatch.player2.name}</span>
                          {selectedMatch.player2.handicap !== null && (
                            <span className="text-sm text-gray-500">
                              (Handicap: {selectedMatch.player2.handicap})
                            </span>
                          )}
                        </div>
                        {selectedWinner === selectedMatch.player2.id && (
                          <CheckCircle2 className="w-5 h-5 text-purple-600" />
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="editResultNotes">Result Notes (optional)</Label>
                <Textarea
                  id="editResultNotes"
                  value={resultNotes}
                  onChange={(e) => setResultNotes(e.target.value)}
                  placeholder="e.g., 3&2, 19th hole, walkover..."
                  rows={2}
                />
              </div>
            </div>
          )}

          <DialogFooter className="flex-col sm:flex-row gap-2">
            <Button
              variant="outline"
              className="text-red-600 hover:text-red-700 hover:bg-red-50"
              onClick={() => setResetConfirmOpen(true)}
              disabled={isSubmitting || isResetting}
            >
              <RotateCcw className="w-4 h-4 mr-2" />
              Reset Result
            </Button>
            <div className="flex gap-2 ml-auto">
              <Button
                variant="outline"
                onClick={() => setEditResultDialogOpen(false)}
                disabled={isSubmitting}
              >
                Cancel
              </Button>
              <Button
                onClick={handleCorrectResult}
                disabled={!selectedWinner || isSubmitting}
                className="bg-purple-600 hover:bg-purple-700"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4 mr-2" />
                    Save Changes
                  </>
                )}
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reset Confirmation Dialog */}
      <AlertDialog open={resetConfirmOpen} onOpenChange={setResetConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Reset Match Result?</AlertDialogTitle>
            <AlertDialogDescription>
              This will clear the winner and revert the match to pending status.
              The player will be removed from the next round.
              {selectedMatch && selectedMatch.roundNumber === Object.keys(rounds).length && (
                <span className="block mt-2 text-amber-600 font-medium">
                  This is the final match - the competition will be marked as &quot;In Progress&quot; again.
                </span>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isResetting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleResetResult}
              disabled={isResetting}
              className="bg-red-600 hover:bg-red-700"
            >
              {isResetting ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Resetting...
                </>
              ) : (
                <>
                  <RotateCcw className="w-4 h-4 mr-2" />
                  Reset Result
                </>
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
