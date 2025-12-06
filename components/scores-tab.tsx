'use client'

import { useState, useEffect, useCallback } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { useToast } from '@/components/ui/use-toast'
import { ProfileAvatar } from '@/components/profile-avatar'
import {
  Trophy,
  Medal,
  Target,
  Car,
  Star,
  Save,
  RefreshCw,
  AlertTriangle,
  Check,
  X,
  ChevronDown,
  ChevronUp,
  Lock,
  Unlock
} from 'lucide-react'

interface Player {
  id: string
  name: string
  isGuest: boolean
  handicap: number | null
  profileImageUrl: string | null
  bookingId: string
  score: Score | null
}

interface Score {
  id: string
  playerId: string | null
  guestName: string | null
  isGuest: boolean
  totalPoints: number | null
  back9Points: number | null
  back6Points: number | null
  back3Points: number | null
  lastHolePoints: number | null
  didNotPlay: boolean
  playingHandicap: number | null
  notes: string | null
  isWinner: boolean
  isRunnerUp: boolean
  isThird: boolean
  isBestGuest: boolean
  isLongestDrive: boolean
  isNearestPin: boolean
}

interface LeaderboardEntry {
  id: string
  position: number
  displayPosition: string
  isTied: boolean
  playerName: string | null
  playerId: string | null
  profileImageUrl: string | null
  isGuest: boolean
  totalPoints: number | null
  countback: string | null
  prizes: string[]
  didNotPlay: boolean
}

interface OutingInfo {
  id: string
  name: string
  date: string
  venue: string | null
  guestsEligibleForPodium: boolean
  scoresStatus: string
  scoresFinalized: string | null
}

interface ScoresTabProps {
  outingId: string
  outingName: string
  eventDate: Date
  eventType: string
}

export function ScoresTab({ outingId, outingName, eventDate, eventType }: ScoresTabProps) {
  const { toast } = useToast()
  const [activeView, setActiveView] = useState<'entry' | 'leaderboard' | 'prizes'>('entry')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [players, setPlayers] = useState<Player[]>([])
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([])
  const [outingInfo, setOutingInfo] = useState<OutingInfo | null>(null)
  const [stats, setStats] = useState({ totalPlayers: 0, scoresEntered: 0, didNotPlay: 0 })
  const [countbackWarnings, setCountbackWarnings] = useState<Array<{ position: number; players: string[]; message: string }>>([])

  // Score entry state
  const [scoreEdits, setScoreEdits] = useState<Record<string, Partial<Score>>>({})
  const [expandedPlayers, setExpandedPlayers] = useState<Set<string>>(new Set())

  // Prize assignment state
  const [prizeAssignments, setPrizeAssignments] = useState({
    winnerId: null as string | null,
    runnerUpId: null as string | null,
    thirdId: null as string | null,
    bestGuestId: null as string | null,
    longestDriveId: null as string | null,
    nearestPinId: null as string | null,
  })
  const [eligiblePlayers, setEligiblePlayers] = useState<{ all: any[]; guests: any[] }>({ all: [], guests: [] })

  // Only show scores tab for golf outings
  if (eventType !== 'golf_outing') {
    return null
  }

  // Fetch scores data
  const fetchScores = useCallback(async () => {
    try {
      setLoading(true)
      const response = await fetch(`/api/admin/outings/${outingId}/scores`)
      if (!response.ok) throw new Error('Failed to fetch scores')
      const data = await response.json()

      setPlayers(data.players)
      setOutingInfo(data.outing)
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Failed to load scores data'
      })
    } finally {
      setLoading(false)
    }
  }, [outingId, toast])

  // Fetch leaderboard
  const fetchLeaderboard = useCallback(async () => {
    try {
      const response = await fetch(`/api/admin/outings/${outingId}/leaderboard`)
      if (!response.ok) throw new Error('Failed to fetch leaderboard')
      const data = await response.json()

      setLeaderboard(data.leaderboard)
      setOutingInfo(data.outing)
      setStats(data.stats)
      setCountbackWarnings(data.countbackWarnings || [])
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Failed to load leaderboard'
      })
    }
  }, [outingId, toast])

  // Fetch prizes
  const fetchPrizes = useCallback(async () => {
    try {
      const response = await fetch(`/api/admin/outings/${outingId}/prizes`)
      if (!response.ok) throw new Error('Failed to fetch prizes')
      const data = await response.json()

      setPrizeAssignments({
        winnerId: data.currentPrizes.winner?.id || null,
        runnerUpId: data.currentPrizes.runnerUp?.id || null,
        thirdId: data.currentPrizes.third?.id || null,
        bestGuestId: data.currentPrizes.bestGuest?.id || null,
        longestDriveId: data.currentPrizes.longestDrive?.id || null,
        nearestPinId: data.currentPrizes.nearestPin?.id || null,
      })
      setEligiblePlayers(data.eligiblePlayers)
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Failed to load prize data'
      })
    }
  }, [outingId, toast])

  // Load data on mount
  useEffect(() => {
    fetchScores()
  }, [fetchScores])

  // Load view-specific data when switching tabs
  useEffect(() => {
    if (activeView === 'leaderboard') {
      fetchLeaderboard()
    } else if (activeView === 'prizes') {
      fetchPrizes()
    }
  }, [activeView, fetchLeaderboard, fetchPrizes])

  // Handle score field change
  const handleScoreChange = (playerId: string, field: keyof Score, value: any) => {
    setScoreEdits(prev => ({
      ...prev,
      [playerId]: {
        ...prev[playerId],
        [field]: value
      }
    }))
  }

  // Get current numeric score value (from edits or original)
  const getNumericScoreValue = (player: Player, field: 'totalPoints' | 'back9Points' | 'back6Points' | 'back3Points' | 'lastHolePoints' | 'playingHandicap'): number | null => {
    const edit = scoreEdits[player.id]
    if (edit && field in edit) {
      return edit[field] as number | null
    }
    return player.score?.[field] ?? null
  }

  // Get current boolean score value (from edits or original)
  const getBooleanScoreValue = (player: Player, field: 'didNotPlay'): boolean => {
    const edit = scoreEdits[player.id]
    if (edit && field in edit) {
      return edit[field] as boolean
    }
    return player.score?.[field] ?? false
  }

  // Get current string score value (from edits or original)
  const getStringScoreValue = (player: Player, field: 'notes'): string | null => {
    const edit = scoreEdits[player.id]
    if (edit && field in edit) {
      return edit[field] as string | null
    }
    return player.score?.[field] ?? null
  }

  // Save all scores
  const saveScores = async () => {
    try {
      setSaving(true)

      const scoresToSave = players.map(player => {
        const edit = scoreEdits[player.id] || {}
        const existingScore = player.score

        return {
          id: existingScore?.id,
          playerId: player.isGuest ? null : player.id,
          guestName: player.isGuest ? player.name : null,
          isGuest: player.isGuest,
          bookingId: player.bookingId,
          totalPoints: edit.totalPoints ?? existingScore?.totalPoints ?? null,
          back9Points: edit.back9Points ?? existingScore?.back9Points ?? null,
          back6Points: edit.back6Points ?? existingScore?.back6Points ?? null,
          back3Points: edit.back3Points ?? existingScore?.back3Points ?? null,
          lastHolePoints: edit.lastHolePoints ?? existingScore?.lastHolePoints ?? null,
          didNotPlay: edit.didNotPlay ?? existingScore?.didNotPlay ?? false,
          playingHandicap: edit.playingHandicap ?? existingScore?.playingHandicap ?? null,
          notes: edit.notes ?? existingScore?.notes ?? null,
        }
      }).filter(s =>
        s.totalPoints != null || s.didNotPlay || s.id // Only save if has data or is existing record
      )

      const response = await fetch(`/api/admin/outings/${outingId}/scores`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scores: scoresToSave })
      })

      if (!response.ok) throw new Error('Failed to save scores')

      const result = await response.json()

      toast({
        title: 'Scores saved',
        description: `Saved ${result.saved} new, updated ${result.updated} scores`
      })

      // Clear edits and refresh
      setScoreEdits({})
      fetchScores()
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Failed to save scores'
      })
    } finally {
      setSaving(false)
    }
  }

  // Save prize assignments
  const savePrizes = async () => {
    try {
      setSaving(true)

      const response = await fetch(`/api/admin/outings/${outingId}/prizes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(prizeAssignments)
      })

      if (!response.ok) throw new Error('Failed to save prizes')

      toast({
        title: 'Prizes assigned',
        description: 'Prize assignments have been saved'
      })

      fetchPrizes()
      fetchLeaderboard()
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Failed to save prize assignments'
      })
    } finally {
      setSaving(false)
    }
  }

  // Auto-assign podium based on leaderboard
  const autoAssignPodium = () => {
    const eligible = eligiblePlayers.all.filter(p => !p.isGuest || outingInfo?.guestsEligibleForPodium)
    const sortedByPoints = [...eligible].sort((a, b) => (b.totalPoints ?? 0) - (a.totalPoints ?? 0))

    setPrizeAssignments(prev => ({
      ...prev,
      winnerId: sortedByPoints[0]?.id || null,
      runnerUpId: sortedByPoints[1]?.id || null,
      thirdId: sortedByPoints[2]?.id || null,
      bestGuestId: eligiblePlayers.guests[0]?.id || null, // Highest scoring guest
    }))
  }

  // Toggle player expansion for countback entry
  const togglePlayer = (playerId: string) => {
    setExpandedPlayers(prev => {
      const next = new Set(prev)
      if (next.has(playerId)) {
        next.delete(playerId)
      } else {
        next.add(playerId)
      }
      return next
    })
  }

  // Check if there are unsaved changes
  const hasUnsavedChanges = Object.keys(scoreEdits).length > 0

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <RefreshCw className="w-8 h-8 animate-spin text-gray-400" />
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {/* View Tabs */}
      <div className="flex gap-2 border-b pb-2">
        <Button
          variant={activeView === 'entry' ? 'default' : 'ghost'}
          size="sm"
          onClick={() => setActiveView('entry')}
          className={activeView === 'entry' ? 'bg-green-600 hover:bg-green-700' : ''}
        >
          Score Entry
        </Button>
        <Button
          variant={activeView === 'leaderboard' ? 'default' : 'ghost'}
          size="sm"
          onClick={() => setActiveView('leaderboard')}
          className={activeView === 'leaderboard' ? 'bg-blue-600 hover:bg-blue-700' : ''}
        >
          Leaderboard
        </Button>
        <Button
          variant={activeView === 'prizes' ? 'default' : 'ghost'}
          size="sm"
          onClick={() => setActiveView('prizes')}
          className={activeView === 'prizes' ? 'bg-yellow-600 hover:bg-yellow-700' : ''}
        >
          <Trophy className="w-4 h-4 mr-1" />
          Prizes
        </Button>
      </div>

      {/* Score Entry View */}
      {activeView === 'entry' && (
        <div className="space-y-4">
          {/* Stats Bar */}
          <div className="flex flex-wrap gap-4 items-center justify-between bg-gray-50 rounded-lg p-3">
            <div className="flex gap-4 text-sm">
              <span className="text-gray-600">
                <span className="font-semibold">{players.length}</span> players
              </span>
              <span className="text-gray-600">
                <span className="font-semibold">{players.filter(p => p.score?.totalPoints != null || p.score?.didNotPlay).length}</span> scores entered
              </span>
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={fetchScores}
              >
                <RefreshCw className="w-4 h-4 mr-1" />
                Refresh
              </Button>
              <Button
                onClick={saveScores}
                disabled={saving || !hasUnsavedChanges}
                size="sm"
                className="bg-green-600 hover:bg-green-700"
              >
                {saving ? (
                  <RefreshCw className="w-4 h-4 mr-1 animate-spin" />
                ) : (
                  <Save className="w-4 h-4 mr-1" />
                )}
                Save All
              </Button>
            </div>
          </div>

          {/* Score Entry Cards */}
          <div className="space-y-2">
            {players.map(player => {
              const isExpanded = expandedPlayers.has(player.id)
              const totalPoints = getNumericScoreValue(player, 'totalPoints')
              const didNotPlay = getBooleanScoreValue(player, 'didNotPlay')
              const hasEdits = !!scoreEdits[player.id]

              return (
                <div
                  key={player.id}
                  className={`border rounded-lg p-3 transition-all ${
                    hasEdits ? 'border-yellow-400 bg-yellow-50' : 'border-gray-200 bg-white'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <ProfileAvatar
                      user={{ name: player.name, profileImageUrl: player.profileImageUrl }}
                      size="sm"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-gray-900 truncate">{player.name}</span>
                        {player.isGuest && (
                          <Badge variant="secondary" className="text-xs">Guest</Badge>
                        )}
                      </div>
                      {player.handicap != null && (
                        <span className="text-xs text-gray-500">H: {player.handicap}</span>
                      )}
                    </div>

                    {/* Quick Score Entry */}
                    <div className="flex items-center gap-2">
                      {/* DNS Checkbox */}
                      <label className="flex items-center gap-1 text-xs text-gray-600 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={!!didNotPlay}
                          onChange={(e) => handleScoreChange(player.id, 'didNotPlay', e.target.checked)}
                          className="rounded"
                        />
                        DNS
                      </label>

                      {/* Total Points */}
                      <Input
                        type="number"
                        min={0}
                        max={50}
                        value={totalPoints ?? ''}
                        onChange={(e) => handleScoreChange(
                          player.id,
                          'totalPoints',
                          e.target.value ? parseInt(e.target.value) : null
                        )}
                        disabled={!!didNotPlay}
                        className="w-16 text-center"
                        placeholder="Pts"
                      />

                      {/* Expand for countback */}
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => togglePlayer(player.id)}
                        className="p-1"
                      >
                        {isExpanded ? (
                          <ChevronUp className="w-4 h-4" />
                        ) : (
                          <ChevronDown className="w-4 h-4" />
                        )}
                      </Button>
                    </div>
                  </div>

                  {/* Expanded Countback Entry */}
                  {isExpanded && (
                    <div className="mt-3 pt-3 border-t border-gray-200">
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        <div>
                          <Label className="text-xs text-gray-500">Back 9</Label>
                          <Input
                            type="number"
                            min={0}
                            max={27}
                            value={getNumericScoreValue(player, 'back9Points') ?? ''}
                            onChange={(e) => handleScoreChange(
                              player.id,
                              'back9Points',
                              e.target.value ? parseInt(e.target.value) : null
                            )}
                            disabled={!!didNotPlay}
                            className="mt-1"
                            placeholder="B9"
                          />
                        </div>
                        <div>
                          <Label className="text-xs text-gray-500">Back 6</Label>
                          <Input
                            type="number"
                            min={0}
                            max={18}
                            value={getNumericScoreValue(player, 'back6Points') ?? ''}
                            onChange={(e) => handleScoreChange(
                              player.id,
                              'back6Points',
                              e.target.value ? parseInt(e.target.value) : null
                            )}
                            disabled={!!didNotPlay}
                            className="mt-1"
                            placeholder="B6"
                          />
                        </div>
                        <div>
                          <Label className="text-xs text-gray-500">Back 3</Label>
                          <Input
                            type="number"
                            min={0}
                            max={9}
                            value={getNumericScoreValue(player, 'back3Points') ?? ''}
                            onChange={(e) => handleScoreChange(
                              player.id,
                              'back3Points',
                              e.target.value ? parseInt(e.target.value) : null
                            )}
                            disabled={!!didNotPlay}
                            className="mt-1"
                            placeholder="B3"
                          />
                        </div>
                        <div>
                          <Label className="text-xs text-gray-500">Last Hole</Label>
                          <Input
                            type="number"
                            min={0}
                            max={5}
                            value={getNumericScoreValue(player, 'lastHolePoints') ?? ''}
                            onChange={(e) => handleScoreChange(
                              player.id,
                              'lastHolePoints',
                              e.target.value ? parseInt(e.target.value) : null
                            )}
                            disabled={!!didNotPlay}
                            className="mt-1"
                            placeholder="H18"
                          />
                        </div>
                      </div>
                      <div className="mt-3">
                        <Label className="text-xs text-gray-500">Notes</Label>
                        <Input
                          value={getStringScoreValue(player, 'notes') ?? ''}
                          onChange={(e) => handleScoreChange(player.id, 'notes', e.target.value)}
                          className="mt-1"
                          placeholder="Optional notes..."
                        />
                      </div>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Leaderboard View */}
      {activeView === 'leaderboard' && (
        <div className="space-y-4">
          {/* Stats Bar */}
          <div className="flex flex-wrap gap-4 items-center justify-between bg-gray-50 rounded-lg p-3">
            <div className="flex gap-4 text-sm">
              <span className="text-gray-600">
                <span className="font-semibold">{stats.scoresEntered}</span> / {stats.totalPlayers} scores
              </span>
              {stats.didNotPlay > 0 && (
                <span className="text-gray-600">
                  <span className="font-semibold">{stats.didNotPlay}</span> DNS
                </span>
              )}
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={fetchLeaderboard}
            >
              <RefreshCw className="w-4 h-4 mr-1" />
              Refresh
            </Button>
          </div>

          {/* Countback Warnings */}
          {countbackWarnings.length > 0 && (
            <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3">
              <div className="flex items-center gap-2 text-yellow-800 font-medium mb-2">
                <AlertTriangle className="w-4 h-4" />
                Tiebreaker Data Needed
              </div>
              {countbackWarnings.map((warning, i) => (
                <p key={i} className="text-sm text-yellow-700">
                  {warning.message}: {warning.players.join(', ')}
                </p>
              ))}
            </div>
          )}

          {/* Leaderboard Table */}
          <div className="border rounded-lg overflow-hidden">
            <table className="w-full">
              <thead className="bg-gray-50 border-b">
                <tr>
                  <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">Pos</th>
                  <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">Player</th>
                  <th className="px-3 py-2 text-center text-xs font-medium text-gray-500 uppercase">Pts</th>
                  <th className="px-3 py-2 text-center text-xs font-medium text-gray-500 uppercase hidden sm:table-cell">Countback</th>
                  <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">Prizes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {leaderboard.map((entry, index) => (
                  <tr
                    key={entry.id}
                    className={`${
                      entry.didNotPlay ? 'bg-gray-50 text-gray-400' :
                      index < 3 && !entry.didNotPlay ? 'bg-yellow-50' : ''
                    }`}
                  >
                    <td className="px-3 py-2 text-sm font-medium">
                      {entry.didNotPlay ? '-' : entry.displayPosition}
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex items-center gap-2">
                        <ProfileAvatar
                          user={{ name: entry.playerName || '', profileImageUrl: entry.profileImageUrl }}
                          size="sm"
                        />
                        <span className="text-sm truncate">{entry.playerName}</span>
                        {entry.isGuest && (
                          <Badge variant="secondary" className="text-xs">G</Badge>
                        )}
                      </div>
                    </td>
                    <td className="px-3 py-2 text-center text-sm font-semibold">
                      {entry.didNotPlay ? 'DNS' : entry.totalPoints ?? '-'}
                    </td>
                    <td className="px-3 py-2 text-center text-xs text-gray-500 hidden sm:table-cell">
                      {entry.countback || '-'}
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex flex-wrap gap-1">
                        {entry.prizes.map((prize, i) => (
                          <span key={i} className="text-xs">{prize}</span>
                        ))}
                      </div>
                    </td>
                  </tr>
                ))}
                {leaderboard.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-3 py-8 text-center text-gray-500">
                      No scores entered yet. Go to Score Entry to add scores.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Prizes View */}
      {activeView === 'prizes' && (
        <div className="space-y-4">
          {/* Auto-assign button */}
          <div className="flex justify-between items-center bg-gray-50 rounded-lg p-3">
            <span className="text-sm text-gray-600">
              Assign prizes based on scores
            </span>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={autoAssignPodium}
              >
                Auto-Assign from Leaderboard
              </Button>
              <Button
                onClick={savePrizes}
                disabled={saving}
                size="sm"
                className="bg-yellow-600 hover:bg-yellow-700"
              >
                {saving ? (
                  <RefreshCw className="w-4 h-4 mr-1 animate-spin" />
                ) : (
                  <Save className="w-4 h-4 mr-1" />
                )}
                Save Prizes
              </Button>
            </div>
          </div>

          {/* Prize Assignment Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Podium Positions */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-lg flex items-center gap-2">
                  <Medal className="w-5 h-5 text-yellow-600" />
                  Podium Positions
                </CardTitle>
                <CardDescription>1st, 2nd, and 3rd place winners</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* 1st Place */}
                <div>
                  <Label className="flex items-center gap-2 mb-2">
                    <span className="text-lg">🥇</span> 1st Place
                  </Label>
                  <Select
                    value={prizeAssignments.winnerId || 'none'}
                    onValueChange={(v) => setPrizeAssignments(prev => ({ ...prev, winnerId: v === 'none' ? null : v }))}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select winner..." />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">None</SelectItem>
                      {eligiblePlayers.all.map(p => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.name} ({p.totalPoints} pts)
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* 2nd Place */}
                <div>
                  <Label className="flex items-center gap-2 mb-2">
                    <span className="text-lg">🥈</span> 2nd Place
                  </Label>
                  <Select
                    value={prizeAssignments.runnerUpId || 'none'}
                    onValueChange={(v) => setPrizeAssignments(prev => ({ ...prev, runnerUpId: v === 'none' ? null : v }))}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select runner-up..." />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">None</SelectItem>
                      {eligiblePlayers.all.map(p => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.name} ({p.totalPoints} pts)
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* 3rd Place */}
                <div>
                  <Label className="flex items-center gap-2 mb-2">
                    <span className="text-lg">🥉</span> 3rd Place
                  </Label>
                  <Select
                    value={prizeAssignments.thirdId || 'none'}
                    onValueChange={(v) => setPrizeAssignments(prev => ({ ...prev, thirdId: v === 'none' ? null : v }))}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select 3rd place..." />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">None</SelectItem>
                      {eligiblePlayers.all.map(p => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.name} ({p.totalPoints} pts)
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </CardContent>
            </Card>

            {/* Special Prizes */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-lg flex items-center gap-2">
                  <Star className="w-5 h-5 text-purple-600" />
                  Special Prizes
                </CardTitle>
                <CardDescription>Additional competition prizes</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Best Guest */}
                <div>
                  <Label className="flex items-center gap-2 mb-2">
                    <span className="text-lg">⭐</span> Best Guest
                  </Label>
                  <Select
                    value={prizeAssignments.bestGuestId || 'none'}
                    onValueChange={(v) => setPrizeAssignments(prev => ({ ...prev, bestGuestId: v === 'none' ? null : v }))}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select best guest..." />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">None</SelectItem>
                      {eligiblePlayers.guests.map(p => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.name} ({p.totalPoints} pts)
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Longest Drive */}
                <div>
                  <Label className="flex items-center gap-2 mb-2">
                    <Car className="w-4 h-4 text-blue-600" /> Longest Drive
                  </Label>
                  <Select
                    value={prizeAssignments.longestDriveId || 'none'}
                    onValueChange={(v) => setPrizeAssignments(prev => ({ ...prev, longestDriveId: v === 'none' ? null : v }))}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select winner..." />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">None</SelectItem>
                      {eligiblePlayers.all.map(p => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Nearest Pin */}
                <div>
                  <Label className="flex items-center gap-2 mb-2">
                    <Target className="w-4 h-4 text-red-600" /> Nearest the Pin
                  </Label>
                  <Select
                    value={prizeAssignments.nearestPinId || 'none'}
                    onValueChange={(v) => setPrizeAssignments(prev => ({ ...prev, nearestPinId: v === 'none' ? null : v }))}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select winner..." />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">None</SelectItem>
                      {eligiblePlayers.all.map(p => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </div>
  )
}
