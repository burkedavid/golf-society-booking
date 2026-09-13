'use client'

import { useState, useEffect, useCallback } from 'react'
import dynamic from 'next/dynamic'
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  useSensor,
  useSensors,
  useDraggable,
  useDroppable,
  type DragStartEvent,
  type DragEndEvent,
} from '@dnd-kit/core'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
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
import { ProfileAvatar } from '@/components/profile-avatar'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { calculatePlayingHandicap } from '@/lib/stableford'
import {
  Users,
  Shuffle,
  Save,
  Clock,
  AlertTriangle,
  X,
  Loader2,
  UserPlus,
  Trash2,
  ChevronUp,
  ChevronDown,
  Download,
  GripVertical,
} from 'lucide-react'

const FourBallsPDF = dynamic(
  () => import('@/components/four-balls-pdf').then(mod => ({ default: mod.FourBallsPDF })),
  { ssr: false }
)

const MealOrdersPDF = dynamic(
  () => import('@/components/meal-orders-pdf').then(mod => ({ default: mod.MealOrdersPDF })),
  { ssr: false }
)

const ScorecardLabelsPDF = dynamic(
  () => import('@/components/scorecard-labels-pdf').then(mod => ({ default: mod.ScorecardLabelsPDF })),
  { ssr: false }
)

interface FourBallPlayer {
  id: string
  name: string
  handicap: number
  isGuest: boolean
  bookingId: string
  memberNumber: string | null
  profileImageUrl: string | null
}

interface FourBallGroup {
  id: string
  teeTime: string | null
  players: FourBallPlayer[]
}

interface FourBallsTabProps {
  outingId: string
  outingName: string
  outingDate?: string
  outingVenue?: string
  /** Fires when unsaved group changes appear / are saved or discarded */
  onDirtyChange?: (dirty: boolean) => void
}

// ─── Draggable player row ─────────────────────────────────────────────────────

interface DraggablePlayerRowProps {
  player: FourBallPlayer
  groupIndex: number
  playerIndex: number
  isSelected: boolean
  isOtherSelected: boolean
  isDraggingAny: boolean
  allGroups: FourBallGroup[]
  courseSetup: { courseName: string; teeName: string; par: number; courseRating: number | null; slopeRating: number | null; holeCount?: number } | null
  onTap: (groupIndex: number, playerIndex: number) => void
}

function DraggablePlayerRow({
  player, groupIndex, playerIndex,
  isSelected, isOtherSelected, isDraggingAny,
  allGroups, courseSetup, onTap,
}: DraggablePlayerRowProps) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: player.bookingId,
    data: { groupIndex, playerIndex },
  })

  return (
    <div ref={setNodeRef}>
      <button
        type="button"
        className={`w-full flex items-center justify-between px-3 py-3 text-left border-t transition-colors min-h-[44px]
          ${isDragging ? 'opacity-40' : ''}
          ${isSelected ? 'bg-blue-50 ring-2 ring-blue-500 ring-inset' : ''}
          ${isOtherSelected ? 'hover:bg-green-50 active:bg-green-100 cursor-pointer' : 'hover:bg-gray-50 active:bg-gray-100'}
        `}
        onClick={() => onTap(groupIndex, playerIndex)}
        {...attributes}
        {...listeners}
      >
        <div className="flex items-center gap-2 min-w-0">
          <GripVertical className="w-3.5 h-3.5 text-gray-300 flex-shrink-0 touch-none" aria-hidden />
          <ProfileAvatar
            user={{ name: player.name, profileImageUrl: player.profileImageUrl }}
            size="sm"
          />
          <div className="min-w-0">
            <span className="text-sm font-medium truncate block">{player.name}</span>
            {player.isGuest && (() => {
              const host = allGroups.flatMap(g => g.players).find(p => p.bookingId === player.bookingId && !p.isGuest)
              const hostName = host ? host.name.split(' ')[0] : null
              return (
                <span className="text-[11px] text-orange-600">
                  {hostName ? `${hostName}'s Guest` : 'Guest'}
                </span>
              )
            })()}
          </div>
        </div>
        <div className="flex items-center gap-1.5 flex-shrink-0 ml-2">
          <Badge
            variant="secondary"
            className="text-xs bg-gray-100 text-gray-600"
            title="Official Handicap Index"
          >
            {player.handicap.toFixed(1)}
          </Badge>
          {courseSetup && (() => {
            const ph = calculatePlayingHandicap(
              player.handicap,
              courseSetup.courseRating || courseSetup.par,
              courseSetup.slopeRating || 113,
              courseSetup.par,
              courseSetup.holeCount ?? 18
            )
            return (
              <Badge
                className={`text-xs font-bold ${
                  ph <= 10 ? 'bg-green-100 text-green-800' :
                  ph <= 20 ? 'bg-blue-100 text-blue-800' :
                  'bg-orange-100 text-orange-800'
                }`}
                title="Playing Handicap"
              >
                PH {ph}
              </Badge>
            )
          })()}
        </div>
      </button>
    </div>
  )
}

// ─── Droppable group card ─────────────────────────────────────────────────────

type CourseSetup = {
  courseName: string
  teeName: string
  par: number
  courseRating: number | null
  slopeRating: number | null
} | null

function DroppableGroupCard({
  group, groupIndex, isFirst, isLast,
  isDraggingAny, selectedPlayer, allGroups, courseSetup,
  onTap, onMoveGroup, onTeeTimeChange,
}: {
  group: FourBallGroup
  groupIndex: number
  isFirst: boolean
  isLast: boolean
  isDraggingAny: boolean
  selectedPlayer: { groupIndex: number; playerIndex: number } | null
  allGroups: FourBallGroup[]
  courseSetup: CourseSetup
  onTap: (groupIndex: number, playerIndex: number) => void
  onMoveGroup: (fromIndex: number, direction: 'up' | 'down') => void
  onTeeTimeChange: (groupIndex: number, value: string) => void
}) {
  const isFull = group.players.length >= 4
  const { setNodeRef, isOver } = useDroppable({
    id: `group-${groupIndex}`,
    disabled: isFull,
  })

  const showDropZone = isDraggingAny && !isFull
  const cardBorder = showDropZone && isOver
    ? 'border-green-400 shadow-md'
    : 'border shadow-sm'

  return (
    <Card className={`transition-all ${cardBorder}`}>
      <CardHeader className="p-3 pb-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <div className="flex flex-col">
              <Button
                variant="ghost" size="sm" className="h-5 w-5 p-0"
                onClick={() => onMoveGroup(groupIndex, 'up')}
                disabled={isFirst}
                title="Move group earlier"
              >
                <ChevronUp className="w-3.5 h-3.5" />
              </Button>
              <Button
                variant="ghost" size="sm" className="h-5 w-5 p-0"
                onClick={() => onMoveGroup(groupIndex, 'down')}
                disabled={isLast}
                title="Move group later"
              >
                <ChevronDown className="w-3.5 h-3.5" />
              </Button>
            </div>
            <CardTitle className="text-base font-semibold">
              Group {groupIndex + 1}
              <span className="text-xs font-normal text-gray-500 ml-2">
                ({group.players.length} players)
              </span>
              {isDraggingAny && isFull && (
                <span className="ml-2 text-xs font-normal text-red-400">Full</span>
              )}
            </CardTitle>
          </div>
          <div className="flex items-center gap-1">
            <Clock className="w-3.5 h-3.5 text-gray-400" />
            <Input
              type="time"
              value={group.teeTime || ''}
              onChange={(e) => onTeeTimeChange(groupIndex, e.target.value)}
              className="w-24 h-8 text-sm"
              placeholder="Tee time"
              style={{ fontSize: '16px' }}
            />
          </div>
        </div>
      </CardHeader>

      <CardContent className="p-0" ref={setNodeRef}>
        {group.players.map((player, playerIndex) => {
          const isSelected = selectedPlayer?.groupIndex === groupIndex && selectedPlayer?.playerIndex === playerIndex
          const isOtherSelected = selectedPlayer !== null && !isSelected
          return (
            <DraggablePlayerRow
              key={player.id}
              player={player}
              groupIndex={groupIndex}
              playerIndex={playerIndex}
              isSelected={isSelected}
              isOtherSelected={isOtherSelected}
              isDraggingAny={isDraggingAny}
              allGroups={allGroups}
              courseSetup={courseSetup}
              onTap={onTap}
            />
          )
        })}

        {/* Drop target indicator — only shown while a drag is active */}
        {showDropZone && (
          <div className={`border-t border-dashed py-2.5 text-xs text-center transition-colors ${
            isOver
              ? 'border-green-400 bg-green-50 text-green-700 font-medium'
              : 'border-gray-300 text-gray-400'
          }`}>
            {isOver ? '↓ Drop to move here' : 'Drop player here'}
          </div>
        )}
      </CardContent>
    </Card>
  )
}

// ─── Main component ───────────────────────────────────────────────────────────

export function FourBallsTab({ outingId, outingName, outingDate, outingVenue, onDirtyChange }: FourBallsTabProps) {
  const { toast } = useToast()
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [generating, setGenerating] = useState(false)
  const [groups, setGroups] = useState<FourBallGroup[] | null>(null)
  const [allPlayers, setAllPlayers] = useState<FourBallPlayer[]>([])
  const [ungroupedPlayers, setUngroupedPlayers] = useState<FourBallPlayer[]>([])
  const [hasChanges, setHasChanges] = useState(false)
  const [selectedPlayer, setSelectedPlayer] = useState<{ groupIndex: number; playerIndex: number } | null>(null)
  const [confirmRegenerate, setConfirmRegenerate] = useState(false)
  const [confirmClear, setConfirmClear] = useState(false)
  const [startTime, setStartTime] = useState('08:00')
  const [teeIntervalStr, setTeeIntervalStr] = useState('10')
  const [jitterStr, setJitterStr] = useState('4')
  const [mealsByBookingId, setMealsByBookingId] = useState<Record<string, { memberMeals: string; guestMeals: string; guests: string }>>({})
  const [courseSetup, setCourseSetup] = useState<CourseSetup>(null)

  // Drag state
  const [activeDragInfo, setActiveDragInfo] = useState<{ player: FourBallPlayer; groupIndex: number } | null>(null)

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } })
  )

  const fetchData = useCallback(async () => {
    try {
      setLoading(true)
      const res = await fetch(`/api/admin/outings/${outingId}/four-balls`)
      if (!res.ok) throw new Error('Failed to fetch')
      const data = await res.json()
      setAllPlayers(data.players)
      setGroups(data.groups)
      setUngroupedPlayers(data.ungroupedPlayers || [])
      setCourseSetup(data.courseSetup || null)
      setMealsByBookingId(data.mealsByBookingId || {})
      setHasChanges(false)
      setSelectedPlayer(null)
    } catch {
      toast({ title: 'Error', description: 'Failed to load groups', variant: 'destructive' })
    } finally {
      setLoading(false)
    }
  }, [outingId, toast])

  useEffect(() => { fetchData() }, [fetchData])

  // Parent guards tab switches (this tab unmounts on switch); reset on unmount
  useEffect(() => {
    onDirtyChange?.(hasChanges)
  }, [hasChanges, onDirtyChange])
  useEffect(() => () => onDirtyChange?.(false), [onDirtyChange])

  useEffect(() => {
    if (!hasChanges) return
    const handleBeforeUnload = (e: BeforeUnloadEvent) => { e.preventDefault() }
    window.addEventListener('beforeunload', handleBeforeUnload)
    return () => window.removeEventListener('beforeunload', handleBeforeUnload)
  }, [hasChanges])

  const handleGenerate = async () => {
    try {
      setGenerating(true)
      const jitter = Math.max(0, Math.min(20, parseInt(jitterStr) || 4))
      const res = await fetch(`/api/admin/outings/${outingId}/four-balls`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'generate', jitter }),
      })
      if (!res.ok) throw new Error('Failed to generate')
      const data = await res.json()
      setGroups(data.groups)
      setUngroupedPlayers([])
      setHasChanges(false)
      setSelectedPlayer(null)
      toast({ title: 'Groups generated', description: `${data.groups.length} groups created` })
    } catch {
      toast({ title: 'Error', description: 'Failed to generate groups', variant: 'destructive' })
    } finally {
      setGenerating(false)
      setConfirmRegenerate(false)
    }
  }

  const handleSave = async () => {
    if (!groups) return
    try {
      setSaving(true)
      const res = await fetch(`/api/admin/outings/${outingId}/four-balls`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'save', groups }),
      })
      if (!res.ok) throw new Error('Failed to save')
      setHasChanges(false)
      toast({ title: 'Saved', description: 'Groups saved successfully' })
    } catch {
      toast({ title: 'Error', description: 'Failed to save groups', variant: 'destructive' })
    } finally {
      setSaving(false)
    }
  }

  const handleClear = async () => {
    try {
      const res = await fetch(`/api/admin/outings/${outingId}/four-balls`, { method: 'DELETE' })
      if (!res.ok) throw new Error('Failed to clear')
      setGroups(null)
      setUngroupedPlayers([])
      setHasChanges(false)
      setSelectedPlayer(null)
      toast({ title: 'Cleared', description: 'Groups have been cleared' })
    } catch {
      toast({ title: 'Error', description: 'Failed to clear groups', variant: 'destructive' })
    } finally {
      setConfirmClear(false)
    }
  }

  // Click-to-swap (unchanged)
  const handlePlayerTap = (groupIndex: number, playerIndex: number) => {
    if (!groups) return
    if (!selectedPlayer) {
      setSelectedPlayer({ groupIndex, playerIndex })
      return
    }
    if (selectedPlayer.groupIndex === groupIndex && selectedPlayer.playerIndex === playerIndex) {
      setSelectedPlayer(null)
      return
    }
    const newGroups = groups.map(g => ({ ...g, players: [...g.players] }))
    const from = newGroups[selectedPlayer.groupIndex].players[selectedPlayer.playerIndex]
    const to = newGroups[groupIndex].players[playerIndex]
    newGroups[selectedPlayer.groupIndex].players[selectedPlayer.playerIndex] = to
    newGroups[groupIndex].players[playerIndex] = from
    setGroups(newGroups)
    setSelectedPlayer(null)
    setHasChanges(true)
  }

  // Drag-to-move handlers
  const handleDragStart = (event: DragStartEvent) => {
    if (!groups) return
    const { groupIndex, playerIndex } = event.active.data.current as { groupIndex: number; playerIndex: number }
    setActiveDragInfo({ player: groups[groupIndex].players[playerIndex], groupIndex })
    setSelectedPlayer(null) // clear any pending swap when drag starts
  }

  const handleDragEnd = (event: DragEndEvent) => {
    setActiveDragInfo(null)
    const { active, over } = event
    if (!over || !groups) return

    const { groupIndex: sourceGroupIndex, playerIndex: sourcePlayerIndex } =
      active.data.current as { groupIndex: number; playerIndex: number }

    const match = over.id.toString().match(/^group-(\d+)$/)
    if (!match) return
    const targetGroupIndex = parseInt(match[1])

    if (sourceGroupIndex === targetGroupIndex) return
    if (groups[targetGroupIndex].players.length >= 4) return

    const newGroups = groups.map(g => ({ ...g, players: [...g.players] }))
    const [movedPlayer] = newGroups[sourceGroupIndex].players.splice(sourcePlayerIndex, 1)
    newGroups[targetGroupIndex].players.push(movedPlayer)

    setGroups(newGroups)
    setHasChanges(true)
  }

  const handleTeeTimeChange = (groupIndex: number, value: string) => {
    if (!groups) return
    const newGroups = [...groups]
    newGroups[groupIndex] = { ...newGroups[groupIndex], teeTime: value || null }
    setGroups(newGroups)
    setHasChanges(true)
  }

  const handleAddUngrouped = (player: FourBallPlayer) => {
    if (!groups || groups.length === 0) return
    const newGroups = groups.map(g => ({ ...g, players: [...g.players] }))
    const smallest = newGroups.reduce((min, g, i) =>
      g.players.length < newGroups[min].players.length ? i : min, 0)
    newGroups[smallest].players.push(player)
    setGroups(newGroups)
    setUngroupedPlayers(prev => prev.filter(p => p.id !== player.id))
    setHasChanges(true)
  }

  const applyTeeTimes = () => {
    if (!groups) return
    const [hours, minutes] = startTime.split(':').map(Number)
    const newGroups = groups.map((g, i) => {
      const interval = parseInt(teeIntervalStr) || 10
      const totalMinutes = hours * 60 + minutes + i * interval
      const h = Math.floor(totalMinutes / 60) % 24
      const m = totalMinutes % 60
      return { ...g, teeTime: `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}` }
    })
    setGroups(newGroups)
    setHasChanges(true)
  }

  const handleMoveGroup = (fromIndex: number, direction: 'up' | 'down') => {
    if (!groups) return
    const toIndex = direction === 'up' ? fromIndex - 1 : fromIndex + 1
    if (toIndex < 0 || toIndex >= groups.length) return
    const newGroups = [...groups]
    const fromTeetime = newGroups[fromIndex].teeTime
    const toTeetime = newGroups[toIndex].teeTime
    ;[newGroups[fromIndex], newGroups[toIndex]] = [newGroups[toIndex], newGroups[fromIndex]]
    newGroups[fromIndex] = { ...newGroups[fromIndex], teeTime: fromTeetime }
    newGroups[toIndex] = { ...newGroups[toIndex], teeTime: toTeetime }
    setGroups(newGroups)
    setHasChanges(true)
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
        <span className="ml-2 text-gray-600">Loading...</span>
      </div>
    )
  }

  const isDraggingAny = activeDragInfo !== null

  return (
    <div className="space-y-4 pb-20">
      {/* Header */}
      <div className="flex items-center gap-2 flex-wrap">
        <Badge variant="secondary" className="text-sm">
          <Users className="w-3 h-3 mr-1" />
          {allPlayers.length}
        </Badge>

        <div className="flex items-center gap-1 bg-white rounded-md border px-2 h-9">
          <span className="text-xs text-gray-500 whitespace-nowrap">Mix ±</span>
          <Input
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            value={jitterStr}
            onChange={(e) => setJitterStr(e.target.value.replace(/[^0-9]/g, ''))}
            className="h-7 bg-transparent border-0 p-0 w-8 text-center shadow-none focus-visible:ring-0"
            style={{ fontSize: '16px' }}
          />
        </div>

        {!groups ? (
          <Button
            onClick={handleGenerate}
            disabled={generating || allPlayers.length === 0}
            className="bg-blue-600 hover:bg-blue-700"
            size="sm"
          >
            {generating ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : <Shuffle className="w-4 h-4 mr-1" />}
            Generate Groups
          </Button>
        ) : (
          <>
            <Button onClick={() => setConfirmRegenerate(true)} disabled={generating} variant="outline" size="sm">
              <Shuffle className="w-4 h-4 sm:mr-1" />
              <span className="hidden sm:inline">Re-generate</span>
            </Button>
            <Button onClick={() => setConfirmClear(true)} variant="outline" size="sm" className="text-red-600 hover:text-red-700">
              <Trash2 className="w-4 h-4 sm:mr-1" />
              <span className="hidden sm:inline">Clear</span>
            </Button>
          </>
        )}
      </div>
      <p className="text-xs text-gray-500 -mt-2 ml-1">
        Mix: handicap shuffle range. 0 = strict order, 4 = default, 10+ = very mixed.
      </p>

      {/* Ungrouped players warning */}
      {ungroupedPlayers.length > 0 && (
        <Card className="border-amber-300 bg-amber-50">
          <CardContent className="p-3">
            <div className="flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600 mt-0.5 flex-shrink-0" />
              <div>
                <p className="text-sm font-medium text-amber-800">
                  {ungroupedPlayers.length} new player{ungroupedPlayers.length > 1 ? 's' : ''} not in groups
                </p>
                <div className="mt-2 space-y-1">
                  {ungroupedPlayers.map(p => (
                    <div key={p.id} className="flex items-center justify-between">
                      <span className="text-sm text-amber-700">{p.name} (Hcp {p.handicap})</span>
                      <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => handleAddUngrouped(p)}>
                        <UserPlus className="w-3 h-3 mr-1" />
                        Add
                      </Button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Selected player floating bar */}
      {selectedPlayer && groups && (
        <div className="sticky top-0 z-10 bg-blue-600 text-white rounded-lg p-3 flex items-center justify-between shadow-lg">
          <span className="text-sm font-medium">
            Selected: {groups[selectedPlayer.groupIndex].players[selectedPlayer.playerIndex].name} — tap another to swap
          </span>
          <Button size="sm" variant="ghost" className="text-white hover:bg-blue-700 h-7" onClick={() => setSelectedPlayer(null)}>
            <X className="w-4 h-4" />
          </Button>
        </div>
      )}

      {/* Tee sheet auto-fill */}
      {groups && (
        <Card className="border-blue-200 bg-blue-50/50">
          <CardContent className="p-3">
            <div className="flex items-center gap-1.5">
              <div className="flex items-center gap-1 bg-white rounded-md border px-1.5 h-10 flex-shrink-0">
                <span className="text-[11px] text-gray-500">Start</span>
                <Input
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="h-8 bg-transparent border-0 p-0 w-[4.5rem] shadow-none focus-visible:ring-0"
                  style={{ fontSize: '16px' }}
                />
              </div>
              <div className="flex items-center gap-1 bg-white rounded-md border px-1.5 h-10 w-16 flex-shrink-0">
                <span className="text-[11px] text-gray-500">Gap</span>
                <Input
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  value={teeIntervalStr}
                  onChange={(e) => setTeeIntervalStr(e.target.value.replace(/[^0-9]/g, ''))}
                  className="h-8 bg-transparent border-0 p-0 text-center shadow-none focus-visible:ring-0"
                  style={{ fontSize: '16px' }}
                />
              </div>
              <Button onClick={applyTeeTimes} className="h-10 bg-blue-600 hover:bg-blue-700 px-4" size="sm">
                <Clock className="w-4 h-4 mr-1" />
                Apply
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Group cards — wrapped in DndContext */}
      {groups && (
        <DndContext
          sensors={sensors}
          onDragStart={handleDragStart}
          onDragEnd={handleDragEnd}
        >
          <div className="space-y-4">
            {groups.map((group, groupIndex) => (
              <DroppableGroupCard
                key={group.id}
                group={group}
                groupIndex={groupIndex}
                isFirst={groupIndex === 0}
                isLast={groupIndex === groups.length - 1}
                isDraggingAny={isDraggingAny}
                selectedPlayer={selectedPlayer}
                allGroups={groups}
                courseSetup={courseSetup}
                onTap={handlePlayerTap}
                onMoveGroup={handleMoveGroup}
                onTeeTimeChange={handleTeeTimeChange}
              />
            ))}
          </div>

          {/* Floating ghost that follows the cursor/finger during drag */}
          <DragOverlay dropAnimation={null}>
            {activeDragInfo ? (
              <div className="bg-white border-2 border-blue-400 rounded-lg shadow-xl px-3 py-2 text-sm font-medium text-gray-800 flex items-center gap-2 pointer-events-none">
                <GripVertical className="w-3.5 h-3.5 text-gray-400" />
                {activeDragInfo.player.name}
              </div>
            ) : null}
          </DragOverlay>
        </DndContext>
      )}

      {/* No groups yet */}
      {!groups && allPlayers.length > 0 && (
        <Card className="border-dashed border-2 border-gray-300">
          <CardContent className="p-8 text-center text-gray-500">
            <Users className="w-8 h-8 mx-auto mb-2 opacity-50" />
            <p className="text-sm">Tap &quot;Generate Groups&quot; to create playing groups</p>
            <p className="text-xs mt-1 text-gray-400">Players are grouped by average handicap with a small shuffle, so you get similar abilities in each group but different pairings every outing — guests always play with the member who brought them</p>
          </CardContent>
        </Card>
      )}

      {allPlayers.length === 0 && (
        <Card className="border-dashed border-2 border-gray-300">
          <CardContent className="p-8 text-center text-gray-500">
            <Users className="w-8 h-8 mx-auto mb-2 opacity-50" />
            <p className="text-sm">No bookings yet — groups will be available once members book</p>
          </CardContent>
        </Card>
      )}

      {/* Fixed bottom bar */}
      {groups && (
        <div className="fixed bottom-0 left-0 right-0 bg-white/95 backdrop-blur-sm border-t p-3 px-4 sm:px-6 flex gap-2 z-50">
          <Button
            onClick={handleSave}
            disabled={!hasChanges || saving}
            className="flex-1 bg-green-600 hover:bg-green-700"
          >
            {saving ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : <Save className="w-4 h-4 mr-1" />}
            Save
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm" className="gap-1">
                <Download className="w-4 h-4" />
                <span className="hidden sm:inline">Export</span>
                <span className="sm:hidden">Export</span>
                <ChevronUp className="w-3 h-3 ml-0.5 opacity-50" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" side="top" className="w-64">
              <FourBallsPDF groups={groups} outingName={outingName} outingDate={outingDate} outingVenue={outingVenue} courseSetup={courseSetup} asMenuItem />
              <DropdownMenuSeparator />
              <ScorecardLabelsPDF groups={groups} outingName={outingName} outingDate={outingDate} courseSetup={courseSetup} asMenuItem />
              <DropdownMenuSeparator />
              <MealOrdersPDF groups={groups} outingName={outingName} outingDate={outingDate} mealsByBookingId={mealsByBookingId} asMenuItem />
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      )}

      {/* Confirm re-generate */}
      <AlertDialog open={confirmRegenerate} onOpenChange={setConfirmRegenerate}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Re-generate groups?</AlertDialogTitle>
            <AlertDialogDescription>
              This will replace the current groups with a new random arrangement. Any manual swaps and tee times will be lost.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleGenerate} className="bg-blue-600 hover:bg-blue-700">
              {generating ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : <Shuffle className="w-4 h-4 mr-1" />}
              Re-generate
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Confirm clear */}
      <AlertDialog open={confirmClear} onOpenChange={setConfirmClear}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Clear all groups?</AlertDialogTitle>
            <AlertDialogDescription>
              This will remove all groups and tee times. You can generate new groups at any time.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleClear} className="bg-red-600 hover:bg-red-700">
              <Trash2 className="w-4 h-4 mr-1" />
              Clear
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
