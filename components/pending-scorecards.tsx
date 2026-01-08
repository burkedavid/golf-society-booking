'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  ClipboardList,
  Clock,
  CheckCircle,
  ChevronRight,
  Loader2,
  AlertCircle,
  Calendar,
  MapPin,
  Users
} from 'lucide-react'
import { formatDateUK } from '@/lib/utils'

interface PendingScorecard {
  outingId: string
  outingTitle: string
  outingDate: string
  venue: string | null
  courseName: string | null
  teeName: string | null
  memberEntryDeadline: string | null
  isDeadlinePassed: boolean
  memberScore: {
    id: string
    totalPoints: number | null
    isVerified: boolean
    enteredByMember: boolean
  } | null
  guestScores: {
    id: string
    guestName: string
    totalPoints: number | null
    isVerified: boolean
    enteredByMember: boolean
  }[]
}

interface PendingScorecardsProps {
  showCompact?: boolean
}

export function PendingScorecards({ showCompact = false }: PendingScorecardsProps) {
  const [scorecards, setScorecards] = useState<PendingScorecard[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const fetchPendingScorecards = async () => {
      try {
        const response = await fetch('/api/profile/pending-scorecards')
        if (!response.ok) throw new Error('Failed to fetch pending scorecards')
        const data = await response.json()
        setScorecards(data.pendingScorecards)
      } catch (err: any) {
        setError(err.message)
      } finally {
        setLoading(false)
      }
    }

    fetchPendingScorecards()
  }, [])

  if (loading) {
    return (
      <div className="flex items-center justify-center py-8">
        <Loader2 className="w-6 h-6 animate-spin text-green-600" />
      </div>
    )
  }

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-lg p-4 flex items-center gap-2">
        <AlertCircle className="w-5 h-5 text-red-500 flex-shrink-0" />
        <p className="text-red-700 text-sm">{error}</p>
      </div>
    )
  }

  if (scorecards.length === 0) {
    return null // Don't show anything if no pending scorecards
  }

  const pendingCount = scorecards.filter(s => !s.memberScore?.totalPoints || s.guestScores.some(g => !g.totalPoints)).length

  if (showCompact) {
    return (
      <Card className="border-yellow-200 bg-yellow-50">
        <CardContent className="py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-yellow-100 flex items-center justify-center">
                <ClipboardList className="w-5 h-5 text-yellow-600" />
              </div>
              <div>
                <p className="font-medium text-gray-900">Pending Scorecards</p>
                <p className="text-sm text-gray-600">
                  {pendingCount} outing{pendingCount !== 1 ? 's' : ''} need scores entered
                </p>
              </div>
            </div>
            <Link href="/member/my-golf#scorecards">
              <Button variant="outline" size="sm">
                View All
                <ChevronRight className="w-4 h-4 ml-1" />
              </Button>
            </Link>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <ClipboardList className="w-5 h-5 text-green-600" />
        <h3 className="text-lg font-semibold text-gray-900">Pending Scorecards</h3>
        {pendingCount > 0 && (
          <Badge variant="secondary" className="bg-yellow-100 text-yellow-800">
            {pendingCount} pending
          </Badge>
        )}
      </div>

      <div className="space-y-3">
        {scorecards.map(scorecard => {
          const needsMemberScore = !scorecard.memberScore?.totalPoints
          const guestsNeedingScores = scorecard.guestScores.filter(g => !g.totalPoints)
          const hasAnyPending = needsMemberScore || guestsNeedingScores.length > 0

          return (
            <Card
              key={scorecard.outingId}
              className={`${
                hasAnyPending
                  ? scorecard.isDeadlinePassed
                    ? 'border-red-200 bg-red-50'
                    : 'border-yellow-200 bg-yellow-50'
                  : 'border-green-200 bg-green-50'
              }`}
            >
              <CardContent className="py-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <h4 className="font-medium text-gray-900 truncate">{scorecard.outingTitle}</h4>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1 text-sm text-gray-600">
                      <span className="flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5" />
                        {formatDateUK(new Date(scorecard.outingDate))}
                      </span>
                      {scorecard.courseName && (
                        <span className="flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5" />
                          {scorecard.courseName}
                          {scorecard.teeName && ` (${scorecard.teeName})`}
                        </span>
                      )}
                    </div>

                    {/* Deadline Warning */}
                    {scorecard.memberEntryDeadline && (
                      <div className={`flex items-center gap-1 mt-2 text-xs ${
                        scorecard.isDeadlinePassed ? 'text-red-600' : 'text-yellow-700'
                      }`}>
                        <Clock className="w-3.5 h-3.5" />
                        {scorecard.isDeadlinePassed ? 'Deadline passed' : `Deadline: ${formatDateUK(new Date(scorecard.memberEntryDeadline))}`}
                      </div>
                    )}

                    {/* Score Entry List */}
                    <div className="mt-3 space-y-2">
                      {/* Member Score Row */}
                      <div className="flex items-center justify-between gap-2 p-2 rounded-lg bg-white/50">
                        <div className="flex items-center gap-2 text-sm min-w-0">
                          {scorecard.memberScore?.totalPoints ? (
                            <>
                              <CheckCircle className="w-4 h-4 text-green-500 flex-shrink-0" />
                              <span className="text-green-700 truncate">
                                You: {scorecard.memberScore.totalPoints} pts
                                {scorecard.memberScore.isVerified && ' (Verified)'}
                              </span>
                            </>
                          ) : (
                            <>
                              <Clock className="w-4 h-4 text-yellow-500 flex-shrink-0" />
                              <span className="text-yellow-700">You: Not entered</span>
                            </>
                          )}
                        </div>
                        {!scorecard.isDeadlinePassed && (
                          <Link href={`/member/scorecard/${scorecard.outingId}`}>
                            <Button
                              size="sm"
                              variant={scorecard.memberScore?.totalPoints ? 'outline' : 'default'}
                              className={!scorecard.memberScore?.totalPoints ? 'bg-green-600 hover:bg-green-700' : ''}
                            >
                              {scorecard.memberScore?.totalPoints ? 'Edit' : 'Enter'}
                            </Button>
                          </Link>
                        )}
                      </div>

                      {/* Guest Score Rows */}
                      {scorecard.guestScores.map((guest, index) => (
                        <div key={guest.id} className="flex items-center justify-between gap-2 p-2 rounded-lg bg-white/50">
                          <div className="flex items-center gap-2 text-sm min-w-0">
                            {guest.totalPoints ? (
                              <>
                                <CheckCircle className="w-4 h-4 text-green-500 flex-shrink-0" />
                                <span className="text-green-700 truncate">
                                  {guest.guestName}: {guest.totalPoints} pts
                                  {guest.isVerified && ' (Verified)'}
                                </span>
                              </>
                            ) : (
                              <>
                                <Clock className="w-4 h-4 text-yellow-500 flex-shrink-0" />
                                <span className="text-yellow-700 truncate">{guest.guestName}: Not entered</span>
                              </>
                            )}
                          </div>
                          {!scorecard.isDeadlinePassed && (
                            <Link href={`/member/scorecard/${scorecard.outingId}?guest=${index}&name=${encodeURIComponent(guest.guestName)}${guest.id.startsWith('guest-') ? '' : `&scoreId=${guest.id}`}`}>
                              <Button
                                size="sm"
                                variant={guest.totalPoints ? 'outline' : 'default'}
                                className={!guest.totalPoints ? 'bg-blue-600 hover:bg-blue-700' : ''}
                              >
                                {guest.totalPoints ? 'Edit' : 'Enter'}
                              </Button>
                            </Link>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          )
        })}
      </div>
    </div>
  )
}
