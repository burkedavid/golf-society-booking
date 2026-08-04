'use client'

import { useState, useEffect, useRef, useCallback, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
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
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Minus,
  Plus,
  Ban,
  Loader2,
  CloudOff,
  Check,
  Flag,
  Trophy,
} from 'lucide-react'
import {
  type HoleSetup,
  calculateStrokesReceived,
  calculateStablefordPoints,
  getPointsDisplay,
} from '@/lib/stableford'
import {
  type CasualPlayer,
  calculateMatchState,
  calculateStablefordStandings,
  formatMatchStatus,
} from '@/lib/casual-scoring'
import { CasualRoundResult } from '@/components/casual-round-result'

interface CasualRoundData {
  id: string
  format: 'stableford' | 'matchplay'
  allowance: number
  status: string
  courseName: string
  teeName: string
  par: number
  holes: HoleSetup[]
  players: CasualPlayer[]
  resultSummary: string | null
  playedAt: string
}

type SaveState = 'idle' | 'saving' | 'saved' | 'error'

export function CasualRoundScoringClient({ roundId }: { roundId: string }) {
  const router = useRouter()
  const [round, setRound] = useState<CasualRoundData | null>(null)
  const [players, setPlayers] = useState<CasualPlayer[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [currentHole, setCurrentHole] = useState(0) // 0-based index
  const [saveState, setSaveState] = useState<SaveState>('idle')
  const [finishing, setFinishing] = useState(false)
  const [finishError, setFinishError] = useState<string | null>(null)
  const [showFinishConfirm, setShowFinishConfirm] = useState(false)
  const [showShotsMap, setShowShotsMap] = useState(false)

  // Dirty tracking for the autosave: position -> set of hole numbers
  const dirtyRef = useRef<Map<number, Set<number>>>(new Map())
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const inFlightRef = useRef<Promise<void> | null>(null)
  const playersRef = useRef<CasualPlayer[]>([])
  playersRef.current = players

  useEffect(() => {
    fetch(`/api/casual-rounds/${roundId}`)
      .then(res => (res.ok ? res.json() : Promise.reject()))
      .then(data => {
        setRound(data.round)
        setPlayers(data.round.players)
        // Resume at the first hole any player is missing
        const holes: HoleSetup[] = data.round.holes
        const roundPlayers: CasualPlayer[] = data.round.players
        const firstIncomplete = holes.findIndex((_, i) =>
          roundPlayers.some(p => p.grossScores[i] === null || p.grossScores[i] === undefined)
        )
        setCurrentHole(firstIncomplete === -1 ? holes.length - 1 : firstIncomplete)
      })
      .catch(() => setLoadError('Could not load this round'))
      .finally(() => setLoading(false))
  }, [roundId])

  // Saves run strictly one at a time: overlapping PUTs could otherwise arrive
  // out of order and each carries only its own dirty holes. The single runner
  // loops until nothing is dirty, so edits made mid-save are picked up too.
  const flushSave = useCallback((): Promise<void> => {
    if (inFlightRef.current) return inFlightRef.current

    const run = (async () => {
      while (dirtyRef.current.size > 0) {
        const dirty = dirtyRef.current
        dirtyRef.current = new Map()
        const payload = {
          scores: Array.from(dirty.entries()).map(([position, holeSet]) => ({
            position,
            holes: Array.from(holeSet).map(hole => ({
              hole,
              gross: playersRef.current.find(p => p.position === position)?.grossScores[hole - 1] ?? null,
            })),
          })),
        }
        setSaveState('saving')
        try {
          const res = await fetch(`/api/casual-rounds/${roundId}/scores`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          })
          if (!res.ok) throw new Error()
          setSaveState('saved')
        } catch {
          // Re-mark everything dirty so the next edit or retry resends it
          for (const entry of payload.scores) {
            const set = dirtyRef.current.get(entry.position) || new Set<number>()
            entry.holes.forEach(h => set.add(h.hole))
            dirtyRef.current.set(entry.position, set)
          }
          setSaveState('error')
          break
        }
      }
    })().finally(() => {
      inFlightRef.current = null
    })

    inFlightRef.current = run
    return run
  }, [roundId])

  const scheduleSave = useCallback(() => {
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current)
    saveTimerRef.current = setTimeout(flushSave, 800)
  }, [flushSave])

  const setGross = useCallback((position: number, holeIndex: number, gross: number | null) => {
    setPlayers(prev =>
      prev.map(p =>
        p.position === position
          ? { ...p, grossScores: p.grossScores.map((s, i) => (i === holeIndex ? gross : s)) }
          : p
      )
    )
    const set = dirtyRef.current.get(position) || new Set<number>()
    set.add(holeIndex + 1)
    dirtyRef.current.set(position, set)
    setSaveState('idle')
    scheduleSave()
  }, [scheduleSave])

  // Derived state recomputed client-side with the same lib the server uses
  const holes = round?.holes ?? []
  const holeCount = holes.length
  const matchState = useMemo(
    () =>
      round?.format === 'matchplay' && players.length === 2
        ? calculateMatchState(holes, players[0], players[1])
        : null,
    [round?.format, holes, players]
  )
  const standings = useMemo(
    () =>
      round?.format === 'stableford' && players.length > 0
        ? calculateStablefordStandings(holes, players)
        : null,
    [round?.format, holes, players]
  )

  // Strokes a player receives on a given hole. Matchplay strokes come from the
  // playing-handicap DIFFERENCE (lower plays off scratch), so read them from the
  // computed match state; Stableford uses each player's full playing handicap.
  const strokesFor = useCallback((player: CasualPlayer, holeIndex: number): number => {
    if (matchState) {
      return player.position === 1
        ? matchState.holeResults[holeIndex].p1StrokesReceived
        : matchState.holeResults[holeIndex].p2StrokesReceived
    }
    return calculateStrokesReceived(
      player.playingHandicap,
      holes[holeIndex]?.strokeIndex ?? 0,
      holeCount
    )
  }, [matchState, holes, holeCount])

  const allEntered =
    players.length > 0 &&
    players.every(p => p.grossScores.length === holeCount && p.grossScores.every(s => s !== null && s !== undefined))
  const canFinish =
    round?.format === 'matchplay' ? !!matchState?.result : allEntered

  const handleFinish = async () => {
    setFinishing(true)
    setFinishError(null)
    try {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current)
      await flushSave()
      if (dirtyRef.current.size > 0) {
        setFinishError('Some scores have not saved yet - check your connection and try again')
        return
      }
      const res = await fetch(`/api/casual-rounds/${roundId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'complete' }),
      })
      const data = await res.json()
      if (!res.ok) {
        setFinishError(data.error || 'Could not complete the round')
        return
      }
      setRound(prev => (prev ? { ...prev, status: 'completed', resultSummary: data.round.resultSummary } : prev))
    } finally {
      setFinishing(false)
      setShowFinishConfirm(false)
    }
  }

  const handleReopen = async () => {
    const res = await fetch(`/api/casual-rounds/${roundId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'reopen' }),
    })
    if (res.ok) {
      setRound(prev => (prev ? { ...prev, status: 'in_progress', resultSummary: null } : prev))
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-green-50 via-white to-emerald-50 flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-green-600" />
      </div>
    )
  }

  if (loadError || !round) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-green-50 via-white to-emerald-50 flex flex-col items-center justify-center gap-4 px-4">
        <p className="text-gray-700">{loadError || 'Round not found'}</p>
        <Button onClick={() => router.push('/admin/casual-rounds')} variant="outline">
          Back to Casual Rounds
        </Button>
      </div>
    )
  }

  // Completed: show the result view
  if (round.status === 'completed') {
    return (
      <CasualRoundResult
        round={{ ...round, players }}
        matchState={matchState}
        standings={standings}
        onReopen={handleReopen}
        onBack={() => router.push('/admin/casual-rounds')}
      />
    )
  }

  const hole = holes[currentHole]
  const isMatchplay = round.format === 'matchplay'

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 via-white to-emerald-50 pb-64 sm:pb-40">

      {/* Header */}
      <div className={`bg-gradient-to-r shadow-xl ${isMatchplay ? 'from-purple-800 via-purple-700 to-indigo-800' : 'from-green-800 via-green-700 to-emerald-800'}`}>
        <div className="max-w-3xl mx-auto px-4">
          <div className="flex justify-between items-center py-3">
            <div className="flex items-center gap-2 min-w-0">
              <Button
                variant="ghost"
                size="icon"
                className={`text-white w-9 h-9 flex-shrink-0 ${isMatchplay ? 'hover:bg-purple-700' : 'hover:bg-green-700'}`}
                onClick={() => router.push('/admin/casual-rounds')}
              >
                <ArrowLeft className="w-5 h-5" />
              </Button>
              <div className="min-w-0">
                <h1 className="text-base sm:text-lg font-bold text-white truncate">{round.courseName}</h1>
                <p className="text-xs text-white/80 truncate">
                  {round.teeName} · {isMatchplay ? 'Matchplay' : `Stableford ${round.allowance}%`}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 text-xs text-white/90 flex-shrink-0" data-testid="save-state">
              {saveState === 'saving' && <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Saving</>}
              {saveState === 'saved' && <><Check className="w-3.5 h-3.5" /> Saved</>}
              {saveState === 'error' && <><CloudOff className="w-3.5 h-3.5 text-amber-300" /> <span className="text-amber-300">Offline</span></>}
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-3xl mx-auto px-4 py-4 space-y-4">

        {/* Hole navigation */}
        <div className="flex items-center justify-between gap-2">
          <Button
            variant="outline"
            size="icon"
            className="w-11 h-11 flex-shrink-0"
            disabled={currentHole === 0}
            onClick={() => setCurrentHole(h => h - 1)}
            data-testid="prev-hole"
          >
            <ChevronLeft className="w-5 h-5" />
          </Button>
          <div className="text-center">
            <p className="text-2xl font-bold text-gray-900" data-testid="hole-title">Hole {hole.hole}</p>
            <p className="text-sm text-gray-500">Par {hole.par} · SI {hole.strokeIndex}</p>
          </div>
          <Button
            variant="outline"
            size="icon"
            className="w-11 h-11 flex-shrink-0"
            disabled={currentHole === holeCount - 1}
            onClick={() => setCurrentHole(h => h + 1)}
            data-testid="next-hole"
          >
            <ChevronRight className="w-5 h-5" />
          </Button>
        </div>

        {/* Hole strip */}
        <div className="flex justify-center gap-1 flex-wrap">
          {holes.map((h, i) => {
            const entered = players.every(p => p.grossScores[i] !== null && p.grossScores[i] !== undefined)
            return (
              <button
                key={h.hole}
                onClick={() => setCurrentHole(i)}
                className={`w-7 h-7 rounded-full text-[11px] font-semibold transition-colors ${
                  i === currentHole
                    ? isMatchplay ? 'bg-purple-600 text-white' : 'bg-green-600 text-white'
                    : entered
                      ? 'bg-gray-800 text-white'
                      : 'bg-gray-200 text-gray-500'
                }`}
              >
                {h.hole}
              </button>
            )
          })}
        </div>

        {/* Shot allocation map - which holes each player receives shots on */}
        <div className="rounded-lg border border-gray-200 bg-white">
          <button
            type="button"
            className="w-full flex items-center justify-between px-3 h-11 text-sm font-medium text-gray-700"
            onClick={() => setShowShotsMap(s => !s)}
            data-testid="toggle-shots-map"
          >
            <span>Shot allocation{isMatchplay ? ' (difference - lower plays off scratch)' : ''}</span>
            <ChevronDown className={`w-4 h-4 text-gray-400 transition-transform ${showShotsMap ? 'rotate-180' : ''}`} />
          </button>
          {showShotsMap && (
            <div className="px-3 pb-3 overflow-x-auto" data-testid="shots-map">
              <table className="w-full border-collapse text-[11px]">
                <thead>
                  <tr className="text-gray-400">
                    <th className="text-left pr-2 py-1 font-normal">Hole</th>
                    {holes.map(h => (
                      <th key={h.hole} className={`text-center font-medium min-w-[18px] ${h.hole - 1 === currentHole ? 'text-gray-900' : ''}`}>
                        {h.hole}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {players.map(player => (
                    <tr key={player.position} className="border-t border-gray-100">
                      <td className="pr-2 py-1.5 font-medium text-gray-700 whitespace-nowrap max-w-[80px] truncate">
                        {player.name.split(' ')[0]}
                      </td>
                      {holes.map((h, i) => {
                        const shots = strokesFor(player, i)
                        return (
                          <td key={h.hole} className="text-center py-1">
                            {shots !== 0 && (
                              <span className={`inline-block w-[18px] h-[18px] leading-[18px] rounded font-bold ${
                                shots > 0
                                  ? shots >= 2 ? 'bg-blue-600 text-white' : 'bg-blue-100 text-blue-700'
                                  : 'bg-red-100 text-red-700'
                              }`}>
                                {shots}
                              </span>
                            )}
                          </td>
                        )
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="text-[11px] text-gray-400 mt-1">
                Numbers show extra shots received on that hole{isMatchplay ? '' : ' (negative = shots given back on a plus handicap)'}.
              </p>
            </div>
          )}
        </div>

        {/* Player rows */}
        <div className="space-y-3">
          {players.map(player => {
            const gross = player.grossScores[currentHole]
            const strokesReceived = strokesFor(player, currentHole)
            const points = calculateStablefordPoints(gross ?? null, hole.par, strokesReceived)
            const pointsDisplay = getPointsDisplay(gross === null || gross === undefined ? null : points)
            const holeWinner = isMatchplay && matchState ? matchState.holeResults[currentHole].winner : null
            const wonHole = holeWinner === (player.position === 1 ? 'p1' : 'p2')

            return (
              <Card key={player.position} data-testid={`player-row-${player.position}`}>
                <CardContent className="p-3">
                  {/* Stacked on mobile (name row + stepper row) so long names,
                      shot chips and WON badges never fight the 44px steppers */}
                  <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="font-semibold text-gray-900 truncate max-w-[55vw] sm:max-w-none">{player.name}</p>
                        {strokesReceived !== 0 && (
                          <span
                            className={`text-[10px] font-bold rounded-full px-1.5 py-0.5 whitespace-nowrap flex-shrink-0 border ${
                              strokesReceived > 0
                                ? 'text-blue-700 bg-blue-50 border-blue-200'
                                : 'text-red-700 bg-red-50 border-red-200'
                            }`}
                            data-testid={`shots-chip-${player.position}`}
                          >
                            {strokesReceived > 0
                              ? `+${strokesReceived} shot${strokesReceived === 1 ? '' : 's'}`
                              : `gives ${Math.abs(strokesReceived)}`}
                          </span>
                        )}
                        {isMatchplay && wonHole && (
                          <span className="text-[10px] font-bold text-purple-700 bg-purple-100 border border-purple-200 rounded-full px-1.5 py-0.5 whitespace-nowrap">
                            WON
                          </span>
                        )}
                        {holeWinner === 'half' && player.position === 1 && (
                          <span className="text-[10px] font-bold text-gray-600 bg-gray-100 border border-gray-200 rounded-full px-1.5 py-0.5 whitespace-nowrap">
                            HALVED
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-gray-500">PH {player.playingHandicap}</p>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-2 flex-shrink-0">
                    {/* Stableford points chip */}
                    {!isMatchplay && (
                      <span className={`text-xs font-bold rounded-full px-2 py-1 whitespace-nowrap ${gross === null || gross === undefined ? 'text-gray-400' : pointsDisplay.colorClass}`}>
                        {gross === null || gross === undefined ? '—' : `${points} pt${points === 1 ? '' : 's'}`}
                      </span>
                    )}

                    {/* Score stepper */}
                    <div className="flex items-center gap-1 flex-shrink-0">
                      <Button
                        variant="outline"
                        size="icon"
                        className="w-11 h-11"
                        disabled={gross === null || gross === undefined || gross <= 1}
                        onClick={() => setGross(player.position, currentHole, (gross ?? hole.par) - 1)}
                        data-testid={`minus-${player.position}`}
                      >
                        <Minus className="w-4 h-4" />
                      </Button>
                      <button
                        className={`w-12 h-11 rounded-lg border text-lg font-bold transition-colors ${
                          gross === 0
                            ? 'bg-red-50 border-red-200 text-red-600'
                            : gross === null || gross === undefined
                              ? 'bg-gray-50 border-dashed border-gray-300 text-gray-400'
                              : 'bg-white border-gray-300 text-gray-900'
                        }`}
                        onClick={() => {
                          if (gross === null || gross === undefined) setGross(player.position, currentHole, hole.par)
                        }}
                        data-testid={`gross-${player.position}`}
                      >
                        {gross === 0 ? '–' : gross ?? '·'}
                      </button>
                      <Button
                        variant="outline"
                        size="icon"
                        className="w-11 h-11"
                        disabled={(gross ?? 0) >= 20}
                        onClick={() => setGross(player.position, currentHole, gross === null || gross === undefined ? hole.par : gross + 1)}
                        data-testid={`plus-${player.position}`}
                      >
                        <Plus className="w-4 h-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className={`w-11 h-11 ${gross === 0 ? 'text-red-600 bg-red-50' : 'text-gray-400'}`}
                        title="Picked up (no score)"
                        onClick={() => setGross(player.position, currentHole, gross === 0 ? null : 0)}
                        data-testid={`pickup-${player.position}`}
                      >
                        <Ban className="w-4 h-4" />
                      </Button>
                    </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>

        {finishError && (
          <div className="bg-red-50 border border-red-200 text-red-800 text-sm rounded-lg px-4 py-3">
            {finishError}
          </div>
        )}
      </div>

      {/* Sticky status + finish bar. On mobile the admin bottom nav (h-16 +
          safe area, sm:hidden, z-100) owns the screen bottom - sit above it
          or the Finish button is buried underneath and unreachable. */}
      <div className="fixed left-0 right-0 bg-white border-t border-gray-200 shadow-[0_-2px_10px_rgba(0,0,0,0.06)] bottom-[calc(4rem+env(safe-area-inset-bottom,0px))] sm:bottom-0 sm:pb-[env(safe-area-inset-bottom,0px)]">
        <div className="max-w-3xl mx-auto px-4 py-3 space-y-2">
          {isMatchplay && matchState ? (
            <div className="flex items-center gap-2" data-testid="match-status">
              {/* Player 1 */}
              <div className="flex-1 min-w-0 text-right">
                <p className={`text-sm font-bold truncate ${
                  matchState.winner === 'p1' || matchState.leader === 'p1'
                    ? 'text-purple-800'
                    : matchState.winner || matchState.leader
                      ? 'text-gray-400'
                      : 'text-gray-700'
                }`}>
                  {players[0]?.name.split(' ')[0]}
                </p>
              </div>

              {/* Centre: score / result */}
              <div className="text-center px-2 min-w-[120px]">
                {matchState.result ? (
                  matchState.winner === 'halved' ? (
                    <p className="text-base font-extrabold text-gray-700 whitespace-nowrap">Match halved</p>
                  ) : (
                    <div className="flex items-center justify-center gap-1.5 whitespace-nowrap">
                      <Trophy className="w-4 h-4 text-amber-500 flex-shrink-0" />
                      <p className="text-base font-extrabold text-purple-800 truncate">
                        {(matchState.winner === 'p1' ? players[0] : players[1])?.name.split(' ')[0]} wins {matchState.result}
                      </p>
                    </div>
                  )
                ) : (
                  <>
                    <p className="text-lg font-extrabold text-purple-800 leading-tight whitespace-nowrap">
                      {matchState.leader === 'p1' && <span className="text-purple-300 mr-1">◀</span>}
                      {matchState.lead > 0 ? `${matchState.lead} UP` : matchState.thru > 0 ? 'ALL SQUARE' : 'READY'}
                      {matchState.leader === 'p2' && <span className="text-purple-300 ml-1">▶</span>}
                    </p>
                    <p className="text-[11px] text-gray-500 whitespace-nowrap">
                      thru {matchState.thru}
                      {matchState.dormie && (
                        <span className="ml-1.5 inline-flex items-center px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200 font-bold text-[10px] align-middle">
                          DORMIE
                        </span>
                      )}
                    </p>
                  </>
                )}
              </div>

              {/* Player 2 */}
              <div className="flex-1 min-w-0 text-left">
                <p className={`text-sm font-bold truncate ${
                  matchState.winner === 'p2' || matchState.leader === 'p2'
                    ? 'text-purple-800'
                    : matchState.winner || matchState.leader
                      ? 'text-gray-400'
                      : 'text-gray-700'
                }`}>
                  {players[1]?.name.split(' ')[0]}
                </p>
              </div>
            </div>
          ) : standings ? (
            <div className="flex justify-center gap-2 flex-wrap" data-testid="stableford-totals">
              {standings.map(s => (
                <span
                  key={s.position}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs border whitespace-nowrap ${
                    s.rank === 1 && s.totalPoints > 0
                      ? 'bg-green-50 border-green-200 text-green-900'
                      : 'bg-gray-50 border-gray-200 text-gray-700'
                  }`}
                >
                  {s.rank === 1 && s.totalPoints > 0 && <Trophy className="w-3 h-3 text-amber-500 flex-shrink-0" />}
                  <span className="font-semibold">{s.name.split(' ')[0]}</span>
                  <span className="font-extrabold">{s.totalPoints} pts</span>
                </span>
              ))}
            </div>
          ) : null}
          <Button
            className={`w-full h-12 text-base font-semibold ${isMatchplay ? 'bg-purple-600 hover:bg-purple-700' : 'bg-green-600 hover:bg-green-700'}`}
            disabled={!canFinish || finishing}
            onClick={() => setShowFinishConfirm(true)}
            data-testid="finish-round"
          >
            <Flag className="w-5 h-5 mr-2" />
            {canFinish
              ? 'Finish Round'
              : isMatchplay
                ? 'Finish Round (match undecided)'
                : `Finish Round (${players.reduce((n, p) => n + p.grossScores.filter(s => s !== null && s !== undefined).length, 0)}/${holeCount * players.length} scores)`}
          </Button>
        </div>
      </div>

      <AlertDialog open={showFinishConfirm} onOpenChange={setShowFinishConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Finish this round?</AlertDialogTitle>
            <AlertDialogDescription>
              {isMatchplay && matchState?.result
                ? `Result: ${formatMatchStatus(matchState, players[0]?.name || 'P1', players[1]?.name || 'P2')}. `
                : ''}
              The result will be saved and scores locked. You can reopen it later if needed.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep scoring</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleFinish}
              disabled={finishing}
              className={isMatchplay ? 'bg-purple-600 hover:bg-purple-700' : 'bg-green-600 hover:bg-green-700'}
              data-testid="confirm-finish"
            >
              {finishing ? 'Finishing…' : 'Finish Round'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
