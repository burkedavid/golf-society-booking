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
  Pencil,
  Lock,
  Search,
  Eye,
  ClipboardList,
} from 'lucide-react'
import { getHoleCount, type HoleSetup } from '@/lib/stableford'
import {
  calculateAllowedPlayingHandicap,
  formatLabel,
  isAllowanceSelectable,
  minPlayersForFormat,
  maxPlayersForFormat,
  FOURBALL_MATCHPLAY_ALLOWANCE,
  FOURBALL_STABLEFORD_ALLOWANCE,
  type CasualAllowance,
} from '@/lib/casual-scoring'
import { TeeForm, type TeePayload } from '@/components/tee-form'

interface Tee {
  id: string
  name: string
  colour: string | null
  gender: string
  courseRating: number | null
  slopeRating: number | null
  par: number
  holes: unknown
  inUse: boolean // linked to a society outing - member editing blocked
}

interface Course {
  id: string
  name: string
  location: string | null
  locked: boolean // admin-locked - members cannot edit course or tees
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
  const [format, setFormat] = useState<'stableford' | 'strokeplay' | 'matchplay' | 'fourball'>('stableford')
  const [fourballMode, setFourballMode] = useState<'matchplay' | 'stableford'>('matchplay')
  const [allowance, setAllowance] = useState<CasualAllowance>(100)
  const [players, setPlayers] = useState<PlayerInput[]>([{ name: '', handicapIndex: '', team: 1 }])
  const [creating, setCreating] = useState(false)

  const isFourball = format === 'fourball'
  const apiFormat =
    format === 'fourball' ? (`fourball_${fourballMode}` as const) : format
  const effectiveAllowance =
    isAllowanceSelectable(format) ? allowance
    : format === 'matchplay' ? 100
    : fourballMode === 'matchplay' ? FOURBALL_MATCHPLAY_ALLOWANCE
    : FOURBALL_STABLEFORD_ALLOWANCE
  // Solo (1) for the individual formats, 2 for singles matchplay, 4 for fourball
  const maxPlayers = maxPlayersForFormat(apiFormat)
  const minPlayers = minPlayersForFormat(apiFormat)

  // Member add/edit state
  const [addingCourse, setAddingCourse] = useState(false)
  const [courseQuery, setCourseQuery] = useState('')
  const [viewingTeeId, setViewingTeeId] = useState<string | null>(null)
  const [newCourseName, setNewCourseName] = useState('')
  const [newCourseLocation, setNewCourseLocation] = useState('')
  const [savingNewCourse, setSavingNewCourse] = useState(false)
  const [teeFormOpen, setTeeFormOpen] = useState<'add' | Tee | null>(null)
  const [savingTeeForm, setSavingTeeForm] = useState(false)
  const [teeFormError, setTeeFormError] = useState<string | null>(null)

  const fetchCourses = async (): Promise<Course[]> => {
    const res = await fetch('/api/courses')
    if (!res.ok) throw new Error()
    const data = await res.json()
    const list: Course[] = data.courses || []
    setCourses(list)
    // Keep the selected course/tee objects fresh after adds/edits
    setCourse(prev => (prev ? list.find(c => c.id === prev.id) ?? prev : prev))
    setTee(prev => {
      if (!prev) return prev
      const freshCourse = list.find(c => c.tees.some(t => t.id === prev.id))
      return freshCourse?.tees.find(t => t.id === prev.id) ?? prev
    })
    return list
  }

  useEffect(() => {
    fetchCourses()
      .catch(() => setError('Could not load the course library'))
      .finally(() => setLoading(false))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleAddCourse = async () => {
    if (!newCourseName.trim()) return
    setSavingNewCourse(true)
    setError(null)
    try {
      const res = await fetch('/api/courses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newCourseName.trim(),
          location: newCourseLocation.trim() || null,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        setError(data.error || 'Could not add the course')
        return
      }
      const list = await fetchCourses()
      const created = list.find(c => c.id === data.course.id)
      if (created) {
        setCourse(created)
        setTee(null)
        setAddingCourse(false)
        setNewCourseName('')
        setNewCourseLocation('')
        setStep('tee')
      }
    } catch {
      setError('Could not add the course')
    } finally {
      setSavingNewCourse(false)
    }
  }

  const handleTeeFormSubmit = async (payload: TeePayload) => {
    if (!course) return
    setSavingTeeForm(true)
    setTeeFormError(null)
    try {
      const editing = teeFormOpen !== 'add' && teeFormOpen !== null
      // Admins edit through the admin route - it's the only path allowed to
      // touch locked/in-use tees (and it recalculates outing scores); the
      // member route rejects admin edits by design
      const isAdmin = session?.user?.role === 'admin'
      const url = editing
        ? isAdmin
          ? `/api/admin/courses/${course.id}/tees/${(teeFormOpen as Tee).id}`
          : `/api/courses/${course.id}/tees/${(teeFormOpen as Tee).id}`
        : `/api/courses/${course.id}/tees`
      const res = await fetch(url, {
        method: editing ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await res.json()
      if (!res.ok) {
        setTeeFormError(data.error || 'Could not save the tee')
        return
      }
      const list = await fetchCourses()
      setTeeFormOpen(null)
      if (!editing) {
        // Auto-select the new tee and move on
        const freshCourse = list.find(c => c.id === course.id)
        const newTee = freshCourse?.tees.find(t => t.id === data.tee.id)
        if (newTee) {
          setTee(newTee)
          setStep('format')
        }
      }
    } catch {
      setTeeFormError('Could not save the tee')
    } finally {
      setSavingTeeForm(false)
    }
  }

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

  // Fourball plays exactly 4: pad the rows (default teams: you+P2 vs P3+P4).
  // Switching back trims the blank rows it added, or a solo round would be
  // stuck invalid with three empty opponents and no obvious reason why.
  useEffect(() => {
    setPlayers(prev => {
      if (isFourball) {
        if (prev.length >= 4) return prev.map((p, i) => ({ ...p, team: p.team ?? (i < 2 ? 1 : 2) }))
        const padded = [...prev]
        while (padded.length < 4) {
          padded.push({ name: '', handicapIndex: '', team: padded.length < 2 ? 1 : 2 })
        }
        return padded
      }
      const isBlank = (p: PlayerInput) => !p.name.trim() && !p.handicapIndex.trim()
      const trimmed = [...prev]
      while (trimmed.length > minPlayers && isBlank(trimmed[trimmed.length - 1])) trimmed.pop()
      return trimmed.length === prev.length ? prev : trimmed
    })
  }, [isFourball, minPlayers])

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
      router.push(`/casual-rounds/${data.round.id}`)
    } catch {
      setError('Could not create the round')
      setCreating(false)
    }
  }

  // Shared by the Stableford and Strokeplay cards. Label on its own line so the
  // three buttons get a full-width row - at 375px that's ~98px each, plenty for
  // "100%", where the old inline "100% (casual)" labels would have overflowed.
  const ALLOWANCE_CAPTIONS: Record<CasualAllowance, string> = {
    100: 'Casual play — full handicap',
    95: 'WHS competition allowance for singles',
    85: 'Tighter allowance — a society choice, not the WHS singles default',
  }
  const allowanceToggle = (
    <div className="mt-3 space-y-2" onClick={e => e.stopPropagation()}>
      <span className="text-sm text-gray-600">Handicap allowance</span>
      <div className="flex gap-2">
        {([100, 95, 85] as CasualAllowance[]).map(a => (
          <button
            key={a}
            type="button"
            onClick={() => setAllowance(a)}
            data-testid={`allowance-${a}`}
            className={`flex-1 h-11 rounded-lg text-sm font-medium border transition-colors whitespace-nowrap ${
              allowance === a
                ? 'bg-green-600 text-white border-green-600'
                : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
            }`}
          >
            {a}%
          </button>
        ))}
      </div>
      <p className="text-xs text-gray-500">{ALLOWANCE_CAPTIONS[allowance]}</p>
    </div>
  )

  const stepBack = () => {
    if (step === 'course') onCancel()
    else if (step === 'tee') {
      // Back closes an open add/edit tee form first, like dismissing a dialog
      if (teeFormOpen !== null) {
        setTeeFormOpen(null)
        setTeeFormError(null)
      } else {
        setStep('course')
      }
    }
    else if (step === 'format') setStep('tee')
    else setStep('format')
  }

  const trimmedQuery = courseQuery.trim().toLowerCase()
  const filteredCourses = trimmedQuery
    ? courses.filter(c => `${c.name} ${c.location ?? ''}`.toLowerCase().includes(trimmedQuery))
    : courses

  const stepTitles: Record<Step, string> = {
    course: 'Pick a course',
    tee: 'Pick a tee',
    format: 'Pick a format',
    players: 'Who’s playing?',
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="icon" className="w-11 h-11" onClick={stepBack} data-testid="wizard-back">
          <ArrowLeft className="w-5 h-5" />
        </Button>
        <div>
          <h2 className="text-xl font-bold text-gray-900">{stepTitles[step]}</h2>
          <p className="text-sm text-gray-500">
            {course ? course.name : 'New casual round'}
            {tee ? ` · ${tee.name} tees` : ''}
            {step === 'players'
              ? ` · ${formatLabel(apiFormat, effectiveAllowance, 'short')}`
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
        ) : (
          <div className="space-y-3">
            {/* Compact search - only worth the space once the library grows */}
            {courses.length >= 6 && !addingCourse && (
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <Input
                  value={courseQuery}
                  onChange={e => setCourseQuery(e.target.value)}
                  placeholder="Search courses…"
                  className="pl-9 h-11"
                  style={{ fontSize: '16px' }}
                  data-testid="course-search"
                />
                {courseQuery && (
                  <button
                    type="button"
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-2 text-gray-400 hover:text-gray-600"
                    onClick={() => setCourseQuery('')}
                    aria-label="Clear search"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            )}

            {/* Members can add a missing course right here */}
            {addingCourse ? (
              <Card className="border-green-300">
                <CardContent className="p-4 space-y-3">
                  <p className="font-semibold text-gray-900">Add your course</p>
                  <div>
                    <Label htmlFor="new-course-name" className="text-xs text-gray-500">Course name *</Label>
                    <Input
                      id="new-course-name"
                      value={newCourseName}
                      onChange={e => setNewCourseName(e.target.value)}
                      placeholder="e.g. Turnberry (Ailsa)"
                      style={{ fontSize: '16px' }}
                    />
                  </div>
                  <div>
                    <Label htmlFor="new-course-location" className="text-xs text-gray-500">Location</Label>
                    <Input
                      id="new-course-location"
                      value={newCourseLocation}
                      onChange={e => setNewCourseLocation(e.target.value)}
                      placeholder="e.g. Girvan, Ayrshire"
                      style={{ fontSize: '16px' }}
                    />
                  </div>
                  <p className="text-xs text-gray-500">
                    You&apos;ll add a tee (par + stroke indexes) on the next step. Additions are logged for the committee.
                  </p>
                  <div className="flex gap-2">
                    <Button variant="outline" className="flex-1 h-11" onClick={() => setAddingCourse(false)}>
                      Cancel
                    </Button>
                    <Button
                      className="flex-1 h-11 bg-green-600 hover:bg-green-700"
                      disabled={!newCourseName.trim() || savingNewCourse}
                      onClick={handleAddCourse}
                      data-testid="save-new-course"
                    >
                      {savingNewCourse ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
                      Add Course
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ) : (
              <Button
                variant="outline"
                className="w-full h-11 border-dashed"
                onClick={() => setAddingCourse(true)}
                data-testid="add-course-button"
              >
                <Plus className="w-4 h-4 mr-1" />
                Can&apos;t see your course? Add it
              </Button>
            )}

            {courses.length === 0 && !addingCourse && (
              <Card>
                <CardContent className="py-10 text-center text-gray-600">
                  No courses in the library yet — add yours with the button above.
                </CardContent>
              </Card>
            )}

            {courses.length > 0 && filteredCourses.length === 0 && !addingCourse && (
              <p className="text-sm text-gray-500 text-center py-4">
                No courses match &quot;{courseQuery.trim()}&quot; — can&apos;t find yours? Add it above.
              </p>
            )}

            {filteredCourses.map(c => (
              <Card
                key={c.id}
                className="cursor-pointer hover:shadow-md transition-shadow"
                onClick={() => {
                  setCourse(c)
                  setTee(null)
                  setTeeFormOpen(null)
                  setTeeFormError(null)
                  setStep('tee')
                }}
              >
                <CardContent className="p-4 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-green-100 flex items-center justify-center flex-shrink-0">
                    <Flag className="w-5 h-5 text-green-600" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-gray-900 truncate flex items-center gap-1.5">
                      {c.name}
                      {c.locked && <Lock className="w-3.5 h-3.5 text-amber-600 flex-shrink-0" />}
                    </p>
                    <p className="text-sm text-gray-500 truncate">
                      {c.location ? `${c.location} · ` : ''}
                      {c.tees.length === 0 ? 'No tees yet — add one' : `${c.tees.length} tee${c.tees.length === 1 ? '' : 's'}`}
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
        teeFormOpen !== null ? (
          <Card>
            <CardContent className="p-4 space-y-3">
              <p className="font-semibold text-gray-900">
                {teeFormOpen === 'add' ? `Add a tee to ${course.name}` : `Edit ${(teeFormOpen as Tee).name} tee`}
              </p>
              <p className="text-xs text-gray-500">
                Copy the par and Stroke Index (SI) for every hole from the scorecard — they drive
                everyone&apos;s shots. Changes are logged for the committee.
              </p>
              <TeeForm
                key={teeFormOpen === 'add' ? 'add' : (teeFormOpen as Tee).id}
                initialTee={teeFormOpen === 'add' ? null : {
                  ...(teeFormOpen as Tee),
                  holes: (teeFormOpen as Tee).holes as HoleSetup[],
                }}
                copySources={teeFormOpen === 'add'
                  ? course.tees.map(t => ({ id: t.id, name: t.name, holes: t.holes as HoleSetup[] }))
                  : undefined}
                saving={savingTeeForm}
                externalError={teeFormError}
                onSubmit={handleTeeFormSubmit}
                onCancel={() => setTeeFormOpen(null)}
              />
            </CardContent>
          </Card>
        ) : (
        <div className="space-y-3">
          {course.locked && (
            <div className="flex items-start gap-2 p-3 bg-amber-50 border border-amber-200 rounded-lg text-sm text-amber-800" data-testid="locked-course-note">
              <Lock className="w-4 h-4 mt-0.5 flex-shrink-0" />
              <p>This course is locked by the committee. If you spot a genuine mistake, contact the secretary.</p>
            </div>
          )}
          {course.tees.map(t => {
            const tHoleCount = getHoleCount(t)
            // Admins can always edit (via the admin route, which handles
            // outing-score recalc); members only on unlocked, not-in-use tees
            const editable = session?.user?.role === 'admin' || (!course.locked && !t.inUse)
            const tHoles = (t.holes as HoleSetup[]) ?? []
            const isViewing = viewingTeeId === t.id
            return (
              <Card
                key={t.id}
                className="cursor-pointer hover:shadow-md transition-shadow"
                onClick={() => {
                  setTee(t)
                  setStep('format')
                }}
              >
                <CardContent className="p-4">
                  <div className="flex items-center gap-3">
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
                  {tHoles.length > 0 && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className={`w-11 h-11 flex-shrink-0 ${isViewing ? 'text-green-700 bg-green-50' : 'text-gray-400 hover:text-gray-700'}`}
                      title="View pars and stroke indexes"
                      onClick={e => {
                        e.stopPropagation()
                        setViewingTeeId(isViewing ? null : t.id)
                      }}
                      data-testid={`view-tee-${t.id}`}
                    >
                      <Eye className="w-4 h-4" />
                    </Button>
                  )}
                  {editable ? (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="w-11 h-11 text-gray-400 hover:text-gray-700 flex-shrink-0"
                      title="Fix a mistake on this tee"
                      onClick={e => {
                        e.stopPropagation()
                        setTeeFormError(null)
                        setTeeFormOpen(t)
                      }}
                      data-testid={`edit-tee-${t.id}`}
                    >
                      <Pencil className="w-4 h-4" />
                    </Button>
                  ) : (
                    <span
                      className="flex-shrink-0"
                      title={course.locked
                        ? 'Locked by the committee - contact the secretary about mistakes'
                        : 'Used by a society outing - contact the secretary about mistakes'}
                      data-testid={`protected-tee-${t.id}`}
                    >
                      <Lock className="w-4 h-4 text-amber-500" />
                    </span>
                  )}
                  <ChevronRight className="w-5 h-5 text-gray-300 flex-shrink-0" />
                  </div>

                  {/* Read-only scorecard so anyone can check pars/SIs against
                      the physical card - locked and in-use tees included */}
                  {isViewing && tHoles.length > 0 && (
                    <div
                      className="mt-3 overflow-x-auto border-t border-gray-100 pt-2"
                      onClick={e => e.stopPropagation()}
                      data-testid={`tee-scorecard-${t.id}`}
                    >
                      <table className="w-full text-[11px] border-collapse">
                        <thead>
                          <tr className="text-gray-400">
                            <th className="text-left pr-2 py-0.5 font-normal">Hole</th>
                            {tHoles.map(h => (
                              <th key={h.hole} className="text-center font-medium min-w-[18px]">{h.hole}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          <tr className="border-t border-gray-100">
                            <td className="pr-2 py-1 font-medium text-gray-700">Par</td>
                            {tHoles.map(h => (
                              <td key={h.hole} className="text-center text-gray-700">{h.par}</td>
                            ))}
                          </tr>
                          <tr className="border-t border-gray-100">
                            <td className="pr-2 py-1 font-medium text-gray-700">SI</td>
                            {tHoles.map(h => (
                              <td key={h.hole} className="text-center text-gray-500">{h.strokeIndex}</td>
                            ))}
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  )}
                </CardContent>
              </Card>
            )
          })}

          {course.tees.length === 0 && (
            <p className="text-sm text-gray-500 text-center">No tees on this course yet — add one below.</p>
          )}

          {!course.locked && (
            <Button
              variant="outline"
              className="w-full h-11 border-dashed"
              onClick={() => {
                setTeeFormError(null)
                setTeeFormOpen('add')
              }}
              data-testid="add-tee-button"
            >
              <Plus className="w-4 h-4 mr-1" />
              Add a tee
            </Button>
          )}

          {course.tees.length > 0 && (
            <p className="text-xs text-gray-400 text-center">
              Tap the <Eye className="w-3 h-3 inline align-[-1px]" /> to see a tee&apos;s pars and stroke
              indexes — worth a glance at the card on the day, they do change.
            </p>
          )}
        </div>
        )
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
                  <p className="text-sm text-gray-500">1–4 players, points on every hole</p>
                </div>
              </div>
              {format === 'stableford' && allowanceToggle}
            </CardContent>
          </Card>

          <Card
            className={`cursor-pointer transition-all ${format === 'strokeplay' ? 'ring-2 ring-green-500 shadow-md' : 'hover:shadow-md'}`}
            onClick={() => setFormat('strokeplay')}
            data-testid="format-strokeplay"
          >
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-green-100 flex items-center justify-center flex-shrink-0">
                  <ClipboardList className="w-5 h-5 text-green-600" />
                </div>
                <div className="flex-1">
                  <p className="font-semibold text-gray-900">Strokeplay (Medal)</p>
                  <p className="text-sm text-gray-500">
                    1–4 players, count every shot — gross and net
                  </p>
                </div>
              </div>
              {format === 'strokeplay' && (
                <>
                  {allowanceToggle}
                  <p className="mt-2 text-xs text-gray-500">
                    Pick up on a hole and it scores net double bogey (par + 2 + your shots), so one
                    blob doesn&apos;t ruin the card.
                  </p>
                </>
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
                    Two teams of 2, everyone plays their own ball. Choose whether you play for holes or for points.
                  </p>
                </div>
              </div>
              {isFourball && (
                <div className="mt-3 space-y-2" onClick={e => e.stopPropagation()}>
                  {/* Both mode buttons share one row on phones (flex-1, no wrap) */}
                  <div className="flex gap-2">
                    {([
                      { mode: 'matchplay' as const, label: 'Match Play · holes' },
                      { mode: 'stableford' as const, label: 'Stableford · points' },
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
                  {fourballMode === 'matchplay' ? (
                    <div className="text-xs text-gray-600 space-y-1">
                      <p><span className="font-semibold text-gray-800">You play for holes.</span> On each hole the pair with the lower net score wins it. The match ends when one pair is more holes up than are left, e.g. 3&amp;2.</p>
                      <p className="text-gray-500">Handicaps: 90% of course handicap, then everyone is reduced so the lowest player plays off scratch (WHS).</p>
                    </div>
                  ) : (
                    <div className="text-xs text-gray-600 space-y-1">
                      <p><span className="font-semibold text-gray-800">You play for points.</span> Every player scores Stableford points on every hole and the pair keeps its better score. Highest total after the round wins.</p>
                      <p className="text-gray-500">Handicaps: 85% of course handicap, no reduction (WHS).</p>
                    </div>
                  )}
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
                    {index >= minPlayers && !isFourball && (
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
              Add {visiblePlayers.length === 1 ? 'a player' : 'another player'}
            </Button>
          )}
          {visiblePlayers.length === 1 && (
            <p className="text-sm text-gray-500 text-center">
              {minPlayers === 1
                ? 'Playing on your own? Just tap Start Round.'
                : 'Add at least one opponent to start'}
            </p>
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
