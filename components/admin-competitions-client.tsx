'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Trophy, Users, Clock, ChevronRight, Trash2, Zap, CheckCircle2 } from 'lucide-react'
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
import { useRouter } from 'next/navigation'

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
  _count: {
    entries: number
    matches: number
  }
  creator: {
    name: string
  } | null
}

interface AdminCompetitionsClientProps {
  competitions: Competition[]
}

export function AdminCompetitionsClient({ competitions: initialCompetitions }: AdminCompetitionsClientProps) {
  const [competitions, setCompetitions] = useState(initialCompetitions)
  const [filter, setFilter] = useState<string>('all')
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [competitionToDelete, setCompetitionToDelete] = useState<Competition | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)
  const { toast } = useToast()
  const router = useRouter()

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'open':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800 border border-green-200 whitespace-nowrap">
            <span className="w-1.5 h-1.5 bg-green-500 rounded-full animate-pulse"></span>
            Open
          </span>
        )
      case 'draw_made':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800 border border-blue-200 whitespace-nowrap">
            <span className="w-1.5 h-1.5 bg-blue-500 rounded-full"></span>
            Draw Made
          </span>
        )
      case 'in_progress':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-amber-100 text-amber-800 border border-amber-200 whitespace-nowrap">
            <span className="w-1.5 h-1.5 bg-amber-500 rounded-full animate-pulse"></span>
            In Progress
          </span>
        )
      case 'completed':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-700 border border-gray-200 whitespace-nowrap">
            <span className="w-1.5 h-1.5 bg-gray-500 rounded-full"></span>
            Completed
          </span>
        )
      case 'cancelled':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-red-100 text-red-800 border border-red-200 whitespace-nowrap">
            <span className="w-1.5 h-1.5 bg-red-500 rounded-full"></span>
            Cancelled
          </span>
        )
      default:
        return <Badge>{status}</Badge>
    }
  }

  const getDeadlineStatus = (deadline: string) => {
    const now = new Date()
    const deadlineDate = new Date(deadline)
    const daysUntil = Math.ceil((deadlineDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))

    if (daysUntil < 0) {
      return { text: 'Deadline passed', color: 'text-gray-500' }
    } else if (daysUntil === 0) {
      return { text: 'Deadline today!', color: 'text-red-600 font-semibold' }
    } else if (daysUntil <= 2) {
      return { text: `${daysUntil} day${daysUntil === 1 ? '' : 's'} left`, color: 'text-orange-600' }
    } else if (daysUntil <= 7) {
      return { text: `${daysUntil} days left`, color: 'text-yellow-600' }
    }
    return { text: `${daysUntil} days left`, color: 'text-green-600' }
  }

  const filteredCompetitions = competitions.filter(comp => {
    if (filter === 'all') return true
    return comp.status === filter
  })

  const handleDeleteClick = (competition: Competition) => {
    setCompetitionToDelete(competition)
    setDeleteDialogOpen(true)
  }

  const handleDeleteConfirm = async () => {
    if (!competitionToDelete) return

    setIsDeleting(true)
    try {
      const response = await fetch(`/api/admin/competitions/${competitionToDelete.id}`, {
        method: 'DELETE'
      })

      if (!response.ok) {
        throw new Error('Failed to delete competition')
      }

      setCompetitions(prev => prev.filter(c => c.id !== competitionToDelete.id))
      toast({
        title: 'Competition deleted',
        description: `${competitionToDelete.name} has been deleted.`
      })
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to delete competition',
        variant: 'destructive'
      })
    } finally {
      setIsDeleting(false)
      setDeleteDialogOpen(false)
      setCompetitionToDelete(null)
    }
  }

  return (
    <div className="space-y-6">
      {/* Filter Tabs */}
      <div className="flex gap-1.5 sm:gap-2 overflow-x-auto pb-2 -mx-4 px-4 sm:mx-0 sm:px-0">
        {['all', 'open', 'draw_made', 'in_progress', 'completed'].map(status => (
          <Button
            key={status}
            variant={filter === status ? 'default' : 'outline'}
            size="sm"
            onClick={() => setFilter(status)}
            className={`min-h-11 px-2 text-xs sm:px-3 sm:text-sm whitespace-nowrap flex-shrink-0 ${filter === status ? 'bg-emerald-600 hover:bg-emerald-700' : ''}`}
          >
            {status === 'all' ? 'All' :
             status === 'draw_made' ? 'Draw' :
             status === 'in_progress' ? 'Active' :
             status.charAt(0).toUpperCase() + status.slice(1)}
          </Button>
        ))}
      </div>

      {/* Competition Cards */}
      {filteredCompetitions.length === 0 ? (
        <Card className="bg-white/90">
          <CardContent className="py-12 text-center">
            <Trophy className="w-12 h-12 mx-auto mb-4 text-gray-300" />
            <h3 className="text-lg font-semibold text-gray-700 mb-2">No Competitions</h3>
            <p className="text-gray-500 text-sm mb-4">
              {filter === 'all'
                ? 'Create your first matchplay competition to get started.'
                : `No competitions with status "${filter}".`}
            </p>
            <Link href="/admin/competitions/create">
              <Button className="bg-emerald-600 hover:bg-emerald-700">
                Create Competition
              </Button>
            </Link>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-6">
          {filteredCompetitions.map(competition => {
            const deadlineStatus = getDeadlineStatus(competition.entryDeadline)
            const dlEndOfDay = new Date(competition.entryDeadline)
            dlEndOfDay.setHours(23, 59, 59, 999)
            const isDeadlinePassed = new Date() > dlEndOfDay
            const canGenerateDraw = competition.status === 'open' &&
                                    isDeadlinePassed &&
                                    !competition.drawGeneratedAt &&
                                    competition._count.entries >= 2

            return (
              <Card key={competition.id} className="bg-white shadow-none border border-club-line">
                {/* Mobile-optimized header */}
                <CardHeader className="p-4 sm:p-6 pb-3 sm:pb-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <CardTitle className="text-base sm:text-lg break-words">{competition.name}</CardTitle>
                      <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                        {getStatusBadge(competition.status)}
                        <span className="text-xs text-gray-500">{new Date(competition.startDate).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</span>
                      </div>
                    </div>
                    <Link href={`/admin/competitions/${competition.id}`} className="flex-shrink-0">
                      <Button variant="outline" size="sm" className="h-11 px-3">
                        <span className="mr-1">View</span>
                        <ChevronRight className="w-4 h-4" />
                      </Button>
                    </Link>
                  </div>
                </CardHeader>
                <CardContent className="p-4 sm:p-6 pt-0 sm:pt-0">
                  {/* Stats row */}
                  <div className="flex items-center gap-4 text-sm text-gray-600 mb-3">
                    <div className="flex items-center">
                      <Users className="w-4 h-4 mr-1.5 text-gray-400" />
                      <span>{competition._count.entries}{competition.maxEntries ? `/${competition.maxEntries}` : ''}</span>
                    </div>
                    {competition._count.matches > 0 && (
                      <div className="flex items-center">
                        <CheckCircle2 className="w-4 h-4 mr-1.5 text-green-500" />
                        <span>{competition._count.matches} matches</span>
                      </div>
                    )}
                    <div className={`flex items-center ${deadlineStatus.color}`}>
                      <Clock className="w-4 h-4 mr-1.5" />
                      <span className="text-xs">{deadlineStatus.text}</span>
                    </div>
                  </div>

                  {/* Action Buttons - only show when relevant */}
                  {(canGenerateDraw || (competition.status === 'open' && !competition.drawGeneratedAt)) && (
                    <div className="flex gap-2 pt-2 border-t border-gray-100">
                      {canGenerateDraw && (
                        <Link href={`/admin/competitions/${competition.id}?tab=draw`}>
                          <Button size="sm" className="bg-emerald-600 hover:bg-emerald-700 h-11 text-sm">
                            <Zap className="w-3.5 h-3.5 mr-1" />
                            Generate Draw
                          </Button>
                        </Link>
                      )}
                      {competition.status === 'open' && !competition.drawGeneratedAt && (
                        <details className="ml-auto">
                          <summary className="cursor-pointer py-2 text-sm font-semibold text-club-green">Options</summary>
                        <Button
                          variant="outline"
                          size="sm"
                          className="text-red-600 hover:text-red-700 hover:bg-red-50 h-11 text-sm"
                          onClick={() => handleDeleteClick(competition)}
                        >
                          <Trash2 className="w-3.5 h-3.5 mr-1" />
                          Delete
                        </Button>
                        </details>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Competition</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete "{competitionToDelete?.name}"?
              {competitionToDelete && competitionToDelete._count.entries > 0 && (
                <span className="block mt-2 text-orange-600">
                  This will also delete {competitionToDelete._count.entries} member entries.
                </span>
              )}
              This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteConfirm}
              disabled={isDeleting}
              className="bg-red-600 hover:bg-red-700"
            >
              {isDeleting ? 'Deleting...' : 'Delete'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
