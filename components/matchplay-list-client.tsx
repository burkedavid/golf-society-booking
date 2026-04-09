'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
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
  ChevronRight,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Loader2,
  Flag,
  Mail,
  Phone,
  MessageCircle,
  CheckCircle
} from 'lucide-react'
import { formatDateUK } from '@/lib/utils'
import { useRouter } from 'next/navigation'
import { ProfileAvatar } from '@/components/profile-avatar'
import { ProfilePhotoDialog } from '@/components/profile-photo-dialog'

interface PendingMatch {
  id: string
  roundNumber: number
  player1: { id: string; name: string; email: string; phone: string | null; profileImageUrl: string | null; handicap?: number | null } | null
  player2: { id: string; name: string; email: string; phone: string | null; profileImageUrl: string | null; handicap?: number | null } | null
  roundDeadline: string | null
  feederMatch?: {
    player1: { id: string; name: string } | null
    player2: { id: string; name: string } | null
  } | null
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
  totalRounds: number
  _count: {
    entries: number
  }
  entries: { id: string }[]
  matches: PendingMatch[]
  winner?: { id: string; name: string } | null
}

interface MatchplayListClientProps {
  competitions: Competition[]
  userId: string
}

export function MatchplayListClient({ competitions: initialCompetitions, userId }: MatchplayListClientProps) {
  const [competitions, setCompetitions] = useState(initialCompetitions)
  const [loadingId, setLoadingId] = useState<string | null>(null)
  const [navigatingId, setNavigatingId] = useState<string | null>(null)
  const [withdrawDialogOpen, setWithdrawDialogOpen] = useState(false)
  const [competitionToWithdraw, setCompetitionToWithdraw] = useState<Competition | null>(null)
  const [previewPlayer, setPreviewPlayer] = useState<{ name: string; profileImageUrl: string | null; handicap?: number | null } | null>(null)
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)
  const router = useRouter()

  const handleNavigate = (competitionId: string) => {
    setNavigatingId(competitionId)
    router.push(`/matchplay/${competitionId}`)
  }

  const getStatusBadge = (status: string, deadlinePassed?: boolean) => {
    switch (status) {
      case 'open':
        if (deadlinePassed) {
          return (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-orange-100 text-orange-800 border border-orange-200 whitespace-nowrap">
              <span className="w-1.5 h-1.5 bg-orange-500 rounded-full"></span>
              Entries Closed
            </span>
          )
        }
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800 border border-green-200 whitespace-nowrap">
            <span className="w-1.5 h-1.5 bg-green-500 rounded-full animate-pulse"></span>
            Open
          </span>
        )
      case 'draw_made':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800 border border-blue-200 whitespace-nowrap">
            <span className="w-1.5 h-1.5 bg-blue-500 rounded-full"></span>
            Draw Made
          </span>
        )
      case 'in_progress':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-amber-100 text-amber-800 border border-amber-200 whitespace-nowrap">
            <span className="w-1.5 h-1.5 bg-amber-500 rounded-full animate-pulse"></span>
            In Progress
          </span>
        )
      case 'completed':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-700 border border-gray-200 whitespace-nowrap">
            <span className="w-1.5 h-1.5 bg-gray-500 rounded-full"></span>
            Completed
          </span>
        )
      default:
        return <Badge>{status}</Badge>
    }
  }

  // Get round name based on round number and total rounds
  const getRoundName = (roundNumber: number, totalRounds: number) => {
    const roundsFromEnd = totalRounds - roundNumber

    if (roundsFromEnd === 0) return 'Final'
    if (roundsFromEnd === 1) return 'Semi Final'
    if (roundsFromEnd === 2) return 'Quarter Final'

    // For earlier rounds, calculate the "Round of X" based on how many players remain
    // Round of 16, 32, 64, 128, etc.
    const playersRemaining = Math.pow(2, roundsFromEnd + 1)
    return `Round of ${playersRemaining}`
  }

  const getDeadlineStatus = (deadline: string) => {
    const now = new Date()
    const deadlineDate = new Date(deadline)
    const daysUntil = Math.ceil((deadlineDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))

    if (daysUntil < 0) {
      return { text: 'Entries closed', color: 'text-gray-500', passed: true }
    } else if (daysUntil === 0) {
      return { text: 'Last day to enter!', color: 'text-red-600 font-semibold', passed: false }
    } else if (daysUntil <= 2) {
      return { text: `${daysUntil} day${daysUntil === 1 ? '' : 's'} left`, color: 'text-orange-600', passed: false }
    } else if (daysUntil <= 7) {
      return { text: `${daysUntil} days left`, color: 'text-yellow-600', passed: false }
    }
    return { text: `${daysUntil} days left`, color: 'text-green-600', passed: false }
  }

  const handleEnter = async (competitionId: string) => {
    setLoadingId(competitionId)
    try {
      const response = await fetch(`/api/matchplay/${competitionId}/enter`, {
        method: 'POST'
      })

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error || 'Failed to enter competition')
      }

      const { entry } = await response.json()

      // Update local state
      setCompetitions(prev => prev.map(comp => {
        if (comp.id === competitionId) {
          return {
            ...comp,
            entries: [{ id: entry.id }],
            _count: { entries: comp._count.entries + 1 }
          }
        }
        return comp
      }))

      setMessage({ type: 'success', text: 'Entry confirmed! You have successfully entered the competition.' })
      setTimeout(() => setMessage(null), 5000)
    } catch (error: any) {
      setMessage({ type: 'error', text: error.message })
      setTimeout(() => setMessage(null), 5000)
    } finally {
      setLoadingId(null)
    }
  }

  const handleWithdrawClick = (competition: Competition) => {
    setCompetitionToWithdraw(competition)
    setWithdrawDialogOpen(true)
  }

  const handleWithdrawConfirm = async () => {
    if (!competitionToWithdraw) return

    setLoadingId(competitionToWithdraw.id)
    try {
      const response = await fetch(`/api/matchplay/${competitionToWithdraw.id}/enter`, {
        method: 'DELETE'
      })

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error || 'Failed to withdraw')
      }

      // Update local state
      setCompetitions(prev => prev.map(comp => {
        if (comp.id === competitionToWithdraw.id) {
          return {
            ...comp,
            entries: [],
            _count: { entries: Math.max(0, comp._count.entries - 1) }
          }
        }
        return comp
      }))

      setMessage({ type: 'success', text: 'You have been withdrawn from the competition.' })
      setTimeout(() => setMessage(null), 5000)
    } catch (error: any) {
      setMessage({ type: 'error', text: error.message })
      setTimeout(() => setMessage(null), 5000)
    } finally {
      setLoadingId(null)
      setWithdrawDialogOpen(false)
      setCompetitionToWithdraw(null)
    }
  }

  if (competitions.length === 0) {
    return (
      <Card className="bg-white/90">
        <CardContent className="py-12 text-center">
          <Trophy className="w-12 h-12 mx-auto mb-4 text-gray-300" />
          <h3 className="text-lg font-semibold text-gray-700 mb-2">No Active Competitions</h3>
          <p className="text-gray-500 text-sm">
            There are no matchplay competitions available at the moment.
            Check back later!
          </p>
        </CardContent>
      </Card>
    )
  }

  return (
    <>
      {message && (
        <div className={`rounded-lg p-3 mb-4 flex items-center gap-2 ${
          message.type === 'success'
            ? 'bg-green-50 border border-green-200'
            : 'bg-red-50 border border-red-200'
        }`}>
          {message.type === 'success' ? (
            <CheckCircle className="w-5 h-5 text-green-500 flex-shrink-0" />
          ) : (
            <AlertCircle className="w-5 h-5 text-red-500 flex-shrink-0" />
          )}
          <p className={`text-sm ${message.type === 'success' ? 'text-green-700' : 'text-red-700'}`}>{message.text}</p>
        </div>
      )}

      <div className="space-y-4">
        {competitions.map(competition => {
          const isEntered = competition.entries.length > 0
          const deadlineStatus = getDeadlineStatus(competition.entryDeadline)
          const canEnter = competition.status === 'open' && !deadlineStatus.passed && !isEntered
          const canWithdraw = isEntered && competition.status === 'open'
          const hasMatch = competition.matches.length > 0
          const pendingMatch = competition.matches[0]
          // Check if the match is actually ready to play (both players known)
          const canEnterResult = hasMatch && pendingMatch && pendingMatch.player1 && pendingMatch.player2

          return (
            <Card key={competition.id} className="bg-white/90 hover:shadow-lg transition-shadow overflow-hidden">
              {/* Compact Header with Trophy accent */}
              <div className="bg-gradient-to-r from-emerald-600 to-green-600 px-4 py-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 min-w-0">
                    <Trophy className="w-5 h-5 text-yellow-400 flex-shrink-0" />
                    <h3 className="font-semibold text-white truncate">{competition.name}</h3>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    {getStatusBadge(competition.status, deadlineStatus.passed)}
                  </div>
                </div>
              </div>

              <CardContent className="p-4">
                {/* Status badges row */}
                <div className="flex items-center gap-2 mb-3">
                  {isEntered ? (
                    <Badge className="bg-green-100 text-green-800 border-green-300">
                      <CheckCircle2 className="w-3 h-3 mr-1" />
                      Entered
                    </Badge>
                  ) : competition.status === 'open' && !deadlineStatus.passed ? (
                    <Badge variant="outline" className="text-gray-500 border-gray-300">
                      Not Entered
                    </Badge>
                  ) : null}
                </div>

                {/* Compact info row */}
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-gray-600 mb-3">
                  <div className="flex items-center">
                    <Calendar className="w-4 h-4 mr-1.5 text-gray-400" />
                    <span>{new Date(competition.startDate).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</span>
                  </div>
                  <div className="flex items-center">
                    <Users className="w-4 h-4 mr-1.5 text-gray-400" />
                    <span>{competition._count.entries}{competition.maxEntries && `/${competition.maxEntries}`}</span>
                  </div>
                  {competition.status === 'open' && (
                    <div className={`flex items-center ${deadlineStatus.color}`}>
                      <Clock className="w-4 h-4 mr-1.5" />
                      <span>{deadlineStatus.text}</span>
                    </div>
                  )}
                </div>

                {/* Winner Display for Completed Competitions */}
                {competition.status === 'completed' && competition.winner && (
                  <div className="mb-3 p-2.5 bg-gradient-to-r from-yellow-50 to-amber-50 border border-yellow-200 rounded-lg">
                    <div className="flex items-center text-sm">
                      <Trophy className="w-4 h-4 mr-2 text-yellow-600" />
                      <span className="font-medium text-yellow-800">
                        Winner: {competition.winner.name}
                        {competition.winner.id === userId && (
                          <span className="ml-1 text-yellow-600">(You!)</span>
                        )}
                      </span>
                    </div>
                  </div>
                )}

                {/* Pending Match Alert */}
                {hasMatch && pendingMatch && (() => {
                  const isPlayer1 = pendingMatch.player1?.id === userId
                  const opponent = isPlayer1 ? pendingMatch.player2 : pendingMatch.player1
                  const roundName = getRoundName(pendingMatch.roundNumber, competition.totalRounds)

                  // Check if opponent is known yet
                  const isWaitingForOpponent = !opponent

                  return (
                    <div className={`mb-3 p-3 border-l-4 rounded-r-lg ${
                      isWaitingForOpponent
                        ? 'bg-gradient-to-r from-blue-50 to-sky-50 border-blue-400'
                        : 'bg-gradient-to-r from-orange-50 to-amber-50 border-orange-400'
                    }`}>
                      <p className={`text-xs font-medium mb-2 ${isWaitingForOpponent ? 'text-blue-600' : 'text-orange-600'}`}>
                        {isWaitingForOpponent
                          ? '⏳ Waiting for your opponent...'
                          : '🏌️ Your next match is ready - good luck!'
                        }
                      </p>
                      <div className="flex items-center gap-3">
                        {/* Opponent Profile Photo */}
                        {opponent && (
                          <ProfileAvatar
                            user={{ name: opponent.name, profileImageUrl: opponent.profileImageUrl }}
                            size="md"
                            onClick={opponent.profileImageUrl ? () => setPreviewPlayer(opponent) : undefined}
                          />
                        )}
                        <div className="flex-1 min-w-0">
                          <div className={`flex items-center text-sm font-medium ${isWaitingForOpponent ? 'text-blue-800' : 'text-orange-800'}`}>
                            <Flag className="w-4 h-4 mr-1.5 flex-shrink-0" />
                            <span>{roundName}</span>
                            <span className={`ml-2 text-xs px-1.5 py-0.5 rounded flex-shrink-0 ${isPlayer1 ? 'bg-green-100 text-green-700' : 'bg-blue-100 text-blue-700'}`}>
                              {isPlayer1 ? 'H' : 'A'}
                            </span>
                          </div>
                          <p className={`text-sm font-medium truncate ${isWaitingForOpponent ? 'text-blue-700' : 'text-orange-700'}`}>
                            {isWaitingForOpponent ? 'Opponent TBD' : `vs ${opponent?.name}`}
                          </p>
                          {isWaitingForOpponent ? (
                            <p className="text-xs text-blue-600 mt-0.5">
                              {pendingMatch.feederMatch?.player1 && pendingMatch.feederMatch?.player2 ? (
                                <>Winner of: <span className="font-medium">{pendingMatch.feederMatch.player1.name}</span> vs <span className="font-medium">{pendingMatch.feederMatch.player2.name}</span></>
                              ) : pendingMatch.feederMatch?.player1 ? (
                                <>Waiting for: <span className="font-medium">{pendingMatch.feederMatch.player1.name}</span> (opponent had BYE)</>
                              ) : pendingMatch.feederMatch?.player2 ? (
                                <>Waiting for: <span className="font-medium">{pendingMatch.feederMatch.player2.name}</span> (opponent had BYE)</>
                              ) : (
                                'Your opponent will be decided by an earlier match'
                              )}
                            </p>
                          ) : (
                            <>
                              {pendingMatch.roundDeadline && (
                                <p className="text-xs text-orange-600 mt-0.5">
                                  Play by {formatDateUK(new Date(pendingMatch.roundDeadline))}
                                </p>
                              )}
                              {/* Opponent Contact - Compact */}
                              {opponent && (opponent.email || opponent.phone) && (
                                <div className="flex gap-1.5 mt-2 flex-nowrap">
                                  {opponent.phone && (
                                    <>
                                      <a
                                        href={`tel:${opponent.phone}`}
                                        className="inline-flex items-center text-xs text-white bg-green-600 hover:bg-green-700 active:bg-green-800 px-2.5 py-1.5 rounded-md transition-colors min-h-[36px]"
                                      >
                                        <Phone className="w-3.5 h-3.5 mr-1" />
                                        Call
                                      </a>
                                      <a
                                        href={`sms:${opponent.phone}`}
                                        className="inline-flex items-center text-xs text-white bg-blue-600 hover:bg-blue-700 active:bg-blue-800 px-2.5 py-1.5 rounded-md transition-colors min-h-[36px]"
                                      >
                                        <MessageCircle className="w-3.5 h-3.5 mr-1" />
                                        Text
                                      </a>
                                    </>
                                  )}
                                  {opponent.email && (
                                    <a
                                      href={`mailto:${opponent.email}`}
                                      className="inline-flex items-center text-xs text-white bg-purple-600 hover:bg-purple-700 active:bg-purple-800 px-2.5 py-1.5 rounded-md transition-colors min-h-[36px]"
                                    >
                                      <Mail className="w-3.5 h-3.5 mr-1" />
                                      Email
                                    </a>
                                  )}
                                </div>
                              )}
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  )
                })()}

                {/* Action Buttons */}
                <div className="flex flex-wrap gap-2">
                  {canEnterResult && (
                    <Button
                      size="sm"
                      className="flex-1 sm:flex-none bg-emerald-600 hover:bg-emerald-700"
                      onClick={() => handleNavigate(competition.id)}
                      disabled={navigatingId === competition.id}
                    >
                      {navigatingId === competition.id ? (
                        <>
                          <Loader2 className="w-4 h-4 mr-1 animate-spin" />
                          Loading...
                        </>
                      ) : (
                        <>
                          <Flag className="w-4 h-4 mr-1" />
                          Enter Result
                        </>
                      )}
                    </Button>
                  )}
                  <Button
                    variant="outline"
                    size="sm"
                    className="flex-1 sm:flex-none"
                    onClick={() => handleNavigate(competition.id)}
                    disabled={navigatingId === competition.id}
                  >
                    {navigatingId === competition.id && !canEnterResult ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-1 animate-spin" />
                        Loading...
                      </>
                    ) : competition.status === 'open' ? (
                      <>
                        View Details
                        <ChevronRight className="w-4 h-4 ml-1" />
                      </>
                    ) : (
                      <>
                        View Bracket
                        <ChevronRight className="w-4 h-4 ml-1" />
                      </>
                    )}
                  </Button>

                  {canEnter && (
                    <Button
                      size="sm"
                      className="flex-1 sm:flex-none bg-emerald-600 hover:bg-emerald-700"
                      onClick={() => handleEnter(competition.id)}
                      disabled={loadingId === competition.id}
                    >
                      {loadingId === competition.id ? (
                        <>
                          <Loader2 className="w-4 h-4 mr-1 animate-spin" />
                          Entering...
                        </>
                      ) : (
                        'Enter Competition'
                      )}
                    </Button>
                  )}

                  {canWithdraw && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="flex-1 sm:flex-none text-red-600 hover:text-red-700 hover:bg-red-50 border-red-200"
                      onClick={() => handleWithdrawClick(competition)}
                      disabled={loadingId === competition.id}
                    >
                      {loadingId === competition.id ? (
                        <>
                          <Loader2 className="w-4 h-4 mr-1 animate-spin" />
                          Withdrawing...
                        </>
                      ) : (
                        'Withdraw'
                      )}
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          )
        })}
      </div>

      {/* Withdraw Confirmation Dialog */}
      <AlertDialog open={withdrawDialogOpen} onOpenChange={setWithdrawDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Withdraw from Competition</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to withdraw from "{competitionToWithdraw?.name}"?
              You can re-enter before the deadline if you change your mind.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleWithdrawConfirm}
              className="bg-red-600 hover:bg-red-700"
            >
              Withdraw
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Profile Photo Preview Dialog */}
      <ProfilePhotoDialog
        open={!!previewPlayer}
        onOpenChange={(open) => !open && setPreviewPlayer(null)}
        name={previewPlayer?.name || ''}
        profileImageUrl={previewPlayer?.profileImageUrl || null}
        handicap={previewPlayer?.handicap}
      />
    </>
  )
}
