'use client'

import { useState, useEffect } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Scissors, Clock, AlertTriangle, CheckCircle, XCircle, User, Calendar, Trophy, RefreshCw, Search } from 'lucide-react'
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

type FilterStatus = 'all' | 'active' | 'expired' | 'expiring'

export function AdminCutsClient() {
  const [cuts, setCuts] = useState<Cut[]>([])
  const [stats, setStats] = useState<Stats>({ total: 0, active: 0, expired: 0, expiringSoon: 0 })
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState<FilterStatus>('active')
  const [search, setSearch] = useState('')

  const fetchCuts = async () => {
    setLoading(true)
    try {
      const statusParam = filter === 'all' ? '' : `?status=${filter}`
      const response = await fetch(`/api/admin/cuts${statusParam}`)
      if (response.ok) {
        const data = await response.json()
        setCuts(data.cuts)
        setStats(data.stats)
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
      {/* Compact Stats Row */}
      <div className="flex flex-wrap gap-2 sm:gap-3">
        <div className="flex items-center gap-1.5 px-2.5 py-1.5 bg-green-50 border border-green-200 rounded-lg">
          <CheckCircle className="w-4 h-4 text-green-600" />
          <span className="text-sm font-semibold text-green-700">{stats.active}</span>
          <span className="text-xs text-green-600">active</span>
        </div>
        <div className="flex items-center gap-1.5 px-2.5 py-1.5 bg-amber-50 border border-amber-200 rounded-lg">
          <AlertTriangle className="w-4 h-4 text-amber-600" />
          <span className="text-sm font-semibold text-amber-700">{stats.expiringSoon}</span>
          <span className="text-xs text-amber-600">expiring</span>
        </div>
        <div className="flex items-center gap-1.5 px-2.5 py-1.5 bg-gray-50 border border-gray-200 rounded-lg">
          <XCircle className="w-4 h-4 text-gray-500" />
          <span className="text-sm font-semibold text-gray-600">{stats.expired}</span>
          <span className="text-xs text-gray-500">expired</span>
        </div>
        <div className="flex items-center gap-1.5 px-2.5 py-1.5 bg-blue-50 border border-blue-200 rounded-lg">
          <Scissors className="w-4 h-4 text-blue-600" />
          <span className="text-sm font-semibold text-blue-700">{stats.total}</span>
          <span className="text-xs text-blue-600">total</span>
        </div>
      </div>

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
                      <th className="text-left px-4 py-3 font-medium text-gray-600">Applied</th>
                      <th className="text-left px-4 py-3 font-medium text-gray-600">Status</th>
                      <th className="text-left px-4 py-3 font-medium text-gray-600">Outing</th>
                      <th className="text-left px-4 py-3 font-medium text-gray-600">Reason</th>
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
                          <p className="text-xs text-gray-500">{cut.user.memberNumber}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 flex-shrink-0">
                        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-xs font-semibold bg-green-100 text-green-800">
                          <Scissors className="w-3 h-3" />-{cut.amount}
                        </span>
                        {getExpiryBadge(cut.expiresAt, true)}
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
    </div>
  )
}
