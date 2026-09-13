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
  RefreshCw,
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
  type CasualFormat,
  calculateMatchState,
  calculateStablefordStandings,
  calculateFourballMatchState,
  calculateFourballStandings,
  formatMatchStatus,
  formatFourballStatus,
  formatLabel,
  teamLabel,
  initialsLabels,
  strokeplayHoleScore,
  calculateStrokeplayStandings,
  isFourball as isFourballFormat,
  isMatchFormat,
  isStrokeplay,
  isPointsFormat,
} from '@/lib/casual-scoring'
import { CasualRoundResult } from '@/components/casual-round-result'
import { CasualHandicapWorkings } from '@/components/casual-handicap-workings'
import { PageHeader } from '@/components/page-header'

interface CasualRoundData {
  id: string
  format: CasualFormat
  allowance: number
  status: string
  courseName: string
  teeName: string
  par: number
  courseRating: number | null
  slopeRating: number | null
  holes: HoleSetup[]
  players: CasualPlayer[]
  resultSummary: string | null
  playedAt: string
  updatedAt?: string
}

type SaveState = 'idle' | 'saving' | 'saved' | 'error'

// ---------------------------------------------------------------------------
// Local draft - scores live only in memory until the PUT succeeds, so a
// crashed tab / dead signal on the course would lose them. Mirror the member
// scorecard: every local mutation is written to localStorage and replayed on
// the next load if it is newer than what the server has.
// ---------------------------------------------------------------------------
interface CasualDraft {
  roundId: string
  savedAt: number
  players: CasualPlayer[]
  /** [position, holeNumbers[]] pairs still awaiting a successful save */
  dirty: [number, number[]][]
}

const draftKey = (roundId: string) => `casual-round-draft:${roundId}`

function readDraft(roundId: string): CasualDraft | null {
  try {
    const raw = localStorage.getItem(draftKey(roundId))
    if (!raw) return null
    const parsed = JSON.parse(raw) as CasualDraft
    if (parsed?.roundId !== roundId || !Array.isArray(parsed.players) || !Array.isArray(parsed.dirty)) return null
    return parsed
  } catch {
    return null
  }
}

function writeDraft(draft: CasualDraft) {
  try {
    localStorage.setItem(draftKey(draft.roundId), JSON.stringify(draft))
  } catch {
    // Storage full / private mode - the in-memory state is still the truth
  }
}

function clearDraft(roundId: string) {
  try {
    localStorage.removeItem(draftKey(roundId))
  } catch {
    // ignore
  }
}

function countFilledScores(players: CasualPlayer[]): number {
  return players.reduce(
    (n, p) => n + p.grossScores.filter(s => s !== null && s !== undefined).length,
    0
  )
}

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
  // Holes carried by the PUT currently in flight (still unconfirmed, so they
  // stay in the local draft until the server says OK)
  const inFlightDirtyRef = useRef<Map<number, Set<number>>>(new Map())
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const inFlightRef = useRef<Promise<void> | null>(null)
  const playersRef = useRef<CasualPlayer[]>([])
  playersRef.current = players

  // Snapshot everything not yet confirmed by the server into localStorage;
  // clears the draft once nothing is outstanding
  const persistDraft = useCallback(() => {
    const merged = new Map<number, Set<number>>()
    for (const source of [dirtyRef.current, inFlightDirtyRef.current]) {
      source.forEach((holeSet, position) => {
        const set = merged.get(position) || new Set<number>()
        holeSet.forEach(h => set.add(h))
        merged.set(position, set)
      })
    }
    if (merged.size === 0) {
      clearDraft(roundId)
      return
    }
    writeDraft({
      roundId,
      savedAt: Date.now(),
      players: playersRef.current,
      dirty: Array.from(merged.entries()).map(([position, set]) => [position, Array.from(set)]),
    })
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
        inFlightDirtyRef.current = dirty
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
          // keepalive lets an in-flight save survive navigation/tab close
          const res = await fetch(`/api/casual-rounds/${roundId}/scores`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
            keepalive: true,
          })
          if (!res.ok) throw new Error()
          inFlightDirtyRef.current = new Map()
          setSaveState('saved')
          // Nothing outstanding -> the server is the truth again
          if (dirtyRef.current.size === 0) clearDraft(roundId)
        } catch {
          // Re-mark everything dirty so the next edit or retry resends it
          inFlightDirtyRef.current = new Map()
          for (const entry of payload.scores) {
            const set = dirtyRef.current.get(entry.position) || new Set<number>()
            entry.holes.forEach(h => set.add(h.hole))
            dirtyRef.current.set(entry.position, set)
          }
          persistDraft()
          setSaveState('error')
          break
        }
      }
    })().finally(() => {
      inFlightRef.current = null
    })

    inFlightRef.current = run
    return run
  }, [roundId, persistDraft])

  const scheduleSave = useCallback(() => {
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current)
    saveTimerRef.current = setTimeout(flushSave, 800)
  }, [flushSave])

  useEffect(() => {
    // Cancelled-effect guard: React StrictMode mounts twice in dev, firing two
    // fetches - without this, the slower response lands AFTER the user's first
    // taps and setPlayers(server data) silently wipes them
    let cancelled = false
    fetch(`/api/casual-rounds/${roundId}`)
      .then(res => (res.ok ? res.json() : Promise.reject()))
      .then(data => {
        if (cancelled) return
        const serverRound: CasualRoundData = data.round
        let roundPlayers: CasualPlayer[] = serverRound.players

        // Replay a local draft the server never received (tab died / no signal
        // before the PUT landed). Only holes the draft still had marked dirty
        // are taken, and only when the draft is newer than the server row or
        // the server is visibly missing scores the draft has.
        const draft = readDraft(roundId)
        if (draft) {
          const serverUpdated = serverRound.updatedAt ? Date.parse(serverRound.updatedAt) : 0
          const draftIsNewer = draft.savedAt > serverUpdated
          const serverHasFewer = countFilledScores(serverRound.players) < countFilledScores(draft.players)
          if (serverRound.status !== 'completed' && draft.dirty.length > 0 && (draftIsNewer || serverHasFewer)) {
            let merged = false
            roundPlayers = serverRound.players.map(p => ({ ...p, grossScores: [...p.grossScores] }))
            for (const [position, holeNumbers] of draft.dirty) {
              const draftPlayer = draft.players.find(dp => dp.position === position)
              const target = roundPlayers.find(rp => rp.position === position)
              if (!draftPlayer || !target) continue
              for (const holeNumber of holeNumbers) {
                const value = draftPlayer.grossScores[holeNumber - 1]
                if (value === undefined) continue
                target.grossScores[holeNumber - 1] = value
                const set = dirtyRef.current.get(position) || new Set<number>()
                set.add(holeNumber)
                dirtyRef.current.set(position, set)
                merged = true
              }
            }
            if (merged) {
              playersRef.current = roundPlayers
              persistDraft()
              scheduleSave()
            } else {
              clearDraft(roundId)
            }
          } else {
            clearDraft(roundId)
          }
        }

        setRound(serverRound)
        setPlayers(roundPlayers)
        // Resume at the first hole any player is missing
        const holes: HoleSetup[] = serverRound.holes
        const firstIncomplete = holes.findIndex((_, i) =>
          roundPlayers.some(p => p.grossScores[i] === null || p.grossScores[i] === undefined)
        )
        setCurrentHole(firstIncomplete === -1 ? holes.length - 1 : firstIncomplete)
        setLoading(false)
      })
      .catch(() => {
        if (cancelled) return
        setLoadError('Could not load this round')
        setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [roundId, persistDraft, scheduleSave])

  // Flush immediately when the page is being hidden (navigation, tab close,
  // phone screen lock on the course) so the debounce window can't lose the
  // last tap - the keepalive fetch survives the page teardown. Also retry the
  // moment the connection returns.
  useEffect(() => {
    const onPageHide = () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current)
      flushSave()
    }
    const onOnline = () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current)
      flushSave()
    }
    window.addEventListener('pagehide', onPageHide)
    document.addEventListener('visibilitychange', onPageHide)
    window.addEventListener('online', onOnline)
    return () => {
      window.removeEventListener('pagehide', onPageHide)
      document.removeEventListener('visibilitychange', onPageHide)
      window.removeEventListener('online', onOnline)
    }
  }, [flushSave])

  // While a save has failed, keep retrying every 15s (navigator.onLine is
  // unreliable on phones, so poll rather than trust the offline event)
  useEffect(() => {
    if (saveState !== 'error') return
    const interval = setInterval(() => {
      if (dirtyRef.current.size > 0) flushSave()
    }, 15_000)
    return () => clearInterval(interval)
  }, [saveState, flushSave])

  const setGross = useCallback((position: number, holeIndex: number, gross: number | null) => {
    const next = playersRef.current.map(p =>
      p.position === position
        ? { ...p, grossScores: p.grossScores.map((s, i) => (i === holeIndex ? gross : s)) }
        : p
    )
    // Update the ref synchronously so the draft (and a save firing before the
    // next render) sees this tap even when two arrive in the same tick
    playersRef.current = next
    setPlayers(next)
    const set = dirtyRef.current.get(position) || new Set<number>()
    set.add(holeIndex + 1)
    dirtyRef.current.set(position, set)
    persistDraft()
    setSaveState('idle')
    scheduleSave()
  }, [scheduleSave, persistDraft])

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
  // A solo round shows points AND gross/net whichever format it was started as,
  // so the second table is gated on player count, not format (mirrors
  // buildDerivedState in lib/casual-rounds.ts)
  const isSolo = players.length === 1
  const standings = useMemo(
    () =>
      // Individual standings also back the fourball-stableford transparency
      // (each player's own points shown beside the team totals)
      (isPointsFormat(round?.format ?? '') || isSolo) && players.length > 0
        ? calculateStablefordStandings(holes, players)
        : null,
    [round?.format, holes, players, isSolo]
  )
  const strokeplayStandings = useMemo(
    () =>
      (isStrokeplay(round?.format ?? '') || isSolo) && players.length > 0
        ? calculateStrokeplayStandings(holes, players)
        : null,
    [round?.format, holes, players, isSolo]
  )
  const fourballState = useMemo(
    () =>
      round?.format === 'fourball_matchplay' && players.length === 4
        ? calculateFourballMatchState(holes, players)
        : null,
    [round?.format, holes, players]
  )
  const teamStandings = useMemo(
    () =>
      round?.format === 'fourball_stableford' && players.length === 4
        ? calculateFourballStandings(holes, players)
        : null,
    [round?.format, holes, players]
  )
  // Space-saving labels ("David Burke" → "DB", "Player 2" → "P2") for the
  // bars, chips and shot map; the player cards keep the full names
  const playerLabels = useMemo(() => initialsLabels(players.map(p => p.name)), [players])
  const standingLabels = useMemo(
    () => (standings ? initialsLabels(standings.map(s => s.name)) : []),
    [standings]
  )
  // Medal chips are keyed by player position, so label by position order
  const medalLabels = playerLabels
  const soloMedal = isSolo ? strokeplayStandings?.[0] ?? null : null
  const soloPoints = isSolo ? standings?.[0] ?? null : null

  // Strokes a player receives on a given hole. Match formats allocate strokes
  // from the playing-handicap DIFFERENCE (lowest plays off scratch), so read
  // them from the computed match state; Stableford formats use each player's
  // own (allowance-applied) playing handicap.
  const strokesFor = useCallback((player: CasualPlayer, holeIndex: number): number => {
    if (matchState) {
      return player.position === 1
        ? matchState.holeResults[holeIndex].p1StrokesReceived
        : matchState.holeResults[holeIndex].p2StrokesReceived
    }
    if (fourballState) {
      return fourballState.holeResults[holeIndex].balls
        .find(b => b.position === player.position)?.strokesReceived ?? 0
    }
    return calculateStrokesReceived(
      player.playingHandicap,
      holes[holeIndex]?.strokeIndex ?? 0,
      holeCount
    )
  }, [matchState, fourballState, holes, holeCount])

  const allEntered =
    players.length > 0 &&
    players.every(p => p.grossScores.length === holeCount && p.grossScores.every(s => s !== null && s !== undefined))
  const canFinish = round && isMatchFormat(round.format)
    ? !!(matchState?.result || fourballState?.result)
    : allEntered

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
      clearDraft(roundId)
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
        <Button onClick={() => router.push('/casual-rounds')} variant="outline">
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
        strokeplayStandings={strokeplayStandings}
        fourballState={fourballState}
        teamStandings={teamStandings}
        onReopen={handleReopen}
        onBack={() => router.push('/casual-rounds')}
      />
    )
  }

  const hole = holes[currentHole]
  const isMatchplay = isMatchFormat(round.format) // purple theming + match status bar
  const isFourball = isFourballFormat(round.format)
  const isMedal = isStrokeplay(round.format)
  const team1Label = isFourball ? teamLabel(players, 1, 'initials') : ''
  const team2Label = isFourball ? teamLabel(players, 2, 'initials') : ''

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 via-white to-emerald-50 pb-64">

      {/* Header */}
      <PageHeader
        size="compact"
        maxWidth="max-w-3xl"
        gradient={isMatchplay ? 'from-purple-800 via-purple-700 to-indigo-800' : 'from-green-800 via-green-700 to-emerald-800'}
        backHref="/casual-rounds"
        backLabel="Casual"
        showMenu={false}
        title={round.courseName}
        subtitle={<>{round.teeName} · {formatLabel(round.format, round.allowance)}{isSolo ? ' · Solo' : ''}</>}
        actions={
          <div className="flex items-center gap-2 text-xs text-white/90 flex-shrink-0" data-testid="save-state">
            {saveState === 'saving' && <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Saving</>}
            {saveState === 'saved' && <><Check className="w-3.5 h-3.5" /> Saved</>}
            {saveState === 'error' && <><CloudOff className="w-3.5 h-3.5 text-amber-300" /> <span className="text-amber-300">Offline</span></>}
          </div>
        }
      />

      <div className="max-w-3xl mx-auto px-4 py-4 space-y-4">

        {/* Save failed - scores are held on this device; let the user retry */}
        {saveState === 'error' && (
          <div
            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2"
            role="status"
            data-testid="save-error-banner"
          >
            <div className="flex items-center gap-2 text-sm text-amber-900 min-w-0">
              <CloudOff className="w-4 h-4 flex-shrink-0 text-amber-600" />
              <span>Scores not saved yet. They&apos;re kept on this phone and will retry automatically.</span>
            </div>
            <Button
              size="sm"
              variant="outline"
              className="h-10 border-amber-400 bg-white text-amber-900 hover:bg-amber-100"
              onClick={() => {
                if (saveTimerRef.current) clearTimeout(saveTimerRef.current)
                flushSave()
              }}
              data-testid="retry-save"
            >
              <RefreshCw className="w-4 h-4 mr-1.5" />
              Retry now
            </Button>
          </div>
        )}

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
            <p className="text-base sm:text-sm text-gray-500">Par {hole.par} · SI {hole.strokeIndex}</p>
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

        {/* How the handicaps were worked out - the no-arguments panel */}
        <CasualHandicapWorkings round={{ ...round, players }} />

        {/* Shot allocation map - which holes each player receives shots on */}
        <div className="rounded-lg border border-gray-200 bg-white">
          <button
            type="button"
            className="w-full flex items-center justify-between px-3 h-11 text-sm font-medium text-gray-700"
            onClick={() => setShowShotsMap(s => !s)}
            data-testid="toggle-shots-map"
          >
            <span>Shot allocation{isMatchplay ? ' (difference - lowest plays off scratch)' : ''}</span>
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
                  {players.map((player, playerIndex) => (
                    <tr key={player.position} className="border-t border-gray-100">
                      <td className="pr-2 py-1.5 font-medium text-gray-700 whitespace-nowrap" title={player.name}>
                        {playerLabels[playerIndex]}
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

        {/* Player rows (fourball groups the four players into two team cards) */}
        <div className="space-y-3">
          {(isFourball
            ? ([1, 2] as const).map(team => ({
                team,
                pair: players.filter(p => p.team === team),
              }))
            : [{ team: null, pair: players }]
          ).map(group => {
            const fbHole = fourballState?.holeResults[currentHole] ?? null
            const bothEntered =
              group.team !== null &&
              group.pair.every(
                p => p.grossScores[currentHole] !== null && p.grossScores[currentHole] !== undefined
              )
            const teamStanding = group.team !== null
              ? teamStandings?.find(t => t.team === group.team) ?? null
              : null
            const teamNet = fbHole
              ? (group.team === 1 ? fbHole.team1Net : fbHole.team2Net)
              : null
            const teamWon = fbHole?.winner === `team${group.team}`
            const teamHalved = fbHole?.winner === 'half'

            const rows = group.pair.map(player => {
              // Counting ball: shown once the hole is decided (MP) / both entered (points)
              const counting = group.team !== null && (
                fbHole?.winner
                  ? fbHole.balls.find(b => b.position === player.position)?.counts ?? false
                  : teamStanding && bothEntered
                    ? teamStanding.countingPositions[currentHole]?.includes(player.position) ?? false
                    : false
              )
              return { player, counting }
            })

            const body = rows.map(({ player, counting }, rowIndex) => {
            const gross = player.grossScores[currentHole]
            const strokesReceived = strokesFor(player, currentHole)
            const points = calculateStablefordPoints(gross ?? null, hole.par, strokesReceived)
            const pointsDisplay = getPointsDisplay(gross === null || gross === undefined ? null : points)
            // Medal view of the same hole: a pickup counts as net double bogey
            const medalHole = strokeplayHoleScore(gross, hole.par, strokesReceived)
            const holeWinner = round.format === 'matchplay' && matchState ? matchState.holeResults[currentHole].winner : null
            const wonHole = holeWinner === (player.position === 1 ? 'p1' : 'p2')

            return (
              <div
                key={player.position}
                data-testid={`player-row-${player.position}`}
                className={`${rowIndex > 0 ? 'border-t border-gray-100 pt-2 mt-2' : ''} ${
                  counting ? 'rounded-lg ring-1 ring-inset px-2 -mx-2 py-1 ' +
                    (isMatchplay ? 'ring-purple-300 bg-purple-50/60' : 'ring-green-300 bg-green-50/60')
                  : ''
                }`}
              >
                  {/* Stacked on mobile (name row + stepper row) so long names,
                      shot chips and WON badges never fight the 44px steppers */}
                  <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="font-semibold text-gray-900 truncate max-w-[55vw] sm:max-w-none">{player.name}</p>
                        {strokesReceived !== 0 && (
                          <span
                            className={`text-sm sm:text-xs font-bold rounded-full px-2.5 py-1 sm:px-2 sm:py-0.5 whitespace-nowrap flex-shrink-0 border ${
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
                        {wonHole && (
                          <span className="text-sm sm:text-xs font-bold text-purple-700 bg-purple-100 border border-purple-200 rounded-full px-2.5 py-1 sm:px-2 sm:py-0.5 whitespace-nowrap">
                            WON
                          </span>
                        )}
                        {holeWinner === 'half' && player.position === 1 && (
                          <span className="text-sm sm:text-xs font-bold text-gray-600 bg-gray-100 border border-gray-200 rounded-full px-2.5 py-1 sm:px-2 sm:py-0.5 whitespace-nowrap">
                            HALVED
                          </span>
                        )}
                        {counting && (
                          <span
                            className={`text-sm sm:text-xs font-bold rounded-full px-2.5 py-1 sm:px-2 sm:py-0.5 whitespace-nowrap border ${
                              isMatchplay
                                ? 'text-purple-700 bg-purple-100 border-purple-200'
                                : 'text-green-700 bg-green-100 border-green-200'
                            }`}
                            data-testid={`counting-${player.position}`}
                          >
                            COUNTS
                          </span>
                        )}
                      </div>
                      <p className="text-sm sm:text-xs text-gray-500">PH {player.playingHandicap}</p>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-2 flex-shrink-0">
                    {/* Per-hole chip. Solo combines both numbers into one chip so
                        the row still fits beside the steppers on a phone. */}
                    {!isMatchplay && (
                      <span
                        className={`flex flex-col items-center justify-center rounded-xl px-3 py-1.5 sm:px-2 sm:py-1 min-w-[76px] sm:min-w-0 leading-none whitespace-nowrap ${
                          gross === null || gross === undefined
                            ? 'text-gray-400'
                            : medalHole.capped && (isMedal || isSolo)
                              ? 'text-amber-700 bg-amber-50 border border-amber-200'
                              : isMedal
                                ? 'text-gray-700 bg-gray-100'
                                : pointsDisplay.colorClass
                        }`}
                        data-testid={`hole-chip-${player.position}`}
                      >
                        {gross === null || gross === undefined ? (
                          <span className="text-xl sm:text-xs font-bold">—</span>
                        ) : isSolo ? (
                          // Points lead, medal net underneath - both readable at a glance
                          <>
                            <span className="text-xl sm:text-xs font-extrabold">
                              {points} pt{points === 1 ? '' : 's'}
                            </span>
                            <span className="text-xs sm:text-[10px] font-semibold opacity-80 mt-0.5">
                              net {medalHole.net}{medalHole.capped ? ' · CAP' : ''}
                            </span>
                          </>
                        ) : isMedal ? (
                          <>
                            <span className="text-xl sm:text-xs font-extrabold">net {medalHole.net}</span>
                            {medalHole.capped && (
                              <span className="text-xs sm:text-[10px] font-semibold opacity-80 mt-0.5">CAP</span>
                            )}
                          </>
                        ) : (
                          <span className="text-xl sm:text-xs font-extrabold">
                            {points} pt{points === 1 ? '' : 's'}
                          </span>
                        )}
                      </span>
                    )}

                    {/* Score stepper - spreads across the row on phones for
                        bigger thumb gaps; compact cluster on larger screens */}
                    <div className="flex flex-1 sm:flex-initial items-center justify-evenly sm:justify-end gap-1">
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
                        className={`w-14 h-12 sm:w-12 sm:h-11 rounded-lg border text-2xl sm:text-lg font-bold transition-colors ${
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
                        title={isMedal || isSolo
                          ? 'Picked up — scores net double bogey'
                          : 'Picked up (no score)'}
                        onClick={() => setGross(player.position, currentHole, gross === 0 ? null : 0)}
                        data-testid={`pickup-${player.position}`}
                      >
                        <Ban className="w-4 h-4" />
                      </Button>
                    </div>
                    </div>
                  </div>
              </div>
            )
            })

            return (
              <Card
                key={group.team ?? 'all'}
                className={group.team !== null
                  ? `border-l-4 ${group.team === 1 ? 'border-l-emerald-500' : 'border-l-sky-500'}`
                  : undefined}
              >
                <CardContent className="p-3">
                  {group.team !== null && (
                    <div className="flex items-center gap-2 mb-2 pb-2 border-b border-gray-100">
                      <span className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ${group.team === 1 ? 'bg-emerald-500' : 'bg-sky-500'}`} />
                      <span className="text-xs font-bold text-gray-500 uppercase whitespace-nowrap">Team {group.team}</span>
                      <span className="text-sm font-semibold text-gray-900 truncate">
                        {group.team === 1 ? team1Label : team2Label}
                      </span>
                      <span className="ml-auto" data-testid={`team-hole-badge-${group.team}`}>
                        {fbHole?.winner ? (
                          teamWon ? (
                            <span className="text-sm sm:text-xs font-bold text-purple-700 bg-purple-100 border border-purple-200 rounded-full px-2.5 py-1 sm:px-2 sm:py-0.5 whitespace-nowrap">
                              WON · net {teamNet}
                            </span>
                          ) : teamHalved ? (
                            <span className="text-sm sm:text-xs font-bold text-gray-600 bg-gray-100 border border-gray-200 rounded-full px-2.5 py-1 sm:px-2 sm:py-0.5 whitespace-nowrap">
                              HALVED · net {teamNet ?? '–'}
                            </span>
                          ) : (
                            <span className="text-sm sm:text-xs font-medium text-gray-500 whitespace-nowrap">
                              net {teamNet ?? '–'}
                            </span>
                          )
                        ) : teamStanding && bothEntered ? (
                          <span className="text-sm sm:text-xs font-bold text-green-700 whitespace-nowrap">
                            {teamStanding.holePoints[currentHole]} pt{teamStanding.holePoints[currentHole] === 1 ? '' : 's'} this hole
                          </span>
                        ) : null}
                      </span>
                    </div>
                  )}
                  {body}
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
      <div className="fixed left-0 right-0 bg-white border-t border-gray-200 shadow-[0_-2px_10px_rgba(0,0,0,0.06)] bottom-[calc(var(--bottom-nav-height)+env(safe-area-inset-bottom,0px))] pb-0 desk:pb-[env(safe-area-inset-bottom,0px)]">
        <div className="max-w-3xl mx-auto px-4 py-3 space-y-2">
          {(() => {
            // One scoreboard for both match formats: sides are players (singles)
            // or teams (fourball)
            const bar = matchState
              ? {
                  nameA: playerLabels[0] ?? 'P1',
                  nameB: playerLabels[1] ?? 'P2',
                  leader: matchState.leader === 'p1' ? 'a' : matchState.leader === 'p2' ? 'b' : null,
                  winner: matchState.winner === 'p1' ? 'a' : matchState.winner === 'p2' ? 'b' : matchState.winner,
                  lead: matchState.lead,
                  thru: matchState.thru,
                  dormie: matchState.dormie,
                  result: matchState.result,
                  verb: 'wins',
                }
              : fourballState
                ? {
                    nameA: team1Label,
                    nameB: team2Label,
                    leader: fourballState.leader === 'team1' ? 'a' : fourballState.leader === 'team2' ? 'b' : null,
                    winner: fourballState.winner === 'team1' ? 'a' : fourballState.winner === 'team2' ? 'b' : fourballState.winner,
                    lead: fourballState.lead,
                    thru: fourballState.thru,
                    dormie: fourballState.dormie,
                    result: fourballState.result,
                    verb: 'win',
                  }
                : null
            if (!bar) return null
            return (
            <div className="flex items-center gap-2" data-testid="match-status">
              {/* Side A */}
              <div className="flex-1 min-w-0 text-right">
                <p className={`text-base sm:text-sm font-bold truncate ${
                  bar.winner === 'a' || bar.leader === 'a'
                    ? 'text-purple-800'
                    : bar.winner || bar.leader
                      ? 'text-gray-400'
                      : 'text-gray-700'
                }`}>
                  {bar.nameA}
                </p>
              </div>

              {/* Centre: score / result */}
              <div className="text-center px-2 min-w-[120px]">
                {bar.result ? (
                  bar.winner === 'halved' ? (
                    <p className="text-base font-extrabold text-gray-700 whitespace-nowrap">Match halved</p>
                  ) : (
                    <div className="flex items-center justify-center gap-1.5 whitespace-nowrap">
                      <Trophy className="w-4 h-4 text-amber-500 flex-shrink-0" />
                      <p className="text-base font-extrabold text-purple-800 truncate">
                        {bar.winner === 'a' ? bar.nameA : bar.nameB} {bar.verb} {bar.result}
                      </p>
                    </div>
                  )
                ) : (
                  <>
                    <p className="text-lg font-extrabold text-purple-800 leading-tight whitespace-nowrap">
                      {bar.leader === 'a' && <span className="text-purple-300 mr-1">◀</span>}
                      {bar.lead > 0 ? `${bar.lead} UP` : bar.thru > 0 ? 'ALL SQUARE' : 'READY'}
                      {bar.leader === 'b' && <span className="text-purple-300 ml-1">▶</span>}
                    </p>
                    <p className="text-[11px] text-gray-500 whitespace-nowrap">
                      thru {bar.thru}
                      {bar.dormie && (
                        <span className="ml-1.5 inline-flex items-center px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200 font-bold text-xs sm:text-[10px] align-middle">
                          DORMIE
                        </span>
                      )}
                    </p>
                  </>
                )}
              </div>

              {/* Side B */}
              <div className="flex-1 min-w-0 text-left">
                <p className={`text-base sm:text-sm font-bold truncate ${
                  bar.winner === 'b' || bar.leader === 'b'
                    ? 'text-purple-800'
                    : bar.winner || bar.leader
                      ? 'text-gray-400'
                      : 'text-gray-700'
                }`}>
                  {bar.nameB}
                </p>
              </div>
            </div>
            )
          })()}
          {teamStandings ? (
            <div className="flex justify-center gap-2 flex-wrap" data-testid="team-totals">
              {teamStandings.map(t => (
                <span
                  key={t.team}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 sm:px-2.5 sm:py-1 rounded-full text-base sm:text-xs border whitespace-nowrap ${
                    t.rank === 1 && t.totalPoints > 0
                      ? 'bg-green-50 border-green-200 text-green-900'
                      : 'bg-gray-50 border-gray-200 text-gray-700'
                  }`}
                >
                  <span className={`w-2 h-2 rounded-full flex-shrink-0 ${t.team === 1 ? 'bg-emerald-500' : 'bg-sky-500'}`} />
                  {t.rank === 1 && t.totalPoints > 0 && <Trophy className="w-3 h-3 text-amber-500 flex-shrink-0" />}
                  <span className="text-xs sm:text-[11px] font-semibold">{teamLabel(players, t.team, 'initials')}</span>
                  <span className="text-lg sm:text-xs font-extrabold">{t.totalPoints} pts</span>
                </span>
              ))}
            </div>
          ) : isSolo && soloMedal && soloPoints ? (
            // Solo: both numbers side by side, the chosen format leading
            <div className="flex justify-center gap-2 flex-wrap" data-testid="solo-totals">
              {(isMedal
                ? [
                    `net ${soloMedal.netTotal} (${soloMedal.grossTotal})`,
                    `${soloPoints.totalPoints} pts`,
                  ]
                : [
                    `${soloPoints.totalPoints} pts`,
                    `net ${soloMedal.netTotal} (${soloMedal.grossTotal})`,
                  ]
              ).map((text, i) => (
                <span
                  key={text}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 sm:px-2.5 sm:py-1 rounded-full text-base sm:text-xs border whitespace-nowrap ${
                    i === 0
                      ? 'bg-green-50 border-green-200 text-green-900 font-extrabold'
                      : 'bg-gray-50 border-gray-200 text-gray-700'
                  }`}
                >
                  {text}
                </span>
              ))}
              {soloMedal.cappedCount > 0 && (
                <span className="inline-flex items-center px-3 py-1.5 sm:px-2.5 sm:py-1 rounded-full text-sm sm:text-xs border bg-amber-50 border-amber-200 text-amber-800 whitespace-nowrap">
                  {soloMedal.cappedCount} capped
                </span>
              )}
            </div>
          ) : strokeplayStandings && isMedal ? (
            <div className="flex justify-center gap-2 flex-wrap" data-testid="strokeplay-totals">
              {strokeplayStandings.map(s => (
                <span
                  key={s.position}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 sm:px-2.5 sm:py-1 rounded-full text-base sm:text-xs border whitespace-nowrap ${
                    s.rank === 1 && s.holesEntered > 0
                      ? 'bg-green-50 border-green-200 text-green-900'
                      : 'bg-gray-50 border-gray-200 text-gray-700'
                  }`}
                >
                  {s.rank === 1 && s.holesEntered > 0 && <Trophy className="w-3 h-3 text-amber-500 flex-shrink-0" />}
                  <span className="text-xs sm:text-[11px] font-semibold">{medalLabels[s.position - 1]}</span>
                  <span className="text-lg sm:text-xs font-extrabold">net {s.netTotal}</span>
                  <span className="text-xs sm:text-[11px] text-gray-500">({s.grossTotal})</span>
                </span>
              ))}
            </div>
          ) : standings && !isFourball ? (
            <div className="flex justify-center gap-2 flex-wrap" data-testid="stableford-totals">
              {standings.map((s, i) => (
                <span
                  key={s.position}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 sm:px-2.5 sm:py-1 rounded-full text-base sm:text-xs border whitespace-nowrap ${
                    s.rank === 1 && s.totalPoints > 0
                      ? 'bg-green-50 border-green-200 text-green-900'
                      : 'bg-gray-50 border-gray-200 text-gray-700'
                  }`}
                >
                  {s.rank === 1 && s.totalPoints > 0 && <Trophy className="w-3 h-3 text-amber-500 flex-shrink-0" />}
                  <span className="text-xs sm:text-[11px] font-semibold">{standingLabels[i]}</span>
                  <span className="text-lg sm:text-xs font-extrabold">{s.totalPoints} pts</span>
                </span>
              ))}
            </div>
          ) : null}
          <Button
            className={`w-full h-12 text-base font-semibold ${
              canFinish
                ? isMatchplay
                  ? 'bg-purple-600 hover:bg-purple-700'
                  : 'bg-green-600 hover:bg-green-700'
                : 'bg-gray-100 text-gray-500 border border-gray-200 disabled:opacity-100'
            }`}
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
              {matchState?.result
                ? `Result: ${formatMatchStatus(matchState, players[0]?.name || 'P1', players[1]?.name || 'P2')}. `
                : fourballState?.result
                  ? `Result: ${formatFourballStatus(fourballState, team1Label, team2Label)}. `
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
