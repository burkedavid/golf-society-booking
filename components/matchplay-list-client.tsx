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
  MessageCircle
} from 'lucide-react'
import { formatDateUK } from '@/lib/utils'
import { useToast } from '@/components/ui/use-toast'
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
  const [withdrawDialogOpen, setWithdrawDialogOpen] = useState(false)
  const [competitionToWithdraw, setCompetitionToWithdraw] = useState<Competition | null>(null)
  const [previewPlayer, setPreviewPlayer] = useState<{ name: string; profileImageUrl: string | null; handicap?: number | null } | null>(null)
  const { toast } = useToast()
  const router = useRouter()

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'open':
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

      toast({
        title: 'Entry confirmed!',
        description: 'You have successfully entered the competition.'
      })
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message,
        variant: 'destructive'
      })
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

      toast({
        title: 'Withdrawn',
        description: 'You have been withdrawn from the competition.'
      })
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message,
        variant: 'destructive'
      })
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
                    {getStatusBadge(competition.status)}
                  </div>
                </div>
              </div>

              <CardContent className="p-4">
                {/* Status badges row */}
                {isEntered && (
                  <div className="flex items-center gap-2 mb-3">
                    <Badge className="bg-green-100 text-green-800 border-green-300">
                      <CheckCircle2 className="w-3 h-3 mr-1" />
                      Entered
                    </Badge>
                  </div>
                )}

                {/* Compact info row */}
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-gray-600 mb-3">
                  <div className="flex items-center">
                    <Calendar className="w-4 h-4 mr-1.5 text-gray-400" />
                    <span>{formatDateUK(new Date(competition.startDate))}</span>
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
                                <div className="flex flex-wrap gap-1.5 mt-2">
                                  {opponent.phone && (
                                    <>
                                      <a
                                        href={`tel:${opponent.phone}`}
                                        className="inline-flex items-center text-xs text-white bg-green-600 hover:bg-green-700 px-2 py-1 rounded-md transition-colors"
                                      >
                                        <Phone className="w-3 h-3 mr-1" />
                                        Call
                                      </a>
                                      <a
                                        href={`sms:${opponent.phone}`}
                                        className="inline-flex items-center text-xs text-white bg-blue-600 hover:bg-blue-700 px-2 py-1 rounded-md transition-colors"
                                      >
                                        <MessageCircle className="w-3 h-3 mr-1" />
                                        Text
                                      </a>
                                      <a
                                        href={`https://wa.me/${opponent.phone.replace(/[^0-9]/g, '')}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center text-xs text-white bg-emerald-600 hover:bg-emerald-700 px-2 py-1 rounded-md transition-colors"
                                      >
                                        <svg className="w-3 h-3 mr-1" viewBox="0 0 24 24" fill="currentColor">
                                          <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
                                        </svg>
                                        WhatsApp
                                      </a>
                                    </>
                                  )}
                                  {opponent.email && (
                                    <a
                                      href={`mailto:${opponent.email}`}
                                      className="inline-flex items-center text-xs text-white bg-purple-600 hover:bg-purple-700 px-2 py-1 rounded-md transition-colors"
                                    >
                                      <Mail className="w-3 h-3 mr-1" />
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
                  <Link href={`/matchplay/${competition.id}`} className="flex-1 sm:flex-none">
                    <Button
                      variant={canEnterResult ? "default" : "outline"}
                      size="sm"
                      className={`w-full sm:w-auto ${canEnterResult ? 'bg-emerald-600 hover:bg-emerald-700' : ''}`}
                    >
                      {canEnterResult ? (
                        <>
                          <Flag className="w-4 h-4 mr-1" />
                          Enter Result
                        </>
                      ) : competition.status === 'completed' ? (
                        <>
                          View Bracket
                          <ChevronRight className="w-4 h-4 ml-1" />
                        </>
                      ) : (competition.status === 'draw_made' || competition.status === 'in_progress') ? (
                        <>
                          View Bracket
                          <ChevronRight className="w-4 h-4 ml-1" />
                        </>
                      ) : (
                        <>
                          View Details
                          <ChevronRight className="w-4 h-4 ml-1" />
                        </>
                      )}
                    </Button>
                  </Link>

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
                        <>
                          <CheckCircle2 className="w-4 h-4 mr-1" />
                          Enter
                        </>
                      )}
                    </Button>
                  )}

                  {canWithdraw && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="text-red-600 hover:text-red-700 hover:bg-red-50"
                      onClick={() => handleWithdrawClick(competition)}
                      disabled={loadingId === competition.id}
                    >
                      {loadingId === competition.id ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <XCircle className="w-4 h-4" />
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
