'use client'

import { useEffect, useRef, useState, useCallback } from 'react'
import { useLeaderboardPolling, LeaderboardEntry, NotableScore, HoleScoreData } from '@/hooks/use-leaderboard-polling'
import { ProfileAvatar } from '@/components/profile-avatar'
import { GolfScoreNotation } from '@/components/golf-score-notation'
import {
  Trophy,
  Medal,
  Star,
  Target,
  Car,
  WifiOff,
  RefreshCw,
  ChevronUp,
  ChevronDown,
  Users,
} from 'lucide-react'

interface LiveLeaderboardProps {
  outingId: string
  compact?: boolean
  currentUserId?: string
  onPausePolling?: (pause: boolean) => void
  onDataUpdate?: (data: import('@/hooks/use-leaderboard-polling').LeaderboardData) => void
  filter?: 'members' | 'guests'
}

// Prize icon mapping
const PRIZE_CONFIG: Record<string, { icon: React.ReactNode; label: string; color: string }> = {
  '1st': { icon: <Trophy className="w-3 h-3" />, label: '1st', color: 'bg-yellow-100 text-yellow-800 border-yellow-300' },
  '2nd': { icon: <Medal className="w-3 h-3" />, label: '2nd', color: 'bg-gray-100 text-gray-700 border-gray-300' },
  '3rd': { icon: <Star className="w-3 h-3" />, label: '3rd', color: 'bg-amber-100 text-amber-800 border-amber-300' },
  'Best Guest': { icon: <Star className="w-3 h-3" />, label: 'Best Guest', color: 'bg-purple-100 text-purple-800 border-purple-300' },
  'Longest Drive': { icon: <Car className="w-3 h-3" />, label: 'Longest Drive', color: 'bg-blue-100 text-blue-800 border-blue-300' },
  'Nearest Pin': { icon: <Target className="w-3 h-3" />, label: 'Nearest Pin', color: 'bg-green-100 text-green-800 border-green-300' },
}

function CountdownRing({ seconds, total }: { seconds: number; total: number }) {
  const radius = 9
  const circumference = 2 * Math.PI * radius
  const offset = circumference * (1 - seconds / total)

  return (
    <div className="relative w-6 h-6 flex items-center justify-center">
      <svg width="24" height="24" className="absolute">
        <circle cx="12" cy="12" r={radius} fill="none" stroke="#e5e7eb" strokeWidth="2.5" />
        <circle
          cx="12" cy="12" r={radius}
          fill="none" stroke="#22c55e" strokeWidth="2.5"
          strokeDasharray={circumference} strokeDashoffset={offset}
          strokeLinecap="round" transform="rotate(-90 12 12)"
          style={{ transition: 'stroke-dashoffset 1s linear' }}
        />
      </svg>
      <span className="text-[10px] font-bold text-gray-500 tabular-nums">{seconds}</span>
    </div>
  )
}

// Scrolling ticker — recent birdies, eagles, aces (Sky News style)
function NotableScoreTicker({ scores }: { scores: NotableScore[] }) {
  if (scores.length === 0) return null

  const formatScore = (s: NotableScore) => {
    switch (s.type) {
      case 'hole_in_one': return `🏆 ${s.playerName} aced hole ${s.holeNumber}!`
      case 'eagle': return `🦅 ${s.playerName} eagled hole ${s.holeNumber}`
      case 'birdie': return `⛳ ${s.playerName} birdied hole ${s.holeNumber}`
    }
  }

  const recent = scores.slice(0, 6)
  const text = recent.map(formatScore).join('    •    ')

  return (
    <div className="mx-3 mb-2 overflow-hidden rounded-md bg-green-800">
      <div className="flex items-center">
        <span className="bg-green-600 text-white text-[10px] font-bold uppercase tracking-wider px-2 py-1.5 flex-shrink-0">
          Live
        </span>
        <div className="overflow-hidden flex-1">
          <div className="animate-ticker whitespace-nowrap py-1.5 text-[11px] text-green-100">
            {text}    •    {text}
          </div>
        </div>
      </div>
    </div>
  )
}


// Wrapper for leaderboard grid cells — adds hole-10 border and padding
function ScoreCell({ gross, par, hole }: { gross: number | null; par: number; hole: number }) {
  return (
    <div className={`py-0.5 ${hole === 10 ? 'border-l border-gray-200' : ''}`}>
      <GolfScoreNotation gross={gross} par={par} size="sm" />
    </div>
  )
}

// Expandable hole-by-hole score grid — all 18 in two rows
function HoleScoreGrid({ holes }: { holes: HoleScoreData[] }) {
  if (holes.length === 0) return (
    <p className="text-xs text-gray-400 text-center py-3">No hole scores available</p>
  )

  const total = holes.reduce((s, h) => s + (h.points ?? 0), 0)

  return (
    <div className="px-1 py-2" onClick={e => e.stopPropagation()}>
      <div className="overflow-x-auto -mx-1">
        <div className="min-w-[400px] px-1">
          {/* Hole numbers row */}
          <div className="grid gap-px text-center" style={{ gridTemplateColumns: `28px repeat(${holes.length}, 1fr) 32px` }}>
            <div className="text-[9px] font-semibold text-gray-500 py-0.5">Hole</div>
            {holes.map(h => (
              <div key={`h${h.hole}`} className={`text-[9px] font-semibold py-0.5 ${h.hole === 10 ? 'border-l border-gray-200' : ''} text-gray-500`}>{h.hole}</div>
            ))}
            <div className="text-[9px] font-semibold text-gray-500 py-0.5">Tot</div>
          </div>
          {/* Par row */}
          <div className="grid gap-px text-center" style={{ gridTemplateColumns: `28px repeat(${holes.length}, 1fr) 32px` }}>
            <div className="text-[9px] text-gray-400 bg-gray-50 py-0.5">Par</div>
            {holes.map(h => (
              <div key={`p${h.hole}`} className={`text-[9px] text-gray-400 bg-gray-50 py-0.5 ${h.hole === 10 ? 'border-l border-gray-200' : ''}`}>{h.par}</div>
            ))}
            <div className="text-[9px] text-gray-400 bg-gray-50 py-0.5">{holes.reduce((s, h) => s + h.par, 0)}</div>
          </div>
          {/* Gross score row — standard golf notation */}
          <div className="grid gap-px text-center items-center" style={{ gridTemplateColumns: `28px repeat(${holes.length}, 1fr) 32px` }}>
            <div className="text-[10px] font-semibold text-gray-600 py-1">Scr</div>
            {holes.map(h => (
              <ScoreCell key={`g${h.hole}`} gross={h.gross} par={h.par} hole={h.hole} />
            ))}
            <div className="text-[10px] font-semibold text-gray-600 py-1">{holes.reduce((s, h) => s + (h.gross ?? 0), 0) || '-'}</div>
          </div>
          {/* Points row */}
          <div className="grid gap-px text-center" style={{ gridTemplateColumns: `28px repeat(${holes.length}, 1fr) 32px` }}>
            <div className="text-[10px] font-bold bg-green-50 text-green-700 py-1">Pts</div>
            {holes.map(h => (
              <div key={`s${h.hole}`} className={`text-[10px] font-bold py-1 ${h.hole === 10 ? 'border-l border-gray-200' : ''} ${h.gross === null ? 'text-gray-400' : 'text-gray-700'}`}>
                {h.gross === null ? '-' : h.points ?? 0}
              </div>
            ))}
            <div className="text-[10px] font-bold bg-green-50 text-green-700 py-1">{total}</div>
          </div>
        </div>
      </div>
      {/* Legend — shows the scorecard notation (no numbers, as they depend on hole par) */}
      <div className="flex items-center gap-2 px-1 pt-1.5 flex-wrap">
        <span className="flex items-center gap-0.5"><span className="inline-block w-2.5 h-2.5 rounded-full border border-green-600"></span><span className="text-[8px] text-gray-400">Birdie</span></span>
        <span className="flex items-center gap-0.5"><span className="inline-block w-2.5 h-2.5 rounded-full border border-green-600 ring-1 ring-green-600 ring-offset-0"></span><span className="text-[8px] text-gray-400">Eagle</span></span>
        <span className="flex items-center gap-0.5"><span className="inline-block w-2.5 h-2.5"></span><span className="text-[8px] text-gray-400">Par</span></span>
        <span className="flex items-center gap-0.5"><span className="inline-block w-2.5 h-2.5 border border-red-500"></span><span className="text-[8px] text-gray-400">Bogey</span></span>
        <span className="flex items-center gap-0.5"><span className="inline-block w-2.5 h-2.5 border border-red-500 ring-1 ring-red-500 ring-offset-0"></span><span className="text-[8px] text-gray-400">Dbl Bogey</span></span>
      </div>
    </div>
  )
}

// Leader card — prominent display for 1st place (full mode only)
function LeaderCard({
  entry,
  isCurrentUser,
  expanded,
  onToggle,
}: {
  entry: LeaderboardEntry
  isCurrentUser: boolean
  expanded: boolean
  onToggle: () => void
}) {
  return (
    <div
      data-testid={`lb-entry-${entry.playerName.replace(/\s+/g, '-').toLowerCase()}`}
      data-player={entry.playerName}
      data-points={entry.totalPoints}
      data-position={entry.position}
      className={`mx-3 my-1 rounded-xl border bg-gradient-to-r from-yellow-50 to-amber-50 border-yellow-300 overflow-hidden cursor-pointer ${
        isCurrentUser ? 'ring-2 ring-green-500' : ''
      }`}
      onClick={onToggle}
    >
      <div className="flex items-center gap-2 px-2.5 py-2.5">
        {/* Gold position circle */}
        <div className="w-6 h-6 rounded-full bg-gradient-to-br from-yellow-400 to-amber-500 flex items-center justify-center shadow-sm flex-shrink-0">
          <Trophy className="w-3 h-3 text-white" />
        </div>
        {/* Avatar */}
        <ProfileAvatar
          user={{ name: entry.playerName, profileImageUrl: entry.profileImageUrl }}
          size="sm"
        />
        {/* Name & details */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1">
            <span className="font-semibold text-sm text-gray-900 truncate">{entry.playerName}</span>
            {entry.isGuest && (
              <span className="text-[9px] px-1 py-0 rounded-full bg-yellow-200 text-amber-700 font-medium flex-shrink-0">G</span>
            )}
          </div>
          {entry.isTied && entry.countbackString && (
            <p className="text-[10px] text-amber-600">CB: {entry.countbackString}</p>
          )}
          {entry.prizes.length > 0 && (
            <div className="flex gap-1 mt-0.5 flex-wrap">
              {entry.prizes.map(p => {
                const config = PRIZE_CONFIG[p]
                return (
                  <span key={p} className={`inline-flex items-center gap-0.5 px-1.5 py-0 rounded-full text-[9px] font-semibold border ${config?.color || 'bg-gray-100 text-gray-700 border-gray-200'}`}>
                    {config?.icon}{p}
                  </span>
                )
              })}
            </div>
          )}
        </div>
        {/* Points + holes combined */}
        <div className="flex-shrink-0 text-right">
          <span className="text-lg font-bold text-gray-900 tabular-nums">{entry.totalPoints ?? '-'}<span className="text-[10px] text-amber-700 ml-0.5 font-medium">pts</span></span>
          {entry.holesCompleted > 0 && entry.holesCompleted < (entry.holeScores?.length || 18) && (
            <p className="text-[10px] text-amber-600 tabular-nums">{entry.holesCompleted}/{entry.holeScores?.length || 18}</p>
          )}
        </div>
        <ChevronDown className={`w-4 h-4 text-amber-400 transition-transform flex-shrink-0 ${expanded ? 'rotate-180' : ''}`} />
      </div>

      {/* Expanded hole scores */}
      {expanded && (
        <div className="border-t border-yellow-200">
          <HoleScoreGrid holes={entry.holeScores} />
        </div>
      )}
    </div>
  )
}

// Podium row — for 2nd and 3rd place
function PodiumRow({
  entry,
  isCurrentUser,
  position,
  previousPosition,
  scoreChange,
  expanded,
  onToggle,
}: {
  entry: LeaderboardEntry
  isCurrentUser: boolean
  position: 2 | 3
  previousPosition?: number
  scoreChange?: number
  expanded: boolean
  onToggle: () => void
}) {
  const [flash, setFlash] = useState<'up' | 'down' | null>(null)

  useEffect(() => {
    if (previousPosition == null) return
    if (entry.position < previousPosition) setFlash('up')
    else if (entry.position > previousPosition) setFlash('down')
    const timer = setTimeout(() => setFlash(null), 1500)
    return () => clearTimeout(timer)
  }, [entry.position, previousPosition])

  const bgConfig = position === 2
    ? 'from-gray-50 to-slate-100 border-gray-300'
    : 'from-orange-50 to-amber-50 border-amber-200'

  const badgeConfig = position === 2
    ? 'from-gray-400 to-gray-500'
    : 'from-amber-600 to-amber-700'

  return (
    <div
      data-testid={`lb-entry-${entry.playerName.replace(/\s+/g, '-').toLowerCase()}`}
      data-player={entry.playerName}
      data-points={entry.totalPoints}
      data-position={entry.position}
      className={`mx-3 my-1 rounded-xl border bg-gradient-to-r ${bgConfig} overflow-hidden cursor-pointer transition-colors duration-700 ${
        flash === 'up' ? '!bg-green-50' : flash === 'down' ? '!bg-red-50' : ''
      } ${isCurrentUser ? 'ring-2 ring-green-500' : ''}`}
      onClick={onToggle}
    >
      <div className="flex items-center gap-2 px-2.5 py-2.5">
        {/* Position badge */}
        <div className={`w-6 h-6 rounded-full bg-gradient-to-br ${badgeConfig} flex items-center justify-center text-white font-bold text-xs shadow-sm flex-shrink-0`}>
          {position}
        </div>
        <ProfileAvatar
          user={{ name: entry.playerName, profileImageUrl: entry.profileImageUrl }}
          size="sm"
        />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1">
            <span className="font-semibold text-sm text-gray-900 truncate">{entry.playerName}</span>
            {entry.isGuest && (
              <span className="text-[9px] px-1 py-0 rounded-full bg-gray-200 text-gray-600 font-medium flex-shrink-0">G</span>
            )}
            {flash === 'up' && <ChevronUp className="w-3 h-3 text-green-600 flex-shrink-0" />}
            {flash === 'down' && <ChevronDown className="w-3 h-3 text-red-400 flex-shrink-0" />}
          </div>
          {entry.isTied && entry.countbackString && (
            <p className="text-[10px] text-gray-500">CB: {entry.countbackString}</p>
          )}
          {entry.prizes.length > 0 && (
            <div className="flex gap-1 mt-0.5 flex-wrap">
              {entry.prizes.map(p => {
                const config = PRIZE_CONFIG[p]
                return (
                  <span key={p} className={`inline-flex items-center gap-0.5 px-1.5 py-0 rounded-full text-[9px] font-semibold border ${config?.color || 'bg-gray-100 text-gray-700 border-gray-200'}`}>
                    {config?.icon}{p}
                  </span>
                )
              })}
            </div>
          )}
        </div>
        {/* Points + holes + change combined */}
        <div className="flex-shrink-0 text-right">
          <div className="flex items-center justify-end gap-1">
            <span className="text-lg font-bold text-gray-900 tabular-nums">{entry.totalPoints ?? '-'}<span className="text-[10px] text-gray-500 ml-0.5 font-medium">pts</span></span>
            {scoreChange ? (
              <span className="inline-flex items-center px-1 py-0.5 rounded-full text-[9px] font-bold bg-green-500 text-white animate-pulse">+{scoreChange}</span>
            ) : null}
          </div>
          {entry.holesCompleted > 0 && entry.holesCompleted < (entry.holeScores?.length || 18) && (
            <p className="text-[10px] text-gray-400 tabular-nums">{entry.holesCompleted}/{entry.holeScores?.length || 18}</p>
          )}
        </div>
        <ChevronDown className={`w-4 h-4 text-gray-400 transition-transform flex-shrink-0 ${expanded ? 'rotate-180' : ''}`} />
      </div>
      {/* Expanded hole scores */}
      {expanded && (
        <div className="border-t border-gray-200/50">
          <HoleScoreGrid holes={entry.holeScores} />
        </div>
      )}
    </div>
  )
}

// Standard row — 4th place onwards
function PlayerRow({
  entry,
  isCurrentUser,
  previousPosition,
  rank,
  scoreChange,
  expanded,
  onToggle,
}: {
  entry: LeaderboardEntry
  isCurrentUser: boolean
  previousPosition?: number
  rank: number
  scoreChange?: number
  expanded: boolean
  onToggle: () => void
}) {
  const [flash, setFlash] = useState<'up' | 'down' | null>(null)

  useEffect(() => {
    if (previousPosition == null) return
    if (entry.position < previousPosition) setFlash('up')
    else if (entry.position > previousPosition) setFlash('down')
    const timer = setTimeout(() => setFlash(null), 1500)
    return () => clearTimeout(timer)
  }, [entry.position, previousPosition])

  if (entry.didNotPlay) {
    return (
      <div className="flex items-center gap-2 px-2.5 py-2.5 opacity-40">
        <div className="w-6 h-6 rounded-full bg-gray-200 flex items-center justify-center text-[10px] font-medium text-gray-400 flex-shrink-0">-</div>
        <ProfileAvatar user={{ name: entry.playerName, profileImageUrl: entry.profileImageUrl }} size="sm" />
        <span className="text-sm text-gray-400 truncate flex-1">{entry.playerName}</span>
        <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-gray-100 text-gray-400">DNS</span>
      </div>
    )
  }

  // Alternate row shading for readability
  const rowBg = rank % 2 === 0 ? 'bg-gray-50/50' : 'bg-white'

  return (
    <div
      data-testid={`lb-entry-${entry.playerName.replace(/\s+/g, '-').toLowerCase()}`}
      data-player={entry.playerName}
      data-points={entry.totalPoints}
      data-position={entry.position}
      className={`mx-3 my-1 rounded-lg cursor-pointer transition-colors duration-700 ${rowBg} ${
        flash === 'up' ? '!bg-green-50' : flash === 'down' ? '!bg-red-50' : ''
      } ${isCurrentUser ? 'ring-2 ring-green-500 bg-green-50 !bg-green-50' : ''}`}
      onClick={onToggle}
    >
      <div className="flex items-center gap-2 px-2.5 py-2.5">
        {/* Position */}
        <div className={`w-6 h-6 rounded-full bg-gray-100 flex items-center justify-center font-bold text-gray-600 flex-shrink-0 ${entry.isTied ? 'text-[9px]' : 'text-xs'}`}>
          {entry.isTied ? `T${entry.position}` : entry.position}
        </div>
        <ProfileAvatar user={{ name: entry.playerName, profileImageUrl: entry.profileImageUrl }} size="sm" />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1">
            <span className="text-sm font-medium text-gray-900 truncate">{entry.playerName}</span>
            {entry.isGuest && (
              <span className="text-[9px] px-1 py-0 rounded-full bg-gray-200 text-gray-500 font-medium flex-shrink-0">G</span>
            )}
            {flash === 'up' && <ChevronUp className="w-3 h-3 text-green-600 flex-shrink-0" />}
            {flash === 'down' && <ChevronDown className="w-3 h-3 text-red-400 flex-shrink-0" />}
          </div>
          {entry.isTied && entry.countbackString && (
            <p className="text-[10px] text-gray-400">CB: {entry.countbackString}</p>
          )}
          {entry.prizes.length > 0 && (
            <div className="flex gap-1 mt-0.5 flex-wrap">
              {entry.prizes.map(p => {
                const config = PRIZE_CONFIG[p]
                return (
                  <span key={p} className={`inline-flex items-center gap-0.5 px-1.5 py-0 rounded-full text-[9px] font-semibold border ${config?.color || 'bg-gray-100 text-gray-700 border-gray-200'}`}>
                    {config?.icon}{p}
                  </span>
                )
              })}
            </div>
          )}
        </div>
        {/* Points + holes + change combined */}
        <div className="flex-shrink-0 text-right">
          <div className="flex items-center justify-end gap-1">
            <span className="text-lg font-bold text-gray-900 tabular-nums">{entry.totalPoints ?? '-'}<span className="text-[10px] text-gray-400 ml-0.5 font-medium">pts</span></span>
            {scoreChange ? (
              <span className="inline-flex items-center px-1 py-0.5 rounded-full text-[9px] font-bold bg-green-500 text-white animate-pulse">+{scoreChange}</span>
            ) : null}
          </div>
          {entry.holesCompleted > 0 && entry.holesCompleted < (entry.holeScores?.length || 18) && (
            <p className="text-[10px] text-gray-400 tabular-nums">{entry.holesCompleted}/{entry.holeScores?.length || 18}</p>
          )}
        </div>
        <ChevronDown className={`w-4 h-4 text-gray-300 transition-transform flex-shrink-0 ${expanded ? 'rotate-180' : ''}`} />
      </div>
      {/* Expanded hole scores */}
      {expanded && (
        <div className="border-t border-gray-100">
          <HoleScoreGrid holes={entry.holeScores} />
        </div>
      )}
    </div>
  )
}

// Compact row — for dashboard card (top 3 mini view)
function CompactRow({ entry, position, isCurrentUser }: { entry: LeaderboardEntry; position: number; isCurrentUser: boolean }) {
  const medalColors: Record<number, string> = {
    1: 'from-yellow-400 to-amber-500',
    2: 'from-gray-400 to-gray-500',
    3: 'from-amber-600 to-amber-700',
  }

  return (
    <div
      data-testid={`lb-compact-${entry.playerName.replace(/\s+/g, '-').toLowerCase()}`}
      data-player={entry.playerName}
      data-points={entry.totalPoints}
      data-position={position}
      className={`flex items-center gap-2.5 px-3 py-2.5 ${
        isCurrentUser ? 'bg-green-50 ring-1 ring-green-300 rounded-lg mx-1' : ''
      }`}
    >
      <div className={`w-7 h-7 rounded-full bg-gradient-to-br ${medalColors[position] || 'from-gray-200 to-gray-300'} flex items-center justify-center text-white text-xs font-bold flex-shrink-0 shadow-sm`}>
        {position}
      </div>
      <ProfileAvatar user={{ name: entry.playerName, profileImageUrl: entry.profileImageUrl }} size="sm" />
      <span className="flex-1 text-sm font-medium text-gray-900 truncate">{entry.playerName}</span>
      <span className="text-base font-bold text-gray-900 tabular-nums">{entry.totalPoints ?? '-'}</span>
    </div>
  )
}

export function LiveLeaderboard({ outingId, compact = false, currentUserId, onPausePolling, onDataUpdate, filter }: LiveLeaderboardProps) {
  const { data, previousData, isOnline, lastUpdated, secondsUntilRefresh, isRefreshing, authError, refresh } = useLeaderboardPolling(outingId)
  const previousPositionsRef = useRef<Map<string, number>>(new Map())
  const [scoreChanges, setScoreChanges] = useState<Map<string, number>>(new Map())
  const [expandedId, setExpandedId] = useState<string | null>(null)

  const toggleExpand = useCallback((id: string) => {
    setExpandedId(prev => prev === id ? null : id)
  }, [])

  // Detect score changes between polls
  useEffect(() => {
    if (!data || !previousData) return
    const changes = new Map<string, number>()
    const prevMap = new Map(previousData.leaderboard.map(e => [e.id, e.totalPoints || 0]))
    data.leaderboard.forEach(e => {
      const prev = prevMap.get(e.id)
      if (prev !== undefined && e.totalPoints && e.totalPoints > prev) {
        changes.set(e.id, e.totalPoints - prev)
      }
    })
    if (changes.size > 0) {
      setScoreChanges(changes)
      const timer = setTimeout(() => setScoreChanges(new Map()), 3000)
      return () => clearTimeout(timer)
    }
  }, [data, previousData])

  // Notify parent of data updates
  useEffect(() => {
    if (data && onDataUpdate) onDataUpdate(data)
  }, [data, onDataUpdate])

  const containerRef = useRef<HTMLDivElement>(null)

  // Pull-to-refresh state (full mode only)
  const [pullDistance, setPullDistance] = useState(0)
  const [isPulling, setIsPulling] = useState(false)
  const touchStartY = useRef(0)

  // Expose pause control
  useEffect(() => {
    onPausePolling?.(false)
  }, [onPausePolling])

  // Track previous positions for animation
  useEffect(() => {
    if (!data) return
    const newMap = new Map<string, number>()
    data.leaderboard.forEach(e => newMap.set(e.id, e.position))
    const timer = setTimeout(() => {
      previousPositionsRef.current = newMap
    }, 100)
    return () => clearTimeout(timer)
  }, [data])

  // Pull-to-refresh handlers
  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    if (compact) return
    const el = containerRef.current
    if (el && el.scrollTop === 0) {
      touchStartY.current = e.touches[0].clientY
      setIsPulling(true)
    }
  }, [compact])

  const handleTouchMove = useCallback((e: React.TouchEvent) => {
    if (!isPulling || compact) return
    const diff = e.touches[0].clientY - touchStartY.current
    if (diff > 0) setPullDistance(Math.min(diff, 100))
  }, [isPulling, compact])

  const handleTouchEnd = useCallback(() => {
    if (!isPulling || compact) return
    if (pullDistance > 60) refresh()
    setPullDistance(0)
    setIsPulling(false)
  }, [isPulling, pullDistance, refresh, compact])

  // Loading state
  if (!data) {
    return (
      <div className="flex flex-col items-center justify-center py-12 gap-3">
        <div className="w-10 h-10 rounded-full bg-green-100 flex items-center justify-center">
          <RefreshCw className="w-5 h-5 animate-spin text-green-600" />
        </div>
        <span className="text-sm text-gray-500">Loading leaderboard...</span>
      </div>
    )
  }

  // Apply member/guest filter and recalculate positions
  const filteredLeaderboard = filter
    ? data.leaderboard
        .filter(e => filter === 'guests' ? e.isGuest : !e.isGuest)
        .map((entry, _i, arr) => {
          // Recalculate positions within the filtered set
          const scored = arr.filter(e => !e.didNotPlay && e.totalPoints != null)
            .sort((a, b) => {
              if ((b.totalPoints ?? 0) !== (a.totalPoints ?? 0)) return (b.totalPoints ?? 0) - (a.totalPoints ?? 0)
              // Prize assignments override countback
              const prizeRank = (e: typeof a) => {
                const p = e.prizes || []
                if (p.includes('1st')) return 1
                if (p.includes('2nd')) return 2
                if (p.includes('3rd') || p.includes('Best Guest')) return 3
                return 4
              }
              const prizeDiff = prizeRank(a) - prizeRank(b)
              if (prizeDiff !== 0) return prizeDiff
              if ((b.back9Points ?? 0) !== (a.back9Points ?? 0)) return (b.back9Points ?? 0) - (a.back9Points ?? 0)
              if ((b.back6Points ?? 0) !== (a.back6Points ?? 0)) return (b.back6Points ?? 0) - (a.back6Points ?? 0)
              if ((b.back3Points ?? 0) !== (a.back3Points ?? 0)) return (b.back3Points ?? 0) - (a.back3Points ?? 0)
              return (b.lastHolePoints ?? 0) - (a.lastHolePoints ?? 0)
            })
          const idx = scored.findIndex(e => e.id === entry.id)
          if (idx === -1) return entry // DNS or no score
          const pos = idx > 0 && (scored[idx].totalPoints ?? 0) === (scored[idx - 1].totalPoints ?? 0)
            ? scored.findIndex(e => (e.totalPoints ?? 0) === (scored[idx].totalPoints ?? 0)) + 1
            : idx + 1
          const isTied = scored.filter(e => (e.totalPoints ?? 0) === (entry.totalPoints ?? 0)).length > 1
          return { ...entry, position: pos, isTied }
        })
    : data.leaderboard

  const activePlayers = filteredLeaderboard.filter(e => !e.didNotPlay)
  const dnsPlayers = filteredLeaderboard.filter(e => e.didNotPlay)

  const timeAgo = lastUpdated
    ? `${Math.round((Date.now() - lastUpdated.getTime()) / 60000)} min ago`
    : ''

  // ============================================================
  // COMPACT MODE — dashboard card
  // ============================================================
  if (compact) {
    const top3 = activePlayers.filter(e => !e.isGuest).slice(0, 3)
    return (
      <div className="w-full">
        {top3.length === 0 ? (
          <div className="px-3 py-6 text-center text-sm text-gray-400">No scores yet</div>
        ) : (
          <div className="divide-y divide-gray-100 py-1">
            {top3.map((entry) => (
              <CompactRow
                key={entry.id}
                entry={entry}
                position={entry.position}
                isCurrentUser={!!currentUserId && entry.playerId === currentUserId}
              />
            ))}
          </div>
        )}
      </div>
    )
  }

  // ============================================================
  // FULL MODE — showpiece leaderboard
  // ============================================================
  // Podium: all players at positions 1, 2, 3 (handles ties — tied players stay adjacent)
  // Preserve array order so tied leaders render next to each other
  const podiumPlayers = activePlayers.filter(e => e.position <= 3)
  // For the Finalized Champion banner — first entry at each position
  const leader = podiumPlayers.find(e => e.position === 1) || null
  const second = podiumPlayers.find(e => e.position === 2) || null
  const third = podiumPlayers.find(e => e.position === 3) || null
  // Rest: everyone not in the podium
  const maxPodiumPosition = podiumPlayers.length > 0 ? Math.max(...podiumPlayers.map(e => e.position)) : 0
  const rest = activePlayers.filter(e => e.position > maxPodiumPosition)

  return (
    <div
      ref={containerRef}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      className="w-full"
    >
      {/* Pull-to-refresh indicator */}
      {pullDistance > 0 && (
        <div className="flex items-center justify-center overflow-hidden transition-all" style={{ height: pullDistance }}>
          <RefreshCw
            className={`w-5 h-5 text-green-600 ${pullDistance > 60 ? 'animate-spin' : ''}`}
            style={{ transform: `rotate(${pullDistance * 3}deg)` }}
          />
        </div>
      )}

      {/* Scoreboard header */}
      <div className="px-4 pt-3 pb-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-gray-400" />
            <span className="text-sm font-medium text-gray-700">
              {filter
                ? `${activePlayers.filter(e => e.totalPoints != null).length} ${filter === 'guests' ? 'guest' : 'member'} scores`
                : `${data.stats.scoresEntered} of ${data.stats.totalPlayers} scores in`
              }
            </span>
          </div>
          <div className="flex items-center gap-2">
            {data.outing.scoresFinalized ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-green-100 text-green-800 border border-green-200">
                <Trophy className="w-3 h-3" />
                Final
              </span>
            ) : (
              <>
                <div className={`w-2 h-2 rounded-full ${isOnline ? 'bg-green-500 animate-pulse' : 'bg-amber-500'}`} />
                <button
                  onClick={refresh}
                  className="flex items-center gap-1.5 p-1 -m-1 rounded-full active:bg-gray-100 transition-colors"
                  aria-label="Refresh leaderboard"
                >
                  {isRefreshing ? (
                    <RefreshCw className="w-5 h-5 animate-spin text-green-500" />
                  ) : (
                    <CountdownRing seconds={secondsUntilRefresh} total={30} />
                  )}
                </button>
              </>
            )}
          </div>
        </div>

        {/* Progress bar - only show when not filtered */}
        {!filter && (
          <div className="mt-2 h-2 bg-gray-100 rounded-full overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-700 bg-gradient-to-r from-green-400 to-emerald-500"
              style={{ width: `${data.stats.completionPercentage}%` }}
            />
          </div>
        )}
      </div>

      {/* Finalized celebration banner */}
      {data.outing.scoresFinalized && leader && (
        <div className={`mx-3 mt-2 mb-1 rounded-xl p-4 text-center shadow-md ${
          filter === 'guests'
            ? 'bg-gradient-to-r from-purple-700 via-purple-800 to-purple-700'
            : 'bg-gradient-to-r from-yellow-400 via-amber-400 to-yellow-500'
        }`}>
          <div className="text-2xl mb-1">{filter === 'guests' ? '⭐' : '🏆'}</div>
          <p className={`text-xs font-bold uppercase tracking-widest ${filter === 'guests' ? 'text-purple-200' : 'text-amber-900/70'}`}>
            {filter === 'guests' ? 'Best Guest' : 'Champion'}
          </p>
          <p className={`text-lg font-black ${filter === 'guests' ? 'text-white' : 'text-amber-900'}`}>{leader.playerName}</p>
          <p className={`text-sm font-bold ${filter === 'guests' ? 'text-purple-200' : 'text-amber-800'}`}>{leader.totalPoints} points</p>
          {filter !== 'guests' && (second || third) && (
            <div className="flex justify-center gap-4 mt-2 pt-2 border-t border-amber-300/50 flex-wrap">
              {second && (
                <div className="text-center min-w-0 max-w-[40%]">
                  <span className="text-sm">🥈</span>
                  <p className="text-xs font-semibold text-amber-900 truncate">{second.playerName}</p>
                  <p className="text-[10px] text-amber-800">{second.totalPoints} pts</p>
                </div>
              )}
              {third && (
                <div className="text-center min-w-0 max-w-[40%]">
                  <span className="text-sm">🥉</span>
                  <p className="text-xs font-semibold text-amber-900 truncate">{third.playerName}</p>
                  <p className="text-[10px] text-amber-800">{third.totalPoints} pts</p>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Offline banner */}
      {!isOnline && (
        <div className="flex items-center gap-2 mx-3 mb-2 px-3 py-2 bg-amber-50 border border-amber-200 rounded-lg text-amber-800">
          <WifiOff className="w-4 h-4 flex-shrink-0" />
          <span className="text-xs font-medium">Offline - scores from {timeAgo}</span>
        </div>
      )}

      {/* Session expired banner — prevents redirect to login */}
      {authError && (
        <div className="flex items-center gap-2 mx-3 mb-2 px-3 py-2 bg-red-50 border border-red-200 rounded-lg text-red-800">
          <WifiOff className="w-4 h-4 flex-shrink-0" />
          <span className="text-xs font-medium">Session expired. Please refresh the page to reconnect.</span>
        </div>
      )}

      {/* Scrolling ticker — birdies, eagles, aces */}
      {data.notableScores?.length > 0 && (
        <NotableScoreTicker scores={data.notableScores} />
      )}

      {/* Empty state */}
      {activePlayers.length === 0 && (
        <div className="py-16 text-center">
          <div className="w-16 h-16 rounded-full bg-gray-100 flex items-center justify-center mx-auto mb-3">
            <Trophy className="w-8 h-8 text-gray-300" />
          </div>
          <p className="text-gray-500 font-medium">No scores entered yet</p>
          <p className="text-xs text-gray-400 mt-1">Scores will appear here as they come in</p>
        </div>
      )}

      {/* Podium rendering — iterate in sorted order so tied players stay adjacent.
          - Tied at position 1 → all render as LeaderCard (gold)
          - Position 2 → PodiumRow silver
          - Position 3 → PodiumRow bronze */}
      {filter !== 'guests' && podiumPlayers.map((entry) => {
        if (entry.position === 1) {
          return (
            <LeaderCard
              key={entry.id}
              entry={entry}
              isCurrentUser={!!currentUserId && entry.playerId === currentUserId}
              expanded={expandedId === entry.id}
              onToggle={() => toggleExpand(entry.id)}
            />
          )
        }
        return (
          <PodiumRow
            key={entry.id}
            entry={entry}
            isCurrentUser={!!currentUserId && entry.playerId === currentUserId}
            position={entry.position as 2 | 3}
            previousPosition={previousPositionsRef.current.get(entry.id)}
            scoreChange={scoreChanges.get(entry.id)}
            expanded={expandedId === entry.id}
            onToggle={() => toggleExpand(entry.id)}
          />
        )
      })}

      {/* Divider between podium and rest — members only */}
      {filter !== 'guests' && rest.length > 0 && (
        <div className="mx-4 my-2 border-t border-gray-200" />
      )}

      {/* Remaining players (4th+ for members, all for guests) */}
      {(filter === 'guests' ? activePlayers : rest).map((entry, i) => (
        <PlayerRow
          key={entry.id}
          entry={entry}
          isCurrentUser={!!currentUserId && entry.playerId === currentUserId}
          previousPosition={previousPositionsRef.current.get(entry.id)}
          rank={i}
          scoreChange={scoreChanges.get(entry.id)}
          expanded={expandedId === entry.id}
          onToggle={() => toggleExpand(entry.id)}
        />
      ))}

      {/* DNS players */}
      {dnsPlayers.length > 0 && (
        <>
          <div className="mx-4 mt-3 mb-1">
            <span className="text-[10px] uppercase tracking-wider font-semibold text-gray-400">Did Not Play</span>
          </div>
          {dnsPlayers.map(entry => (
            <PlayerRow
              key={entry.id}
              entry={entry}
              isCurrentUser={false}
              rank={0}
              expanded={false}
              onToggle={() => {}}
            />
          ))}
        </>
      )}

      {/* Bottom padding for fixed button */}
      <div className="h-4" />
    </div>
  )
}
