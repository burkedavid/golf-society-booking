'use client'

import { useState, useEffect, useCallback } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Loader2, Users, Flag, CheckCircle, TrendingUp, ShieldCheck } from 'lucide-react'
import type { CasualUsageSummary } from '@/lib/casual-usage'

const relativeDate = (iso: string): string => {
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000)
  if (days <= 0) return 'today'
  if (days === 1) return 'yesterday'
  if (days < 30) return `${days}d ago`
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: '2-digit' })
}

/** Horizontal count bar - shares the widest row's scale. */
function BreakdownBar({ label, count, max }: { label: string; count: number; max: number }) {
  return (
    <div className="flex items-center gap-2 py-1">
      <span className="text-sm text-gray-700 w-32 sm:w-44 flex-shrink-0 truncate">{label}</span>
      <div className="flex-1 bg-gray-100 rounded-full h-2.5 min-w-0">
        <div
          className="h-2.5 rounded-full bg-green-500"
          style={{ width: `${max === 0 ? 0 : Math.max((count / max) * 100, 4)}%` }}
        />
      </div>
      <span className="text-sm font-semibold text-gray-900 w-8 text-right flex-shrink-0">{count}</span>
    </div>
  )
}

export function CasualUsageClient() {
  const [data, setData] = useState<CasualUsageSummary | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [days, setDays] = useState('365')

  const fetchStats = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await fetch(`/api/admin/casual-rounds/stats?days=${days}`)
      if (!res.ok) throw new Error('Failed to load usage')
      setData(await res.json())
    } catch {
      setError('Could not load casual rounds usage')
    } finally {
      setLoading(false)
    }
  }, [days])

  useEffect(() => {
    fetchStats()
  }, [fetchStats])

  if (loading) {
    return (
      <div className="flex justify-center py-16">
        <Loader2 className="w-8 h-8 animate-spin text-green-600" />
      </div>
    )
  }

  if (error || !data) {
    return (
      <div className="bg-red-50 border border-red-200 text-red-800 text-sm rounded-lg px-4 py-3">
        {error ?? 'No data'}
      </div>
    )
  }

  const { totals } = data
  const maxFormat = Math.max(0, ...data.byFormat.map(f => f.count))
  const maxCourse = Math.max(0, ...data.topCourses.map(c => c.count))
  const maxMonth = Math.max(0, ...data.monthly.map(m => m.rounds))
  const maxAllowance = Math.max(0, ...data.byAllowance.map(a => a.count))

  const tiles = [
    { label: 'Rounds', value: totals.rounds, sub: `${totals.completed} finished`, icon: Flag, colour: 'text-green-600 bg-green-50' },
    { label: 'Members using it', value: totals.members, sub: `${totals.adoptionPercent}% of ${totals.totalMembers}`, icon: Users, colour: 'text-blue-600 bg-blue-50' },
    { label: 'Completed', value: `${totals.completionPercent}%`, sub: `${totals.inProgress} still open`, icon: CheckCircle, colour: 'text-emerald-600 bg-emerald-50' },
    { label: 'Solo rounds', value: data.soloVsGroup.solo, sub: `${data.soloVsGroup.group} with others`, icon: TrendingUp, colour: 'text-amber-600 bg-amber-50' },
  ]

  return (
    <div className="space-y-4" data-testid="casual-usage">
      {/* Period filter */}
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm text-gray-500">
          {totals.rounds} round{totals.rounds === 1 ? '' : 's'} in this period
        </p>
        <Select value={days} onValueChange={setDays}>
          <SelectTrigger className="h-11 w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="30">Last 30 days</SelectItem>
            <SelectItem value="90">Last 90 days</SelectItem>
            <SelectItem value="365">Last year</SelectItem>
            <SelectItem value="3650">All time</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Headline tiles - 2 cols on a phone, 4 on desktop */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3">
        {tiles.map(tile => {
          const Icon = tile.icon
          return (
            <Card key={tile.label}>
              <CardContent className="p-3 sm:p-4">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center mb-2 ${tile.colour}`}>
                  <Icon className="w-4 h-4" />
                </div>
                <p className="text-xl sm:text-2xl font-bold text-gray-900">{tile.value}</p>
                <p className="text-xs text-gray-600">{tile.label}</p>
                <p className="text-[10px] text-gray-400 truncate">{tile.sub}</p>
              </CardContent>
            </Card>
          )
        })}
      </div>

      {totals.rounds === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-gray-500">
            No casual rounds played in this period.
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Monthly trend */}
          <Card>
            <CardContent className="p-4">
              <h2 className="text-sm font-semibold text-gray-900 mb-3">Rounds per month</h2>
              {/* max-w keeps a single quiet month from stretching the full card */}
              <div className="flex items-end justify-start gap-1 h-28 overflow-x-auto" data-testid="usage-monthly">
                {data.monthly.map(m => (
                  <div key={m.month} className="flex-1 min-w-[26px] max-w-[64px] flex flex-col items-center gap-1">
                    <span className="text-[10px] font-semibold text-gray-700">{m.rounds || ''}</span>
                    <div
                      className="w-full bg-green-500 rounded-t"
                      style={{ height: `${maxMonth === 0 ? 0 : (m.rounds / maxMonth) * 72}px` }}
                    />
                    <span className="text-[9px] text-gray-400 whitespace-nowrap">{m.label}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Formats + allowances */}
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardContent className="p-4">
                <h2 className="text-sm font-semibold text-gray-900 mb-2">Formats played</h2>
                <div data-testid="usage-formats">
                  {data.byFormat.map(f => (
                    <BreakdownBar key={f.format} label={f.label} count={f.count} max={maxFormat} />
                  ))}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4">
                <h2 className="text-sm font-semibold text-gray-900 mb-2">Handicap allowance</h2>
                <div data-testid="usage-allowances">
                  {data.byAllowance.map(a => (
                    <BreakdownBar key={a.allowance} label={`${a.allowance}%`} count={a.count} max={maxAllowance} />
                  ))}
                </div>
                <p className="text-[11px] text-gray-400 mt-2">
                  Fourball rounds are fixed at 90% / 85% by WHS; the rest are the player&apos;s choice.
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Top courses */}
          {data.topCourses.length > 0 && (
            <Card>
              <CardContent className="p-4">
                <h2 className="text-sm font-semibold text-gray-900 mb-2">Most played courses</h2>
                <div data-testid="usage-courses">
                  {data.topCourses.map(c => (
                    <BreakdownBar key={c.courseName} label={c.courseName} count={c.count} max={maxCourse} />
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Per-member activity */}
          <Card>
            <CardContent className="p-4">
              <h2 className="text-sm font-semibold text-gray-900 mb-1">Who&apos;s using it</h2>
              <p className="text-[11px] text-gray-400 mb-3 flex items-start gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 mt-px flex-shrink-0" />
                Activity only — scores, opponents and results stay private to the member.
              </p>
              <div className="divide-y divide-gray-100" data-testid="usage-members">
                {data.perMember.map(m => (
                  <div key={m.userId} className="flex items-center gap-2 py-2">
                    <div className="w-7 h-7 rounded-full bg-gradient-to-br from-green-400 to-blue-500 flex items-center justify-center flex-shrink-0">
                      <span className="text-white font-bold text-[10px]">
                        {m.name.split(' ').map(n => n[0]).join('').slice(0, 2)}
                      </span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-gray-900 truncate">{m.name}</p>
                      <p className="text-[10px] text-gray-400">
                        {m.memberNumber ?? '—'} · last {relativeDate(m.lastPlayed)}
                      </p>
                    </div>
                    <span className="text-xs text-gray-400 whitespace-nowrap">{m.completed} done</span>
                    <span className="text-sm font-bold text-green-700 whitespace-nowrap">
                      {m.rounds} round{m.rounds === 1 ? '' : 's'}
                    </span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  )
}
