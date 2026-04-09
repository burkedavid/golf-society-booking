'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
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
  Users,
  Calendar,
  Clock,
  CheckCircle2,
  XCircle,
  Loader2,
  User,
  GitBranch,
  Flag,
  ChevronDown,
  ChevronUp,
  ChevronRight,
  Crown,
  Target,
  Phone,
  MessageCircle,
  Mail
} from 'lucide-react'
import { formatDateUK } from '@/lib/utils'
import { useToast } from '@/components/ui/use-toast'
import dynamic from 'next/dynamic'

const CompetitionBracket = dynamic(
  () => import('@/components/competition-bracket').then(mod => ({ default: mod.CompetitionBracket })),
  { loading: () => <div className="flex items-center justify-center py-12"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-green-600"></div></div> }
)

interface EntryUser {
  id: string
  name: string
  memberNumber: string | null
  handicap: number | null
  profileImageUrl: string | null
}

interface Entry {
  id: string
  enteredAt: string
  user: EntryUser | null
  placeholderName?: string | null
  placeholderHandicap?: number | null
}

interface Player {
  id: string
  name: string
  memberNumber: string | null
  handicap: number | null
  profileImageUrl?: string | null
  phone?: string | null
  email?: string | null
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

interface Competition {
  id: string
  name: string
  description: string | null
  status: string
  startDate: string
  endDate: string | null
  entryDeadline: string
  maxEntries: number | null
  drawGeneratedAt: string | null
  entries: Entry[]
  matches: Match[]
}

interface MatchplayDetailClientProps {
  competition: Competition
  userId: string
  isEntered: boolean
}

export function MatchplayDetailClient({
  competition: initialCompetition,
  userId,
  isEntered: initialIsEntered
}: MatchplayDetailClientProps) {
  const [competition, setCompetition] = useState(initialCompetition)
  const [isEntered, setIsEntered] = useState(initialIsEntered)
  const [isLoading, setIsLoading] = useState(false)
  const [withdrawDialogOpen, setWithdrawDialogOpen] = useState(false)
  const [showMatchHistory, setShowMatchHistory] = useState(false)
  const { toast } = useToast()
  const router = useRouter()

  const getStatusBadge = (status: string, deadlinePassed?: boolean) => {
    switch (status) {
      case 'open':
        if (deadlinePassed) {
          return (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-sm font-medium bg-orange-100 text-orange-800 border border-orange-200 shadow-sm whitespace-nowrap">
              <span className="w-2 h-2 bg-orange-500 rounded-full"></span>
              Entries Closed
            </span>
          )
        }
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-sm font-medium bg-green-100 text-green-800 border border-green-200 shadow-sm whitespace-nowrap">
            <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></span>
            Open for Entries
          </span>
        )
      case 'draw_made':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-sm font-medium bg-blue-100 text-blue-800 border border-blue-200 shadow-sm whitespace-nowrap">
            <span className="w-2 h-2 bg-blue-500 rounded-full"></span>
            Draw Made
          </span>
        )
      case 'in_progress':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-sm font-medium bg-amber-100 text-amber-800 border border-amber-200 shadow-sm whitespace-nowrap">
            <span className="w-2 h-2 bg-amber-500 rounded-full animate-pulse"></span>
            In Progress
          </span>
        )
      case 'completed':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-sm font-medium bg-gray-100 text-gray-700 border border-gray-200 shadow-sm whitespace-nowrap">
            <span className="w-2 h-2 bg-gray-500 rounded-full"></span>
            Completed
          </span>
        )
      default:
        return <Badge>{status}</Badge>
    }
  }

  // Get round name based on round number and total rounds
  const getRoundName = (roundNumber: number) => {
    const totalRounds = competition.matches.length > 0
      ? Math.max(...competition.matches.map(m => m.roundNumber))
      : 0
    const roundsFromEnd = totalRounds - roundNumber

    if (roundsFromEnd === 0) return 'Final'
    if (roundsFromEnd === 1) return 'Semi Final'
    if (roundsFromEnd === 2) return 'Quarter Final'

    // For earlier rounds, calculate the "Round of X" based on how many players remain
    // Round of 16, 32, 64, 128, etc.
    const playersRemaining = Math.pow(2, roundsFromEnd + 1)
    return `Round of ${playersRemaining}`
  }

  const getDeadlineStatus = () => {
    const now = new Date()
    const deadlineDate = new Date(competition.entryDeadline)
    const daysUntil = Math.ceil((deadlineDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))

    if (daysUntil < 0) {
      return { text: 'Entries closed', passed: true }
    } else if (daysUntil === 0) {
      return { text: 'Last day to enter!', passed: false }
    }
    return { text: `${daysUntil} day${daysUntil === 1 ? '' : 's'} left`, passed: false }
  }

  const deadlineStatus = getDeadlineStatus()
  const canEnter = competition.status === 'open' && !deadlineStatus.passed && !isEntered
  const canWithdraw = isEntered && competition.status === 'open'

  const handleEnter = async () => {
    setIsLoading(true)
    try {
      const response = await fetch(`/api/matchplay/${competition.id}/enter`, {
        method: 'POST'
      })

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error || 'Failed to enter competition')
      }

      setIsEntered(true)
      toast({
        title: 'Entry confirmed!',
        description: 'You have successfully entered the competition.'
      })
      router.refresh()
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message,
        variant: 'destructive'
      })
    } finally {
      setIsLoading(false)
    }
  }

  const handleWithdraw = async () => {
    setIsLoading(true)
    try {
      const response = await fetch(`/api/matchplay/${competition.id}/enter`, {
        method: 'DELETE'
      })

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error || 'Failed to withdraw')
      }

      setIsEntered(false)
      setWithdrawDialogOpen(false)
      toast({
        title: 'Withdrawn',
        description: 'You have been withdrawn from the competition.'
      })
      router.refresh()
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message,
        variant: 'destructive'
      })
    } finally {
      setIsLoading(false)
    }
  }

  // Find user's matches
  const userMatches = competition.matches.filter(
    m => m.player1Id === userId || m.player2Id === userId
  )
  const pendingUserMatch = userMatches.find(m => !m.winnerId)

  // Find the winner (from the final match)
  const finalMatch = competition.matches.length > 0
    ? competition.matches.reduce((max, m) => m.roundNumber > max.roundNumber ? m : max, competition.matches[0])
    : null
  const winner = finalMatch?.winner
  const runnerUp = finalMatch && finalMatch.winnerId
    ? (finalMatch.winnerId === finalMatch.player1Id ? finalMatch.player2 : finalMatch.player1)
    : null

  return (
    <div className="space-y-6">
      {/* Mobile Status Bar - Shows competition status and user entry status */}
      <div className="flex items-center justify-between sm:hidden">
        <div className="flex items-center gap-2">
          {getStatusBadge(competition.status, deadlineStatus.passed)}
          {isEntered ? (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-sm font-medium bg-green-100 text-green-800 border border-green-200 shadow-sm whitespace-nowrap">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Entered
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-sm font-medium bg-gray-100 text-gray-700 border border-gray-200 shadow-sm whitespace-nowrap">
              <XCircle className="w-3.5 h-3.5" />
              Not Entered
            </span>
          )}
        </div>
        {/* Mobile action buttons */}
        <div className="flex gap-2">
          {canEnter && (
            <Button
              size="sm"
              className="bg-purple-600 hover:bg-purple-700 text-xs h-9 px-3"
              onClick={handleEnter}
              disabled={isLoading}
            >
              {isLoading ? <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5 mr-1" />}
              Enter
            </Button>
          )}
          {canWithdraw && (
            <Button
              variant="outline"
              size="sm"
              className="text-red-600 hover:text-red-700 hover:bg-red-50 border-red-200 text-xs h-9 px-3"
              onClick={() => setWithdrawDialogOpen(true)}
              disabled={isLoading}
            >
              <XCircle className="w-3.5 h-3.5 mr-1" />
              Withdraw
            </Button>
          )}
        </div>
      </div>

      {/* Winner Celebration Card - Show when competition is completed */}
      {competition.status === 'completed' && winner && (
        <Card className="bg-gradient-to-r from-yellow-50 via-amber-50 to-yellow-50 border-2 border-yellow-300 shadow-lg overflow-hidden">
          <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-yellow-400 via-amber-500 to-yellow-400"></div>
          <CardContent className="py-6">
            <div className="text-center">
              <div className="flex justify-center mb-3">
                <div className="relative">
                  <Trophy className="w-16 h-16 text-yellow-500" />
                  <div className="absolute -top-1 -right-1 w-6 h-6 bg-yellow-400 rounded-full flex items-center justify-center">
                    <span className="text-white text-xs font-bold">1</span>
                  </div>
                </div>
              </div>
              <h2 className="text-2xl font-bold text-gray-800 mb-1">Competition Champion</h2>
              <p className="text-3xl font-bold text-yellow-600 mb-2">{winner.name}</p>
              {winner.memberNumber && (
                <p className="text-sm text-gray-500 mb-4">{winner.memberNumber}</p>
              )}
              {runnerUp && (
                <div className="mt-4 pt-4 border-t border-yellow-200">
                  <p className="text-sm text-gray-500">Runner Up</p>
                  <p className="text-lg font-semibold text-gray-700">{runnerUp.name}</p>
                </div>
              )}
              {winner.id === userId && (
                <div className="mt-4 inline-flex items-center px-4 py-2 bg-yellow-100 rounded-full">
                  <Trophy className="w-4 h-4 text-yellow-600 mr-2" />
                  <span className="text-yellow-700 font-medium">Congratulations! You won!</span>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Status Card - Hidden on mobile as info is shown on list page */}
      <Card className="bg-white/90 hidden sm:block">
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg flex items-center">
              <Trophy className="w-5 h-5 mr-2 text-purple-600" />
              Competition Details
            </CardTitle>
            {getStatusBadge(competition.status, deadlineStatus.passed)}
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-4">
            <div className="flex items-center text-sm text-gray-600">
              <Calendar className="w-4 h-4 mr-2 text-gray-400" />
              <div>
                <p className="text-xs text-gray-400">Starts</p>
                <p>{new Date(competition.startDate).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</p>
              </div>
            </div>
            <div className="flex items-center text-sm text-gray-600">
              <Users className="w-4 h-4 mr-2 text-gray-400" />
              <div>
                <p className="text-xs text-gray-400">Entries</p>
                <p>
                  {competition.entries.length}
                  {competition.maxEntries && ` / ${competition.maxEntries}`}
                </p>
              </div>
            </div>
            <div className="flex items-center text-sm text-gray-600">
              <Clock className="w-4 h-4 mr-2 text-gray-400" />
              <div>
                <p className="text-xs text-gray-400">Entry Deadline</p>
                <p>{formatDateUK(new Date(competition.entryDeadline))}</p>
              </div>
            </div>
            <div className="flex items-center text-sm">
              {isEntered ? (
                <div className="flex items-center text-green-600">
                  <CheckCircle2 className="w-4 h-4 mr-2" />
                  <div>
                    <p className="text-xs text-gray-400">Your Status</p>
                    <p className="font-medium">Entered</p>
                  </div>
                </div>
              ) : (
                <div className="flex items-center text-gray-500">
                  <XCircle className="w-4 h-4 mr-2" />
                  <div>
                    <p className="text-xs text-gray-400">Your Status</p>
                    <p>Not Entered</p>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap gap-2">
            {canEnter && (
              <Button
                className="bg-purple-600 hover:bg-purple-700"
                onClick={handleEnter}
                disabled={isLoading}
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Entering...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4 mr-2" />
                    Enter Competition
                  </>
                )}
              </Button>
            )}
            {canWithdraw && (
              <Button
                variant="outline"
                className="text-red-600 hover:text-red-700 hover:bg-red-50"
                onClick={() => setWithdrawDialogOpen(true)}
                disabled={isLoading}
              >
                <XCircle className="w-4 h-4 mr-2" />
                Withdraw
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* My Matches Section */}
      {userMatches.length > 0 && (
        <Card className={pendingUserMatch ? "bg-amber-50 border-amber-200" : "bg-gray-50 border-gray-200"}>
          <CardContent className="py-4">
            {/* Current/Next Match - always visible */}
            {pendingUserMatch ? (() => {
              const isPlayer1 = pendingUserMatch.player1Id === userId
              const opponent = isPlayer1 ? pendingUserMatch.player2 : pendingUserMatch.player1
              const isWaitingForOpponent = !opponent

              // Find feeder match if opponent is TBD
              let feederMatch: { player1: Player | null; player2: Player | null } | null = null
              if (isWaitingForOpponent && pendingUserMatch.roundNumber > 1) {
                const opponentFeederMatchNum = isPlayer1 ? (2 * pendingUserMatch.matchNumber) : (2 * pendingUserMatch.matchNumber - 1)
                const feederRound = pendingUserMatch.roundNumber - 1
                const feeder = competition.matches.find(
                  fm => fm.roundNumber === feederRound && fm.matchNumber === opponentFeederMatchNum
                )
                if (feeder) {
                  feederMatch = { player1: feeder.player1, player2: feeder.player2 }
                }
              }

              return (
                <div className="flex items-start justify-between">
                  <div className="flex items-start flex-1">
                    <div className="w-10 h-10 rounded-full bg-amber-100 flex items-center justify-center mr-3 flex-shrink-0">
                      <Flag className="w-5 h-5 text-amber-600" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="font-semibold text-amber-800 text-lg">
                          {getRoundName(pendingUserMatch.roundNumber)}
                        </p>
                        <span className={`text-xs px-1.5 py-0.5 rounded flex-shrink-0 ${isPlayer1 ? 'bg-green-100 text-green-700' : 'bg-blue-100 text-blue-700'}`}>
                          {isPlayer1 ? 'H' : 'A'}
                        </span>
                      </div>
                      <p className="text-amber-700 font-medium truncate">
                        {opponent ? `vs ${opponent.name}` : 'Opponent TBD'}
                      </p>
                      {isWaitingForOpponent && feederMatch?.player1 && feederMatch?.player2 && (
                        <p className="text-sm text-amber-600 mt-1">
                          Winner of: <span className="font-medium">{feederMatch.player1.name}</span> vs <span className="font-medium">{feederMatch.player2.name}</span>
                        </p>
                      )}
                      {isWaitingForOpponent && feederMatch && (!feederMatch.player1 || !feederMatch.player2) && (
                        <p className="text-sm text-amber-600 mt-1">
                          Waiting for: <span className="font-medium">{feederMatch.player1?.name || feederMatch.player2?.name}</span> (opponent had BYE)
                        </p>
                      )}
                      {pendingUserMatch.roundDeadline && (
                        <p className="text-sm text-amber-600 flex items-center mt-1">
                          <Clock className="w-3.5 h-3.5 mr-1" />
                          Play by: {formatDateUK(new Date(pendingUserMatch.roundDeadline))}
                        </p>
                      )}
                      {/* Opponent Contact Options */}
                      {opponent && (opponent.phone || opponent.email) && (
                        <div className="flex gap-1.5 mt-2 flex-nowrap">
                          {opponent.phone && (
                            <>
                              <a
                                href={`tel:${opponent.phone}`}
                                className="inline-flex items-center px-2.5 py-1.5 bg-green-600 hover:bg-green-700 active:bg-green-800 text-white text-xs font-medium rounded-md transition-colors min-h-[36px]"
                              >
                                <Phone className="w-3.5 h-3.5 mr-1" />
                                Call
                              </a>
                              <a
                                href={`sms:${opponent.phone}`}
                                className="inline-flex items-center px-2.5 py-1.5 bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white text-xs font-medium rounded-md transition-colors min-h-[36px]"
                              >
                                <MessageCircle className="w-3.5 h-3.5 mr-1" />
                                Text
                              </a>
                            </>
                          )}
                          {opponent.email && (
                            <a
                              href={`mailto:${opponent.email}`}
                              className="inline-flex items-center px-2.5 py-1.5 bg-purple-600 hover:bg-purple-700 active:bg-purple-800 text-white text-xs font-medium rounded-md transition-colors min-h-[36px]"
                            >
                              <Mail className="w-3.5 h-3.5 mr-1" />
                              Email
                            </a>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                  <span className="px-2 py-1 bg-amber-200 text-amber-800 text-xs font-medium rounded-full whitespace-nowrap">
                    Your Turn
                  </span>
                </div>
              )
            })() : (
              <div className="flex items-center">
                <div className="w-10 h-10 rounded-full bg-gray-200 flex items-center justify-center mr-3 flex-shrink-0">
                  {userMatches.some(m => m.winnerId === userId) ? (
                    <Trophy className="w-5 h-5 text-gray-500" />
                  ) : (
                    <Target className="w-5 h-5 text-gray-500" />
                  )}
                </div>
                <div>
                  <p className="font-medium text-gray-700">
                    {userMatches.every(m => m.winnerId === userId)
                      ? 'All matches won!'
                      : userMatches.some(m => m.winnerId && m.winnerId !== userId)
                        ? 'Eliminated from competition'
                        : 'Waiting for next round'}
                  </p>
                  <p className="text-sm text-gray-500">
                    {userMatches.filter(m => m.winnerId === userId).length} win{userMatches.filter(m => m.winnerId === userId).length !== 1 ? 's' : ''} in this competition
                  </p>
                </div>
              </div>
            )}

            {/* Match History Toggle */}
            {userMatches.length > 1 && (
              <>
                <button
                  onClick={() => setShowMatchHistory(!showMatchHistory)}
                  className="w-full mt-3 pt-3 border-t border-amber-200/50 flex items-center justify-center text-sm text-amber-700 hover:text-amber-800"
                >
                  {showMatchHistory ? (
                    <>
                      <ChevronUp className="w-4 h-4 mr-1" />
                      Hide Match History
                    </>
                  ) : (
                    <>
                      <ChevronDown className="w-4 h-4 mr-1" />
                      View All My Matches ({userMatches.length})
                    </>
                  )}
                </button>

                {/* Match History */}
                {showMatchHistory && (
                  <div className="mt-3 space-y-2">
                    {userMatches
                      .sort((a, b) => a.roundNumber - b.roundNumber)
                      .map(match => {
                        const isPlayer1 = match.player1Id === userId
                        const opponent = isPlayer1 ? match.player2 : match.player1
                        // A BYE is only when: match status is 'bye', OR user won automatically with no opponent in round 1
                        const isBye = match.status === 'bye' ||
                          (match.winnerId === userId && !opponent && match.roundNumber === 1) ||
                          match.resultNotes === 'Bye'
                        const isWaitingForOpponent = !opponent && !isBye && !match.winnerId
                        const isWinner = match.winnerId === userId && !isBye
                        const isLoser = match.winnerId && match.winnerId !== userId
                        const isPending = !match.winnerId && !isWaitingForOpponent

                        // Find feeder match if waiting for opponent
                        let feederMatchPlayers: { name1: string | null, name2: string | null } = { name1: null, name2: null }
                        if (isWaitingForOpponent && match.roundNumber > 1) {
                          // Opponent comes from feeder match in previous round
                          const opponentFeederMatchNum = isPlayer1 ? (2 * match.matchNumber) : (2 * match.matchNumber - 1)
                          const feederRound = match.roundNumber - 1
                          const feederMatch = competition.matches.find(
                            fm => fm.roundNumber === feederRound && fm.matchNumber === opponentFeederMatchNum
                          )
                          if (feederMatch) {
                            feederMatchPlayers = {
                              name1: feederMatch.player1?.name || null,
                              name2: feederMatch.player2?.name || null
                            }
                          }
                        }

                        return (
                          <div
                            key={match.id}
                            className={`p-3 rounded-lg ${
                              isBye
                                ? 'bg-gray-50 border border-gray-200'
                                : isWaitingForOpponent
                                  ? 'bg-blue-50 border border-blue-200'
                                  : isWinner
                                    ? 'bg-green-100 border border-green-200'
                                    : isLoser
                                      ? 'bg-red-50 border border-red-200'
                                      : 'bg-white border border-amber-200'
                            }`}
                          >
                            <div className="flex items-center justify-between">
                              <div className="flex items-center">
                                <div className={`w-8 h-8 rounded-full flex items-center justify-center mr-2 ${
                                  isBye ? 'bg-gray-200' : isWaitingForOpponent ? 'bg-blue-200' : isWinner ? 'bg-green-200' : isLoser ? 'bg-red-100' : 'bg-amber-100'
                                }`}>
                                  {isBye ? (
                                    <ChevronRight className="w-4 h-4 text-gray-500" />
                                  ) : isWaitingForOpponent ? (
                                    <Clock className="w-4 h-4 text-blue-600" />
                                  ) : isWinner ? (
                                    <Crown className="w-4 h-4 text-green-600" />
                                  ) : isLoser ? (
                                    <XCircle className="w-4 h-4 text-red-500" />
                                  ) : (
                                    <Flag className="w-4 h-4 text-amber-600" />
                                  )}
                                </div>
                                <div>
                                  <p className="font-medium text-sm text-gray-800">
                                    {getRoundName(match.roundNumber)}
                                  </p>
                                  <p className="text-xs text-gray-500">
                                    {isBye ? 'Bye (auto-advance)' : isWaitingForOpponent ? 'Waiting for opponent' : `vs ${opponent?.name || 'TBD'}`}
                                  </p>
                                  {isWaitingForOpponent && feederMatchPlayers.name1 && feederMatchPlayers.name2 && (
                                    <p className="text-[10px] text-gray-400 mt-0.5 truncate">
                                      ↳ {feederMatchPlayers.name1} vs {feederMatchPlayers.name2}
                                    </p>
                                  )}
                                  {isWaitingForOpponent && feederMatchPlayers.name1 && !feederMatchPlayers.name2 && (
                                    <p className="text-[10px] text-gray-400 mt-0.5 truncate">
                                      ↳ {feederMatchPlayers.name1}
                                    </p>
                                  )}
                                </div>
                              </div>
                              <div className="text-right">
                                {isBye && (
                                  <span className="text-xs font-medium text-gray-600 bg-gray-200 px-2 py-0.5 rounded-full">
                                    Bye
                                  </span>
                                )}
                                {isWaitingForOpponent && (
                                  <span className="text-xs font-medium text-blue-700 bg-blue-200 px-2 py-0.5 rounded-full">
                                    Waiting
                                  </span>
                                )}
                                {isWinner && (
                                  <span className="text-xs font-medium text-green-700 bg-green-200 px-2 py-0.5 rounded-full">
                                    Won
                                  </span>
                                )}
                                {isLoser && (
                                  <span className="text-xs font-medium text-red-700 bg-red-100 px-2 py-0.5 rounded-full">
                                    Lost
                                  </span>
                                )}
                                {isPending && opponent && (
                                  <span className="text-xs font-medium text-amber-700 bg-amber-200 px-2 py-0.5 rounded-full">
                                    Pending
                                  </span>
                                )}
                                {match.resultNotes && match.resultNotes !== 'Bye' && (
                                  <p className="text-xs text-gray-500 mt-0.5">{match.resultNotes}</p>
                                )}
                              </div>
                            </div>
                          </div>
                        )
                      })}
                  </div>
                )}
              </>
            )}
          </CardContent>
        </Card>
      )}

      {/* Mobile: Show bracket directly without tabs */}
      <div className="sm:hidden">
        <CompetitionBracket
          competitionId={competition.id}
          matches={competition.matches}
          status={competition.status}
          isAdmin={false}
          currentUserId={userId}
          onMatchUpdate={() => router.refresh()}
        />
      </div>

      {/* Desktop: Tabs for Entries and Bracket */}
      <div className="hidden sm:block">
        <Tabs defaultValue={competition.matches.length > 0 ? "bracket" : "entries"}>
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="entries" className="flex items-center">
              <Users className="w-4 h-4 mr-2" />
              Entries ({competition.entries.length})
            </TabsTrigger>
            <TabsTrigger value="bracket" className="flex items-center">
              <GitBranch className="w-4 h-4 mr-2" />
              Bracket
            </TabsTrigger>
          </TabsList>

          <TabsContent value="entries" className="mt-4">
            <Card className="bg-white/90">
              <CardHeader>
                <CardTitle className="text-lg">Entered Members</CardTitle>
                <CardDescription>
                  {competition.entries.length} member{competition.entries.length !== 1 ? 's' : ''} entered
                </CardDescription>
              </CardHeader>
              <CardContent>
                {competition.entries.length === 0 ? (
                  <p className="text-gray-500 text-center py-4">No entries yet</p>
                ) : (
                  <div className="grid gap-2">
                    {competition.entries.map((entry, index) => {
                      const isCurrentUser = entry.user?.id === userId
                      const isPlaceholder = !entry.user
                      const name = entry.user?.name || entry.placeholderName || 'Unknown'
                      const memberNumber = entry.user?.memberNumber
                      const handicap = entry.user?.handicap ?? entry.placeholderHandicap

                      return (
                        <div
                          key={entry.id}
                          className={`flex items-center justify-between p-3 rounded-lg ${
                            isCurrentUser ? 'bg-purple-50 border border-purple-200' : isPlaceholder ? 'bg-amber-50' : 'bg-gray-50'
                          }`}
                        >
                          <div className="flex items-center space-x-3">
                            <span className="w-6 text-center text-sm font-medium text-gray-500">
                              {index + 1}
                            </span>
                            <User className="w-5 h-5 text-gray-400" />
                            <div>
                              <p className={`font-medium ${isPlaceholder ? 'text-amber-700' : 'text-gray-800'}`}>
                                {name}
                                {isCurrentUser && (
                                  <span className="ml-2 text-xs text-purple-600">(You)</span>
                                )}
                                {isPlaceholder && (
                                  <span className="ml-2 text-xs text-amber-600">(Placeholder)</span>
                                )}
                              </p>
                              <p className="text-xs text-gray-500">
                                {memberNumber || (isPlaceholder ? 'Not registered' : '')}
                                {handicap !== null && handicap !== undefined && ` • Handicap: ${handicap}`}
                              </p>
                            </div>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="bracket" className="mt-4">
            <CompetitionBracket
              competitionId={competition.id}
              matches={competition.matches}
              status={competition.status}
              isAdmin={false}
              currentUserId={userId}
              onMatchUpdate={() => router.refresh()}
            />
          </TabsContent>
        </Tabs>
      </div>

      {/* Withdraw Confirmation Dialog */}
      <AlertDialog open={withdrawDialogOpen} onOpenChange={setWithdrawDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Withdraw from Competition</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to withdraw from "{competition.name}"?
              You can re-enter before the deadline if you change your mind.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isLoading}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleWithdraw}
              disabled={isLoading}
              className="bg-red-600 hover:bg-red-700"
            >
              {isLoading ? 'Withdrawing...' : 'Withdraw'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
