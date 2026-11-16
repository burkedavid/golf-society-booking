'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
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
import { useToast } from '@/components/ui/use-toast'
import { useRefreshOnResume } from '@/lib/use-refresh-on-resume'
import {
  Sparkles, LayoutGrid, FileDown, Tags, Pin, PinOff, UserMinus, X, Circle, RectangleHorizontal,
  Plus, Minus, Trash2, Loader2, CheckCircle, AlertTriangle, Users, Armchair, RotateCcw, Hand, ArrowLeftRight, RefreshCw,
} from 'lucide-react'
import {
  autoArrange,
  placeUnseated,
  insertSeatsAfter,
  moveWholeParty,
  moveOrSwap,
  sanitizeAssignments,
  seatPositions,
  MIN_SEATS,
  MAX_SEATS,
  MAX_TABLES,
  type SeatingTable,
  type Assignments,
  type Party,
  type TableShape,
} from '@/lib/seating'

interface Person {
  key: string
  bookingId: string
  name: string
  isGuest: boolean
  hostName: string
  meals: { starter: string; main: string; dessert: string }
  dietary: string
}

interface LoadedData {
  outing: { id: string; name: string; date: string; time: string | null; venue: string | null; dressCode: string | null }
  people: Person[]
  parties: Party[]
  plan: {
    tables: SeatingTable[]
    assignments: Assignments
    pinned: string[]
    version: number
    updatedAt: string
    updatedByName: string | null
  } | null
}

type SaveState = 'idle' | 'saving' | 'saved' | 'error' | 'conflict'

// Party colours (one per booking) - kept in step with PARTY_RGB in lib/seating-pdf.ts
const PARTY_HEX = ['#bbf7d0', '#bfdbfe', '#fed7aa', '#e9d5ff', '#fecaca', '#a7f3d0', '#fde68a', '#c7d2fe', '#fbcfe8', '#ccfbf1']

const newTableId = () => `t${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`

function initials(name: string): string {
  const parts = name.trim().split(/\s+/)
  return ((parts[0]?.[0] || '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase()
}

function Stepper({ value, min, max, onChange, label }: { value: number; min: number; max: number; onChange: (v: number) => void; label: string }) {
  return (
    <div className="flex items-center gap-2" role="group" aria-label={label}>
      <Button type="button" variant="outline" size="icon" className="h-11 w-11" aria-label={`Fewer ${label}`} disabled={value <= min} onClick={() => onChange(Math.max(min, value - 1))}>
        <Minus className="w-4 h-4" />
      </Button>
      <span className="w-8 text-center text-lg font-semibold tabular-nums" aria-live="polite">{value}</span>
      <Button type="button" variant="outline" size="icon" className="h-11 w-11" aria-label={`More ${label}`} disabled={value >= max} onClick={() => onChange(Math.min(max, value + 1))}>
        <Plus className="w-4 h-4" />
      </Button>
    </div>
  )
}

function ShapeToggle({ value, onChange }: { value: TableShape; onChange: (v: TableShape) => void }) {
  return (
    <div className="inline-flex rounded-lg border border-gray-300 p-0.5" role="radiogroup" aria-label="Table shape">
      {([['round', 'Round', Circle], ['rect', 'Rectangle', RectangleHorizontal]] as const).map(([v, label, Icon]) => (
        <button
          key={v}
          type="button"
          role="radio"
          aria-checked={value === v}
          onClick={() => onChange(v)}
          className={`flex items-center gap-1.5 h-10 px-3 rounded-md text-sm font-medium ${value === v ? 'bg-green-600 text-white' : 'text-gray-700'}`}
        >
          <Icon className="w-4 h-4" /> {label}
        </button>
      ))}
    </div>
  )
}

/** Window event carrying the current number of unseated people (for the tab badge). */
export const SEATING_UNSEATED_EVENT = 'seating:unseated'

export function SeatingPlanTab({ outingId }: { outingId: string }) {
  const { toast } = useToast()
  const [data, setData] = useState<LoadedData | null>(null)
  const [loadedAt, setLoadedAt] = useState<Date | null>(null)
  const [loadError, setLoadError] = useState('')
  const [tables, setTables] = useState<SeatingTable[]>([])
  const [assignments, setAssignments] = useState<Assignments>({})
  const [pinned, setPinned] = useState<string[]>([])
  const [version, setVersion] = useState(0)
  const [stampInfo, setStampInfo] = useState<{ updatedAt: string | null; updatedByName: string | null }>({ updatedAt: null, updatedByName: null })
  const [selected, setSelected] = useState<string | null>(null)
  const [saveState, setSaveState] = useState<SaveState>('idle')
  const [conflict, setConflict] = useState<{ message: string; plan: LoadedData['plan'] } | null>(null)
  const [tablesOpen, setTablesOpen] = useState(false)
  const [confirmArrange, setConfirmArrange] = useState(false)
  const [confirmReset, setConfirmReset] = useState(false)
  const [confirmPdf, setConfirmPdf] = useState<'plan' | 'cards' | null>(null)
  // People who just moved, briefly highlighted so the admin can see where they went
  const [justMoved, setJustMoved] = useState<string[]>([])
  useEffect(() => {
    if (justMoved.length === 0) return
    const t = setTimeout(() => setJustMoved([]), 1800)
    return () => clearTimeout(t)
  }, [justMoved])
  const [pdfBusy, setPdfBusy] = useState<'plan' | 'cards' | null>(null)

  // Quick setup values for the empty state
  const [setupCount, setSetupCount] = useState(4)
  const [setupShape, setSetupShape] = useState<TableShape>('round')
  const [setupSeats, setSetupSeats] = useState(10)

  // Latest state for the save queue
  const stateRef = useRef({ tables, assignments, pinned, version })
  stateRef.current = { tables, assignments, pinned, version }
  const savingRef = useRef(false)
  const pendingRef = useRef(false)

  const applyPlan = useCallback((plan: LoadedData['plan']) => {
    setTables(plan?.tables || [])
    setAssignments(plan?.assignments || {})
    setPinned(plan?.pinned || [])
    setVersion(plan?.version || 0)
    setStampInfo({ updatedAt: plan?.updatedAt || null, updatedByName: plan?.updatedByName || null })
  }, [])

  const load = useCallback(async () => {
    setLoadError('')
    try {
      const res = await fetch(`/api/admin/outings/${outingId}/seating`)
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || 'Could not load the seating plan')
      const json: LoadedData = await res.json()
      setData(json)
      setLoadedAt(new Date())
      applyPlan(json.plan)
      setConflict(null)
      setSaveState('idle')
      const people = json.people.length
      setSetupCount(Math.max(1, Math.ceil(people / 10)))
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : 'Could not load the seating plan')
    }
  }, [outingId, applyPlan])

  useEffect(() => { load() }, [load])

  // Save immediately after each change; changes made during a save are sent straight after it
  const save = useCallback(async () => {
    if (savingRef.current) { pendingRef.current = true; return }
    savingRef.current = true
    setSaveState('saving')
    try {
      const { tables: t, assignments: a, pinned: p, version: v } = stateRef.current
      const res = await fetch(`/api/admin/outings/${outingId}/seating`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ version: v, tables: t, assignments: a, pinned: p }),
      })
      const json = await res.json().catch(() => ({}))
      if (res.status === 409) {
        setConflict({ message: json.error || 'Another admin changed this plan', plan: json.plan })
        setSaveState('conflict')
        pendingRef.current = false
        return
      }
      if (!res.ok) throw new Error(json.error || 'Save failed')
      setVersion(json.plan.version)
      setStampInfo({ updatedAt: json.plan.updatedAt, updatedByName: json.plan.updatedByName })
      stateRef.current.version = json.plan.version
      setSaveState('saved')
    } catch {
      setSaveState('error')
    } finally {
      savingRef.current = false
      if (pendingRef.current) {
        pendingRef.current = false
        save()
      }
    }
  }, [outingId])

  const [changeTick, setChangeTick] = useState(0)
  const commit = (next: { tables?: SeatingTable[]; assignments?: Assignments; pinned?: string[] }) => {
    if (conflict) return
    if (next.tables) setTables(next.tables)
    if (next.assignments) setAssignments(next.assignments)
    if (next.pinned) setPinned(next.pinned)
    setChangeTick(t => t + 1)
  }
  useEffect(() => {
    if (changeTick > 0) save()
  }, [changeTick, save])

  // Bookings change under the plan (guests added, members backing out): reload when the
  // admin comes back to the app, unless they are mid-change
  const reloadIfIdle = () => {
    if (savingRef.current || pendingRef.current || conflict || selected || tablesOpen) return
    load()
  }
  useRefreshOnResume(reloadIfIdle)

  // ---------- derived
  const people = data?.people || []
  const parties = data?.parties || []
  const byKey = useMemo(() => new Map(people.map(p => [p.key, p])), [people])
  const colourOf = useMemo(() => {
    const m = new Map<string, string>()
    parties.forEach((p, i) => m.set(p.bookingId, PARTY_HEX[i % PARTY_HEX.length]))
    return m
  }, [parties])
  const occupant = useMemo(() => {
    const m = new Map<string, string>()
    for (const [k, r] of Object.entries(assignments)) m.set(`${r.tableId}#${r.seat}`, k)
    return m
  }, [assignments])
  const unseated = people.filter(p => !assignments[p.key])
  const totalSeats = tables.reduce((s, t) => s + t.seats, 0)
  // Keep the "not seated" badge on the Seating plan button in step with this tab
  const unseatedForBadge = data && tables.length > 0 ? unseated.length : 0
  useEffect(() => {
    if (!data) return
    window.dispatchEvent(new CustomEvent(SEATING_UNSEATED_EVENT, { detail: unseatedForBadge }))
  }, [data, unseatedForBadge])
  const pinnedSet = new Set(pinned)
  const selectedPerson = selected ? byKey.get(selected) : undefined
  const selectedRef = selected ? assignments[selected] : undefined
  const tableName = (id: string) => tables.find(t => t.id === id)?.name || ''

  // Guests whose host already has a seat: they must join the host's table, never another
  const waitingForHost = useMemo(() => {
    const out: { party: (typeof parties)[number]; hostKey: string; hostSeat: number; tableId: string; keys: string[]; free: number }[] = []
    for (const party of parties) {
      const hostKey = party.keys[0]
      const hostRef = assignments[hostKey]
      if (!hostRef) continue
      const keys = party.keys.filter(k => !assignments[k])
      if (keys.length === 0) continue
      const table = tables.find(t => t.id === hostRef.tableId)
      if (!table) continue
      const taken = Object.values(assignments).filter(r => r.tableId === table.id).length
      out.push({ party, hostKey, hostSeat: hostRef.seat, tableId: table.id, keys, free: table.seats - taken })
    }
    return out
  }, [parties, assignments, tables])

  // ---------- actions
  const tapPerson = (key: string) => {
    if (!selected) return setSelected(key)
    if (selected === key) return setSelected(null)
    const target = assignments[key]
    if (target) {
      commit({ assignments: moveOrSwap(assignments, selected, target) })
      setJustMoved([selected, key])
    } else if (selectedRef) {
      // selected is seated, tapped person is unseated: unseated person takes the seat
      commit({ assignments: moveOrSwap(assignments, key, selectedRef) })
      setJustMoved([selected, key])
    } else {
      return setSelected(key)
    }
    setSelected(null)
  }

  const tapEmptySeat = (tableId: string, seat: number) => {
    if (!selected) return
    commit({ assignments: moveOrSwap(assignments, selected, { tableId, seat }) })
    setJustMoved([selected])
    setSelected(null)
  }

  const unseatSelected = () => {
    if (!selected) return
    commit({ assignments: moveOrSwap(assignments, selected, null), pinned: pinned.filter(k => k !== selected) })
    setSelected(null)
  }

  const togglePin = () => {
    if (!selected || !assignments[selected]) return
    commit({ pinned: pinnedSet.has(selected) ? pinned.filter(k => k !== selected) : [...pinned, selected] })
    setSelected(null)
  }

  const runArrange = (mode: 'all' | 'unseated') => {
    const fixed: Assignments = {}
    if (mode === 'unseated') Object.assign(fixed, assignments)
    else for (const k of pinned) if (assignments[k]) fixed[k] = assignments[k]
    const result = mode === 'unseated' ? placeUnseated(tables, parties, fixed) : autoArrange(tables, parties, fixed)
    commit({ assignments: result.assignments })
    setSelected(null)
    // Name who ended up away from their party, e.g. a guest added after the host's table filled
    const splitNotes = result.splitParties.map(bookingId => {
      const party = parties.find(p => p.bookingId === bookingId)
      const host = party ? byKey.get(party.keys[0]) : undefined
      const placed = (party?.keys || []).filter(k => !fixed[k] && result.assignments[k])
      const where = Array.from(new Set(placed.map(k => tableName(result.assignments[k].tableId)))).join(', ')
      const names = placed.map(k => byKey.get(k)?.name).filter(Boolean).join(', ')
      return host && names ? `${names} could not sit next to ${host.name} and ${placed.length === 1 ? 'is' : 'are'} at ${where}` : ''
    }).filter(Boolean)
    const waitingNotes = result.waitingForHost.map(w => {
      const host = byKey.get(w.keys.length ? parties.find(p => p.bookingId === w.bookingId)?.keys[0] || '' : '')
      const names = w.keys.map(k => byKey.get(k)?.name).filter(Boolean).join(', ')
      return host ? `${names} must sit with ${host.name}, but ${tableName(w.tableId)} is full - see the flag above` : ''
    }).filter(Boolean)
    const notes = [
      ...waitingNotes,
      result.unseated.length ? `${result.unseated.length} could not be seated - add seats or tables` : '',
      ...(splitNotes.length ? splitNotes : result.splitParties.length ? [`${result.splitParties.length} group${result.splitParties.length > 1 ? 's' : ''} had to be split up`] : []),
    ].filter(Boolean)
    toast({
      title: mode === 'unseated' ? 'Seated the new people' : 'Tables arranged',
      description: notes.length ? `${notes.join('. ')}.${splitNotes.length ? ' Swap someone to bring them together.' : ''}` : 'Everyone is sitting with their guests.',
      variant: result.unseated.length || result.splitParties.length || result.waitingForHost.length ? 'destructive' : undefined,
    })
  }

  const seatBesideHost = (w: (typeof waitingForHost)[number]) => {
    const result = placeUnseated(tables, [w.party], assignments)
    commit({ assignments: result.assignments })
    setJustMoved(w.keys)
  }

  const addSeatsBesideHost = (w: (typeof waitingForHost)[number]) => {
    const next = insertSeatsAfter(tables, assignments, w.tableId, w.hostSeat, w.keys.length)
    if (!next) return
    const placed = { ...next.assignments }
    w.keys.forEach((k, i) => { placed[k] = { tableId: w.tableId, seat: next.newSeats[i] } })
    commit({ tables: next.tables, assignments: placed })
    setJustMoved(w.keys)
  }

  const moveGroup = (w: (typeof waitingForHost)[number]) => {
    const next = moveWholeParty(tables, w.party, assignments)
    if (!next) return
    commit({ assignments: next })
    setJustMoved(w.party.keys)
  }

  const createTables = () => {
    const next = Array.from({ length: setupCount }, (_, i) => ({ id: newTableId() + i, name: `Table ${i + 1}`, shape: setupShape, seats: setupSeats }))
    const result = autoArrange(next, parties, {})
    commit({ tables: next, assignments: result.assignments, pinned: [] })
  }

  const resetPlan = () => {
    setSelected(null)
    setTablesOpen(false)
    commit({ tables: [], assignments: {}, pinned: [] })
  }

  const updateTables = (next: SeatingTable[]) => {
    const clean = sanitizeAssignments(next, assignments, new Set(people.map(p => p.key)))
    commit({ tables: next, assignments: clean, pinned: pinned.filter(k => clean[k]) })
  }

  // Warn before printing an unfinished plan: unseated people have no table or place card
  const requestPdf = (kind: 'plan' | 'cards') => (unseated.length > 0 ? setConfirmPdf(kind) : exportPdf(kind))

  const exportPdf = async (kind: 'plan' | 'cards') => {
    if (!data) return
    setPdfBusy(kind)
    try {
      const [{ buildSeatingPack, buildPlaceCards, seatingFileName }, { sharePdf }] = await Promise.all([
        import('@/lib/seating-pdf'),
        import('@/lib/share-pdf'),
      ])
      const input = {
        outing: data.outing,
        tables,
        people,
        assignments,
        version: stateRef.current.version,
        updatedAt: stampInfo.updatedAt,
        updatedByName: stampInfo.updatedByName,
      }
      const doc = kind === 'plan' ? await buildSeatingPack(input) : await buildPlaceCards(input)
      await sharePdf(doc, seatingFileName(data.outing.name, input.version, kind === 'plan' ? 'plan' : 'place-cards'), `${data.outing.name} ${kind === 'plan' ? 'seating plan' : 'place cards'}`)
    } catch (e) {
      console.error('Seating PDF failed', e)
      toast({ title: "Couldn't create the PDF", description: 'Please try again.', variant: 'destructive' })
    } finally {
      setPdfBusy(null)
    }
  }

  // ---------- render
  if (loadError) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
        {loadError}
        <Button className="mt-3 w-full min-h-[44px]" variant="outline" onClick={load}>Try again</Button>
      </div>
    )
  }
  if (!data) {
    return <div className="flex items-center justify-center py-16 text-gray-500"><Loader2 className="w-5 h-5 mr-2 animate-spin" /> Loading seating plan…</div>
  }

  const saveLabel =
    saveState === 'saving' ? <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Saving</> :
    saveState === 'saved' ? <><CheckCircle className="w-3.5 h-3.5 text-green-600" /> All changes saved · version {version}</> :
    saveState === 'error' ? <><AlertTriangle className="w-3.5 h-3.5 text-red-600" /> Not saved <button className="underline ml-1" onClick={save}>Retry</button></> :
    version > 0 ? <>Version {version}{stampInfo.updatedByName ? ` · ${stampInfo.updatedByName}` : ''}</> : null

  return (
    <div className="space-y-4 pb-28" data-testid="seating-tab">
      {/* Summary */}
      <div className="rounded-xl border bg-white p-3 sm:p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-gray-700">
            <span className="flex items-center gap-1.5"><Users className="w-4 h-4 text-gray-500" /><strong>{people.length}</strong> people</span>
            <span className="flex items-center gap-1.5"><Armchair className="w-4 h-4 text-gray-500" /><strong>{totalSeats}</strong> seats</span>
            <span data-testid="seating-seated-count"><strong>{people.length - unseated.length}</strong> seated</span>
          </div>
          <div className="flex items-center gap-1.5 text-xs text-gray-500" data-testid="seating-save-state">{saveLabel}</div>
          {loadedAt && (
            <button
              type="button"
              onClick={reloadIfIdle}
              className="ml-auto inline-flex items-center gap-1 min-h-[44px] px-2 text-xs font-medium text-blue-600"
              data-testid="seating-refresh"
              title="Reload bookings and the plan"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Bookings as of {loadedAt.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
            </button>
          )}
        </div>
        {tables.length > 0 && totalSeats < people.length && (
          <p className="mt-2 flex items-center gap-1.5 text-sm text-amber-800"><AlertTriangle className="w-4 h-4" /> {people.length - totalSeats} more seat{people.length - totalSeats > 1 ? 's' : ''} needed. Add a table or more seats.</p>
        )}
      </div>

      {conflict && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900" role="alert">
          <p className="font-semibold">{conflict.message}</p>
          <p className="mt-1">Load their version to carry on. Your last change was not saved.</p>
          <Button className="mt-2 min-h-[44px] w-full sm:w-auto" onClick={() => { applyPlan(conflict.plan); setConflict(null); setSaveState('idle') }}>
            Load latest plan
          </Button>
        </div>
      )}

      {people.length === 0 ? (
        <div className="rounded-xl border bg-white p-6 text-center text-gray-600">
          <Users className="w-8 h-8 mx-auto mb-2 text-gray-300" />
          Nobody has booked yet. The seating plan builds itself from bookings and their guests.
        </div>
      ) : tables.length === 0 ? (
        /* First-time setup */
        <div className="rounded-xl border-2 border-green-200 bg-white p-4 space-y-4" data-testid="seating-setup">
          <div>
            <h3 className="text-base font-semibold text-gray-900">Set up the tables</h3>
            <p className="text-sm text-gray-600">{people.length} people are booked. Members are seated beside their guests; you can move anyone afterwards.</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div><p className="text-sm font-medium text-gray-700 mb-1">Tables</p><Stepper value={setupCount} min={1} max={MAX_TABLES} onChange={setSetupCount} label="tables" /></div>
            <div><p className="text-sm font-medium text-gray-700 mb-1">Seats per table</p><Stepper value={setupSeats} min={MIN_SEATS} max={MAX_SEATS} onChange={setSetupSeats} label="seats" /></div>
            <div><p className="text-sm font-medium text-gray-700 mb-1">Shape</p><ShapeToggle value={setupShape} onChange={setSetupShape} /></div>
          </div>
          <p className={`text-sm ${setupCount * setupSeats >= people.length ? 'text-gray-600' : 'text-amber-800'}`}>
            {setupCount * setupSeats} seats for {people.length} people{setupCount * setupSeats < people.length ? ' - not enough seats yet' : ''}
          </p>
          <Button className="w-full min-h-[48px] text-base bg-green-600 hover:bg-green-700" onClick={createTables} data-testid="seating-create-tables">
            <Sparkles className="w-4 h-4 mr-2" /> Create tables and seat everyone
          </Button>
        </div>
      ) : (
        <>
          {/* Actions: one row of two on phones, one row of four on wider screens */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <Button className="min-h-[44px] bg-green-600 hover:bg-green-700" onClick={() => (Object.keys(assignments).length > pinned.length ? setConfirmArrange(true) : runArrange('all'))} data-testid="seating-auto-arrange">
              <Sparkles className="w-4 h-4 mr-1.5" /> Auto-arrange
            </Button>
            <Button variant="outline" className="min-h-[44px]" onClick={() => setTablesOpen(true)} data-testid="seating-edit-tables">
              <LayoutGrid className="w-4 h-4 mr-1.5" /> Tables
            </Button>
            <Button variant="outline" className="min-h-[44px]" disabled={!!pdfBusy} onClick={() => requestPdf('plan')} data-testid="seating-pdf-plan">
              {pdfBusy === 'plan' ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <FileDown className="w-4 h-4 mr-1.5" />} Plan PDF
            </Button>
            <Button variant="outline" className="min-h-[44px]" disabled={!!pdfBusy} onClick={() => requestPdf('cards')} data-testid="seating-pdf-cards">
              {pdfBusy === 'cards' ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <Tags className="w-4 h-4 mr-1.5" />} Place cards
            </Button>
          </div>
          <Button
            variant="outline"
            className="w-full min-h-[44px] -mt-2 text-red-600 border-red-200 hover:bg-red-50 hover:text-red-700"
            onClick={() => setConfirmReset(true)}
            data-testid="seating-reset"
          >
            <RotateCcw className="w-4 h-4 mr-1.5" /> Reset plan and start again
          </Button>

          {/* Guests who must join their host's table */}
          {waitingForHost.map(w => {
            const host = byKey.get(w.hostKey)
            const names = w.keys.map(k => byKey.get(k)?.name).filter(Boolean).join(' and ')
            const tName = tableName(w.tableId)
            const fits = w.free >= w.keys.length
            const table = tables.find(t => t.id === w.tableId)
            const canAdd = !!table && table.seats + w.keys.length <= MAX_SEATS
            const moveTo = moveWholeParty(tables, w.party, assignments)
            const moveTable = moveTo ? tableName(moveTo[w.hostKey].tableId) : ''
            return (
              <div key={w.party.bookingId} className="rounded-xl border-2 border-red-300 bg-red-50 p-3 space-y-2" data-testid="seating-host-flag" role="alert">
                <p className="flex items-start gap-2 text-sm text-red-900">
                  <AlertTriangle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                  <span>
                    <strong>{names}</strong> {w.keys.length === 1 ? 'needs' : 'need'} to sit with <strong>{host?.name}</strong> at {tName}
                    {fits ? '.' : `, but ${tName} is full.`}
                  </span>
                </p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {fits ? (
                    <Button className="min-h-[44px] bg-green-600 hover:bg-green-700" onClick={() => seatBesideHost(w)} data-testid="seating-flag-seat">
                      Seat them with {host?.name.split(' ')[0]}
                    </Button>
                  ) : (
                    <Button className="min-h-[44px] bg-green-600 hover:bg-green-700" disabled={!canAdd} onClick={() => addSeatsBesideHost(w)} data-testid="seating-flag-add-seat">
                      <Plus className="w-4 h-4 mr-1.5" /> Add {w.keys.length === 1 ? 'a seat' : `${w.keys.length} seats`} at {tName}
                    </Button>
                  )}
                  {moveTo && (
                    <Button variant="outline" className="min-h-[44px]" onClick={() => moveGroup(w)} data-testid="seating-flag-move">
                      Move {host?.name.split(' ')[0]}&apos;s group to {moveTable}
                    </Button>
                  )}
                </div>
                <p className="text-xs text-red-800">Or tap {w.keys.length === 1 ? 'them' : 'one of them'} below, then tap someone at {tName} to swap places.</p>
              </div>
            )
          })}

          {/* Unseated tray */}
          {unseated.length > 0 && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-3" data-testid="seating-unseated">
              <div className="flex items-center justify-between gap-2 mb-2">
                <p className="text-sm font-semibold text-amber-900">Not seated ({unseated.length})</p>
                {totalSeats > Object.keys(assignments).length && (
                  <Button size="sm" className="min-h-[40px] bg-amber-600 hover:bg-amber-700" onClick={() => runArrange('unseated')} data-testid="seating-seat-unseated">
                    Seat them
                  </Button>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                {unseated.map(p => (
                  <button
                    key={p.key}
                    type="button"
                    onClick={() => tapPerson(p.key)}
                    data-person-key={p.key}
                    className={`flex items-center gap-1.5 min-h-[40px] rounded-full border px-3 text-sm bg-white ${selected === p.key ? 'ring-2 ring-green-600 border-green-600' : 'border-amber-300'}`}
                  >
                    <span className="w-2.5 h-2.5 rounded-full" style={{ background: colourOf.get(p.bookingId) }} />
                    {p.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          {!selected && (
            <div className="rounded-xl bg-blue-50 border border-blue-200 px-3 py-2.5 text-blue-900" data-testid="seating-move-hint">
              <p className="flex items-center gap-2 text-sm font-semibold"><Hand className="w-4 h-4 flex-shrink-0" /> Moving people</p>
              <ol className="mt-1.5 space-y-1 text-sm">
                <li className="flex gap-2"><span className="flex-shrink-0 w-5 h-5 rounded-full bg-blue-600 text-white text-xs font-semibold flex items-center justify-center">1</span>Tap the person you want to move</li>
                <li className="flex gap-2"><span className="flex-shrink-0 w-5 h-5 rounded-full bg-blue-600 text-white text-xs font-semibold flex items-center justify-center">2</span>Tap an empty seat to move them, or another person to swap places</li>
              </ol>
              <p className="mt-1.5 text-xs text-blue-800">Works at any table, and after Auto-arrange. Pin people first if they must stay put when you re-arrange.</p>
            </div>
          )}

          {/* Tables */}
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {tables.map((table, tIndex) => {
              const positions = seatPositions(table.shape, table.seats)
              const count = Array.from({ length: table.seats }, (_, s) => occupant.get(`${table.id}#${s}`)).filter(Boolean).length
              return (
                <div key={table.id} className="rounded-xl border bg-white shadow-sm overflow-hidden" data-testid={`seating-table-${tIndex}`}>
                  <div className="flex items-center justify-between px-3 py-2 bg-green-50 border-b">
                    <p className="font-semibold text-gray-900 truncate">{table.name}</p>
                    <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${count === table.seats ? 'bg-green-600 text-white' : 'bg-white text-gray-700 border'}`}>{count}/{table.seats}</span>
                  </div>

                  {/* Diagram: tap a seat dot to select or drop */}
                  <svg viewBox="0 0 100 100" className="w-full max-w-[200px] mx-auto block my-1" role="img" aria-label={`${table.name} layout`}>
                    {table.shape === 'round'
                      ? <circle cx="50" cy="50" r="27" fill="#f5f5f0" stroke="#d6d3c4" />
                      : <rect x="12" y="32" width="76" height="36" rx="3" fill="#f5f5f0" stroke="#d6d3c4" />}
                    {positions.map((pos, seat) => {
                      const key = occupant.get(`${table.id}#${seat}`)
                      const person = key ? byKey.get(key) : undefined
                      const isSel = key && key === selected
                      return (
                        <g key={seat} onClick={() => (key ? tapPerson(key) : tapEmptySeat(table.id, seat))} className="cursor-pointer">
                          <circle
                            cx={pos.x * 100}
                            cy={pos.y * 100}
                            r="6.5"
                            fill={person ? colourOf.get(person.bookingId) : '#ffffff'}
                            stroke={isSel ? '#15803d' : selected && !key ? '#16a34a' : '#9ca3af'}
                            strokeWidth={isSel ? 2 : 0.8}
                            strokeDasharray={selected && !key ? '2 1.5' : undefined}
                          />
                          <text x={pos.x * 100} y={pos.y * 100 + 2} textAnchor="middle" fontSize="5" fill="#374151">{person ? initials(person.name) : seat + 1}</text>
                        </g>
                      )
                    })}
                  </svg>

                  {/* Seat list: the main tap target on phones */}
                  <ol className="divide-y">
                    {Array.from({ length: table.seats }, (_, seat) => {
                      const key = occupant.get(`${table.id}#${seat}`)
                      const person = key ? byKey.get(key) : undefined
                      const isSel = key && key === selected
                      const moved = !!key && justMoved.includes(key)
                      return (
                        <li key={seat}>
                          <button
                            type="button"
                            onClick={() => (key ? tapPerson(key) : tapEmptySeat(table.id, seat))}
                            data-testid={`seat-${tIndex}-${seat}`}
                            data-person-key={key || ''}
                            className={`w-full flex items-center gap-2.5 min-h-[44px] px-3 text-left transition-colors duration-700 ${isSel ? 'bg-green-100 ring-2 ring-inset ring-green-600' : moved ? 'bg-amber-100' : selected && !key ? 'bg-green-50/60' : 'active:bg-gray-100'}`}
                          >
                            <span className="w-6 text-xs text-gray-400 tabular-nums">{seat + 1}</span>
                            {person ? (
                              <>
                                <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: colourOf.get(person.bookingId) }} />
                                <span className="min-w-0 flex-1">
                                  <span className={`block truncate text-sm ${isSel ? 'font-semibold text-green-800' : 'text-gray-900'}`}>{person.name}</span>
                                  {person.isGuest && <span className="block truncate text-xs text-gray-500">Guest of {person.hostName}</span>}
                                </span>
                                {pinnedSet.has(person.key) && <Pin className="w-3.5 h-3.5 text-amber-600 flex-shrink-0" aria-label="Pinned" />}
                                {isSel ? (
                                  <span className="flex-shrink-0 rounded-full bg-green-600 px-2 py-0.5 text-xs font-semibold text-white">Moving</span>
                                ) : selected ? (
                                  <span className="flex-shrink-0 inline-flex items-center gap-1 rounded-full border border-green-600 px-2 py-0.5 text-xs font-medium text-green-700"><ArrowLeftRight className="w-3 h-3" /> Swap</span>
                                ) : (
                                  <ArrowLeftRight className="w-4 h-4 flex-shrink-0 text-gray-300" aria-hidden />
                                )}
                              </>
                            ) : selected ? (
                              <span className="flex-1 flex items-center justify-between">
                                <span className="text-sm text-gray-400">Empty seat</span>
                                <span className="rounded-full bg-green-600 px-2 py-0.5 text-xs font-semibold text-white">Move here</span>
                              </span>
                            ) : (
                              <span className="text-sm text-gray-400">Empty seat</span>
                            )}
                          </button>
                        </li>
                      )
                    })}
                  </ol>
                </div>
              )
            })}
          </div>
        </>
      )}

      {/* Selection bar: sits above the bottom tab bar */}
      {selectedPerson && (
        <div className="fixed left-0 right-0 z-40 bottom-[calc(var(--bottom-nav-height)+env(safe-area-inset-bottom,0px))] desk:bottom-0 border-t bg-white shadow-[0_-4px_16px_rgba(0,0,0,0.08)]" data-testid="seating-selection-bar">
          <div className="max-w-3xl mx-auto px-3 py-2.5">
            <p className="text-sm font-semibold text-gray-900 truncate">Moving {selectedPerson.name}</p>
            <p className="text-xs text-gray-600 truncate">{selectedRef ? `Now at ${tableName(selectedRef.tableId)}, seat ${selectedRef.seat + 1}` : 'Not seated yet'}</p>
            <p className="text-sm font-medium text-green-700 mb-2">Now tap <span className="font-semibold">Move here</span> on an empty seat, or <span className="font-semibold">Swap</span> on a person.</p>
            <div className="grid grid-cols-3 gap-2">
              <Button variant="outline" className="min-h-[44px]" disabled={!selectedRef} onClick={togglePin} data-testid="seating-pin">
                {pinnedSet.has(selectedPerson.key) ? <><PinOff className="w-4 h-4 mr-1" /> Unpin</> : <><Pin className="w-4 h-4 mr-1" /> Pin</>}
              </Button>
              <Button variant="outline" className="min-h-[44px]" disabled={!selectedRef} onClick={unseatSelected} data-testid="seating-unseat">
                <UserMinus className="w-4 h-4 mr-1" /> Unseat
              </Button>
              <Button variant="outline" className="min-h-[44px]" onClick={() => setSelected(null)}>
                <X className="w-4 h-4 mr-1" /> Cancel
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Tables editor */}
      <Dialog open={tablesOpen} onOpenChange={setTablesOpen}>
        <DialogContent className="max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Tables</DialogTitle>
            <DialogDescription>Changes save as you go. Anyone in a removed seat moves to Not seated.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            {tables.map((t, i) => (
              <div key={t.id} className="rounded-lg border p-3 space-y-3">
                <div className="flex items-center gap-2">
                  <Input
                    defaultValue={t.name}
                    maxLength={40}
                    aria-label={`Name of table ${i + 1}`}
                    style={{ fontSize: '16px' }}
                    onBlur={e => {
                      const name = e.target.value.trim() || `Table ${i + 1}`
                      if (name !== t.name) updateTables(tables.map(x => (x.id === t.id ? { ...x, name } : x)))
                    }}
                  />
                  <Button type="button" variant="outline" size="icon" className="h-11 w-11 flex-shrink-0 text-red-600" aria-label={`Remove ${t.name}`} onClick={() => updateTables(tables.filter(x => x.id !== t.id))}>
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <ShapeToggle value={t.shape} onChange={shape => updateTables(tables.map(x => (x.id === t.id ? { ...x, shape } : x)))} />
                  <Stepper value={t.seats} min={MIN_SEATS} max={MAX_SEATS} label={`seats at ${t.name}`} onChange={seats => updateTables(tables.map(x => (x.id === t.id ? { ...x, seats } : x)))} />
                </div>
              </div>
            ))}
            <Button
              type="button"
              variant="outline"
              className="w-full min-h-[44px]"
              disabled={tables.length >= MAX_TABLES}
              onClick={() => updateTables([...tables, { id: newTableId(), name: `Table ${tables.length + 1}`, shape: tables[tables.length - 1]?.shape || 'round', seats: tables[tables.length - 1]?.seats || 10 }])}
              data-testid="seating-add-table"
            >
              <Plus className="w-4 h-4 mr-1.5" /> Add table
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Confirm printing with people unseated */}
      <AlertDialog open={confirmPdf !== null} onOpenChange={open => !open && setConfirmPdf(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{unseated.length} {unseated.length === 1 ? "person isn't" : "people aren't"} seated yet</AlertDialogTitle>
            <AlertDialogDescription>
              {confirmPdf === 'cards'
                ? "They won't get a place card. Seat them first for a complete set."
                : "They'll be listed under \"Not seated yet\" with their meals, but won't be on a table."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="min-h-[44px]">Seat them first</AlertDialogCancel>
            <AlertDialogAction
              className="min-h-[44px]"
              onClick={() => { const kind = confirmPdf; setConfirmPdf(null); if (kind) exportPdf(kind) }}
              data-testid="seating-pdf-anyway"
            >
              Create PDF anyway
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Confirm reset */}
      <AlertDialog open={confirmReset} onOpenChange={setConfirmReset}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Reset the table plan?</AlertDialogTitle>
            <AlertDialogDescription>
              This removes every table and seat, including pinned people, and takes you back to the start so you can set the tables up again. Bookings are not affected.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="min-h-[44px]">Keep current plan</AlertDialogCancel>
            <AlertDialogAction className="min-h-[44px] bg-red-600 hover:bg-red-700" onClick={resetPlan} data-testid="seating-confirm-reset">
              Reset plan
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Confirm re-arrange */}
      <AlertDialog open={confirmArrange} onOpenChange={setConfirmArrange}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Re-arrange everyone?</AlertDialogTitle>
            <AlertDialogDescription>
              This replaces the current plan. {pinned.length ? `${pinned.length} pinned ${pinned.length === 1 ? 'person stays' : 'people stay'} where they are.` : 'Pin anyone you want to keep in place first.'}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="min-h-[44px]">Keep current plan</AlertDialogCancel>
            <AlertDialogAction className="min-h-[44px] bg-green-600 hover:bg-green-700" onClick={() => runArrange('all')} data-testid="seating-confirm-arrange">
              Re-arrange
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
