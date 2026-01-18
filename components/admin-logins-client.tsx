'use client'

import { useState, useEffect, useCallback } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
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
import { Badge } from '@/components/ui/badge'
import { Search, Trash2, Monitor, Smartphone, Tablet, Check, X, RefreshCw, ChevronLeft, ChevronRight, Shield, AlertTriangle } from 'lucide-react'

interface LoginEvent {
  id: string
  userId: string | null
  email: string
  success: boolean
  failureReason: string | null
  userAgent: string | null
  deviceType: string | null
  browser: string | null
  os: string | null
  isPwa: boolean
  ipAddress: string | null
  createdAt: string
  user: {
    name: string
    memberNumber: string
  } | null
}

interface Stats {
  loginsToday: number
  loginsThisWeek: number
  failedAttempts: number
  deviceBreakdown: Record<string, number>
  suspiciousIps?: { ip: string; attempts: number }[]
  blockedIps?: number
}

interface ApiResponse {
  events: LoginEvent[]
  total: number
  page: number
  totalPages: number
  stats: Stats
}

export function AdminLoginsClient() {
  const [events, setEvents] = useState<LoginEvent[]>([])
  const [stats, setStats] = useState<Stats | null>(null)
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [total, setTotal] = useState(0)
  const [search, setSearch] = useState('')
  const [successFilter, setSuccessFilter] = useState<string>('')
  const [deviceFilter, setDeviceFilter] = useState<string>('')
  const [days, setDays] = useState('30')
  const [showPurgeDialog, setShowPurgeDialog] = useState(false)
  const [purgeDays, setPurgeDays] = useState('90')
  const [purging, setPurging] = useState(false)
  const [showResultDialog, setShowResultDialog] = useState(false)
  const [resultMessage, setResultMessage] = useState({ count: 0, success: true })

  const fetchEvents = useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams({
        page: page.toString(),
        limit: '50',
        days: days
      })
      if (search) params.append('search', search)
      if (successFilter) params.append('success', successFilter)
      if (deviceFilter) params.append('device', deviceFilter)

      const response = await fetch(`/api/admin/login-events?${params}`)
      if (!response.ok) throw new Error('Failed to fetch')

      const data: ApiResponse = await response.json()
      setEvents(data.events)
      setStats(data.stats)
      setTotalPages(data.totalPages)
      setTotal(data.total)
    } catch (error) {
      console.error('Error fetching login events:', error)
    } finally {
      setLoading(false)
    }
  }, [page, search, successFilter, deviceFilter, days])

  useEffect(() => {
    fetchEvents()
  }, [fetchEvents])

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    setPage(1)
    fetchEvents()
  }

  const handlePurge = async () => {
    setPurging(true)
    try {
      const response = await fetch(`/api/admin/login-events?olderThanDays=${purgeDays}`, {
        method: 'DELETE'
      })
      if (!response.ok) throw new Error('Failed to purge')

      const data = await response.json()
      setShowPurgeDialog(false)
      setResultMessage({ count: data.deletedCount, success: true })
      setShowResultDialog(true)
      fetchEvents()
    } catch (error) {
      console.error('Error purging events:', error)
      setShowPurgeDialog(false)
      setResultMessage({ count: 0, success: false })
      setShowResultDialog(true)
    } finally {
      setPurging(false)
    }
  }

  const getDeviceIcon = (deviceType: string | null) => {
    switch (deviceType) {
      case 'mobile':
        return <Smartphone className="w-4 h-4" />
      case 'tablet':
        return <Tablet className="w-4 h-4" />
      default:
        return <Monitor className="w-4 h-4" />
    }
  }

  const formatDate = (dateString: string) => {
    const date = new Date(dateString)
    const now = new Date()
    const diffMs = now.getTime() - date.getTime()
    const diffMins = Math.floor(diffMs / 60000)
    const diffHours = Math.floor(diffMs / 3600000)
    const diffDays = Math.floor(diffMs / 86400000)

    if (diffMins < 60) return `${diffMins} mins ago`
    if (diffHours < 24) return `${diffHours} hours ago`
    if (diffDays < 7) return `${diffDays} days ago`

    return date.toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    })
  }

  return (
    <div className="space-y-6">
      {/* Security Alert Banner */}
      {stats && stats.suspiciousIps && stats.suspiciousIps.length > 0 && (
        <Card className="border-orange-200 bg-orange-50">
          <CardContent className="py-3 px-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-orange-600 flex-shrink-0 mt-0.5" />
              <div className="flex-1 min-w-0">
                <div className="font-medium text-orange-800 text-sm sm:text-base">
                  {stats.blockedIps && stats.blockedIps > 0 ? (
                    <>
                      <Shield className="w-4 h-4 inline mr-1" />
                      {stats.blockedIps} IP{stats.blockedIps !== 1 ? 's' : ''} currently blocked
                    </>
                  ) : (
                    <>Suspicious activity detected</>
                  )}
                </div>
                <div className="text-xs sm:text-sm text-orange-700 mt-1">
                  {stats.suspiciousIps.slice(0, 3).map((ip, i) => (
                    <span key={ip.ip} className="font-mono">
                      {i > 0 && ', '}
                      {ip.ip} ({ip.attempts} attempts)
                    </span>
                  ))}
                  {stats.suspiciousIps.length > 3 && ` +${stats.suspiciousIps.length - 3} more`}
                </div>
                <div className="text-xs text-orange-600 mt-1">
                  IPs with 5+ failed attempts in 15min are automatically blocked
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Summary Stats */}
      {stats && (
        <div className="grid grid-cols-4 gap-2 sm:gap-4">
          <Card className="p-2 sm:p-0">
            <CardHeader className="p-2 sm:p-4 pb-1 sm:pb-2">
              <CardDescription className="text-[10px] sm:text-sm">Today</CardDescription>
              <CardTitle className="text-lg sm:text-2xl">{stats.loginsToday}</CardTitle>
            </CardHeader>
          </Card>
          <Card className="p-2 sm:p-0">
            <CardHeader className="p-2 sm:p-4 pb-1 sm:pb-2">
              <CardDescription className="text-[10px] sm:text-sm">Week</CardDescription>
              <CardTitle className="text-lg sm:text-2xl">{stats.loginsThisWeek}</CardTitle>
            </CardHeader>
          </Card>
          <Card className="p-2 sm:p-0">
            <CardHeader className="p-2 sm:p-4 pb-1 sm:pb-2">
              <CardDescription className="text-[10px] sm:text-sm">Failed</CardDescription>
              <CardTitle className="text-lg sm:text-2xl text-red-600">{stats.failedAttempts}</CardTitle>
            </CardHeader>
          </Card>
          <Card className="p-2 sm:p-0">
            <CardHeader className="p-2 sm:p-4 pb-1 sm:pb-2">
              <CardDescription className="text-[10px] sm:text-sm">Devices</CardDescription>
              <div className="flex flex-wrap gap-1 sm:gap-2 text-xs sm:text-sm mt-1">
                {Object.entries(stats.deviceBreakdown).map(([device, count]) => (
                  <span key={device} className="flex items-center gap-0.5 sm:gap-1">
                    {getDeviceIcon(device)} {count}
                  </span>
                ))}
              </div>
            </CardHeader>
          </Card>
        </div>
      )}

      {/* Filters */}
      <Card>
        <CardContent className="pt-4 sm:pt-6">
          <form onSubmit={handleSearch} className="space-y-3 sm:space-y-0 sm:flex sm:flex-wrap sm:gap-4 sm:items-end">
            <div className="w-full sm:flex-1 sm:min-w-[200px]">
              <label className="text-sm font-medium mb-1 block">Search</label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <Input
                  placeholder="Search by email..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-10"
                  style={{ fontSize: '16px' }}
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 sm:flex sm:gap-4">
              <div className="sm:w-28">
                <label className="text-xs sm:text-sm font-medium mb-1 block">Status</label>
                <Select value={successFilter || 'all'} onValueChange={(v) => { setSuccessFilter(v === 'all' ? '' : v); setPage(1) }}>
                  <SelectTrigger className="h-9 sm:h-10">
                    <SelectValue placeholder="All" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All</SelectItem>
                    <SelectItem value="true">Success</SelectItem>
                    <SelectItem value="false">Failed</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="sm:w-28">
                <label className="text-xs sm:text-sm font-medium mb-1 block">Device</label>
                <Select value={deviceFilter || 'all'} onValueChange={(v) => { setDeviceFilter(v === 'all' ? '' : v); setPage(1) }}>
                  <SelectTrigger className="h-9 sm:h-10">
                    <SelectValue placeholder="All" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All</SelectItem>
                    <SelectItem value="desktop">Desktop</SelectItem>
                    <SelectItem value="mobile">Mobile</SelectItem>
                    <SelectItem value="tablet">Tablet</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="sm:w-32">
                <label className="text-xs sm:text-sm font-medium mb-1 block">Range</label>
                <Select value={days} onValueChange={(v) => { setDays(v); setPage(1) }}>
                  <SelectTrigger className="h-9 sm:h-10">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="7">7 days</SelectItem>
                    <SelectItem value="30">30 days</SelectItem>
                    <SelectItem value="90">90 days</SelectItem>
                    <SelectItem value="365">1 year</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="flex gap-2 pt-1 sm:pt-0">
              <Button type="submit" variant="secondary" size="sm" className="flex-1 sm:flex-none h-9 sm:h-10">
                <RefreshCw className="w-4 h-4 sm:mr-2" />
                <span className="hidden sm:inline">Refresh</span>
              </Button>
              <Button
                type="button"
                variant="destructive"
                size="sm"
                className="flex-1 sm:flex-none h-9 sm:h-10"
                onClick={() => setShowPurgeDialog(true)}
              >
                <Trash2 className="w-4 h-4 sm:mr-2" />
                <span className="hidden sm:inline">Purge Old</span>
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Events */}
      <Card>
        <CardHeader className="pb-2 sm:pb-4">
          <CardTitle className="text-lg sm:text-xl">Login Events</CardTitle>
          <CardDescription>
            Showing {events.length} of {total} events
          </CardDescription>
        </CardHeader>
        <CardContent className="px-3 sm:px-6">
          {loading ? (
            <div className="flex justify-center py-8">
              <RefreshCw className="w-6 h-6 animate-spin" />
            </div>
          ) : events.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              No login events found
            </div>
          ) : (
            <>
              {/* Mobile Card View */}
              <div className="sm:hidden space-y-2">
                {events.map((event) => (
                  <div key={event.id} className={`p-3 rounded-lg border-2 ${event.success ? 'bg-white border-gray-100' : 'bg-red-50 border-red-200'}`}>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="font-medium text-sm truncate">
                          {event.user?.name || 'Unknown'}
                        </div>
                        <div className="text-xs text-gray-500 truncate">{event.email}</div>
                      </div>
                      {event.success ? (
                        <Badge className="bg-green-100 text-green-800 border-green-200 text-xs flex-shrink-0">
                          <Check className="w-3 h-3" />
                        </Badge>
                      ) : (
                        <Badge variant="destructive" className="text-xs flex-shrink-0">
                          <X className="w-3 h-3" />
                        </Badge>
                      )}
                    </div>
                    <div className="flex items-center gap-3 mt-2 text-xs text-gray-500">
                      <span className="flex items-center gap-1">
                        {getDeviceIcon(event.deviceType)}
                        <span className="capitalize">{event.deviceType || '?'}</span>
                        {event.isPwa && (
                          <Badge variant="secondary" className="text-[10px] px-1 py-0">PWA</Badge>
                        )}
                      </span>
                      <span>•</span>
                      <span>{formatDate(event.createdAt)}</span>
                    </div>
                    {event.ipAddress && event.ipAddress !== 'unknown' && (
                      <div className="text-xs text-gray-400 mt-1 font-mono">{event.ipAddress}</div>
                    )}
                    {!event.success && event.failureReason && (
                      <div className={`text-xs mt-1 ${event.failureReason === 'Rate limited' ? 'text-orange-600 font-medium' : 'text-red-600'}`}>
                        {event.failureReason === 'Rate limited' && <Shield className="w-3 h-3 inline mr-1" />}
                        {event.failureReason}
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {/* Desktop Table View */}
              <div className="hidden sm:block overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Member</TableHead>
                      <TableHead>Email</TableHead>
                      <TableHead>IP Address</TableHead>
                      <TableHead>Time</TableHead>
                      <TableHead>Device</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {events.map((event) => (
                      <TableRow key={event.id}>
                        <TableCell>
                          {event.user ? (
                            <div>
                              <div className="font-medium">{event.user.name}</div>
                              <div className="text-xs text-gray-500">{event.user.memberNumber}</div>
                            </div>
                          ) : (
                            <span className="text-gray-400">Unknown</span>
                          )}
                        </TableCell>
                        <TableCell className="text-sm">{event.email}</TableCell>
                        <TableCell className="text-sm font-mono text-gray-500">
                          {event.ipAddress && event.ipAddress !== 'unknown' ? event.ipAddress : '-'}
                        </TableCell>
                        <TableCell className="text-sm text-gray-500">
                          {formatDate(event.createdAt)}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            {getDeviceIcon(event.deviceType)}
                            <span className="text-sm capitalize">{event.deviceType || 'unknown'}</span>
                            {event.isPwa && (
                              <Badge variant="secondary" className="text-xs">PWA</Badge>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          {event.success ? (
                            <Badge className="bg-green-100 text-green-800 border-green-200">
                              <Check className="w-3 h-3 mr-1" />
                              Success
                            </Badge>
                          ) : event.failureReason === 'Rate limited' ? (
                            <div>
                              <Badge className="bg-orange-100 text-orange-800 border-orange-200">
                                <Shield className="w-3 h-3 mr-1" />
                                Blocked
                              </Badge>
                              <div className="text-xs text-orange-600 mt-1">Rate limited</div>
                            </div>
                          ) : (
                            <div>
                              <Badge variant="destructive">
                                <X className="w-3 h-3 mr-1" />
                                Failed
                              </Badge>
                              {event.failureReason && (
                                <div className="text-xs text-red-600 mt-1">{event.failureReason}</div>
                              )}
                            </div>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="flex justify-between items-center mt-4 pt-3 border-t">
                  <div className="text-xs sm:text-sm text-gray-500">
                    Page {page}/{totalPages}
                  </div>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setPage(p => Math.max(1, p - 1))}
                      disabled={page === 1}
                      className="h-8 sm:h-9"
                    >
                      <ChevronLeft className="w-4 h-4" />
                      <span className="hidden sm:inline ml-1">Previous</span>
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                      disabled={page === totalPages}
                      className="h-8 sm:h-9"
                    >
                      <span className="hidden sm:inline mr-1">Next</span>
                      <ChevronRight className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      {/* Purge Dialog */}
      <AlertDialog open={showPurgeDialog} onOpenChange={setShowPurgeDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Purge Old Login Events</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete login events older than the selected number of days.
              This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="py-4">
            <label className="text-sm font-medium mb-2 block">Delete events older than:</label>
            <Select value={purgeDays} onValueChange={setPurgeDays}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="30">30 days</SelectItem>
                <SelectItem value="60">60 days</SelectItem>
                <SelectItem value="90">90 days</SelectItem>
                <SelectItem value="180">6 months</SelectItem>
                <SelectItem value="365">1 year</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handlePurge}
              disabled={purging}
              className="bg-red-600 hover:bg-red-700"
            >
              {purging ? 'Deleting...' : 'Delete Old Events'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Result Dialog */}
      <AlertDialog open={showResultDialog} onOpenChange={setShowResultDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              {resultMessage.success ? (
                <>
                  <div className="w-8 h-8 rounded-full bg-green-100 flex items-center justify-center">
                    <Check className="w-5 h-5 text-green-600" />
                  </div>
                  Purge Complete
                </>
              ) : (
                <>
                  <div className="w-8 h-8 rounded-full bg-red-100 flex items-center justify-center">
                    <X className="w-5 h-5 text-red-600" />
                  </div>
                  Purge Failed
                </>
              )}
            </AlertDialogTitle>
            <AlertDialogDescription className="pt-2">
              {resultMessage.success ? (
                resultMessage.count > 0 ? (
                  <span>Successfully deleted <strong>{resultMessage.count}</strong> login event{resultMessage.count !== 1 ? 's' : ''}.</span>
                ) : (
                  <span>No login events found older than {purgeDays} days. Nothing was deleted.</span>
                )
              ) : (
                <span>There was an error deleting the login events. Please try again.</span>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogAction className={resultMessage.success ? 'bg-green-600 hover:bg-green-700' : ''}>
              OK
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
