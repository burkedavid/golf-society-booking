'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useSession } from 'next-auth/react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  ArrowLeft,
  ChevronRight,
  Swords,
  Target,
  Plus,
  X,
  Loader2,
  Flag,
  User,
  UsersRound,
} from 'lucide-react'
import { getHoleCount } from '@/lib/stableford'
import {
  calculateAllowedPlayingHandicap,
  FOURBALL_MATCHPLAY_ALLOWANCE,
  FOURBALL_STABLEFORD_ALLOWANCE,
  type CasualAllowance,
} from '@/lib/casual-scoring'

interface Tee {
  id: string
  name: string
  colour: string | null
  gender: string
  courseRating: number | null
  slopeRating: number | null
  par: number
  holes: unknown
}

interface Course {
  id: string
  name: string
  location: string | null
  tees: Tee[]
}

interface PlayerInput {
  name: string
  handicapIndex: string // keep as string for input editing
  team: 1 | 2 // used by fourball only
}

type Step = 'course' | 'tee' | 'format' | 'players'

export function CasualRoundWizard({ onCancel }: { onCancel: () => void }) {
  const router = useRouter()
  const { data: session } = useSession()
  const [step, setStep] = useState<Step>('course')
  const [courses, setCourses] = useState<Course[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [course, setCourse] = useState<Course | null>(null)
  const [tee, setTee] = useState<Tee | null>(null)
  const [format, setFormat] = useState<'stableford' | 'matchplay' | 'fourball'>('stableford')
  const [fourballMode, setFourballMode] = useState<'matchplay' | 'stableford'>('matchplay')
  const [allowance, setAllowance] = useState<CasualAllowance>(100)
  const [players, setPlayers] = useState<PlayerInput[]>([{ name: '', handicapIndex: '', team: 1 }])
  const [creating, setCreating] = useState(false)

  const isFourball = format === 'fourball'
  const apiFormat =
    format === 'fourball' ? (`fourball_${fourballMode}` as const) : format
  const effectiveAllowance =
    format === 'stableford' ? allowance
    : format === 'matchplay' ? 100
    : fourballMode === 'matchplay' ? FOURBALL_MATCHPLAY_ALLOWANCE
    : FOURBALL_STABLEFORD_ALLOWANCE

  useEffect(() => {
    fetch('/api/admin/courses')
      .then(res => (res.ok ? res.json() : Promise.reject()))
      .then(data => setCourses(data.courses || []))
      .catch(() => setError('Could not load the course library'))
      .finally(() => setLoading(false))
  }, [])

  // Prefill player 1 with a FRESH handicap from the DB. session.user.handicap
  // comes from the JWT which only refreshes every 5 minutes - if the user just
  // changed their handicap on the profile page, the session copy is stale.
  useEffect(() => {
    if (!session?.user) return
    let cancelled = false
    const prefill = (handicap: number | null | undefined) => {
      setPlayers(prev =>
        prev[0].name === ''
          ? [
              { ...prev[0], name: session.user.name, handicapIndex: String(handicap ?? '') },
              ...prev.slice(1),
            ]
          : prev
      )
    }
    fetch('/api/profile')
      .then(res => (res.ok ? res.json() : Promise.reject()))
      .then(data => {
        if (!cancelled) prefill(data.user?.handicap)
      })
      .catch(() => {
        if (!cancelled) prefill(session.user.handicap)
      })
    return () => {
      cancelled = true
    }
  }, [session])

  // Fourball plays exactly 4: pad the rows (default teams: you+P2 vs P3+P4)
  useEffect(() => {
    if (isFourball) {
      setPlayers(prev => {
        if (prev.length >= 4) return prev.map((p, i) => ({ ...p, team: p.team ?? (i < 2 ? 1 : 2) }))
        const padded = [...prev]
        while (padded.length < 4) {
          padded.push({ name: '', handicapIndex: '', team: padded.length < 2 ? 1 : 2 })
        }
        return padded
      })
    }
  }, [isFourball])

  const holeCount = tee ? getHoleCount(tee) : 18

  const playingHandicapFor = (handicapIndex: string): number | null => {
    const hi = parseFloat(handicapIndex)
    if (isNaN(hi) || !tee) return null
    return calculateAllowedPlayingHandicap(
      hi,
      tee.courseRating || tee.par,
      tee.slopeRating || 113,
      tee.par,
      holeCount,
      effectiveAllowance
    )
  }

  const maxPlayers = format === 'matchplay' ? 2 : 4
  const minPlayers = isFourball ? 4 : 2
  const visiblePlayers = players.slice(0, maxPlayers)
  const team1Count = visiblePlayers.filter(p => p.team === 1).length
  const teamsBalanced = !isFourball || (visiblePlayers.length === 4 && team1Count === 2)
  const playersValid =
    visiblePlayers.length >= minPlayers &&
    teamsBalanced &&
    visiblePlayers.every(p => {
      const hi = parseFloat(p.handicapIndex)
      return p.name.trim().length > 0 && !isNaN(hi) && hi >= -10 && hi <= 54
    })

  // Fourball MP strokes preview: lowest plays off scratch, others get the difference
  const strokesPreview = (() => {
    if (!isFourball || fourballMode !== 'matchplay' || !tee) return null
    const phs = visiblePlayers.map(p => ({
      name: p.name.trim() || '?',
      ph: playingHandicapFor(p.handicapIndex),
    }))
    if (phs.some(p => p.ph === null)) return null
    const lowest = Math.min(...phs.map(p => p.ph!))
    const low = phs.find(p => p.ph === lowest)!
    return {
      low,
      others: phs.filter(p => p !== low).map(p => ({ name: p.name, strokes: p.ph! - lowest })),
    }
  })()

  const handleCreate = async () => {
    if (!tee || !playersValid) return
    setCreating(true)
    setError(null)
    try {
      const res = await fetch('/api/casual-rounds', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          teeId: tee.id,
          format: apiFormat,
          allowance,
          players: visiblePlayers.map(p => ({
            name: p.name.trim(),
            handicapIndex: parseFloat(p.handicapIndex),
            ...(isFourball ? { team: p.team } : {}),
          })),
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        setError(data.error || 'Could not create the round')
        setCreating(false)
        return
      }
      router.push(`/admin/casual-rounds/${data.round.id}`)
    } catch {
      setError('Could not create the round')
      setCreating(false)
    }
  }

  const stepBack = () => {
    if (step === 'course') onCancel()
    else if (step === 'tee') setStep('course')
    else if (step === 'format') setStep('tee')
    else setStep('format')
  }

  const stepTitles: Record<Step, string> = {
    course: 'Pick a course',
    tee: 'Pick a tee',
    format: 'Pick a format',
    players: 'Who’s playing?',
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="icon" className="w-11 h-11" onClick={stepBack}>
          <ArrowLeft className="w-5 h-5" />
        </Button>
        <div>
          <h2 className="text-xl font-bold text-gray-900">{stepTitles[step]}</h2>
          <p className="text-sm text-gray-500">
            {course ? course.name : 'New casual round'}
            {tee ? ` · ${tee.name} tees` : ''}
            {step === 'players'
              ? ` · ${
                  format === 'matchplay' ? 'Matchplay'
                  : format === 'fourball' ? (fourballMode === 'matchplay' ? 'Fourball MP 90%' : 'Fourball 85%')
                  : `Stableford ${allowance}%`
                }`
              : ''}
          </p>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-800 text-sm rounded-lg px-4 py-3">
          {error}
        </div>
      )}

      {/* Step 1: Course */}
      {step === 'course' && (
        loading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="w-8 h-8 animate-spin text-green-600" />
          </div>
        ) : courses.length === 0 ? (
          <Card>
            <CardContent className="py-10 text-center text-gray-600">
              No courses in the library yet — add one under Admin → Courses first.
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {courses.map(c => (
              <Card
                key={c.id}
                className={`cursor-pointer hover:shadow-md transition-shadow ${c.tees.length === 0 ? 'opacity-50' : ''}`}
                onClick={() => {
                  if (c.tees.length === 0) return
                  setCourse(c)
                  setTee(null)
                  setStep('tee')
                }}
              >
                <CardContent className="p-4 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-green-100 flex items-center justify-center flex-shrink-0">
                    <Flag className="w-5 h-5 text-green-600" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-gray-900 truncate">{c.name}</p>
                    <p className="text-sm text-gray-500 truncate">
                      {c.location ? `${c.location} · ` : ''}
                      {c.tees.length === 0 ? 'No tees set up' : `${c.tees.length} tee${c.tees.length === 1 ? '' : 's'}`}
                    </p>
                  </div>
                  <ChevronRight className="w-5 h-5 text-gray-300 flex-shrink-0" />
                </CardContent>
              </Card>
            ))}
          </div>
        )
      )}

      {/* Step 2: Tee */}
      {step === 'tee' && course && (
        <div className="space-y-3">
          {course.tees.map(t => {
            const tHoleCount = getHoleCount(t)
            return (
              <Card
                key={t.id}
                className="cursor-pointer hover:shadow-md transition-shadow"
                onClick={() => {
                  setTee(t)
                  setStep('format')
                }}
              >
                <CardContent className="p-4 flex items-center gap-3">
                  <div
                    className="w-6 h-6 rounded-full border-2 border-gray-200 flex-shrink-0"
                    style={{ backgroundColor: t.colour || '#e5e7eb' }}
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-gray-900">{t.name}</span>
                      <span className="text-xs px-2 py-0.5 rounded-full bg-gray-100 text-gray-600 whitespace-nowrap">
                        {tHoleCount} holes · Par {t.par}
                      </span>
                    </div>
                    <p className="text-sm text-gray-500">
                      {t.courseRating != null && t.slopeRating != null
                        ? `CR ${t.courseRating} · Slope ${t.slopeRating}`
                        : 'Quick setup (handicap index used directly)'}
                    </p>
                  </div>
                  <ChevronRight className="w-5 h-5 text-gray-300 flex-shrink-0" />
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}

      {/* Step 3: Format */}
      {step === 'format' && (
        <div className="space-y-3">
          <Card
            className={`cursor-pointer transition-all ${format === 'stableford' ? 'ring-2 ring-green-500 shadow-md' : 'hover:shadow-md'}`}
            onClick={() => setFormat('stableford')}
          >
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-green-100 flex items-center justify-center flex-shrink-0">
                  <Target className="w-5 h-5 text-green-600" />
                </div>
                <div className="flex-1">
                  <p className="font-semibold text-gray-900">Stableford</p>
                  <p className="text-sm text-gray-500">2–4 players, points on every hole</p>
                </div>
              </div>
              {format === 'stableford' && (
                <div className="mt-3 pl-13 flex items-center gap-2" onClick={e => e.stopPropagation()}>
                  <span className="text-sm text-gray-600">Handicap allowance:</span>
                  {([100, 95] as CasualAllowance[]).map(a => (
                    <button
                      key={a}
                      type="button"
                      onClick={() => setAllowance(a)}
                      className={`px-3 h-11 rounded-lg text-sm font-medium border transition-colors ${
                        allowance === a
                          ? 'bg-green-600 text-white border-green-600'
                          : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
                      }`}
                    >
                      {a}%{a === 100 ? ' (casual)' : ' (WHS comp)'}
                    </button>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card
            className={`cursor-pointer transition-all ${format === 'matchplay' ? 'ring-2 ring-purple-500 shadow-md' : 'hover:shadow-md'}`}
            onClick={() => setFormat('matchplay')}
          >
            <CardContent className="p-4 flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-purple-100 flex items-center justify-center flex-shrink-0">
                <Swords className="w-5 h-5 text-purple-600" />
              </div>
              <div className="flex-1">
                <p className="font-semibold text-gray-900">Singles Matchplay</p>
                <p className="text-sm text-gray-500">
                  Head-to-head vs 1 opponent — full difference in strokes, hole-by-hole
                </p>
              </div>
            </CardContent>
          </Card>

          <Card
            className={`cursor-pointer transition-all ${isFourball ? 'ring-2 ring-purple-500 shadow-md' : 'hover:shadow-md'}`}
            onClick={() => setFormat('fourball')}
            data-testid="format-fourball"
          >
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-purple-100 flex items-center justify-center flex-shrink-0">
                  <UsersRound className="w-5 h-5 text-purple-600" />
                </div>
                <div className="flex-1">
                  <p className="font-semibold text-gray-900">Fourball (2v2)</p>
                  <p className="text-sm text-gray-500">
                    Two teams of 2 — everyone plays their own ball, the team&apos;s better ball counts
                  </p>
                </div>
              </div>
              {isFourball && (
                <div className="mt-3 space-y-2" onClick={e => e.stopPropagation()}>
                  {/* Both mode buttons share one row on phones (flex-1, no wrap) */}
                  <div className="flex gap-2">
                    {([
                      { mode: 'matchplay' as const, label: 'Match Play · 90%' },
                      { mode: 'stableford' as const, label: 'Better Ball · 85%' },
                    ]).map(({ mode, label }) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => setFourballMode(mode)}
                        data-testid={`fourball-mode-${mode}`}
                        className={`flex-1 h-11 rounded-lg text-sm font-medium border transition-colors whitespace-nowrap ${
                          fourballMode === mode
                            ? 'bg-purple-600 text-white border-purple-600'
                            : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <p className="text-xs text-gray-500">
                    {fourballMode === 'matchplay'
                      ? '90% handicaps, lowest plays off scratch — the team’s better net ball wins the hole (WHS)'
                      : '85% handicaps, no reduction — each player scores their own points, the team takes the better (WHS)'}
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          <Button
            onClick={() => setStep('players')}
            className="w-full h-12 bg-green-600 hover:bg-green-700 text-base font-semibold"
          >
            Continue
          </Button>
        </div>
      )}

      {/* Step 4: Players */}
      {step === 'players' && tee && (
        <div className="space-y-3">
          {visiblePlayers.map((player, index) => {
            const ph = playingHandicapFor(player.handicapIndex)
            return (
              <Card
                key={index}
                className={isFourball
                  ? `border-l-4 ${player.team === 1 ? 'border-l-emerald-500' : 'border-l-sky-500'}`
                  : undefined}
              >
                <CardContent className="p-4">
                  <div className="flex items-center gap-2 mb-2">
                    <User className="w-4 h-4 text-gray-400" />
                    <span className="text-sm font-medium text-gray-700">
                      {index === 0 ? 'You' : `Player ${index + 1}`}
                    </span>
                    {ph !== null && (
                      <span className="ml-auto text-xs px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 whitespace-nowrap">
                        Playing handicap {ph}
                      </span>
                    )}
                    {index > 1 && !isFourball && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="w-9 h-9 text-gray-400 hover:text-red-600"
                        onClick={() => setPlayers(prev => prev.filter((_, i) => i !== index))}
                      >
                        <X className="w-4 h-4" />
                      </Button>
                    )}
                  </div>
                  <div className="grid grid-cols-[1fr_110px] gap-2">
                    <div>
                      <Label htmlFor={`player-name-${index}`} className="text-xs text-gray-500">Name</Label>
                      <Input
                        id={`player-name-${index}`}
                        value={player.name}
                        disabled={index === 0}
                        placeholder="Opponent's name"
                        style={{ fontSize: '16px' }}
                        onChange={e =>
                          setPlayers(prev =>
                            prev.map((p, i) => (i === index ? { ...p, name: e.target.value } : p))
                          )
                        }
                      />
                    </div>
                    <div>
                      <Label htmlFor={`player-hi-${index}`} className="text-xs text-gray-500">Handicap index</Label>
                      <Input
                        id={`player-hi-${index}`}
                        type="number"
                        inputMode="decimal"
                        step="0.1"
                        min="-10"
                        max="54"
                        value={player.handicapIndex}
                        placeholder="e.g. 18.4"
                        style={{ fontSize: '16px' }}
                        onChange={e =>
                          setPlayers(prev =>
                            prev.map((p, i) => (i === index ? { ...p, handicapIndex: e.target.value } : p))
                          )
                        }
                      />
                    </div>
                  </div>

                  {/* Fourball: team assignment */}
                  {isFourball && (
                    <div className="flex gap-2 mt-2">
                      {([1, 2] as const).map(team => (
                        <button
                          key={team}
                          type="button"
                          data-testid={`team-toggle-${index}-${team}`}
                          onClick={() =>
                            setPlayers(prev =>
                              prev.map((p, i) => (i === index ? { ...p, team } : p))
                            )
                          }
                          className={`flex-1 h-11 rounded-lg text-sm font-medium border transition-colors ${
                            player.team === team
                              ? team === 1
                                ? 'bg-emerald-600 text-white border-emerald-600'
                                : 'bg-sky-600 text-white border-sky-600'
                              : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
                          }`}
                        >
                          Team {team}
                        </button>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            )
          })}

          {!isFourball && visiblePlayers.length < maxPlayers && (
            <Button
              variant="outline"
              className="w-full h-11 border-dashed"
              onClick={() => setPlayers(prev => [...prev, { name: '', handicapIndex: '', team: 2 }])}
            >
              <Plus className="w-4 h-4 mr-1" />
              Add {visiblePlayers.length === 1 ? 'an opponent' : 'another player'}
            </Button>
          )}
          {visiblePlayers.length === 1 && (
            <p className="text-sm text-gray-500 text-center">Add at least one opponent to start</p>
          )}

          {isFourball && !teamsBalanced && visiblePlayers.length === 4 && (
            <p className="text-sm font-medium text-red-600 text-center" data-testid="teams-unbalanced">
              Teams must be 2 v 2 (currently {team1Count} v {4 - team1Count})
            </p>
          )}

          {/* Fourball MP: shots preview so everyone agrees before teeing off */}
          {strokesPreview && (
            <div className="bg-purple-50 border border-purple-200 rounded-lg px-4 py-3 text-sm text-purple-900" data-testid="strokes-preview">
              <span className="font-semibold">{strokesPreview.low.name}</span> (PH {strokesPreview.low.ph}) plays off scratch
              {' → '}
              {strokesPreview.others.map((o, i) => (
                <span key={i}>
                  {i > 0 && ', '}
                  <span className="font-semibold">{o.name}</span> +{o.strokes}
                </span>
              ))}
            </div>
          )}

          <Button
            onClick={handleCreate}
            disabled={!playersValid || creating}
            className="w-full h-12 bg-green-600 hover:bg-green-700 text-base font-semibold"
          >
            {creating ? (
              <>
                <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                Starting…
              </>
            ) : (
              'Start Round'
            )}
          </Button>
        </div>
      )}
    </div>
  )
}
