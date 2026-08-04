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
} from 'lucide-react'
import { getHoleCount } from '@/lib/stableford'
import { calculateAllowedPlayingHandicap, type CasualAllowance } from '@/lib/casual-scoring'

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
  const [format, setFormat] = useState<'stableford' | 'matchplay'>('stableford')
  const [allowance, setAllowance] = useState<CasualAllowance>(100)
  const [players, setPlayers] = useState<PlayerInput[]>([{ name: '', handicapIndex: '' }])
  const [creating, setCreating] = useState(false)

  useEffect(() => {
    fetch('/api/admin/courses')
      .then(res => (res.ok ? res.json() : Promise.reject()))
      .then(data => setCourses(data.courses || []))
      .catch(() => setError('Could not load the course library'))
      .finally(() => setLoading(false))
  }, [])

  // Prefill player 1 from the session once available
  useEffect(() => {
    if (session?.user && players[0].name === '') {
      setPlayers(prev => [
        { name: session.user.name, handicapIndex: String(session.user.handicap ?? '') },
        ...prev.slice(1),
      ])
    }
  }, [session, players])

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
      format === 'stableford' ? allowance : 100
    )
  }

  const maxPlayers = format === 'matchplay' ? 2 : 4
  const visiblePlayers = players.slice(0, maxPlayers)
  const playersValid =
    visiblePlayers.length >= 2 &&
    visiblePlayers.every(p => {
      const hi = parseFloat(p.handicapIndex)
      return p.name.trim().length > 0 && !isNaN(hi) && hi >= -10 && hi <= 54
    })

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
          format,
          allowance,
          players: visiblePlayers.map(p => ({
            name: p.name.trim(),
            handicapIndex: parseFloat(p.handicapIndex),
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
            {step === 'players' ? ` · ${format === 'matchplay' ? 'Matchplay' : `Stableford ${allowance}%`}` : ''}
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
              <Card key={index}>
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
                    {index > 1 && (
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
                </CardContent>
              </Card>
            )
          })}

          {visiblePlayers.length < maxPlayers && (
            <Button
              variant="outline"
              className="w-full h-11 border-dashed"
              onClick={() => setPlayers(prev => [...prev, { name: '', handicapIndex: '' }])}
            >
              <Plus className="w-4 h-4 mr-1" />
              Add {visiblePlayers.length === 1 ? 'an opponent' : 'another player'}
            </Button>
          )}
          {visiblePlayers.length === 1 && (
            <p className="text-sm text-gray-500 text-center">Add at least one opponent to start</p>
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
