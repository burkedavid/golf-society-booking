'use client'

import { useState, useEffect, useCallback } from 'react'
import dynamic from 'next/dynamic'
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
import {
  Users,
  Shuffle,
  Save,
  Share2,
  Clock,
  AlertTriangle,
  Check,
  X,
  Loader2,
  UserPlus,
  Trash2,
  ChevronUp,
  Download,
} from 'lucide-react'

const FourBallsPDF = dynamic(
  () => import('@/components/four-balls-pdf').then(mod => ({ default: mod.FourBallsPDF })),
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
}

export function FourBallsTab({ outingId, outingName, outingDate, outingVenue }: FourBallsTabProps) {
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
  const [teeInterval, setTeeInterval] = useState(10)
  const [courseSetup, setCourseSetup] = useState<{
    courseName: string
    teeName: string
    par: number
    courseRating: number | null
    slopeRating: number | null
  } | null>(null)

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
      setHasChanges(false)
      setSelectedPlayer(null)
    } catch {
      toast({ title: 'Error', description: 'Failed to load groups', variant: 'destructive' })
    } finally {
      setLoading(false)
    }
  }, [outingId, toast])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  const handleGenerate = async () => {
    try {
      setGenerating(true)
      const res = await fetch(`/api/admin/outings/${outingId}/four-balls`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'generate' }),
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

  const handlePlayerTap = (groupIndex: number, playerIndex: number) => {
    if (!groups) return

    if (!selectedPlayer) {
      // First tap — select
      setSelectedPlayer({ groupIndex, playerIndex })
      return
    }

    if (selectedPlayer.groupIndex === groupIndex && selectedPlayer.playerIndex === playerIndex) {
      // Tap same player — deselect
      setSelectedPlayer(null)
      return
    }

    // Swap players between groups
    const newGroups = groups.map(g => ({ ...g, players: [...g.players] }))
    const from = newGroups[selectedPlayer.groupIndex].players[selectedPlayer.playerIndex]
    const to = newGroups[groupIndex].players[playerIndex]
    newGroups[selectedPlayer.groupIndex].players[selectedPlayer.playerIndex] = to
    newGroups[groupIndex].players[playerIndex] = from

    setGroups(newGroups)
    setSelectedPlayer(null)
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
    // Add to the group with fewest players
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
      const totalMinutes = hours * 60 + minutes + i * teeInterval
      const h = Math.floor(totalMinutes / 60) % 24
      const m = totalMinutes % 60
      const teeTime = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
      return { ...g, teeTime }
    })
    setGroups(newGroups)
    setHasChanges(true)
  }

  const handleShare = async () => {
    if (!groups) return

    let text = `${outingName} - Playing Groups\n${'='.repeat(40)}\n\n`
    groups.forEach((group, i) => {
      text += `Group ${i + 1}`
      if (group.teeTime) text += ` (${group.teeTime})`
      text += '\n'
      group.players.forEach(p => {
        const badge = p.isGuest ? ' (Guest)' : ''
        text += `  ${p.name} - Hcp ${p.handicap}${badge}\n`
      })
      text += '\n'
    })

    if (navigator.share) {
      try {
        await navigator.share({ title: `${outingName} - Groups`, text })
        return
      } catch {
        // Fall through to clipboard
      }
    }

    try {
      await navigator.clipboard.writeText(text)
      toast({ title: 'Copied', description: 'Groups copied to clipboard' })
    } catch {
      toast({ title: 'Error', description: 'Failed to copy', variant: 'destructive' })
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
        <span className="ml-2 text-gray-600">Loading...</span>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="secondary" className="text-sm">
          <Users className="w-3 h-3 mr-1" />
          {allPlayers.length} players
        </Badge>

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
            <Button
              onClick={() => setConfirmRegenerate(true)}
              disabled={generating}
              variant="outline"
              size="sm"
            >
              <Shuffle className="w-4 h-4 mr-1" />
              Re-generate
            </Button>
            <Button
              onClick={() => setConfirmClear(true)}
              variant="outline"
              size="sm"
              className="text-red-600 hover:text-red-700"
            >
              <Trash2 className="w-4 h-4 mr-1" />
              Clear
            </Button>
          </>
        )}
      </div>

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
                      <span className="text-sm text-amber-700">
                        {p.name} (Hcp {p.handicap})
                      </span>
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 text-xs"
                        onClick={() => handleAddUngrouped(p)}
                      >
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
          <Button
            size="sm"
            variant="ghost"
            className="text-white hover:bg-blue-700 h-7"
            onClick={() => setSelectedPlayer(null)}
          >
            <X className="w-4 h-4" />
          </Button>
        </div>
      )}

      {/* Tee sheet auto-fill */}
      {groups && (
        <Card className="border-blue-200 bg-blue-50/50">
          <CardContent className="p-3">
            <div className="flex flex-wrap items-end gap-3">
              <div className="flex-1 min-w-[120px]">
                <label className="text-xs font-medium text-gray-600 mb-1 block">Start time</label>
                <Input
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="h-9 bg-white"
                  style={{ fontSize: '16px' }}
                />
              </div>
              <div className="w-24">
                <label className="text-xs font-medium text-gray-600 mb-1 block">Interval (min)</label>
                <Input
                  type="number"
                  min={5}
                  max={30}
                  value={teeInterval}
                  onChange={(e) => setTeeInterval(Number(e.target.value) || 10)}
                  className="h-9 bg-white"
                  style={{ fontSize: '16px' }}
                />
              </div>
              <Button
                onClick={applyTeeTimes}
                size="sm"
                className="h-9 bg-blue-600 hover:bg-blue-700"
              >
                <Clock className="w-4 h-4 mr-1" />
                Apply Tee Times
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Group cards */}
      {groups && groups.map((group, groupIndex) => (
        <Card
          key={group.id}
          className="border shadow-sm"
        >
          <CardHeader className="p-3 pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base font-semibold">
                Group {groupIndex + 1}
                <span className="text-xs font-normal text-gray-500 ml-2">
                  ({group.players.length} players)
                </span>
              </CardTitle>
              <div className="flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-gray-400" />
                <Input
                  type="time"
                  value={group.teeTime || ''}
                  onChange={(e) => handleTeeTimeChange(groupIndex, e.target.value)}
                  className="w-24 h-8 text-sm"
                  placeholder="Tee time"
                  style={{ fontSize: '16px' }}
                />
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {group.players.map((player, playerIndex) => {
              const isSelected =
                selectedPlayer?.groupIndex === groupIndex &&
                selectedPlayer?.playerIndex === playerIndex
              const isOtherSelected = selectedPlayer !== null && !isSelected

              return (
                <button
                  key={player.id}
                  type="button"
                  className={`w-full flex items-center justify-between px-3 py-3 text-left border-t transition-colors min-h-[44px]
                    ${isSelected ? 'bg-blue-50 ring-2 ring-blue-500 ring-inset' : ''}
                    ${isOtherSelected ? 'hover:bg-green-50 active:bg-green-100 cursor-pointer' : 'hover:bg-gray-50 active:bg-gray-100'}
                  `}
                  onClick={() => handlePlayerTap(groupIndex, playerIndex)}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <ProfileAvatar
                      user={{ name: player.name, profileImageUrl: player.profileImageUrl }}
                      size="sm"
                    />
                    <span className="text-sm font-medium truncate">{player.name}</span>
                    {player.isGuest && (() => {
                      // Find the member who brought this guest (same bookingId, not a guest)
                      const allGroupPlayers = groups!.flatMap(g => g.players)
                      const host = allGroupPlayers.find(p => p.bookingId === player.bookingId && !p.isGuest)
                      const hostName = host ? host.name.split(' ')[0] : null
                      return (
                        <Badge variant="outline" className="text-xs px-1.5 py-0 border-orange-300 text-orange-600 flex-shrink-0">
                          {hostName ? `${hostName}'s Guest` : 'Guest'}
                        </Badge>
                      )
                    })()}
                    {player.memberNumber && (
                      <span className="text-xs text-gray-400 flex-shrink-0">{player.memberNumber}</span>
                    )}
                  </div>
                  <Badge
                    variant="secondary"
                    className={`text-xs flex-shrink-0 ml-2 ${
                      player.handicap <= 10 ? 'bg-green-100 text-green-800' :
                      player.handicap <= 20 ? 'bg-blue-100 text-blue-800' :
                      'bg-orange-100 text-orange-800'
                    }`}
                  >
                    {player.handicap}
                  </Badge>
                </button>
              )
            })}
          </CardContent>
        </Card>
      ))}

      {/* No groups yet message */}
      {!groups && allPlayers.length > 0 && (
        <Card className="border-dashed border-2 border-gray-300">
          <CardContent className="p-8 text-center text-gray-500">
            <Users className="w-8 h-8 mx-auto mb-2 opacity-50" />
            <p className="text-sm">Tap &quot;Generate Groups&quot; to create playing groups</p>
            <p className="text-xs mt-1 text-gray-400">Players are sorted by handicap then shuffled within an 8-stroke range, so you get similar abilities in each group but different pairings every outing — guests always play with the member who brought them</p>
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

      {/* Sticky bottom bar */}
      {groups && (
        <div className="sticky bottom-0 bg-white/95 backdrop-blur-sm border-t p-3 -mx-4 sm:-mx-6 px-4 sm:px-6 flex gap-2 z-10">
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
                <span className="hidden sm:inline">Share & Export</span>
                <span className="sm:hidden">Export</span>
                <ChevronUp className="w-3 h-3 ml-0.5 opacity-50" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" side="top" className="w-64">
              <button
                onClick={handleShare}
                className="relative flex cursor-default select-none items-center rounded-sm px-2 py-2.5 text-sm outline-none transition-colors hover:bg-accent focus:bg-accent w-full min-h-[44px]"
              >
                <Share2 className="w-4 h-4 mr-3 flex-shrink-0" />
                <div className="text-left">
                  <div className="font-medium">Share Groups</div>
                  <div className="text-xs text-muted-foreground">Copy or share as text</div>
                </div>
              </button>
              <DropdownMenuSeparator />
              <FourBallsPDF
                groups={groups}
                outingName={outingName}
                outingDate={outingDate}
                outingVenue={outingVenue}
                courseSetup={courseSetup}
                asMenuItem
              />
              <DropdownMenuSeparator />
              <ScorecardLabelsPDF
                groups={groups}
                outingName={outingName}
                outingDate={outingDate}
                courseSetup={courseSetup}
                asMenuItem
              />
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      )}

      {/* Confirm re-generate dialog */}
      <AlertDialog open={confirmRegenerate} onOpenChange={setConfirmRegenerate}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Re-generate groups?</AlertDialogTitle>
            <AlertDialogDescription>
              This will replace the current groups with a new random arrangement.
              Any manual swaps and tee times will be lost.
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

      {/* Confirm clear dialog */}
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
