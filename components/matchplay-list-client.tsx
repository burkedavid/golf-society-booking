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
  Swords,
  Mail,
  Phone
} from 'lucide-react'
import { formatDateUK } from '@/lib/utils'
import { useToast } from '@/components/ui/use-toast'
import { useRouter } from 'next/navigation'
import { ProfileAvatar } from '@/components/profile-avatar'

interface PendingMatch {
  id: string
  roundNumber: number
  player1: { id: string; name: string; email: string; phone: string | null; profileImageUrl: string | null } | null
  player2: { id: string; name: string; email: string; phone: string | null; profileImageUrl: string | null } | null
  roundDeadline: string | null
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
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-purple-100 text-purple-800 border border-purple-200 whitespace-nowrap">
            <span className="w-1.5 h-1.5 bg-purple-500 rounded-full animate-pulse"></span>
            In Progress
          </span>
        )
      default:
        return <Badge>{status}</Badge>
    }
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

          return (
            <Card key={competition.id} className="bg-white/90 hover:shadow-lg transition-shadow">
              <CardHeader className="pb-2">
                <div className="flex items-start justify-between">
                  <div className="flex items-center space-x-3">
                    <div className="p-2 bg-purple-100 rounded-lg">
                      <Trophy className="w-5 h-5 text-purple-600" />
                    </div>
                    <div>
                      <CardTitle className="text-lg">{competition.name}</CardTitle>
                      {competition.description && (
                        <CardDescription className="mt-1">
                          {competition.description}
                        </CardDescription>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    {getStatusBadge(competition.status)}
                    {isEntered && (
                      <Badge className="bg-green-100 text-green-800 border-green-300">
                        <CheckCircle2 className="w-3 h-3 mr-1" />
                        Entered
                      </Badge>
                    )}
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 gap-4 mb-4">
                  <div className="flex items-center text-sm text-gray-600">
                    <Calendar className="w-4 h-4 mr-2 text-gray-400" />
                    <span>Starts {formatDateUK(new Date(competition.startDate))}</span>
                  </div>
                  <div className="flex items-center text-sm text-gray-600">
                    <Users className="w-4 h-4 mr-2 text-gray-400" />
                    <span>
                      {competition._count.entries} entries
                      {competition.maxEntries && ` / ${competition.maxEntries}`}
                    </span>
                  </div>
                  {competition.status === 'open' && (
                    <div className={`flex items-center text-sm ${deadlineStatus.color} col-span-2`}>
                      <Clock className="w-4 h-4 mr-2" />
                      <span>{deadlineStatus.text}</span>
                    </div>
                  )}
                </div>

                {/* Winner Display for Completed Competitions */}
                {competition.status === 'completed' && competition.winner && (
                  <div className="mb-4 p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
                    <div className="flex items-center text-sm text-yellow-800">
                      <Trophy className="w-4 h-4 mr-2 text-yellow-600" />
                      <span className="font-medium">
                        Winner: {competition.winner.name}
                        {competition.winner.id === userId && (
                          <span className="ml-2 text-yellow-600">(You!)</span>
                        )}
                      </span>
                    </div>
                  </div>
                )}

                {/* Pending Match Alert */}
                {hasMatch && pendingMatch && (() => {
                  const opponent = pendingMatch.player1?.id === userId
                    ? pendingMatch.player2
                    : pendingMatch.player1
                  return (
                    <div className="mb-4 p-3 bg-green-50 border border-green-200 rounded-lg">
                      <div className="flex items-start gap-3">
                        {/* Opponent Profile Photo */}
                        {opponent && (
                          <ProfileAvatar
                            user={{ name: opponent.name, profileImageUrl: opponent.profileImageUrl }}
                            size="md"
                          />
                        )}
                        <div className="flex-1">
                          <div className="flex items-center text-sm text-green-800">
                            <Swords className="w-4 h-4 mr-2" />
                            <span className="font-medium">
                              You have a pending match vs {opponent?.name}
                            </span>
                          </div>
                          {pendingMatch.roundDeadline && (
                            <p className="text-xs text-green-600 mt-1 ml-6">
                              Due by {formatDateUK(new Date(pendingMatch.roundDeadline))}
                            </p>
                          )}
                          {/* Opponent Contact Details */}
                          {opponent && (opponent.email || opponent.phone) && (
                            <div className="mt-2 ml-6 space-y-1">
                              <p className="text-xs text-gray-500 font-medium">Contact {opponent.name.split(' ')[0]}:</p>
                              <div className="flex flex-wrap gap-3">
                                {opponent.email && (
                                  <a
                                    href={`mailto:${opponent.email}`}
                                    className="inline-flex items-center text-xs text-green-700 hover:text-green-900 hover:underline"
                                  >
                                    <Mail className="w-3 h-3 mr-1" />
                                    {opponent.email}
                                  </a>
                                )}
                                {opponent.phone && (
                                  <a
                                    href={`tel:${opponent.phone}`}
                                    className="inline-flex items-center text-xs text-green-700 hover:text-green-900 hover:underline"
                                  >
                                    <Phone className="w-3 h-3 mr-1" />
                                    {opponent.phone}
                                  </a>
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  )
                })()}

                {/* Action Buttons */}
                <div className="flex flex-wrap gap-2">
                  <Link href={`/matchplay/${competition.id}`}>
                    <Button variant="outline" size="sm">
                      View Details
                      <ChevronRight className="w-4 h-4 ml-1" />
                    </Button>
                  </Link>

                  {canEnter && (
                    <Button
                      size="sm"
                      className="bg-purple-600 hover:bg-purple-700"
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
                          Enter Competition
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
                        <>
                          <Loader2 className="w-4 h-4 mr-1 animate-spin" />
                          Withdrawing...
                        </>
                      ) : (
                        <>
                          <XCircle className="w-4 h-4 mr-1" />
                          Withdraw
                        </>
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
    </>
  )
}
