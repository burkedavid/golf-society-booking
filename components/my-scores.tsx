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
      {/* Statistics Strip */}
      {stats && (
        <div className="bg-gradient-to-r from-emerald-600 via-green-600 to-teal-600 rounded-xl p-3 shadow-lg">
          <div className="grid grid-cols-4 gap-1 text-center text-white">
            <div>
              <div className="text-2xl font-black">{stats.completedRounds}</div>
              <div className="text-[10px] text-green-200 font-medium uppercase tracking-wide">Played</div>
            </div>
            <div>
              <div className="text-2xl font-black">{stats.averagePoints}</div>
              <div className="text-[10px] text-green-200 font-medium uppercase tracking-wide">Avg Pts</div>
            </div>
            <div>
              <div className="text-2xl font-black">{stats.bestScore ?? '-'}</div>
              <div className="text-[10px] text-green-200 font-medium uppercase tracking-wide">Best</div>
            </div>
            <div>
              <div className="text-2xl font-black">{stats.wins}</div>
              <div className="text-[10px] text-green-200 font-medium uppercase tracking-wide">Wins</div>
            </div>
          </div>
        </div>
      )}

      {/* Achievements */}
      {stats && (stats.wins > 0 || stats.longestDriveWins > 0 || stats.nearestPinWins > 0) && (
        <div className="flex flex-wrap gap-2 justify-center">
          {stats.wins > 0 && (
            <div className="flex items-center gap-1.5 bg-amber-50 border border-amber-200 rounded-full px-3 py-1.5">
              <span className="text-base">🏆</span>
              <span className="text-xs font-semibold text-amber-800">{stats.wins} Win{stats.wins !== 1 ? 's' : ''}</span>
            </div>
          )}
          {(stats.podiums - stats.wins) > 0 && (
            <div className="flex items-center gap-1.5 bg-gray-50 border border-gray-200 rounded-full px-3 py-1.5">
              <span className="text-base">🥈</span>
              <span className="text-xs font-semibold text-gray-700">{stats.podiums - stats.wins} Runner-Up{stats.podiums - stats.wins !== 1 ? 's' : ''}</span>
            </div>
          )}
          {stats.longestDriveWins > 0 && (
            <div className="flex items-center gap-1.5 bg-blue-50 border border-blue-200 rounded-full px-3 py-1.5">
              <span className="text-base">🚗</span>
              <span className="text-xs font-semibold text-blue-800">{stats.longestDriveWins} Longest Drive{stats.longestDriveWins !== 1 ? 's' : ''}</span>
            </div>
          )}
          {stats.nearestPinWins > 0 && (
            <div className="flex items-center gap-1.5 bg-red-50 border border-red-200 rounded-full px-3 py-1.5">
              <span className="text-base">🎯</span>
              <span className="text-xs font-semibold text-red-800">{stats.nearestPinWins} Nearest Pin{stats.nearestPinWins !== 1 ? 's' : ''}</span>
            </div>
          )}
        </div>
      )}
      {/* Score History */}
      <div>
          {scores.length === 0 ? (
            <div className="text-center py-12 px-4">
              <Trophy className="w-12 h-12 mx-auto mb-4 text-gray-300" />
              <h3 className="text-lg font-semibold text-gray-700 mb-2">No Scores Yet</h3>
              <p className="text-gray-500 text-sm">
                Your scores from society outings will appear here once they&apos;re recorded.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {scores.map((score) => {
                const isPodium = score.position != null && score.position <= 3
                const posColor = score.position === 1 ? 'from-yellow-400 to-amber-500' :
                  score.position === 2 ? 'from-gray-400 to-gray-500' :
                  'from-amber-600 to-orange-600'

                return (
                  <div
                    key={score.id}
                    className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden"
                  >
                    <div className="flex items-stretch">
                      {/* Position badge — only for top 3 */}
                      {isPodium && (
                        <div className={`w-12 flex-shrink-0 bg-gradient-to-b ${posColor} flex flex-col items-center justify-center text-white`}>
                          <span className="text-lg font-black">{score.position}</span>
                          <span className="text-[8px] font-medium uppercase">{score.isTied ? 'tied' : getPositionSuffix(score.position!).replace(/\d+/, '')}</span>
                        </div>
                      )}

                      {/* Content */}
                      <div className="flex-1 p-3 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <h4 className="font-semibold text-sm text-gray-900 truncate">{score.outingName}</h4>
                              {score.prizes.map((prize, i) => (
                                <span key={i} className="text-sm flex-shrink-0">{getPrizeIcon(prize)}</span>
                              ))}
                            </div>
                            <p className="text-xs text-gray-400 mt-0.5">{formatDateUK(new Date(score.outingDate))}</p>
                          </div>

                          {/* Points — big and bold */}
                          <div className="text-right flex-shrink-0">
                            <span className="text-2xl font-black text-green-700">{score.totalPoints}</span>
                            <span className="text-[10px] text-gray-400 ml-0.5">pts</span>
                          </div>
                        </div>

                        {/* Actions row */}
                        <div className="flex items-center justify-between mt-2">
                          <div className="text-[10px] text-gray-400">
                            {score.playingHandicap != null && <span>PH: {score.playingHandicap}</span>}
                          </div>
                          <div className="flex gap-1.5">
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-8 px-2.5"
                              onClick={() => viewScorecard(score)}
                              disabled={loadingScorecard}
                            >
                              {loadingScorecard ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <>
                                  <Eye className="w-3.5 h-3.5 mr-1" />
                                  <span className="text-xs">Card</span>
                                </>
                              )}
                            </Button>
                            <a href={`/outings/${score.outingId}/leaderboard`}>
                              <Button size="sm" variant="outline" className="h-8 px-2.5">
                                <Trophy className="w-3.5 h-3.5 mr-1" />
                                <span className="text-xs">Board</span>
                              </Button>
                            </a>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>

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
              {/* Front 9 (all holes for a 9-hole course) */}
              <div>
                <h4 className="text-sm font-medium text-gray-700 mb-2">{viewingScorecard.holeScores.length > 9 ? 'Front 9' : 'Holes 1-9'}</h4>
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

              {/* Back 9 (18-hole rounds only) */}
              {viewingScorecard.holeScores.length > 9 && (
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
              )}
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
