'use client'

import { useState, useEffect } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Trophy,
  Medal,
  Target,
  TrendingUp,
  Calendar,
  Award,
  RefreshCw,
  BarChart3,
  Eye,
  ClipboardList,
  Loader2
} from 'lucide-react'
import { formatDateUK } from '@/lib/utils'
import { GolfScoreNotation } from '@/components/golf-score-notation'

interface ScoreEntry {
  id: string
  outingId: string
  outingName: string
  outingDate: string
  venue: string | null
  totalPoints: number | null
  position: number | null
  isTied: boolean
  prizes: string[]
  countback: {
    back9: number | null
    back6: number | null
    back3: number | null
    lastHole: number | null
  } | null
  playingHandicap: number | null
}

interface Stats {
  completedRounds: number
  averagePoints: number
  bestScore: number | null
  worstScore: number | null
  wins: number
  podiums: number
  bestGuestWins: number
  longestDriveWins: number
  nearestPinWins: number
}

interface HoleScore {
  holeNumber: number
  par: number
  strokeIndex: number
  grossScore: number | null
  netScore: number | null
  points: number | null
  strokesReceived: number
}

interface ViewingScorecard {
  score: ScoreEntry
  holeScores: HoleScore[]
}

interface MyScoresProps {
  initialScores?: ScoreEntry[]
  initialStats?: Stats | null
}

export function MyScores({ initialScores, initialStats }: MyScoresProps = {}) {
  const [scores, setScores] = useState<ScoreEntry[]>(initialScores || [])
  const [stats, setStats] = useState<Stats | null>(initialStats ?? null)
  const [loading, setLoading] = useState(!initialScores)
  const [error, setError] = useState<string | null>(null)
  const [viewingScorecard, setViewingScorecard] = useState<ViewingScorecard | null>(null)
  const [loadingScorecard, setLoadingScorecard] = useState(false)

  useEffect(() => {
    if (initialScores) return // Skip fetch when data provided server-side
    fetchScores()
  }, [initialScores])

  const fetchScores = async () => {
    try {
      setLoading(true)
      const response = await fetch('/api/profile/scores')
      if (!response.ok) throw new Error('Failed to fetch scores')
      const data = await response.json()
      setScores(data.scores)
      setStats(data.stats)
    } catch (err) {
      setError('Failed to load your scores')
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  const viewScorecard = async (score: ScoreEntry) => {
    try {
      setLoadingScorecard(true)
      const response = await fetch(`/api/profile/scores/${score.id}`)
      if (!response.ok) throw new Error('Failed to fetch scorecard')
      const data = await response.json()
      setViewingScorecard({
        score,
        holeScores: data.holeScores || []
      })
    } catch (err) {
      console.error('Failed to load scorecard:', err)
    } finally {
      setLoadingScorecard(false)
    }
  }

  const getPositionSuffix = (position: number): string => {
    const s = ['th', 'st', 'nd', 'rd']
    const v = position % 100
    return position + (s[(v - 20) % 10] || s[v] || s[0])
  }

  const getPrizeIcon = (prize: string) => {
    switch (prize) {
      case '1st': return '🥇'
      case '2nd': return '🥈'
      case '3rd': return '🥉'
      case 'Best Guest': return '⭐'
      case 'Longest Drive': return '🚗'
      case 'Nearest Pin': return '🎯'
      default: return '🏆'
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <RefreshCw className="w-8 h-8 animate-spin text-green-600" />
      </div>
    )
  }

  if (error) {
    return (
      <div className="text-center py-12">
        <p className="text-red-600">{error}</p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Statistics Cards */}
      {stats && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
          <Card className="bg-gradient-to-br from-green-50 to-emerald-50 border-green-200">
            <CardContent className="p-3 sm:p-4 text-center">
              <BarChart3 className="w-5 h-5 sm:w-6 sm:h-6 mx-auto mb-1 text-green-600" />
              <div className="text-xl sm:text-2xl font-bold text-green-800">{stats.completedRounds}</div>
              <div className="text-xs text-green-600">Rounds Played</div>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-br from-blue-50 to-indigo-50 border-blue-200">
            <CardContent className="p-3 sm:p-4 text-center">
              <TrendingUp className="w-5 h-5 sm:w-6 sm:h-6 mx-auto mb-1 text-blue-600" />
              <div className="text-xl sm:text-2xl font-bold text-blue-800">{stats.averagePoints}</div>
              <div className="text-xs text-blue-600">Avg Points</div>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-br from-yellow-50 to-amber-50 border-yellow-200">
            <CardContent className="p-3 sm:p-4 text-center">
              <Trophy className="w-5 h-5 sm:w-6 sm:h-6 mx-auto mb-1 text-yellow-600" />
              <div className="text-xl sm:text-2xl font-bold text-yellow-800">{stats.bestScore ?? '-'}</div>
              <div className="text-xs text-yellow-600">Best Score</div>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-br from-purple-50 to-pink-50 border-purple-200">
            <CardContent className="p-3 sm:p-4 text-center">
              <Medal className="w-5 h-5 sm:w-6 sm:h-6 mx-auto mb-1 text-purple-600" />
              <div className="text-xl sm:text-2xl font-bold text-purple-800">{stats.podiums}</div>
              <div className="text-xs text-purple-600">Podium Finishes</div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Prize Summary */}
      {stats && (stats.wins > 0 || stats.longestDriveWins > 0 || stats.nearestPinWins > 0) && (
        <Card className="bg-gradient-to-r from-yellow-50 via-amber-50 to-orange-50 border-yellow-200">
          <CardHeader className="pb-2 p-4">
            <CardTitle className="text-base flex items-center text-yellow-800">
              <Award className="w-5 h-5 mr-2" />
              Your Achievements
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-0">
            <div className="flex flex-wrap gap-2">
              {stats.wins > 0 && (
                <Badge className="bg-yellow-500 hover:bg-yellow-600 text-white">
                  🥇 {stats.wins} Win{stats.wins !== 1 ? 's' : ''}
                </Badge>
              )}
              {stats.podiums > stats.wins && (
                <Badge className="bg-gray-400 hover:bg-gray-500 text-white">
                  🏅 {stats.podiums - stats.wins} Other Podium{stats.podiums - stats.wins !== 1 ? 's' : ''}
                </Badge>
              )}
              {stats.longestDriveWins > 0 && (
                <Badge className="bg-blue-500 hover:bg-blue-600 text-white">
                  🚗 {stats.longestDriveWins} Longest Drive{stats.longestDriveWins !== 1 ? 's' : ''}
                </Badge>
              )}
              {stats.nearestPinWins > 0 && (
                <Badge className="bg-red-500 hover:bg-red-600 text-white">
                  🎯 {stats.nearestPinWins} Nearest Pin{stats.nearestPinWins !== 1 ? 's' : ''}
                </Badge>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Score History */}
      <Card>
        <CardHeader className="p-4 sm:p-6">
          <CardTitle className="text-lg flex items-center">
            <Calendar className="w-5 h-5 mr-2 text-green-600" />
            Score History
          </CardTitle>
          <CardDescription>
            Your results from all society outings
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {scores.length === 0 ? (
            <div className="text-center py-12 px-4">
              <Trophy className="w-12 h-12 mx-auto mb-4 text-gray-300" />
              <h3 className="text-lg font-semibold text-gray-700 mb-2">No Scores Yet</h3>
              <p className="text-gray-500 text-sm">
                Your scores from society outings will appear here once they're recorded.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-gray-100">
              {scores.map((score) => (
                <div
                  key={score.id}
                  className="p-4 hover:bg-gray-50 transition-colors"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h4 className="font-semibold text-gray-900">{score.outingName}</h4>
                        {score.prizes.length > 0 && (
                          <div className="flex gap-1">
                            {score.prizes.map((prize, i) => (
                              <span key={i} className="text-sm" title={prize}>
                                {getPrizeIcon(prize)}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                      <div className="flex items-center gap-3 text-sm text-gray-500 mt-1">
                        <span className="flex items-center">
                          <Calendar className="w-3.5 h-3.5 mr-1" />
                          {formatDateUK(new Date(score.outingDate))}
                        </span>
                      </div>
                      {score.countback && (
                        <div className="text-xs text-gray-400 mt-1">
                          Countback: {score.countback.back9 ?? '-'} / {score.countback.back6 ?? '-'} / {score.countback.back3 ?? '-'} / {score.countback.lastHole ?? '-'}
                        </div>
                      )}
                    </div>

                    <div className="text-right flex-shrink-0 flex items-start gap-3">
                      <div>
                        <div className="text-2xl font-bold text-green-700">
                          {score.totalPoints}
                        </div>
                        <div className="text-xs text-gray-500">points</div>
                        {score.position && (
                          <div className="mt-1">
                            <Badge
                              variant="secondary"
                              className={`text-xs ${
                                score.position === 1 ? 'bg-yellow-100 text-yellow-800' :
                                score.position === 2 ? 'bg-gray-100 text-gray-800' :
                                score.position === 3 ? 'bg-orange-100 text-orange-800' :
                                'bg-gray-50 text-gray-600'
                              }`}
                            >
                              {score.isTied ? 'T' : ''}{getPositionSuffix(score.position)}
                            </Badge>
                          </div>
                        )}
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => viewScorecard(score)}
                        disabled={loadingScorecard}
                        className="mt-1"
                      >
                        {loadingScorecard ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Eye className="w-3.5 h-3.5" />
                        )}
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* View Scorecard Dialog */}
      <Dialog open={!!viewingScorecard} onOpenChange={(open) => !open && setViewingScorecard(null)}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ClipboardList className="w-5 h-5" />
              {viewingScorecard?.score.outingName}
            </DialogTitle>
            <DialogDescription asChild>
              <div className="text-sm text-muted-foreground">
                {viewingScorecard?.score.outingDate && formatDateUK(new Date(viewingScorecard.score.outingDate))}
                {' • '}
                Playing H/cap: {viewingScorecard?.score.playingHandicap ?? '-'}
                {' • '}
                Total: {viewingScorecard?.score.totalPoints ?? '-'} pts
              </div>
            </DialogDescription>
          </DialogHeader>

          {viewingScorecard?.holeScores && viewingScorecard.holeScores.length > 0 ? (
            <div className="space-y-4">
              {/* Front 9 */}
              <div>
                <h4 className="text-sm font-medium text-gray-700 mb-2">Front 9</h4>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs border-collapse">
                    <thead>
                      <tr className="bg-gray-50">
                        <th className="border px-1 py-1 text-left"></th>
                        {viewingScorecard.holeScores.slice(0, 9).map(h => (
                          <th key={h.holeNumber} className="border px-0.5 py-1 text-center">{h.holeNumber}</th>
                        ))}
                        <th className="border px-1 py-1 text-center bg-gray-100">Out</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td className="border px-1 py-1 font-medium">Par</td>
                        {viewingScorecard.holeScores.slice(0, 9).map(h => (
                          <td key={h.holeNumber} className="border px-0.5 py-1 text-center text-gray-500">{h.par}</td>
                        ))}
                        <td className="border px-1 py-1 text-center bg-gray-100 font-medium">
                          {viewingScorecard.holeScores.slice(0, 9).reduce((sum, h) => sum + h.par, 0)}
                        </td>
                      </tr>
                      <tr>
                        <td className="border px-1 py-1 font-medium">SI</td>
                        {viewingScorecard.holeScores.slice(0, 9).map(h => (
                          <td key={h.holeNumber} className="border px-0.5 py-1 text-center text-gray-400">{h.strokeIndex}</td>
                        ))}
                        <td className="border px-1 py-1 text-center bg-gray-100"></td>
                      </tr>
                      <tr className="bg-yellow-50">
                        <td className="border px-1 py-1 font-medium text-yellow-700">+</td>
                        {viewingScorecard.holeScores.slice(0, 9).map(h => (
                          <td key={h.holeNumber} className="border px-0.5 py-1 text-center text-yellow-600">
                            {h.strokesReceived > 0 ? h.strokesReceived : '-'}
                          </td>
                        ))}
                        <td className="border px-1 py-1 text-center bg-yellow-100 font-medium text-yellow-700">
                          {viewingScorecard.holeScores.slice(0, 9).reduce((sum, h) => sum + h.strokesReceived, 0)}
                        </td>
                      </tr>
                      <tr className="bg-green-50">
                        <td className="border px-1 py-1 font-medium">Gross</td>
                        {viewingScorecard.holeScores.slice(0, 9).map(h => (
                          <td key={h.holeNumber} className="border px-0.5 py-1 text-center">
                            <GolfScoreNotation gross={h.grossScore} par={h.par} />
                          </td>
                        ))}
                        <td className="border px-1 py-1 text-center bg-green-100 font-bold">
                          {viewingScorecard.holeScores.slice(0, 9).reduce((sum, h) => sum + (h.grossScore ?? 0), 0)}
                        </td>
                      </tr>
                      <tr className="bg-blue-50">
                        <td className="border px-1 py-1 font-medium">Pts</td>
                        {viewingScorecard.holeScores.slice(0, 9).map(h => (
                          <td key={h.holeNumber} className="border px-0.5 py-1 text-center font-medium">{h.points ?? '-'}</td>
                        ))}
                        <td className="border px-1 py-1 text-center bg-blue-100 font-bold">
                          {viewingScorecard.holeScores.slice(0, 9).reduce((sum, h) => sum + (h.points ?? 0), 0)}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Back 9 */}
              <div>
                <h4 className="text-sm font-medium text-gray-700 mb-2">Back 9</h4>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs border-collapse">
                    <thead>
                      <tr className="bg-gray-50">
                        <th className="border px-1 py-1 text-left"></th>
                        {viewingScorecard.holeScores.slice(9, 18).map(h => (
                          <th key={h.holeNumber} className="border px-0.5 py-1 text-center">{h.holeNumber}</th>
                        ))}
                        <th className="border px-1 py-1 text-center bg-gray-100">In</th>
                        <th className="border px-1 py-1 text-center bg-gray-200">Tot</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td className="border px-1 py-1 font-medium">Par</td>
                        {viewingScorecard.holeScores.slice(9, 18).map(h => (
                          <td key={h.holeNumber} className="border px-0.5 py-1 text-center text-gray-500">{h.par}</td>
                        ))}
                        <td className="border px-1 py-1 text-center bg-gray-100 font-medium">
                          {viewingScorecard.holeScores.slice(9, 18).reduce((sum, h) => sum + h.par, 0)}
                        </td>
                        <td className="border px-1 py-1 text-center bg-gray-200 font-bold">
                          {viewingScorecard.holeScores.reduce((sum, h) => sum + h.par, 0)}
                        </td>
                      </tr>
                      <tr>
                        <td className="border px-1 py-1 font-medium">SI</td>
                        {viewingScorecard.holeScores.slice(9, 18).map(h => (
                          <td key={h.holeNumber} className="border px-0.5 py-1 text-center text-gray-400">{h.strokeIndex}</td>
                        ))}
                        <td className="border px-1 py-1 text-center bg-gray-100"></td>
                        <td className="border px-1 py-1 text-center bg-gray-200"></td>
                      </tr>
                      <tr className="bg-yellow-50">
                        <td className="border px-1 py-1 font-medium text-yellow-700">+</td>
                        {viewingScorecard.holeScores.slice(9, 18).map(h => (
                          <td key={h.holeNumber} className="border px-0.5 py-1 text-center text-yellow-600">
                            {h.strokesReceived > 0 ? h.strokesReceived : '-'}
                          </td>
                        ))}
                        <td className="border px-1 py-1 text-center bg-yellow-100 font-medium text-yellow-700">
                          {viewingScorecard.holeScores.slice(9, 18).reduce((sum, h) => sum + h.strokesReceived, 0)}
                        </td>
                        <td className="border px-1 py-1 text-center bg-yellow-200 font-bold text-yellow-700">
                          {viewingScorecard.holeScores.reduce((sum, h) => sum + h.strokesReceived, 0)}
                        </td>
                      </tr>
                      <tr className="bg-green-50">
                        <td className="border px-1 py-1 font-medium">Gross</td>
                        {viewingScorecard.holeScores.slice(9, 18).map(h => (
                          <td key={h.holeNumber} className="border px-0.5 py-1 text-center">
                            <GolfScoreNotation gross={h.grossScore} par={h.par} />
                          </td>
                        ))}
                        <td className="border px-1 py-1 text-center bg-green-100 font-bold">
                          {viewingScorecard.holeScores.slice(9, 18).reduce((sum, h) => sum + (h.grossScore ?? 0), 0)}
                        </td>
                        <td className="border px-1 py-1 text-center bg-green-200 font-bold">
                          {viewingScorecard.holeScores.reduce((sum, h) => sum + (h.grossScore ?? 0), 0)}
                        </td>
                      </tr>
                      <tr className="bg-blue-50">
                        <td className="border px-1 py-1 font-medium">Pts</td>
                        {viewingScorecard.holeScores.slice(9, 18).map(h => (
                          <td key={h.holeNumber} className="border px-0.5 py-1 text-center font-medium">{h.points ?? '-'}</td>
                        ))}
                        <td className="border px-1 py-1 text-center bg-blue-100 font-bold">
                          {viewingScorecard.holeScores.slice(9, 18).reduce((sum, h) => sum + (h.points ?? 0), 0)}
                        </td>
                        <td className="border px-1 py-1 text-center bg-blue-200 font-bold">
                          {viewingScorecard.holeScores.reduce((sum, h) => sum + (h.points ?? 0), 0)}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          ) : (
            <div className="text-center py-8 text-gray-500">
              <ClipboardList className="w-12 h-12 mx-auto mb-2 text-gray-300" />
              <p>No hole-by-hole data available</p>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
