'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Loader2, AlertCircle } from 'lucide-react'
import { HoleSetup } from '@/lib/stableford'

export const TEE_COLOURS = [
  { value: 'white', label: 'White', color: 'bg-white border-gray-300' },
  { value: 'yellow', label: 'Yellow', color: 'bg-yellow-400' },
  { value: 'blue', label: 'Blue', color: 'bg-blue-500' },
  { value: 'red', label: 'Red', color: 'bg-red-500' },
  { value: 'green', label: 'Green', color: 'bg-green-500' },
  { value: 'black', label: 'Black', color: 'bg-black' },
  { value: 'gold', label: 'Gold', color: 'bg-yellow-600' },
]

// Empty template for new tees - user must fill in actual course data
export const emptyHoles = (holeCount: 9 | 18): HoleSetup[] =>
  Array.from({ length: holeCount }, (_, i) => ({
    hole: i + 1,
    par: 4, // Default to par 4, user will change
    strokeIndex: 0, // Must be filled in
  }))

export interface TeePayload {
  name: string
  colour: string | null
  gender: string
  courseRating: number | null
  slopeRating: number | null
  par: number
  holes: HoleSetup[]
}

export interface TeeFormInitial {
  name: string
  colour: string | null
  gender: string
  courseRating: number | null
  slopeRating: number | null
  par: number
  holes: HoleSetup[]
}

/** An existing tee on the same course whose holes can be copied into a new tee */
export interface TeeCopySource {
  id: string
  name: string
  holes: HoleSetup[]
}

// Pars/SIs are usually shared between tees but CAN differ (e.g. a par 4 off
// the whites playing as a par 5 off the reds, or a separate ladies' SI), so
// copying prefills the grid but everything stays editable.
const cloneHoles = (src: HoleSetup[]): HoleSetup[] =>
  [...src]
    .sort((a, b) => a.hole - b.hole)
    .map(h => ({ hole: h.hole, par: h.par, strokeIndex: h.strokeIndex }))

/**
 * Shared tee create/edit form (fields + 9/18 selector + hole-by-hole par/SI
 * grid). Used by the admin course library modal AND the member casual-round
 * wizard so the two can never drift. Owns its own state and validation;
 * `onSubmit` receives the API-ready payload (par auto-calculated from holes).
 */
export function TeeForm({
  initialTee,
  copySources,
  saving,
  submitLabel,
  externalError,
  onSubmit,
  onCancel,
}: {
  initialTee?: TeeFormInitial | null
  /** Existing tees on the course to prefill holes from (new tees only; ignored when editing) */
  copySources?: TeeCopySource[]
  saving: boolean
  submitLabel?: string
  externalError?: string | null
  onSubmit: (payload: TeePayload) => void
  onCancel: () => void
}) {
  const [name, setName] = useState(initialTee?.name ?? '')
  // The colour column is a free string (older data may hold "White" or other
  // values outside the picker list). Normalise known colours to the picker's
  // lowercase values; anything else is kept verbatim and rendered as an extra
  // option below, so the stored colour always shows and never gets silently
  // wiped by saving with an unmatched Select.
  const initialColour = (() => {
    const raw = initialTee?.colour?.trim() ?? ''
    if (!raw) return ''
    return TEE_COLOURS.find(c => c.value === raw.toLowerCase())?.value ?? raw
  })()
  const [colour, setColour] = useState(initialColour)
  const [gender, setGender] = useState(initialTee?.gender ?? 'mens')
  const [courseRating, setCourseRating] = useState(initialTee?.courseRating?.toString() ?? '')
  const [slopeRating, setSlopeRating] = useState(initialTee?.slopeRating?.toString() ?? '')
  // New tees default to a copy of the first existing tee's holes (usually
  // identical between tees, occasionally not - see cloneHoles note above)
  const defaultCopySource = !initialTee && copySources?.length ? copySources[0] : null
  const initialHoles = initialTee?.holes?.length
    ? initialTee.holes
    : defaultCopySource
      ? cloneHoles(defaultCopySource.holes)
      : emptyHoles(18)
  const [holeCount, setHoleCount] = useState<9 | 18>(initialHoles.length === 9 ? 9 : 18)
  const [holes, setHoles] = useState<HoleSetup[]>(initialHoles)
  const [copiedFromId, setCopiedFromId] = useState<string>(defaultCopySource?.id ?? 'blank')
  const [error, setError] = useState<string | null>(null)

  const showCopyControl = !initialTee && (copySources?.length ?? 0) > 0
  const copiedFrom = copySources?.find(s => s.id === copiedFromId) ?? null

  const applyCopySource = (id: string) => {
    setCopiedFromId(id)
    setDoubledNine(false)
    if (id === 'blank') {
      setHoles(emptyHoles(holeCount))
      return
    }
    const source = copySources?.find(s => s.id === id)
    if (!source) return
    const copied = cloneHoles(source.holes)
    setHoles(copied)
    setHoleCount(copied.length === 9 ? 9 : 18)
  }

  const displayError = error || externalError || null

  const [doubledNine, setDoubledNine] = useState(false)

  // Switch between 9 and 18 holes (resizes the grid, keeps entered data).
  // If a complete 9-hole card is expanded to 18, treat it as two loops of the
  // same nine: pars repeat, and SIs alternate front/back (9-hole SI n becomes
  // 2n-1 on the front nine and 2n on the back) - the standard WHS doubling.
  const changeHoleCount = (count: 9 | 18) => {
    if (count === holeCount) return
    setHoleCount(count)
    if (count === 9) {
      setHoles(prev => prev.slice(0, 9))
      setDoubledNine(false)
      return
    }
    const nine = holes.slice(0, 9)
    const siValues = nine.map(h => h.strokeIndex)
    const completeNine =
      nine.length === 9 &&
      siValues.every(si => si >= 1 && si <= 9) &&
      new Set(siValues).size === 9
    if (completeNine) {
      setHoles([
        ...nine.map(h => ({ hole: h.hole, par: h.par, strokeIndex: h.strokeIndex * 2 - 1 })),
        ...nine.map(h => ({ hole: h.hole + 9, par: h.par, strokeIndex: h.strokeIndex * 2 })),
      ])
      setDoubledNine(true)
    } else {
      setHoles(prev => [...prev, ...emptyHoles(18).slice(prev.length)])
      setDoubledNine(false)
    }
  }

  const updateHole = (index: number, field: keyof HoleSetup, value: number | string) => {
    setHoles(prev => prev.map((hole, i) => (i === index ? { ...hole, [field]: value } : hole)))
  }

  const calculateParFromHoles = () => holes.reduce((sum, hole) => sum + hole.par, 0)

  // Validate stroke indexes are complete and unique
  const validateHoles = (): string | null => {
    const strokeIndexes = holes.map(h => h.strokeIndex)
    if (strokeIndexes.some(si => si === 0)) {
      return 'Please fill in all Stroke Index (SI) values'
    }
    const uniqueSI = new Set(strokeIndexes)
    if (uniqueSI.size !== holes.length) {
      return `Each Stroke Index must be unique (1-${holes.length})`
    }
    const missing: number[] = []
    for (let i = 1; i <= holes.length; i++) {
      if (!strokeIndexes.includes(i)) missing.push(i)
    }
    if (missing.length > 0) {
      return `Missing Stroke Indexes: ${missing.join(', ')}`
    }
    return null
  }

  const handleSubmit = () => {
    if (!name.trim()) return
    const validationError = validateHoles()
    if (validationError) {
      setError(validationError)
      return
    }
    setError(null)
    onSubmit({
      name: name.trim(),
      colour: colour || null,
      gender,
      courseRating: courseRating ? parseFloat(courseRating) : null,
      slopeRating: slopeRating ? parseInt(slopeRating) : null,
      par: calculateParFromHoles(),
      holes,
    })
  }

  const holeCard = (hole: HoleSetup, index: number) => (
    <div key={index} className="bg-gray-50 rounded-lg p-3 space-y-2">
      <div className="text-center font-semibold text-gray-700">Hole {index + 1}</div>
      <div className="space-y-1">
        <Label className="text-xs text-gray-500">Par</Label>
        <Select value={hole.par.toString()} onValueChange={v => updateHole(index, 'par', parseInt(v))}>
          <SelectTrigger className="h-10">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="3">3</SelectItem>
            <SelectItem value="4">4</SelectItem>
            <SelectItem value="5">5</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-1">
        <Label className="text-xs text-gray-500">SI</Label>
        <Input
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          maxLength={2}
          value={hole.strokeIndex || ''}
          placeholder="-"
          onChange={e => updateHole(index, 'strokeIndex', parseInt(e.target.value) || 0)}
          className="h-10 text-center"
          style={{ fontSize: '16px' }}
          data-testid={`si-input-${index + 1}`}
        />
      </div>
    </div>
  )

  const holeTable = (tableHoles: HoleSetup[], offset: number) => (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="bg-gray-50">
            <th className="px-2 py-1 text-left">Hole</th>
            {tableHoles.map((_, i) => (
              <th key={i} className="px-2 py-1 text-center w-16">{offset + i + 1}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr>
            <td className="px-2 py-1 font-medium">Par</td>
            {tableHoles.map((hole, i) => (
              <td key={i} className="px-1 py-1">
                <Select
                  value={hole.par.toString()}
                  onValueChange={v => updateHole(offset + i, 'par', parseInt(v))}
                >
                  <SelectTrigger className="h-8 w-14">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="3">3</SelectItem>
                    <SelectItem value="4">4</SelectItem>
                    <SelectItem value="5">5</SelectItem>
                  </SelectContent>
                </Select>
              </td>
            ))}
          </tr>
          <tr>
            <td className="px-2 py-1 font-medium">SI</td>
            {tableHoles.map((hole, i) => (
              <td key={i} className="px-1 py-1">
                <Input
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={2}
                  value={hole.strokeIndex || ''}
                  placeholder="-"
                  onChange={e => updateHole(offset + i, 'strokeIndex', parseInt(e.target.value) || 0)}
                  className="h-8 w-14 text-center px-1"
                  style={{ fontSize: '16px' }}
                />
              </td>
            ))}
          </tr>
        </tbody>
      </table>
    </div>
  )

  const filledSI = holes.filter(h => h.strokeIndex > 0).length

  return (
    <div className="space-y-6">
      {/* Basic Tee Info */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <div className="space-y-2">
          <Label htmlFor="teeName">Tee Name *</Label>
          <Input
            id="teeName"
            value={name}
            onChange={e => setName(e.target.value)}
            placeholder="e.g. White"
            className="h-11"
            style={{ fontSize: '16px' }}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="teeColour">Colour</Label>
          <Select value={colour} onValueChange={setColour}>
            <SelectTrigger className="h-11">
              <SelectValue placeholder="Select colour" />
            </SelectTrigger>
            <SelectContent>
              {TEE_COLOURS.map(c => (
                <SelectItem key={c.value} value={c.value}>
                  <div className="flex items-center gap-2">
                    <div className={`w-3 h-3 rounded-full border ${c.color}`} />
                    {c.label}
                  </div>
                </SelectItem>
              ))}
              {colour && !TEE_COLOURS.some(c => c.value === colour) && (
                <SelectItem value={colour}>
                  <div className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded-full border border-gray-300" style={{ backgroundColor: colour }} />
                    {colour}
                  </div>
                </SelectItem>
              )}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="teeGender">Gender</Label>
          <Select value={gender} onValueChange={setGender}>
            <SelectTrigger className="h-11">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="mens">Mens</SelectItem>
              <SelectItem value="ladies">Ladies</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="teeCourseRating">Course Rating</Label>
          <Input
            id="teeCourseRating"
            type="text"
            inputMode="decimal"
            pattern="[0-9]*\.?[0-9]*"
            value={courseRating}
            onChange={e => setCourseRating(e.target.value)}
            placeholder="e.g. 72.5"
            className="h-11"
            style={{ fontSize: '16px' }}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="teeSlopeRating">Slope Rating</Label>
          <Input
            id="teeSlopeRating"
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            value={slopeRating}
            onChange={e => setSlopeRating(e.target.value)}
            placeholder="e.g. 130"
            className="h-11"
            style={{ fontSize: '16px' }}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="teePar">Total Par</Label>
          <Input id="teePar" type="number" value={calculateParFromHoles()} disabled className="bg-gray-100 h-11" />
          <p className="text-xs text-gray-500">Auto-calculated from holes</p>
        </div>
      </div>

      {/* Hole Setup */}
      <div className="space-y-3">
        {showCopyControl && (
          <div className="space-y-1">
            <Label>Copy holes from</Label>
            <Select value={copiedFromId} onValueChange={applyCopySource}>
              <SelectTrigger className="h-11" data-testid="copy-holes-select">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {copySources!.map(s => (
                  <SelectItem key={s.id} value={s.id}>
                    {s.name} tee ({s.holes.length} holes)
                  </SelectItem>
                ))}
                <SelectItem value="blank">Start blank</SelectItem>
              </SelectContent>
            </Select>
            {copiedFrom && (
              <p className="text-xs text-amber-700" data-testid="copy-holes-note">
                Pars and stroke indexes copied from the {copiedFrom.name} tee — check them against
                the scorecard, as they can differ between tees.
              </p>
            )}
          </div>
        )}
        <div className="flex flex-wrap justify-between items-center gap-2">
          <div className="flex items-center gap-3">
            <Label>Hole Setup</Label>
            {/* 9 / 18 hole selector */}
            <div className="flex rounded-lg border border-gray-200 overflow-hidden">
              {([9, 18] as const).map(count => (
                <button
                  key={count}
                  type="button"
                  onClick={() => changeHoleCount(count)}
                  className={`px-3 py-1.5 text-sm font-medium min-h-[36px] ${
                    holeCount === count
                      ? 'bg-emerald-600 text-white'
                      : 'bg-white text-gray-600 hover:bg-gray-50'
                  }`}
                >
                  {count} holes
                </button>
              ))}
            </div>
          </div>
          <div className="text-sm space-x-3">
            <span className="text-gray-500">Par: {calculateParFromHoles()}</span>
            {filledSI === holeCount ? (
              <span className="text-green-600">SI: ✓ Complete</span>
            ) : (
              <span className="text-amber-600">SI: {filledSI}/{holeCount} filled</span>
            )}
          </div>
        </div>

        {doubledNine && holeCount === 18 && (
          <p className="text-xs text-amber-700" data-testid="doubled-nine-note">
            Set up as two loops of the same nine: pars repeated, stroke indexes alternated
            (front 9 takes the odd SIs, back 9 the even). Adjust any hole if your scorecard differs.
          </p>
        )}

        {/* Mobile: Vertical card layout */}
        <div className="md:hidden space-y-4">
          <div className="space-y-2">
            <h5 className="text-sm font-medium text-gray-700 sticky top-0 bg-white py-1">
              {holeCount === 18 ? 'Front 9' : 'Holes 1-9'}
            </h5>
            <div className="grid grid-cols-3 gap-2">
              {holes.slice(0, 9).map((hole, i) => holeCard(hole, i))}
            </div>
          </div>
          {holeCount === 18 && (
            <div className="space-y-2">
              <h5 className="text-sm font-medium text-gray-700 sticky top-0 bg-white py-1">Back 9</h5>
              <div className="grid grid-cols-3 gap-2">
                {holes.slice(9, 18).map((hole, i) => holeCard(hole, i + 9))}
              </div>
            </div>
          )}
        </div>

        {/* Desktop: Horizontal table layout */}
        <div className="hidden md:block space-y-4">
          <div className="space-y-2">
            <h5 className="text-sm font-medium text-gray-700">
              {holeCount === 18 ? 'Front 9' : 'Holes 1-9'}
            </h5>
            {holeTable(holes.slice(0, 9), 0)}
          </div>
          {holeCount === 18 && (
            <div className="space-y-2">
              <h5 className="text-sm font-medium text-gray-700">Back 9</h5>
              {holeTable(holes.slice(9, 18), 9)}
            </div>
          )}
        </div>
      </div>

      {displayError && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-3 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-red-500 flex-shrink-0" />
          <p className="text-sm text-red-700">{displayError}</p>
        </div>
      )}

      <div className="flex justify-end gap-2">
        <Button variant="outline" onClick={onCancel} className="h-11">
          Cancel
        </Button>
        <Button
          onClick={handleSubmit}
          disabled={!name.trim() || saving}
          className="bg-green-600 hover:bg-green-700 h-11"
          data-testid="save-tee"
        >
          {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
          {submitLabel || (initialTee ? 'Save Changes' : 'Add Tee')}
        </Button>
      </div>
    </div>
  )
}
