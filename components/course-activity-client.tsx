'use client'

import { useState, useEffect, useCallback, Fragment } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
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
import { Loader2, Search, Trash2, ChevronDown, Lock, Unlock, Plus, Pencil } from 'lucide-react'
import type { ChangeMap, FieldChange, HolesChange } from '@/lib/course-audit'

interface ActivityEvent {
  id: string
  userName: string
  userRole: string
  action: string
  courseName: string
  teeName: string | null
  changes: ChangeMap | null
  createdAt: string
}

const ACTION_META: Record<string, { label: string; classes: string; icon: typeof Plus }> = {
  course_added: { label: 'Course added', classes: 'bg-green-100 text-green-800 border-green-200', icon: Plus },
  course_updated: { label: 'Course updated', classes: 'bg-blue-100 text-blue-800 border-blue-200', icon: Pencil },
  course_locked: { label: 'Locked', classes: 'bg-amber-100 text-amber-800 border-amber-200', icon: Lock },
  course_unlocked: { label: 'Unlocked', classes: 'bg-gray-100 text-gray-700 border-gray-200', icon: Unlock },
  tee_added: { label: 'Tee added', classes: 'bg-green-100 text-green-800 border-green-200', icon: Plus },
  tee_updated: { label: 'Tee updated', classes: 'bg-purple-100 text-purple-800 border-purple-200', icon: Pencil },
}

function isHolesChange(value: FieldChange | HolesChange): value is HolesChange {
  return 'changed' in value
}

function formatValue(v: string | number | boolean | null): string {
  if (v === null) return '—'
  if (typeof v === 'boolean') return v ? 'yes' : 'no'
  return String(v)
}

function relativeTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins}m ago`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  if (days < 7) return `${days}d ago`
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

export function CourseActivityClient() {
  const [events, setEvents] = useState<ActivityEvent[]>([])
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [total, setTotal] = useState(0)
  const [search, setSearch] = useState('')
  const [action, setAction] = useState('all')
  const [days, setDays] = useState('90')
  const [expanded, setExpanded] = useState<string | null>(null)
  const [showPurgeDialog, setShowPurgeDialog] = useState(false)
  const [purging, setPurging] = useState(false)
  const [purgeMessage, setPurgeMessage] = useState<string | null>(null)

  const fetchEvents = useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams({ page: String(page), days })
      if (search.trim()) params.set('search', search.trim())
      if (action !== 'all') params.set('action', action)
      const res = await fetch(`/api/admin/courses/activity?${params}`)
      if (res.ok) {
        const data = await res.json()
        setEvents(data.events)
        setTotalPages(data.totalPages)
        setTotal(data.total)
      }
    } finally {
      setLoading(false)
    }
  }, [page, days, search, action])

  useEffect(() => {
    fetchEvents()
  }, [fetchEvents])

  const handlePurge = async () => {
    setPurging(true)
    try {
      const res = await fetch('/api/admin/courses/activity?olderThanDays=180', { method: 'DELETE' })
      const data = await res.json()
      setPurgeMessage(res.ok ? data.message : data.error || 'Purge failed')
      if (res.ok) fetchEvents()
    } finally {
      setPurging(false)
      setShowPurgeDialog(false)
    }
  }

  const renderChanges = (changes: ChangeMap) => (
    <div className="mt-2 pl-3 border-l-2 border-gray-200 space-y-1 text-xs text-gray-600">
      {Object.entries(changes).map(([field, value]) => (
        <Fragment key={field}>
          {isHolesChange(value) ? (
            <div>
              {value.holeCount && (
                <p className="font-medium text-amber-700">
                  Hole count: {formatValue(value.holeCount.from)} → {formatValue(value.holeCount.to)}
                </p>
              )}
              {value.changed.map((line, i) => (
                <p key={i} className="font-mono">{line}</p>
              ))}
            </div>
          ) : (
            <p>
              <span className="font-medium">{field}</span>: {formatValue(value.from)} → {formatValue(value.to)}
            </p>
          )}
        </Fragment>
      ))}
    </div>
  )

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <Input
            placeholder="Search by person, course or tee…"
            value={search}
            onChange={e => { setSearch(e.target.value); setPage(1) }}
            className="pl-9 h-11"
            style={{ fontSize: '16px' }}
          />
        </div>
        <Select value={action} onValueChange={v => { setAction(v); setPage(1) }}>
          <SelectTrigger className="h-11 sm:w-44">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All actions</SelectItem>
            <SelectItem value="course_added">Course added</SelectItem>
            <SelectItem value="course_updated">Course updated</SelectItem>
            <SelectItem value="course_locked">Locked</SelectItem>
            <SelectItem value="course_unlocked">Unlocked</SelectItem>
            <SelectItem value="tee_added">Tee added</SelectItem>
            <SelectItem value="tee_updated">Tee updated</SelectItem>
          </SelectContent>
        </Select>
        <Select value={days} onValueChange={v => { setDays(v); setPage(1) }}>
          <SelectTrigger className="h-11 sm:w-36">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="7">Last 7 days</SelectItem>
            <SelectItem value="30">Last 30 days</SelectItem>
            <SelectItem value="90">Last 90 days</SelectItem>
            <SelectItem value="365">Last year</SelectItem>
          </SelectContent>
        </Select>
        <Button
          variant="outline"
          className="h-11 text-red-600 border-red-200 hover:bg-red-50"
          onClick={() => setShowPurgeDialog(true)}
        >
          <Trash2 className="w-4 h-4 mr-1" />
          Purge Old
        </Button>
      </div>

      {purgeMessage && (
        <div className="bg-blue-50 border border-blue-200 text-blue-800 text-sm rounded-lg px-4 py-2">
          {purgeMessage}
        </div>
      )}

      <p className="text-sm text-gray-500">{total} record{total === 1 ? '' : 's'}</p>

      {loading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="w-8 h-8 animate-spin text-green-600" />
        </div>
      ) : events.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-gray-500">
            No course activity in this period
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2" data-testid="activity-list">
          {events.map(event => {
            const meta = ACTION_META[event.action] ?? {
              label: event.action, classes: 'bg-gray-100 text-gray-700 border-gray-200', icon: Pencil,
            }
            const Icon = meta.icon
            const hasChanges = event.changes && Object.keys(event.changes).length > 0
            const isOpen = expanded === event.id
            return (
              <Card key={event.id}>
                <CardContent
                  className={`p-3 ${hasChanges ? 'cursor-pointer' : ''}`}
                  onClick={() => hasChanges && setExpanded(isOpen ? null : event.id)}
                >
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium border whitespace-nowrap ${meta.classes}`}>
                      <Icon className="w-3 h-3" />
                      {meta.label}
                    </span>
                    <span className="font-medium text-gray-900 text-sm">
                      {event.courseName}
                      {event.teeName ? ` · ${event.teeName} tee` : ''}
                    </span>
                    <span className="text-xs text-gray-500 whitespace-nowrap">
                      by <span className="font-medium">{event.userName}</span>
                    </span>
                    <span className={`text-[10px] font-bold rounded-full px-1.5 py-0.5 border whitespace-nowrap ${
                      event.userRole === 'admin'
                        ? 'bg-blue-50 text-blue-700 border-blue-200'
                        : 'bg-gray-50 text-gray-600 border-gray-200'
                    }`}>
                      {event.userRole.toUpperCase()}
                    </span>
                    <span className="ml-auto text-xs text-gray-400 whitespace-nowrap">
                      {relativeTime(event.createdAt)}
                    </span>
                    {hasChanges && (
                      <ChevronDown className={`w-4 h-4 text-gray-400 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                    )}
                  </div>
                  {isOpen && event.changes && renderChanges(event.changes)}
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex justify-center items-center gap-3">
          <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>
            Previous
          </Button>
          <span className="text-sm text-gray-600">Page {page} of {totalPages}</span>
          <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage(p => p + 1)}>
            Next
          </Button>
        </div>
      )}

      <AlertDialog open={showPurgeDialog} onOpenChange={setShowPurgeDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Purge old activity?</AlertDialogTitle>
            <AlertDialogDescription>
              Deletes course activity records older than 180 days. This keeps the database lean and cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handlePurge} disabled={purging} className="bg-red-600 hover:bg-red-700">
              {purging ? 'Purging…' : 'Purge'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
