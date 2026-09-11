'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useMobileDialog } from '@/hooks/use-mobile-dialog'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { ClientUserMenu } from '@/components/client-user-menu'
import { MemberSearchSelect } from '@/components/member-search-select'
import {
  Trophy,
  Users,
  Calendar,
  Clock,
  UserPlus,
  Trash2,
  Zap,
  GitBranch,
  Loader2,
  Home,
  Phone,
  Mail,
  Edit,
  Pencil,
  Link2
} from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { formatDateUK } from '@/lib/utils'
import { useToast } from '@/components/ui/use-toast'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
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
import dynamic from 'next/dynamic'

const CompetitionBracket = dynamic(
  () => import('@/components/competition-bracket').then(mod => ({ default: mod.CompetitionBracket })),
  { loading: () => <div className="flex items-center justify-center py-12"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-green-600"></div></div> }
)
const ManualDrawBuilder = dynamic(
  () => import('@/components/manual-draw-builder').then(mod => ({ default: mod.ManualDrawBuilder })),
  { loading: () => <div className="flex items-center justify-center py-8"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-green-600"></div></div> }
)
import { CompetitionAnnounceButton } from '@/components/competition-announce-button'

interface Entry {
  id: string
  enteredAt: string
  enteredByAdmin: boolean
  placeholderName?: string | null
  placeholderHandicap?: number | null
  user?: {
    id: string
    name: string
    email: string
    memberNumber: string
    handicap: number
    phone: string | null
    profileImageUrl: string | null
  } | null
}

interface Match {
  id: string
  roundNumber: number
  matchNumber: number
  player1Id: string | null
  player2Id: string | null
  winnerId: string | null
  status: string
  resultNotes: string | null
  roundDeadline: string | null
  scheduledDate: string | null
  completedAt: string | null
  player1: { id: string; name: string; memberNumber: string | null; handicap: number | null; profileImageUrl: string | null } | null
  player2: { id: string; name: string; memberNumber: string | null; handicap: number | null; profileImageUrl: string | null } | null
  winner: { id: string; name: string; memberNumber: string | null; handicap: number | null; profileImageUrl?: string | null } | null
}

interface Competition {
  id: string
  name: string
  description: string | null
  status: string
  startDate: string
  endDate: string | null
  entryDeadline: string
  maxEntries: number | null
  drawGeneratedAt: string | null
  entries: Entry[]
  matches: Match[]
  creator: { name: string } | null
}

interface AdminCompetitionDetailClientProps {
  competition: Competition
}

export function AdminCompetitionDetailClient({ competition: initialCompetition }: AdminCompetitionDetailClientProps) {
  const [competition, setCompetition] = useState(initialCompetition)

  // Default to bracket if draw has been made, otherwise entries
  const defaultTab = initialCompetition.matches.length > 0 ? 'bracket' : 'entries'
  const [activeTab, setActiveTab] = useState<'entries' | 'bracket' | 'matches'>(defaultTab)
  const [addMemberOpen, setAddMemberOpen] = useState(false)
  const [selectedMember, setSelectedMember] = useState<any>(null)
  const [isAddingMember, setIsAddingMember] = useState(false)
  const [addEntryMode, setAddEntryMode] = useState<'member' | 'placeholder'>('member')
  const [placeholderName, setPlaceholderName] = useState('')
  const [placeholderHandicap, setPlaceholderHandicap] = useState('')
  const [entryToRemove, setEntryToRemove] = useState<Entry | null>(null)
  const [isRemovingEntry, setIsRemovingEntry] = useState(false)
  const [entryToLink, setEntryToLink] = useState<Entry | null>(null)
  const [linkMember, setLinkMember] = useState<any>(null)
  const [isLinking, setIsLinking] = useState(false)
  const [isGeneratingDraw, setIsGeneratingDraw] = useState(false)
  const [generateDrawOpen, setGenerateDrawOpen] = useState(false)
  const [manualDrawOpen, setManualDrawOpen] = useState(false)
  const [editOpen, setEditOpen] = useMobileDialog()
  const [isEditing, setIsEditing] = useState(false)
  const [editForm, setEditForm] = useState({
    name: initialCompetition.name,
    description: initialCompetition.description || '',
    startDate: initialCompetition.startDate.split('T')[0].substring(0, 7),
    endDate: initialCompetition.endDate?.split('T')[0] || '',
    entryDeadline: initialCompetition.entryDeadline.split('T')[0],
    maxEntries: initialCompetition.maxEntries?.toString() || ''
  })

  const router = useRouter()
  const { toast } = useToast()

  // Read URL hash on mount and sync tab state (client-side only)
  useEffect(() => {
    const hash = window.location.hash.replace('#', '')
    if (hash === 'bracket' || hash === 'entries' || hash === 'matches') {
      setActiveTab(hash)
    }
  }, [])

  // Update URL hash when tab changes
  useEffect(() => {
    window.history.replaceState(null, '', `#${activeTab}`)
  }, [activeTab])

  const deadlineEndOfDay = new Date(competition.entryDeadline)
  deadlineEndOfDay.setHours(23, 59, 59, 999)
  const isDeadlinePassed = new Date() > deadlineEndOfDay
  const canModifyEntries = !competition.drawGeneratedAt
  const canGenerateDraw = competition.status === 'open' &&
                          isDeadlinePassed &&
                          !competition.drawGeneratedAt &&
                          competition.entries.length >= 2

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'open':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-sm font-medium bg-green-100 text-green-800 border border-green-200 shadow-sm whitespace-nowrap">
            <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></span>
            Open for Entries
          </span>
        )
      case 'draw_made':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-sm font-medium bg-blue-100 text-blue-800 border border-blue-200 shadow-sm whitespace-nowrap">
            <span className="w-2 h-2 bg-blue-500 rounded-full"></span>
            Draw Made
          </span>
        )
      case 'in_progress':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-sm font-medium bg-amber-100 text-amber-800 border border-amber-200 shadow-sm whitespace-nowrap">
            <span className="w-2 h-2 bg-amber-500 rounded-full animate-pulse"></span>
            In Progress
          </span>
        )
      case 'completed':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-sm font-medium bg-gray-100 text-gray-700 border border-gray-200 shadow-sm whitespace-nowrap">
            <span className="w-2 h-2 bg-gray-500 rounded-full"></span>
            Completed
          </span>
        )
      default:
        return <Badge>{status}</Badge>
    }
  }

  const handleAddEntry = async () => {
    if (addEntryMode === 'member' && !selectedMember) return
    if (addEntryMode === 'placeholder' && !placeholderName.trim()) return

    setIsAddingMember(true)
    try {
      const body = addEntryMode === 'member'
        ? { memberId: selectedMember.id }
        : {
            placeholderName: placeholderName.trim(),
            placeholderHandicap: placeholderHandicap ? parseFloat(placeholderHandicap) : undefined
          }

      const response = await fetch(`/api/admin/competitions/${competition.id}/entries`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      })

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error || 'Failed to add entry')
      }

      const { entry } = await response.json()

      if (addEntryMode === 'member') {
        setCompetition(prev => ({
          ...prev,
          entries: [...prev.entries, { ...entry, user: selectedMember }]
        }))
        toast({
          title: 'Member added',
          description: `${selectedMember.name} has been added to the competition.`
        })
      } else {
        setCompetition(prev => ({
          ...prev,
          entries: [...prev.entries, entry]
        }))
        toast({
          title: 'Entry added',
          description: `${placeholderName} has been added as a placeholder entry.`
        })
      }

      setAddMemberOpen(false)
      setSelectedMember(null)
      setPlaceholderName('')
      setPlaceholderHandicap('')
      setAddEntryMode('member')
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message,
        variant: 'destructive'
      })
    } finally {
      setIsAddingMember(false)
    }
  }

  const handleRemoveEntry = async () => {
    if (!entryToRemove) return

    setIsRemovingEntry(true)
    try {
      const response = await fetch(
        `/api/admin/competitions/${competition.id}/entries?entryId=${entryToRemove.id}`,
        { method: 'DELETE' }
      )

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error || 'Failed to remove entry')
      }

      setCompetition(prev => ({
        ...prev,
        entries: prev.entries.filter(e => e.id !== entryToRemove.id)
      }))

      toast({
        title: 'Entry removed',
        description: `${entryToRemove.user?.name || entryToRemove.placeholderName} has been removed from the competition.`
      })
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message,
        variant: 'destructive'
      })
    } finally {
      setIsRemovingEntry(false)
      setEntryToRemove(null)
    }
  }

  const handleLinkEntry = async () => {
    if (!entryToLink || !linkMember) return

    setIsLinking(true)
    try {
      const response = await fetch(
        `/api/admin/competitions/${competition.id}/entries/${entryToLink.id}/link`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ memberId: linkMember.id })
        }
      )

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error || 'Failed to link entry')
      }

      const { entry: updatedEntry } = await response.json()

      // Update local state
      setCompetition(prev => ({
        ...prev,
        entries: prev.entries.map(e =>
          e.id === entryToLink.id
            ? { ...e, userId: linkMember.id, user: linkMember, placeholderName: null, placeholderHandicap: null }
            : e
        )
      }))

      toast({
        title: 'Entry linked',
        description: `${entryToLink.placeholderName} has been linked to ${linkMember.name}.`
      })

      // Refresh to update matches if draw has been made
      if (competition.drawGeneratedAt) {
        router.refresh()
      }
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message,
        variant: 'destructive'
      })
    } finally {
      setIsLinking(false)
      setEntryToLink(null)
      setLinkMember(null)
    }
  }

  const handleGenerateDraw = async () => {
    setIsGeneratingDraw(true)
    try {
      const response = await fetch(`/api/admin/competitions/${competition.id}/generate-draw`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ roundDeadlines: [] })
      })

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error || 'Failed to generate draw')
      }

      toast({
        title: 'Draw generated',
        description: 'The bracket has been created. Refreshing page...'
      })

      // Use window.location.reload() for a full page refresh to ensure bracket displays
      setTimeout(() => {
        window.location.reload()
      }, 500)
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message,
        variant: 'destructive'
      })
    } finally {
      setIsGeneratingDraw(false)
      setGenerateDrawOpen(false)
    }
  }

  const handleEditCompetition = async () => {
    setIsEditing(true)
    try {
      // After draw is generated, only allow name and description updates
      const updateData = competition.drawGeneratedAt
        ? {
            name: editForm.name,
            description: editForm.description || undefined
          }
        : {
            name: editForm.name,
            description: editForm.description || undefined,
            startDate: editForm.startDate ? `${editForm.startDate}-01` : undefined,
            endDate: editForm.endDate || undefined,
            entryDeadline: editForm.entryDeadline,
            maxEntries: editForm.maxEntries ? parseInt(editForm.maxEntries) : undefined
          }

      const response = await fetch(`/api/admin/competitions/${competition.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updateData)
      })

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error || 'Failed to update competition')
      }

      const { competition: updated } = await response.json()

      setCompetition(prev => ({
        ...prev,
        name: updated.name,
        description: updated.description,
        startDate: updated.startDate,
        endDate: updated.endDate,
        entryDeadline: updated.entryDeadline,
        maxEntries: updated.maxEntries
      }))

      toast({
        title: 'Competition updated',
        description: 'The competition details have been saved.'
      })

      setEditOpen(false)
      router.refresh()
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message,
        variant: 'destructive'
      })
    } finally {
      setIsEditing(false)
    }
  }

  // Calculate bracket size info
  const entryCount = competition.entries.length
  const bracketSize = entryCount > 0 ? Math.pow(2, Math.ceil(Math.log2(entryCount))) : 0
  const byesNeeded = bracketSize - entryCount

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 via-white to-emerald-50">
      {/* Header - Single row on mobile */}
      <div className="app-header bg-gradient-to-r from-emerald-800 via-green-700 to-emerald-800 shadow-xl">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-2 sm:py-4">
          <div className="flex items-center justify-between gap-2">
            {/* Left: Back + Title + Status */}
            <div className="flex items-center gap-1.5 sm:gap-3 min-w-0 flex-1">
              <Link href="/admin/competitions" className="flex-shrink-0">
                <Button variant="ghost" size="icon" className="w-8 h-8 text-white hover:bg-green-700">
                  <Home className="w-4 h-4" />
                </Button>
              </Link>
              <Trophy className="w-4 h-4 sm:w-5 sm:h-5 text-yellow-400 flex-shrink-0 hidden sm:block" />
              <h1 className="text-sm sm:text-xl font-bold text-white truncate">
                {competition.name}
              </h1>
              <div className="flex-shrink-0 hidden sm:block">
                {getStatusBadge(competition.status)}
              </div>
            </div>

            {/* Right: Entry count (desktop) + Edit + Menu */}
            <div className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0">
              <p className="text-green-100 text-xs hidden sm:block">
                {competition.entries.length} entries{competition.maxEntries && ` / ${competition.maxEntries}`}
              </p>
              {(competition.status === 'open' || competition.status === 'draw_made' || competition.status === 'in_progress') && (
                <CompetitionAnnounceButton
                  competition={{
                    id: competition.id,
                    name: competition.name,
                    startDate: competition.startDate,
                    entryDeadline: competition.entryDeadline,
                    status: competition.status,
                    drawGeneratedAt: competition.drawGeneratedAt
                  }}
                />
              )}
              <Button
                variant="outline"
                size="sm"
                onClick={() => setEditOpen(true)}
                className="bg-white/10 border-white/30 text-white hover:bg-white/20 h-8 px-2 sm:px-3"
              >
                <Edit className="w-4 h-4 sm:mr-1" />
                <span className="hidden sm:inline">Edit</span>
              </Button>
              <ClientUserMenu variant="header" />
            </div>
          </div>
        </div>
      </div>

      {/* Stats Bar - Compact on mobile */}
      <div className="bg-white border-b">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-2 sm:py-3">
          <div className="flex flex-wrap items-center gap-2 sm:gap-4 text-xs sm:text-sm">
            {/* Mobile: Show status badge inline */}
            <div className="sm:hidden flex-shrink-0">
              {getStatusBadge(competition.status)}
            </div>
            <div className="flex items-center sm:hidden">
              <Users className="w-3.5 h-3.5 mr-1 text-gray-400" />
              <span>{competition.entries.length}{competition.maxEntries && `/${competition.maxEntries}`}</span>
            </div>
            <div className="flex items-center">
              <Calendar className="w-3.5 h-3.5 sm:w-4 sm:h-4 mr-1 sm:mr-2 text-gray-400" />
              <span className="sm:hidden">{new Date(competition.startDate).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' })}</span>
              <span className="hidden sm:inline">Starts: {new Date(competition.startDate).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</span>
            </div>
            <div className="flex items-center">
              <Clock className="w-3.5 h-3.5 sm:w-4 sm:h-4 mr-1 sm:mr-2 text-gray-400" />
              <span className="sm:hidden">Deadline: {new Date(competition.entryDeadline).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</span>
              <span className="hidden sm:inline">Entry deadline: {formatDateUK(new Date(competition.entryDeadline))}</span>
              {isDeadlinePassed && <Badge variant="secondary" className="ml-1 sm:ml-2 text-[10px] sm:text-xs">Passed</Badge>}
            </div>
            {competition.drawGeneratedAt && (
              <div className="flex items-center text-green-600">
                <GitBranch className="w-3.5 h-3.5 sm:w-4 sm:h-4 mr-1 sm:mr-2" />
                <span>Draw</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {/* Tab Navigation */}
        <div className="flex gap-2 mb-6">
          <Button
            variant={activeTab === 'entries' ? 'default' : 'outline'}
            onClick={() => setActiveTab('entries')}
            className={activeTab === 'entries' ? 'bg-emerald-600 hover:bg-emerald-700' : ''}
          >
            <Users className="w-4 h-4 mr-2" />
            Entries ({competition.entries.length})
          </Button>
          <Button
            variant={activeTab === 'bracket' ? 'default' : 'outline'}
            onClick={() => setActiveTab('bracket')}
            className={activeTab === 'bracket' ? 'bg-emerald-600 hover:bg-emerald-700' : ''}
            disabled={!competition.drawGeneratedAt}
          >
            <GitBranch className="w-4 h-4 mr-2" />
            Bracket
          </Button>
        </div>

        {/* Entries Tab */}
        {activeTab === 'entries' && (
          <Card className="bg-white/90">
            <CardHeader className="p-4 sm:p-6">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <CardTitle className="flex items-center text-base sm:text-lg">
                    <Users className="w-5 h-5 mr-2 text-emerald-600" />
                    Entries
                  </CardTitle>
                  <CardDescription className="text-xs sm:text-sm">
                    {competition.entries.length} members entered
                    {canModifyEntries && ' - Add or remove members before generating the draw'}
                  </CardDescription>
                </div>
                <div className="flex flex-wrap gap-2">
                  {canModifyEntries && (
                    <Button
                      size="sm"
                      onClick={() => setAddMemberOpen(true)}
                      className="bg-emerald-600 hover:bg-emerald-700"
                    >
                      <UserPlus className="w-4 h-4 sm:mr-2" />
                      <span className="hidden sm:inline">Add Member</span>
                    </Button>
                  )}
                  {canGenerateDraw && (
                    <>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setManualDrawOpen(true)}
                        className="border-emerald-300 text-emerald-700 hover:bg-emerald-50"
                      >
                        <Pencil className="w-4 h-4 sm:mr-2" />
                        <span className="hidden sm:inline">Manual Draw</span>
                      </Button>
                      <Button
                        size="sm"
                        onClick={() => setGenerateDrawOpen(true)}
                        className="bg-green-600 hover:bg-green-700"
                      >
                        <Zap className="w-4 h-4 sm:mr-2" />
                        <span className="hidden sm:inline">Random Draw</span>
                      </Button>
                    </>
                  )}
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-4 sm:p-6 pt-0">
              {competition.entries.length === 0 ? (
                <div className="text-center py-8 text-gray-500">
                  <Users className="w-12 h-12 mx-auto mb-4 text-gray-300" />
                  <p>No entries yet. Add members to get started.</p>
                </div>
              ) : (
                <div className="divide-y">
                  {competition.entries.map((entry, index) => {
                    const isPlaceholder = !entry.user
                    const name = entry.user?.name || entry.placeholderName || 'Unknown'
                    const handicap = entry.user?.handicap ?? entry.placeholderHandicap

                    return (
                      <div key={entry.id} className="py-2 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-gray-400 text-xs w-4 flex-shrink-0">{index + 1}.</span>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 text-sm">
                              <span className={`font-medium truncate ${isPlaceholder ? 'text-amber-700' : 'text-gray-900'}`}>
                                {name}
                              </span>
                              {handicap !== null && handicap !== undefined && (
                                <span className="text-gray-400">({handicap})</span>
                              )}
                              {isPlaceholder && (
                                <Badge variant="outline" className="text-[10px] px-1.5 py-0 flex-shrink-0 border-amber-300 text-amber-600">
                                  Placeholder
                                </Badge>
                              )}
                              {entry.enteredByAdmin && !isPlaceholder && (
                                <Badge variant="secondary" className="text-[10px] px-1.5 py-0 flex-shrink-0 hidden sm:inline-flex">Admin</Badge>
                              )}
                            </div>
                            {entry.user && (
                              <div className="text-xs text-gray-500 hidden sm:block">
                                {entry.user.memberNumber} · {entry.user.email}
                              </div>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-1 flex-shrink-0">
                        {isPlaceholder && (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-blue-600 hover:text-blue-700 hover:bg-blue-50 h-7 w-7 p-0"
                            onClick={() => setEntryToLink(entry)}
                            title="Link to registered member"
                          >
                            <Link2 className="w-4 h-4" />
                          </Button>
                        )}
                        {canModifyEntries && (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-red-600 hover:text-red-700 hover:bg-red-50 h-7 w-7 p-0"
                            onClick={() => setEntryToRemove(entry)}
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        )}
                      </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Bracket Tab */}
        {activeTab === 'bracket' && competition.drawGeneratedAt && (
          <CompetitionBracket
            matches={competition.matches}
            competitionId={competition.id}
            status={competition.status}
            isAdmin={true}
            onMatchUpdate={() => router.refresh()}
          />
        )}
      </div>

      {/* Add Member Dialog */}
      <Dialog open={addMemberOpen} onOpenChange={(open) => {
        setAddMemberOpen(open)
        if (!open) {
          setAddEntryMode('member')
          setSelectedMember(null)
          setPlaceholderName('')
          setPlaceholderHandicap('')
        }
      }}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>Add Entry to Competition</DialogTitle>
            <DialogDescription>
              Add a registered member or a placeholder for someone not yet registered.
            </DialogDescription>
          </DialogHeader>

          {/* Mode Toggle */}
          <div className="flex gap-2 border-b pb-3">
            <Button
              type="button"
              variant={addEntryMode === 'member' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setAddEntryMode('member')}
              className={addEntryMode === 'member' ? 'bg-emerald-600' : ''}
            >
              <Users className="w-4 h-4 mr-2" />
              Registered Member
            </Button>
            <Button
              type="button"
              variant={addEntryMode === 'placeholder' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setAddEntryMode('placeholder')}
              className={addEntryMode === 'placeholder' ? 'bg-amber-600' : ''}
            >
              <UserPlus className="w-4 h-4 mr-2" />
              Placeholder
            </Button>
          </div>

          <div className="py-4">
            {addEntryMode === 'member' ? (
              <MemberSearchSelect
                onSelect={setSelectedMember}
                selectedMember={selectedMember}
              />
            ) : (
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="placeholderName">Name *</Label>
                  <Input
                    id="placeholderName"
                    value={placeholderName}
                    onChange={(e) => setPlaceholderName(e.target.value)}
                    placeholder="e.g., John Smith"
                  />
                  <p className="text-xs text-gray-500">
                    Enter the player&apos;s name. They can be linked to an account later.
                  </p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="placeholderHandicap">Handicap (optional)</Label>
                  <Input
                    id="placeholderHandicap"
                    type="number"
                    step="0.1"
                    value={placeholderHandicap}
                    onChange={(e) => setPlaceholderHandicap(e.target.value)}
                    placeholder="e.g., 12.4"
                  />
                </div>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddMemberOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleAddEntry}
              disabled={
                (addEntryMode === 'member' && !selectedMember) ||
                (addEntryMode === 'placeholder' && !placeholderName.trim()) ||
                isAddingMember
              }
              className="bg-emerald-600 hover:bg-emerald-700"
            >
              {isAddingMember ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Adding...
                </>
              ) : (
                <>
                  <UserPlus className="w-4 h-4 mr-2" />
                  Add to Competition
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Remove Entry Confirmation */}
      <AlertDialog open={!!entryToRemove} onOpenChange={() => setEntryToRemove(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove Entry</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to remove {entryToRemove?.user?.name || entryToRemove?.placeholderName} from this competition?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isRemovingEntry}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleRemoveEntry}
              disabled={isRemovingEntry}
              className="bg-red-600 hover:bg-red-700"
            >
              {isRemovingEntry ? 'Removing...' : 'Remove'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Generate Draw Confirmation */}
      <AlertDialog open={generateDrawOpen} onOpenChange={setGenerateDrawOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Generate Tournament Draw</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-2 text-sm text-muted-foreground">
                <p>You are about to generate the bracket for this competition.</p>
                <div className="mt-4 p-4 bg-emerald-50 rounded-lg">
                  <p className="font-medium text-emerald-800">Draw Summary:</p>
                  <ul className="mt-2 text-sm text-emerald-700 space-y-1">
                    <li>Entries: {entryCount} members</li>
                    <li>Bracket size: {bracketSize} slots</li>
                    <li>Byes needed: {byesNeeded}</li>
                    <li>Total rounds: {Math.log2(bracketSize)}</li>
                  </ul>
                </div>
                <p className="text-orange-600 font-medium mt-4">
                  This action cannot be undone. Entries will be locked.
                </p>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isGeneratingDraw}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleGenerateDraw}
              disabled={isGeneratingDraw}
              className="bg-green-600 hover:bg-green-700"
            >
              {isGeneratingDraw ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Generating...
                </>
              ) : (
                <>
                  <Zap className="w-4 h-4 mr-2" />
                  Generate Draw
                </>
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Manual Draw Dialog */}
      <Dialog open={manualDrawOpen} onOpenChange={setManualDrawOpen}>
        <DialogContent className="max-w-6xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Create Manual Draw</DialogTitle>
            <DialogDescription>
              Manually assign players to bracket positions. You can also use the Randomize button for a quick start.
            </DialogDescription>
          </DialogHeader>
          <ManualDrawBuilder
            competitionId={competition.id}
            entries={competition.entries.map(e => ({
              id: e.id,
              userId: e.user?.id || null,
              placeholderName: e.placeholderName,
              placeholderHandicap: e.placeholderHandicap,
              user: e.user ? {
                id: e.user.id,
                name: e.user.name,
                memberNumber: e.user.memberNumber,
                handicap: e.user.handicap
              } : null
            }))}
            onDrawCreated={() => {
              setManualDrawOpen(false)
              window.location.reload()
            }}
            onCancel={() => setManualDrawOpen(false)}
          />
        </DialogContent>
      </Dialog>

      {/* Edit Competition Dialog */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>Edit Competition</DialogTitle>
            <DialogDescription>
              {competition.drawGeneratedAt
                ? 'You can update the name and description. Dates and entry limits are locked after the draw.'
                : 'Update the competition details. Changes will take effect immediately.'}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="edit-name">Competition Name *</Label>
              <Input
                id="edit-name"
                value={editForm.name}
                onChange={(e) => setEditForm(prev => ({ ...prev, name: e.target.value }))}
                placeholder="e.g., Spring Matchplay Championship 2025"
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="edit-description">Description</Label>
              <Textarea
                id="edit-description"
                value={editForm.description}
                onChange={(e) => setEditForm(prev => ({ ...prev, description: e.target.value }))}
                placeholder="Optional description..."
                rows={2}
              />
            </div>

            {!competition.drawGeneratedAt && (
              <>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="edit-startDate">Start Month *</Label>
                    <Input
                      id="edit-startDate"
                      type="month"
                      value={editForm.startDate}
                      onChange={(e) => setEditForm(prev => ({ ...prev, startDate: e.target.value }))}
                      required
                      style={{ fontSize: '16px' }}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="edit-endDate">End Date</Label>
                    <Input
                      id="edit-endDate"
                      type="date"
                      value={editForm.endDate}
                      onChange={(e) => setEditForm(prev => ({ ...prev, endDate: e.target.value }))}
                      style={{ fontSize: '16px' }}
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="edit-entryDeadline">Entry Deadline *</Label>
                  <Input
                    id="edit-entryDeadline"
                    type="date"
                    value={editForm.entryDeadline}
                    onChange={(e) => setEditForm(prev => ({ ...prev, entryDeadline: e.target.value }))}
                    required
                    style={{ fontSize: '16px' }}
                  />
                  <p className="text-xs text-gray-500">
                    Members can enter until this date.
                  </p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="edit-maxEntries">Maximum Entries</Label>
                  <Input
                    id="edit-maxEntries"
                    type="number"
                    value={editForm.maxEntries}
                    onChange={(e) => setEditForm(prev => ({ ...prev, maxEntries: e.target.value }))}
                    placeholder="Leave blank for no limit"
                    min="2"
                    max="128"
                  />
                </div>
              </>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditOpen(false)} disabled={isEditing}>
              Cancel
            </Button>
            <Button
              onClick={handleEditCompetition}
              disabled={!editForm.name || isEditing}
              className="bg-emerald-600 hover:bg-emerald-700"
            >
              {isEditing ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Saving...
                </>
              ) : (
                'Save Changes'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Link Entry Dialog */}
      <Dialog open={!!entryToLink} onOpenChange={(open) => {
        if (!open) {
          setEntryToLink(null)
          setLinkMember(null)
        }
      }}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>Link to Registered Member</DialogTitle>
            <DialogDescription>
              Link &quot;{entryToLink?.placeholderName}&quot; to a registered member account.
              {competition.drawGeneratedAt && ' Match history will be updated automatically.'}
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <MemberSearchSelect
              onSelect={setLinkMember}
              selectedMember={linkMember}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEntryToLink(null)} disabled={isLinking}>
              Cancel
            </Button>
            <Button
              onClick={handleLinkEntry}
              disabled={!linkMember || isLinking}
              className="bg-blue-600 hover:bg-blue-700"
            >
              {isLinking ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Linking...
                </>
              ) : (
                <>
                  <Link2 className="w-4 h-4 mr-2" />
                  Link Member
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
