'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useMobileDialog } from '@/hooks/use-mobile-dialog'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Scissors, Clock, AlertTriangle, CheckCircle, XCircle, User, Calendar, Trophy, RefreshCw, Search, Plus, Trash2, Pencil } from 'lucide-react'
import { MemberSearchSelect } from '@/components/member-search-select'
import { formatDateUK } from '@/lib/utils'

interface Cut {
  id: string
  amount: number
  appliedAt: string
  expiresAt: string
  reason: string | null
  user: {
    id: string
    name: string
    memberNumber: string
    handicap: number
  }
  outing: {
    id: string
    name: string
    date: string
  } | null
}

interface Stats {
  total: number
  active: number
  expired: number
  expiringSoon: number
}

interface Outing {
  id: string
  name: string
  date: string
}

type FilterStatus = 'all' | 'active' | 'expired' | 'expiring'

export function AdminCutsClient() {
  const router = useRouter()
  const [cuts, setCuts] = useState<Cut[]>([])
  const [stats, setStats] = useState<Stats>({ total: 0, active: 0, expired: 0, expiringSoon: 0 })
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState<FilterStatus>('active')
  const [search, setSearch] = useState('')
  const [memberTotals, setMemberTotals] = useState<Record<string, number>>({})

  // Add Cut modal state
  const [showAddModal, setShowAddModal] = useMobileDialog()
  const [selectedMember, setSelectedMember] = useState<any>(null)
  const [cutAmount, setCutAmount] = useState(1)
  const [cutReason, setCutReason] = useState('')
  const [cutOutingId, setCutOutingId] = useState('')
  const [outings, setOutings] = useState<Outing[]>([])
  const [submitting, setSubmitting] = useState(false)
  const [deleting, setDeleting] = useState<string | null>(null)
  const [memberExistingCuts, setMemberExistingCuts] = useState<{ total: number; cuts: { amount: number; reason: string | null; expiresAt: string }[] } | null>(null)
  const [loadingMemberCuts, setLoadingMemberCuts] = useState(false)
  const [cutAppliedDate, setCutAppliedDate] = useState('')
  const [cutExpiryDate, setCutExpiryDate] = useState('')

  // Edit modal state
  const [showEditModal, setShowEditModal] = useMobileDialog()
  const [editingCut, setEditingCut] = useState<Cut | null>(null)
  const [editAmount, setEditAmount] = useState(1)
  const [editReason, setEditReason] = useState('')
  const [editExpiryDate, setEditExpiryDate] = useState('')
  const [editSubmitting, setEditSubmitting] = useState(false)

  const fetchCuts = async () => {
    setLoading(true)
    try {
      const statusParam = filter === 'all' ? '' : `?status=${filter}`
      const [response, activeResponse] = await Promise.all([
        fetch(`/api/admin/cuts${statusParam}`),
        fetch('/api/admin/cuts?status=active')
      ])
      if (response.ok) {
        const data = await response.json()
        setCuts(data.cuts)
        setStats(data.stats)
      }
      // Build per-member total active cuts map
      if (activeResponse.ok) {
        const activeData = await activeResponse.json()
        const totals: Record<string, number> = {}
        for (const cut of activeData.cuts) {
          totals[cut.user.id] = (totals[cut.user.id] || 0) + cut.amount
        }
        setMemberTotals(totals)
      }
    } catch (error) {
      console.error('Error fetching cuts:', error)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchCuts()
  }, [filter])

  const fetchMemberCuts = async (memberId: string) => {
    setLoadingMemberCuts(true)
    setMemberExistingCuts(null)
    try {
      const res = await fetch(`/api/admin/members/${memberId}/handicap-cuts`)
      if (res.ok) {
        const data = await res.json()
        if (data.activeCuts && data.activeCuts.length > 0) {
          setMemberExistingCuts({
            total: data.activeCuts.reduce((sum: number, c: any) => sum + c.amount, 0),
            cuts: data.activeCuts
          })
        }
      }
    } catch (err) {
      // Non-critical, just won't show warning
    } finally {
      setLoadingMemberCuts(false)
    }
  }

  const handleMemberSelect = (member: any) => {
    setSelectedMember(member)
    setMemberExistingCuts(null)
    if (member) {
      fetchMemberCuts(member.id)
    }
  }

  const openAddModal = async () => {
    setSelectedMember(null)
    setMemberExistingCuts(null)
    setCutAmount(1)
    setCutReason('')
    setCutOutingId('')
    setCutAppliedDate('')
    setCutExpiryDate('')
    setShowAddModal(true)
    // Fetch outings for the optional dropdown
    try {
      const res = await fetch('/api/admin/outings')
      if (res.ok) {
        const data = await res.json()
        // Filter golf outings, sort by date desc
        const golfOutings = (data.outings || data)
          .filter((o: any) => o.eventType === 'GOLF_OUTING' || o.eventType === 'golf_outing' || o.eventType === 'captains_pick')
          .sort((a: any, b: any) => new Date(b.date).getTime() - new Date(a.date).getTime())
        setOutings(golfOutings)
      }
    } catch (err) {
      console.error('Error fetching outings:', err)
    }
  }

  const handleAddCut = async () => {
    if (!selectedMember || !cutReason.trim()) return
    setSubmitting(true)
    try {
      const res = await fetch(`/api/admin/members/${selectedMember.id}/handicap-cuts`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reason: cutReason.trim(),
          amount: cutAmount,
          ...(cutOutingId && cutOutingId !== 'none' ? { outingId: cutOutingId } : {}),
          ...(cutAppliedDate ? { appliedAt: cutAppliedDate } : {}),
          ...(cutExpiryDate ? { expiresAt: cutExpiryDate } : {}),
        })
      })
      if (res.ok) {
        setShowAddModal(false)
        fetchCuts()
        router.refresh() // Revalidate server components (dashboard, profile)
      } else {
        const data = await res.json()
        alert(data.error || 'Failed to add cut')
      }
    } catch (err) {
      alert('Failed to add cut')
    } finally {
      setSubmitting(false)
    }
  }

  const handleDeleteCut = async (cut: Cut) => {
    if (!window.confirm(`Remove -${cut.amount} cut from ${cut.user.name}?`)) return
    setDeleting(cut.id)
    try {
      const res = await fetch(`/api/admin/members/${cut.user.id}/handicap-cuts?cutId=${cut.id}`, {
        method: 'DELETE'
      })
      if (res.ok) {
        fetchCuts()
        router.refresh() // Revalidate server components (dashboard, profile)
      } else {
        alert('Failed to remove cut')
      }
    } catch (err) {
      alert('Failed to remove cut')
    } finally {
      setDeleting(null)
    }
  }

  const openEditModal = (cut: Cut) => {
    setEditingCut(cut)
    setEditAmount(cut.amount)
    setEditReason(cut.reason || '')
    setEditExpiryDate(new Date(cut.expiresAt).toISOString().split('T')[0])
    setShowEditModal(true)
  }

  const handleEditCut = async () => {
    if (!editingCut || !editReason.trim() || !editExpiryDate) return
    setEditSubmitting(true)
    try {
      const res = await fetch(`/api/admin/members/${editingCut.user.id}/handicap-cuts`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cutId: editingCut.id,
          amount: editAmount,
          reason: editReason.trim(),
          expiresAt: editExpiryDate,
        })
      })
      if (res.ok) {
        setShowEditModal(false)
        setEditingCut(null)
        fetchCuts()
        router.refresh() // Revalidate server components (dashboard, profile)
      } else {
        const data = await res.json()
        alert(data.error || 'Failed to update cut')
      }
    } catch {
      alert('Failed to update cut')
    } finally {
      setEditSubmitting(false)
    }
  }

  // Auto-calculate expiry as appliedDate + 1 year
  const handleAppliedDateChange = (date: string) => {
    setCutAppliedDate(date)
    if (date) {
      const d = new Date(date)
      d.setFullYear(d.getFullYear() + 1)
      setCutExpiryDate(d.toISOString().split('T')[0])
    } else {
      setCutExpiryDate('')
    }
  }

  const now = new Date()

  const getDaysUntilExpiry = (expiresAt: string) => {
    const expiry = new Date(expiresAt)
    const diff = expiry.getTime() - now.getTime()
    return Math.ceil(diff / (1000 * 60 * 60 * 24))
  }

  const getExpiryBadge = (expiresAt: string, compact = false) => {
    const days = getDaysUntilExpiry(expiresAt)

    if (days < 0) {
      return (
        <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-600 ${compact ? '' : 'whitespace-nowrap'}`}>
          <XCircle className="w-3 h-3" />
          {compact ? `${Math.abs(days)}d ago` : `Expired ${Math.abs(days)}d ago`}
        </span>
      )
    } else if (days <= 7) {
      return (
        <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-700 ${compact ? '' : 'whitespace-nowrap'}`}>
          <AlertTriangle className="w-3 h-3" />
          {days}d left
        </span>
      )
    } else if (days <= 30) {
      return (
        <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-700 ${compact ? '' : 'whitespace-nowrap'}`}>
          <Clock className="w-3 h-3" />
          {days}d left
        </span>
      )
    } else {
      return (
        <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-700 ${compact ? '' : 'whitespace-nowrap'}`}>
          <CheckCircle className="w-3 h-3" />
          {days}d
        </span>
      )
    }
  }

  // Filter cuts by search term
  const filteredCuts = cuts.filter(cut => {
    if (!search) return true
    const searchLower = search.toLowerCase()
    return (
      cut.user.name.toLowerCase().includes(searchLower) ||
      cut.user.memberNumber.toLowerCase().includes(searchLower) ||
      cut.outing?.name.toLowerCase().includes(searchLower)
    )
  })

  const filterButtons: { value: FilterStatus; label: string; count: number; color: string }[] = [
    { value: 'active', label: 'Active', count: stats.active, color: 'bg-green-600' },
    { value: 'expiring', label: 'Expiring', count: stats.expiringSoon, color: 'bg-amber-600' },
    { value: 'expired', label: 'Expired', count: stats.expired, color: 'bg-gray-500' },
    { value: 'all', label: 'All', count: stats.total, color: 'bg-blue-600' },
  ]

  return (
    <div className="space-y-4">
      {/* Filter & Search Row */}
      <div className="flex flex-col sm:flex-row gap-2 sm:gap-3">
        <div className="flex gap-1 flex-wrap">
          {filterButtons.map((btn) => (
            <Button
              key={btn.value}
              variant={filter === btn.value ? 'default' : 'outline'}
              size="sm"
              onClick={() => setFilter(btn.value)}
              className={`h-8 px-2.5 ${filter === btn.value ? btn.color + ' hover:opacity-90' : ''}`}
            >
              {btn.label}
              <span className={`ml-1 text-xs ${filter === btn.value ? 'opacity-80' : 'text-gray-500'}`}>
                {btn.count}
              </span>
            </Button>
          ))}
        </div>
        <div className="flex gap-2 flex-1">
          <div className="relative flex-1 max-w-xs">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <Input
              placeholder="Search member..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-8 pl-8 text-sm"
              style={{ fontSize: '16px' }}
            />
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={fetchCuts}
            disabled={loading}
            className="h-8 px-2"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </Button>
          <Button
            size="sm"
            onClick={openAddModal}
            className="h-8 px-2 sm:px-3 bg-green-600 hover:bg-green-700"
          >
            <Plus className="w-4 h-4" />
            <span className="hidden sm:inline ml-1">Add Cut</span>
          </Button>
        </div>
      </div>

      {/* Cuts List - Table on desktop, cards on mobile */}
      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <RefreshCw className="w-6 h-6 animate-spin text-gray-400" />
            </div>
          ) : filteredCuts.length === 0 ? (
            <div className="text-center py-12 text-gray-500">
              <Scissors className="w-10 h-10 mx-auto mb-2 opacity-30" />
              <p className="text-sm">{search ? 'No matching cuts' : 'No cuts found'}</p>
            </div>
          ) : (
            <>
              {/* Desktop Table View */}
              <div className="hidden lg:block overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50 border-b">
                    <tr>
                      <th className="text-left px-4 py-3 font-medium text-gray-600">Member</th>
                      <th className="text-left px-4 py-3 font-medium text-gray-600">Cut</th>
                      <th className="text-left px-4 py-3 font-medium text-gray-600">Total</th>
                      <th className="text-left px-4 py-3 font-medium text-gray-600">Applied</th>
                      <th className="text-left px-4 py-3 font-medium text-gray-600">Status</th>
                      <th className="text-left px-4 py-3 font-medium text-gray-600">Outing</th>
                      <th className="text-left px-4 py-3 font-medium text-gray-600">Reason</th>
                      <th className="w-24 px-2 py-3"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {filteredCuts.map((cut) => (
                      <tr
                        key={cut.id}
                        className={`hover:bg-gray-50 ${
                          getDaysUntilExpiry(cut.expiresAt) < 0
                            ? 'bg-gray-50/50'
                            : getDaysUntilExpiry(cut.expiresAt) <= 7
                            ? 'bg-red-50/50'
                            : getDaysUntilExpiry(cut.expiresAt) <= 30
                            ? 'bg-amber-50/50'
                            : ''
                        }`}
                      >
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <div className="w-8 h-8 bg-gradient-to-br from-green-400 to-blue-500 rounded-full flex items-center justify-center flex-shrink-0">
                              <span className="text-white font-bold text-xs">
                                {cut.user.name.split(' ').map(n => n[0]).join('')}
                              </span>
                            </div>
                            <div>
                              <p className="font-medium text-gray-900">{cut.user.name}</p>
                              <p className="text-xs text-gray-500">{cut.user.memberNumber} • HI: {cut.user.handicap}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-sm font-semibold bg-green-100 text-green-800">
                            <Scissors className="w-3 h-3" />
                            -{cut.amount}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          {(memberTotals[cut.user.id] || 0) > 0 ? (
                            <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-sm font-semibold ${
                              (memberTotals[cut.user.id] || 0) >= 3
                                ? 'bg-red-100 text-red-800'
                                : (memberTotals[cut.user.id] || 0) >= 2
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-gray-100 text-gray-700'
                            }`}>
                              -{memberTotals[cut.user.id]}
                            </span>
                          ) : (
                            <span className="text-gray-400">-</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-gray-600">
                          {formatDateUK(new Date(cut.appliedAt))}
                        </td>
                        <td className="px-4 py-3">
                          {getExpiryBadge(cut.expiresAt)}
                        </td>
                        <td className="px-4 py-3 text-gray-600 max-w-[200px] truncate">
                          {cut.outing ? (
                            <span className="flex items-center gap-1">
                              <Trophy className="w-3 h-3 flex-shrink-0" />
                              {cut.outing.name}
                            </span>
                          ) : (
                            <span className="text-gray-400">Manual</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-gray-600 max-w-[250px]">
                          {cut.reason ? (
                            <span className="text-sm italic truncate block" title={cut.reason}>
                              {cut.reason}
                            </span>
                          ) : (
                            <span className="text-gray-400">-</span>
                          )}
                        </td>
                        <td className="px-2 py-3">
                          <div className="flex items-center gap-0.5">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => openEditModal(cut)}
                              className="w-9 h-9 p-0 text-blue-500 hover:text-blue-700 hover:bg-blue-50"
                            >
                              <Pencil className="w-4 h-4" />
                            </Button>
                            {getDaysUntilExpiry(cut.expiresAt) > 0 && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleDeleteCut(cut)}
                                disabled={deleting === cut.id}
                                className="w-9 h-9 p-0 text-red-500 hover:text-red-700 hover:bg-red-50"
                              >
                                <Trash2 className="w-4 h-4" />
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile Card View */}
              <div className="lg:hidden divide-y">
                {filteredCuts.map((cut) => (
                  <div
                    key={cut.id}
                    className={`p-3 ${
                      getDaysUntilExpiry(cut.expiresAt) < 0
                        ? 'bg-gray-50'
                        : getDaysUntilExpiry(cut.expiresAt) <= 7
                        ? 'bg-red-50'
                        : getDaysUntilExpiry(cut.expiresAt) <= 30
                        ? 'bg-amber-50'
                        : ''
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0 flex-1">
                        <div className="w-9 h-9 bg-gradient-to-br from-green-400 to-blue-500 rounded-full flex items-center justify-center flex-shrink-0">
                          <span className="text-white font-bold text-xs">
                            {cut.user.name.split(' ').map(n => n[0]).join('')}
                          </span>
                        </div>
                        <div className="min-w-0">
                          <p className="font-medium text-gray-900 text-sm truncate">{cut.user.name}</p>
                          <p className="text-xs text-gray-500">
                            {cut.user.memberNumber}
                            {(memberTotals[cut.user.id] || 0) > 1 && (
                              <span className={`ml-1.5 inline-flex items-center px-1.5 py-0 rounded text-xs font-semibold ${
                                (memberTotals[cut.user.id] || 0) >= 3
                                  ? 'bg-red-100 text-red-700'
                                  : 'bg-amber-100 text-amber-700'
                              }`}>
                                Total: -{memberTotals[cut.user.id]}
                              </span>
                            )}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 flex-shrink-0">
                        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-xs font-semibold bg-green-100 text-green-800">
                          <Scissors className="w-3 h-3" />-{cut.amount}
                        </span>
                        {getExpiryBadge(cut.expiresAt, true)}
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => openEditModal(cut)}
                          className="w-9 h-9 p-0 text-blue-500 hover:text-blue-700 hover:bg-blue-50"
                        >
                          <Pencil className="w-4 h-4" />
                        </Button>
                        {getDaysUntilExpiry(cut.expiresAt) > 0 && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDeleteCut(cut)}
                            disabled={deleting === cut.id}
                            className="w-9 h-9 p-0 text-red-500 hover:text-red-700 hover:bg-red-50"
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        )}
                      </div>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-gray-500">
                      <span>Expires: {formatDateUK(new Date(cut.expiresAt))}</span>
                      {cut.outing && (
                        <span className="flex items-center gap-0.5 truncate">
                          <Trophy className="w-3 h-3" />
                          {cut.outing.name}
                        </span>
                      )}
                    </div>
                    {cut.reason && (
                      <p className="mt-1.5 text-xs text-gray-600 italic line-clamp-2">
                        "{cut.reason}"
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Results count */}
      {!loading && filteredCuts.length > 0 && (
        <p className="text-xs text-gray-500 text-center">
          Showing {filteredCuts.length} {filteredCuts.length === 1 ? 'cut' : 'cuts'}
          {search && ` matching "${search}"`}
        </p>
      )}

      {/* Add Cut Modal */}
      <Dialog open={showAddModal} onOpenChange={setShowAddModal}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Scissors className="w-5 h-5" />
              Add Handicap Cut
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            <MemberSearchSelect
              onSelect={handleMemberSelect}
              selectedMember={selectedMember}
            />

            {loadingMemberCuts && selectedMember && (
              <div className="flex items-center gap-2 text-xs text-gray-500">
                <RefreshCw className="w-3 h-3 animate-spin" />
                Checking existing cuts...
              </div>
            )}

            {memberExistingCuts && (
              <div className="rounded-md border border-amber-200 bg-amber-50 p-3">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-600 mt-0.5 flex-shrink-0" />
                  <div className="text-sm">
                    <p className="font-medium text-amber-800">
                      Already has -{memberExistingCuts.total} active cut{memberExistingCuts.total !== 1 ? 's' : ''}
                    </p>
                    <ul className="mt-1 text-xs text-amber-700 space-y-0.5">
                      {memberExistingCuts.cuts.map((c, i) => (
                        <li key={i}>
                          -{c.amount}: {c.reason || 'No reason'} (expires {formatDateUK(new Date(c.expiresAt))})
                        </li>
                      ))}
                    </ul>
                    <p className="mt-1 text-xs text-amber-600">
                      Adding -{cutAmount} will bring total to -{memberExistingCuts.total + cutAmount}
                    </p>
                  </div>
                </div>
              </div>
            )}

            <div className="space-y-2">
              <Label>Cut Amount</Label>
              <div className="flex gap-2">
                {[1, 2, 3].map((n) => (
                  <Button
                    key={n}
                    type="button"
                    variant={cutAmount === n ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => setCutAmount(n)}
                    className={`flex-1 h-11 text-base font-semibold ${cutAmount === n ? 'bg-green-600 hover:bg-green-700' : ''}`}
                  >
                    -{n}
                  </Button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <Label>Reason *</Label>
              <Input
                placeholder="e.g. Won 1st place, consistent good form..."
                value={cutReason}
                onChange={(e) => setCutReason(e.target.value)}
                style={{ fontSize: '16px' }}
              />
            </div>

            <div className="space-y-2">
              <Label>Linked Outing (optional)</Label>
              <Select value={cutOutingId} onValueChange={setCutOutingId}>
                <SelectTrigger style={{ fontSize: '16px' }}>
                  <SelectValue placeholder="No outing linked" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No outing linked</SelectItem>
                  {outings.map((o) => (
                    <SelectItem key={o.id} value={o.id}>
                      {o.name} ({formatDateUK(new Date(o.date))})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label className="flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5" />
                Applied Date
                <span className="text-xs text-gray-400 font-normal ml-1">(optional, defaults to today)</span>
              </Label>
              <Input
                type="date"
                value={cutAppliedDate}
                onChange={(e) => handleAppliedDateChange(e.target.value)}
                style={{ fontSize: '16px' }}
              />
              {cutAppliedDate && (
                <p className="text-xs text-gray-500">
                  Expiry auto-set to {cutExpiryDate ? formatDateUK(new Date(cutExpiryDate)) : '1 year from applied date'}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label className="flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" />
                Expiry Date
                <span className="text-xs text-gray-400 font-normal ml-1">(optional, defaults to +1 year)</span>
              </Label>
              <Input
                type="date"
                value={cutExpiryDate}
                onChange={(e) => setCutExpiryDate(e.target.value)}
                style={{ fontSize: '16px' }}
              />
            </div>

            <Button
              onClick={handleAddCut}
              disabled={!selectedMember || !cutReason.trim() || submitting}
              className="w-full h-11 bg-green-600 hover:bg-green-700 text-base"
            >
              {submitting ? (
                <RefreshCw className="w-4 h-4 animate-spin mr-2" />
              ) : (
                <Plus className="w-4 h-4 mr-2" />
              )}
              {submitting ? 'Applying...' : `Apply -${cutAmount} Cut`}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Edit Cut Modal */}
      <Dialog open={showEditModal} onOpenChange={setShowEditModal}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Pencil className="w-5 h-5" />
              Edit Handicap Cut
            </DialogTitle>
          </DialogHeader>

          {editingCut && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 p-3 bg-gray-50 rounded-lg">
                <div className="w-9 h-9 bg-gradient-to-br from-green-400 to-blue-500 rounded-full flex items-center justify-center flex-shrink-0">
                  <span className="text-white font-bold text-xs">
                    {editingCut.user.name.split(' ').map(n => n[0]).join('')}
                  </span>
                </div>
                <div>
                  <p className="font-medium text-sm">{editingCut.user.name}</p>
                  <p className="text-xs text-gray-500">{editingCut.user.memberNumber} • HI: {editingCut.user.handicap}</p>
                </div>
              </div>

              <div className="space-y-2">
                <Label>Cut Amount</Label>
                <div className="flex gap-2">
                  {[1, 2, 3].map((n) => (
                    <Button
                      key={n}
                      type="button"
                      variant={editAmount === n ? 'default' : 'outline'}
                      size="sm"
                      onClick={() => setEditAmount(n)}
                      className={`flex-1 h-11 text-base font-semibold ${editAmount === n ? 'bg-green-600 hover:bg-green-700' : ''}`}
                    >
                      -{n}
                    </Button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <Label>Reason *</Label>
                <Input
                  value={editReason}
                  onChange={(e) => setEditReason(e.target.value)}
                  style={{ fontSize: '16px' }}
                />
              </div>

              <div className="space-y-2">
                <Label className="flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" />
                  Expiry Date
                </Label>
                <Input
                  type="date"
                  value={editExpiryDate}
                  onChange={(e) => setEditExpiryDate(e.target.value)}
                  style={{ fontSize: '16px' }}
                />
              </div>

              {editingCut.outing && (
                <div className="text-xs text-gray-500 flex items-center gap-1">
                  <Trophy className="w-3 h-3" />
                  Linked to: {editingCut.outing.name}
                </div>
              )}

              <Button
                onClick={handleEditCut}
                disabled={!editReason.trim() || !editExpiryDate || editSubmitting}
                className="w-full h-11 bg-blue-600 hover:bg-blue-700 text-base"
              >
                {editSubmitting ? (
                  <RefreshCw className="w-4 h-4 animate-spin mr-2" />
                ) : (
                  <Pencil className="w-4 h-4 mr-2" />
                )}
                {editSubmitting ? 'Saving...' : 'Save Changes'}
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
