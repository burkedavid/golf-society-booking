'use client'

import { useState, useEffect, useRef, useCallback } from 'react'

export interface LeaderboardEntry {
  id: string
  position: number
  displayPosition: string
  isTied: boolean
  playerName: string
  playerId: string | null
  isGuest: boolean
  totalPoints: number | null
  back9Points: number | null
  back6Points: number | null
  back3Points: number | null
  lastHolePoints: number | null
  didNotPlay: boolean
  countbackString: string | null
  profileImageUrl: string | null
  prizes: string[]
  holesCompleted: number
  holeScores: HoleScoreData[]
}

export interface HoleScoreData {
  hole: number
  par: number
  gross: number | null
  points: number | null
  si: number
}

export interface NotableScore {
  playerName: string
  holeNumber: number
  grossScore: number
  par: number
  type: 'hole_in_one' | 'eagle' | 'birdie'
}

export interface LeaderboardData {
  outing: {
    id: string
    name: string
    date: string
    venue: string | null
    scoresStatus: string | null
    scoresFinalized: string | null
    allowMemberScoreEntry: boolean
    memberEntryDeadline: string | null
  }
  leaderboard: LeaderboardEntry[]
  stats: {
    totalPlayers: number
    scoresEntered: number
    didNotPlay: number
    completionPercentage: number
  }
  notableScores: NotableScore[]
  lastUpdated: string
}

const POLL_INTERVAL = 30 // seconds — used when scores exist
const IDLE_POLL_INTERVAL = 120 // seconds — used when no scores yet
const CACHE_KEY_PREFIX = 'leaderboard-'
const CACHE_MAX_AGE_MS = 10 * 60 * 1000 // 10 minutes — stale cache could show wrong notable scores

interface CachedEntry {
  data: LeaderboardData
  timestamp: number
}

function getCached(outingId: string): LeaderboardData | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY_PREFIX + outingId)
    if (!raw) return null
    const entry: CachedEntry = JSON.parse(raw)
    // Reject cache older than 10 minutes to prevent stale data leaks
    if (entry.timestamp && Date.now() - entry.timestamp > CACHE_MAX_AGE_MS) {
      localStorage.removeItem(CACHE_KEY_PREFIX + outingId)
      return null
    }
    return entry.data || entry as unknown as LeaderboardData // backwards compat with old format
  } catch {
    // ignore parse errors
  }
  return null
}

function setCache(outingId: string, data: LeaderboardData) {
  try {
    const entry: CachedEntry = { data, timestamp: Date.now() }
    localStorage.setItem(CACHE_KEY_PREFIX + outingId, JSON.stringify(entry))
  } catch {
    // ignore storage errors
  }
}

export function useLeaderboardPolling(outingId: string) {
  const [data, setData] = useState<LeaderboardData | null>(null)
  const [previousData, setPreviousData] = useState<LeaderboardData | null>(null)
  const initialCacheLoaded = useRef(false)

  // Load from cache after mount (avoids SSR hydration mismatch)
  // Strip notableScores from cache to prevent stale data leak —
  // the ticker must only show data from fresh API responses
  useEffect(() => {
    if (!initialCacheLoaded.current) {
      initialCacheLoaded.current = true
      const cached = getCached(outingId)
      if (cached) setData({ ...cached, notableScores: [] })
    }
  }, [outingId])
  const [isOnline, setIsOnline] = useState(true)
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null)
  const [secondsUntilRefresh, setSecondsUntilRefresh] = useState(POLL_INTERVAL)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [authError, setAuthError] = useState(false)

  const pollTimerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const countdownRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const isFinalizedRef = useRef(false)
  const hasScoresRef = useRef(false)
  const isVisibleRef = useRef(true)

  const fetchLeaderboard = useCallback(async () => {
    if (isFinalizedRef.current) return

    setIsRefreshing(true)
    try {
      const res = await fetch(`/api/outings/${outingId}/leaderboard`)
      if (res.ok) {
        const newData: LeaderboardData = await res.json()
        setAuthError(false)
        setData(prev => {
          if (prev) setPreviousData(prev)
          return newData
        })
        setCache(outingId, newData)
        setLastUpdated(new Date())

        // Stop polling if scores are finalized OR the event was yesterday+
        const outingDate = new Date(newData.outing.date)
        const dayAfterOuting = new Date(outingDate)
        dayAfterOuting.setDate(dayAfterOuting.getDate() + 1)
        dayAfterOuting.setHours(6, 0, 0, 0) // Stop polling at 6am the day after
        const isStale = Date.now() > dayAfterOuting.getTime()

        if (newData.outing.scoresFinalized || isStale) {
          isFinalizedRef.current = true
          stopTimers()
        } else if (!hasScoresRef.current && newData.stats.scoresEntered > 0) {
          // Scores just started coming in — switch to fast polling
          hasScoresRef.current = true
          startTimers()
        } else if (newData.stats.scoresEntered > 0) {
          hasScoresRef.current = true
        }
      } else if (res.status === 401) {
        // Session expired — show banner instead of redirecting to login
        setAuthError(true)
      }
      // On other failures, keep showing cached data silently
    } catch {
      // Network error — keep cached data
    } finally {
      setIsRefreshing(false)
      setSecondsUntilRefresh(POLL_INTERVAL)
    }
  }, [outingId])

  const stopTimers = useCallback(() => {
    if (pollTimerRef.current) {
      clearInterval(pollTimerRef.current)
      pollTimerRef.current = null
    }
    if (countdownRef.current) {
      clearInterval(countdownRef.current)
      countdownRef.current = null
    }
  }, [])

  const startTimers = useCallback(() => {
    stopTimers()
    if (isFinalizedRef.current) return

    const interval = hasScoresRef.current ? POLL_INTERVAL : IDLE_POLL_INTERVAL

    setSecondsUntilRefresh(interval)

    pollTimerRef.current = setInterval(() => {
      if (isVisibleRef.current && !isFinalizedRef.current) {
        fetchLeaderboard()
      }
    }, interval * 1000)

    countdownRef.current = setInterval(() => {
      if (isVisibleRef.current && !isFinalizedRef.current) {
        setSecondsUntilRefresh(prev => (prev <= 1 ? interval : prev - 1))
      }
    }, 1000)
  }, [fetchLeaderboard, stopTimers])

  // Initial fetch
  useEffect(() => {
    fetchLeaderboard()
    startTimers()
    return stopTimers
  }, [fetchLeaderboard, startTimers, stopTimers])

  // Online/offline listeners
  useEffect(() => {
    const handleOnline = () => setIsOnline(true)
    const handleOffline = () => setIsOnline(false)

    setIsOnline(navigator.onLine)
    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)

    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [])

  // Visibility change — pause/resume polling
  useEffect(() => {
    const handleVisibility = () => {
      const visible = document.visibilityState === 'visible'
      isVisibleRef.current = visible
      if (visible && !isFinalizedRef.current) {
        fetchLeaderboard()
        startTimers()
      } else if (!visible) {
        stopTimers()
      }
    }

    document.addEventListener('visibilitychange', handleVisibility)
    return () => document.removeEventListener('visibilitychange', handleVisibility)
  }, [fetchLeaderboard, startTimers, stopTimers])

  const refresh = useCallback(() => {
    fetchLeaderboard()
    startTimers()
  }, [fetchLeaderboard, startTimers])

  return {
    data,
    previousData,
    isOnline,
    lastUpdated,
    secondsUntilRefresh,
    isRefreshing,
    authError,
    refresh,
  }
}
