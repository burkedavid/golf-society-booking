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
  Users,
} from 'lucide-react'
import { formatDateUK } from '@/lib/utils'

interface PendingScorecard {
  outingId: string
  outingTitle: string
  outingDate: string
  venue: string | null
  courseName: string | null
  teeName: string | null
  teeColour: string | null
  par: number | null
  courseRating: number | null
  slopeRating: number | null
  memberEntryDeadline: string | null
  isDeadlinePassed: boolean
  memberScore: {
    id: string
    totalPoints: number | null
    isSubmitted: boolean
    isVerified: boolean
    enteredByMember: boolean
  } | null
  guestScores: {
    id: string
    guestName: string
    totalPoints: number | null
    isSubmitted: boolean
    isVerified: boolean
    enteredByMember: boolean
  }[]
}

const TEE_COLOUR_STYLES: Record<string, { dot: string; badge: string; text: string }> = {
  white: { dot: 'bg-white border border-gray-300', badge: 'bg-gray-100 border-gray-300', text: 'text-gray-700' },
  yellow: { dot: 'bg-yellow-400', badge: 'bg-yellow-50 border-yellow-300', text: 'text-yellow-800' },
  blue: { dot: 'bg-blue-500', badge: 'bg-blue-50 border-blue-300', text: 'text-blue-800' },
  red: { dot: 'bg-red-500', badge: 'bg-red-50 border-red-300', text: 'text-red-800' },
  green: { dot: 'bg-green-500', badge: 'bg-green-50 border-green-300', text: 'text-green-800' },
  black: { dot: 'bg-black', badge: 'bg-gray-100 border-gray-400', text: 'text-gray-900' },
  gold: { dot: 'bg-yellow-600', badge: 'bg-yellow-50 border-yellow-400', text: 'text-yellow-800' },
}

function detectTeeColour(teeName: string | null, teeColour: string | null): string | null {
  if (teeColour) return teeColour
  if (!teeName) return null
  const lower = teeName.toLowerCase()
  for (const colour of Object.keys(TEE_COLOUR_STYLES)) {
    if (lower.includes(colour)) return colour
  }
  return null
}

interface PendingScorecardsProps {
  showCompact?: boolean
  initialData?: PendingScorecard[]
}

export function PendingScorecards({ showCompact = false, initialData }: PendingScorecardsProps) {
  const [scorecards, setScorecards] = useState<PendingScorecard[]>(initialData || [])
  const [loading, setLoading] = useState(!initialData)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (initialData) return // Skip fetch when data provided server-side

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
  }, [initialData])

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
      <div>
        <div className="flex items-center gap-2">
          <ClipboardList className="w-5 h-5 text-green-600" />
          <h3 className="text-lg font-semibold text-gray-900">Your Scorecards</h3>
          {pendingCount > 0 && (
            <Badge variant="secondary" className="bg-yellow-100 text-yellow-800">
              {pendingCount} pending
            </Badge>
          )}
        </div>
        <p className="text-sm text-gray-500 mt-1 ml-7">
          Enter your hole-by-hole scores after each round. Tap a button below to start or update your scorecard.
        </p>
      </div>

      <div className="space-y-3">
        {scorecards.map(scorecard => {
          const needsMemberScore = !scorecard.memberScore?.totalPoints
          const guestsNeedingScores = scorecard.guestScores.filter(g => !g.totalPoints)
          const hasAnyPending = needsMemberScore || guestsNeedingScores.length > 0

          const detectedColour = detectTeeColour(scorecard.teeName, scorecard.teeColour)
          const teeStyle = detectedColour ? TEE_COLOUR_STYLES[detectedColour] : null

          return (
            <Card
              key={scorecard.outingId}
              className="overflow-hidden"
            >
              {/* Course header band */}
              <div className="bg-gradient-to-r from-green-700 to-green-600 px-4 py-3">
                <h4 className="font-semibold text-white truncate">{scorecard.outingTitle}</h4>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1 text-sm text-green-100">
                  <span className="flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5" />
                    {formatDateUK(new Date(scorecard.outingDate))}
                  </span>
                  {scorecard.courseName && (
                    <span className="flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5" />
                      {scorecard.courseName}
                    </span>
                  )}
                </div>
              </div>

              <CardContent className="py-3 px-4">
                {/* Tee & Par info */}
                {(scorecard.teeName || scorecard.par) && (
                  <div className="flex items-center gap-2 mb-3 pb-3 border-b border-gray-100">
                    {teeStyle ? (
                      <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${teeStyle.badge} ${teeStyle.text}`}>
                        <span className={`w-3 h-3 rounded-full flex-shrink-0 ${teeStyle.dot}`} />
                        {scorecard.teeName} Tees
                      </span>
                    ) : scorecard.teeName ? (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border bg-gray-100 border-gray-300 text-gray-700">
                        {scorecard.teeName} Tees
                      </span>
                    ) : null}
                    {scorecard.par && (
                      <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold border bg-white border-gray-200 text-gray-700">
                        Par {scorecard.par}
                      </span>
                    )}
                    {scorecard.slopeRating && (
                      <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold border bg-white border-gray-200 text-gray-700">
                        Slope {scorecard.slopeRating}
                      </span>
                    )}
                    {scorecard.courseRating && (
                      <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold border bg-white border-gray-200 text-gray-700">
                        CR {scorecard.courseRating}
                      </span>
                    )}
                  </div>
                )}

                {/* Deadline Warning */}
                {scorecard.memberEntryDeadline && (
                  <div className={`flex items-center gap-1.5 mb-3 text-xs font-medium ${
                    scorecard.isDeadlinePassed ? 'text-red-600' : 'text-amber-600'
                  }`}>
                    <Clock className="w-3.5 h-3.5" />
                    {scorecard.isDeadlinePassed ? 'Deadline passed' : `Enter by ${formatDateUK(new Date(scorecard.memberEntryDeadline))}`}
                  </div>
                )}

                {/* Score Group button for outings with guests */}
                {scorecard.guestScores.length > 0 && !scorecard.isDeadlinePassed && (
                  <div className="mb-3">
                    <Link href={`/outings/${scorecard.outingId}/scoring-group`}>
                      <Button
                        className="w-full bg-green-600 hover:bg-green-700 h-11"
                      >
                        <Users className="w-4 h-4 mr-2" />
                        Score Group ({1 + scorecard.guestScores.length} players)
                      </Button>
                    </Link>
                  </div>
                )}

                {/* Score Entry List */}
                <div className="space-y-2">
                  {/* Member Score Row */}
                  <div className={`flex items-center justify-between gap-2 p-3 rounded-lg ${
                    scorecard.memberScore?.isSubmitted
                      ? 'bg-green-50 border border-green-200'
                      : scorecard.memberScore?.totalPoints
                        ? 'bg-amber-50 border border-amber-200'
                        : 'bg-yellow-50 border border-yellow-200'
                  }`}>
                    <div className="flex items-center gap-2 min-w-0">
                      {scorecard.memberScore?.isSubmitted ? (
                        <>
                          <CheckCircle className="w-5 h-5 text-green-500 flex-shrink-0" />
                          <div className="min-w-0">
                            <span className="text-sm font-medium text-green-800 block">
                              Your score: {scorecard.memberScore.totalPoints} pts
                            </span>
                            <span className="text-xs text-green-600">
                              {scorecard.memberScore.isVerified ? 'Verified by admin' : 'Submitted'}
                            </span>
                          </div>
                        </>
                      ) : scorecard.memberScore?.totalPoints ? (
                        <>
                          <Clock className="w-5 h-5 text-amber-500 flex-shrink-0" />
                          <div className="min-w-0">
                            <span className="text-sm font-medium text-amber-800 block">
                              Your score: {scorecard.memberScore.totalPoints} pts
                            </span>
                            <span className="text-xs text-amber-600">In Progress</span>
                          </div>
                        </>
                      ) : (
                        <>
                          <Clock className="w-5 h-5 text-yellow-500 flex-shrink-0" />
                          <span className="text-sm font-medium text-yellow-800">Your score: Not yet entered</span>
                        </>
                      )}
                    </div>
                    {!scorecard.isDeadlinePassed && (
                      <Link href={`/member/scorecard/${scorecard.outingId}`}>
                        <Button
                          size="sm"
                          variant={scorecard.memberScore?.totalPoints ? 'outline' : 'default'}
                          className={`h-10 px-4 ${!scorecard.memberScore?.totalPoints ? 'bg-green-600 hover:bg-green-700' : ''}`}
                        >
                          {scorecard.memberScore?.isSubmitted ? 'View Scorecard' : scorecard.memberScore?.totalPoints ? 'Edit Scorecard' : 'Enter Scorecard'}
                        </Button>
                      </Link>
                    )}
                  </div>

                  {/* Guest Score Rows */}
                  {scorecard.guestScores.map((guest, index) => (
                    <div key={guest.id} className={`flex items-center justify-between gap-2 p-3 rounded-lg ${
                      guest.isSubmitted
                        ? 'bg-green-50 border border-green-200'
                        : guest.totalPoints
                          ? 'bg-amber-50 border border-amber-200'
                          : 'bg-yellow-50 border border-yellow-200'
                    }`}>
                      <div className="flex items-center gap-2 min-w-0">
                        {guest.isSubmitted ? (
                          <>
                            <CheckCircle className="w-5 h-5 text-green-500 flex-shrink-0" />
                            <div className="min-w-0">
                              <span className="text-sm font-medium text-green-800 block truncate">
                                {guest.guestName}: {guest.totalPoints} pts
                              </span>
                              <span className="text-xs text-green-600">
                                {guest.isVerified ? 'Verified by admin' : 'Submitted'}
                              </span>
                            </div>
                          </>
                        ) : guest.totalPoints ? (
                          <>
                            <Clock className="w-5 h-5 text-amber-500 flex-shrink-0" />
                            <div className="min-w-0">
                              <span className="text-sm font-medium text-amber-800 block truncate">
                                {guest.guestName}: {guest.totalPoints} pts
                              </span>
                              <span className="text-xs text-amber-600">In Progress</span>
                            </div>
                          </>
                        ) : (
                          <>
                            <Clock className="w-5 h-5 text-yellow-500 flex-shrink-0" />
                            <span className="text-sm font-medium text-yellow-800 truncate">{guest.guestName}: Not entered</span>
                          </>
                        )}
                      </div>
                      {!scorecard.isDeadlinePassed && (
                        <Link href={`/member/scorecard/${scorecard.outingId}?guest=${index}&name=${encodeURIComponent(guest.guestName)}${guest.id.startsWith('guest-') ? '' : `&scoreId=${guest.id}`}`}>
                          <Button
                            size="sm"
                            variant={guest.totalPoints ? 'outline' : 'default'}
                            className={`h-10 px-4 ${!guest.totalPoints ? 'bg-blue-600 hover:bg-blue-700' : ''}`}
                          >
                            {guest.isSubmitted ? 'View Scorecard' : guest.totalPoints ? 'Edit Scorecard' : 'Enter Scorecard'}
                          </Button>
                        </Link>
                      )}
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )
        })}
      </div>
    </div>
  )
}
