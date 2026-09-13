'use client'

import { useState, useEffect, useCallback, useRef, forwardRef, useImperativeHandle } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  ArrowLeft,
  Loader2,
  Flag,
  AlertCircle,
  CheckCircle,
  Clock,
  Trash2,
  Trophy,
  Send,
  Undo2,
  Lock,
  Wifi,
  WifiOff,
} from 'lucide-react'
import { formatDateUK } from '@/lib/utils'
import { PageHeader } from '@/components/page-header'
import {
  calculateStrokesReceived,
  calculateStablefordPoints,
  getScoreVsParColor
} from '@/lib/stableford'

interface HoleSetup {
  hole: number
  par: number
  strokeIndex: number
  yards?: number
}

interface HoleScore {
  holeNumber: number
  par: number
  strokeIndex: number
  grossScore: number | null
  strokesReceived: number
  netScore: number | null
  points: number | null
}

interface ScorecardData {
  outing: {
    id: string
    title: string
    date: string
    memberEntryDeadline: string | null
    showLiveLeaderboard?: boolean
  }
  course: {
    name: string
    location: string | null
  }
  tee: {
    id: string
    name: string
    colour: string | null
    gender: string
    courseRating: number | null
    slopeRating: number | null
    par: number
  }
  holes: HoleSetup[]
  member: {
    id: string
    name: string
    officialHandicap: number
    handicapCut: number
    handicapIndex: number
    playingHandicap: number
  }
  guest: {
    handicapIndex: number
    playingHandicap: number
  } | null
  score: {
    id: string
    playerName: string
    playingHandicap: number
    handicapConfirmedAt: string | null
    totalPoints: number | null
    isSubmitted: boolean
    submittedAt: string | null
    isVerified: boolean
    entryMethod: string
    version: number
    holeScores: HoleScore[]
  } | null
}

interface ScorecardEntryClientProps {
  outingId: string
  scoreId?: string
  guestIndex?: number
  guestName?: string
  onBack?: () => void
  onCardSubmitted?: (scoreId: string, totalPoints: number) => void
  hideHeader?: boolean
}

const DRAFT_KEY_PREFIX = 'scorecard-draft-'

/** Imperative handle so a parent (the group scoring hub) can flush a pending auto-save before swapping cards */
export interface ScorecardEntryClientHandle {
  flushSave: () => Promise<void>
}

export const ScorecardEntryClient = forwardRef<ScorecardEntryClientHandle, ScorecardEntryClientProps>(function ScorecardEntryClient(
  { outingId, scoreId: scoreIdProp, guestIndex, guestName, onBack, onCardSubmitted, hideHeader }: ScorecardEntryClientProps,
  ref
) {
  const isGuestEntry = guestIndex !== undefined && guestName !== undefined
  const router = useRouter()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [data, setData] = useState<ScorecardData | null>(null)

  // Effective scoreId: use prop if given, otherwise fall back to score ID from data
  // This is critical for guests whose score records are created during auto-save —
  // the prop starts as undefined but data.score.id gets set after the first PUT.
  const scoreId = scoreIdProp ?? data?.score?.id

  // Round length comes from the tee's hole setup (9 or 18)
  const holeCount = data?.holes?.length === 9 ? 9 : 18

  // Local score state
  const [scores, setScores] = useState<(number | null)[]>(Array(18).fill(null))
  const [version, setVersion] = useState(0)
  const [hasDraft, setHasDraft] = useState(false)
  const [confirmClearDraft, setConfirmClearDraft] = useState(false)
  const [confirmResetCard, setConfirmResetCard] = useState(false)
  const [activeNine, setActiveNine] = useState<'front' | 'back'>('front')

  // Submission state
  const [isSubmitted, setIsSubmitted] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [confirmWithdraw, setConfirmWithdraw] = useState(false)
  const [navigating, setNavigating] = useState(false)

  // Handicap confirmation state
  const [showHandicapConfirm, setShowHandicapConfirm] = useState(false)
  const [handicapConfirmed, setHandicapConfirmed] = useState(false)
  const [showHandicapEdit, setShowHandicapEdit] = useState(false)
  const [newHandicap, setNewHandicap] = useState('')
  const [confirmingHandicap, setConfirmingHandicap] = useState(false)

  // Debounce timer for auto-save on every score change
  const autoSaveTimer = useRef<NodeJS.Timeout | null>(null)
  const isSavingRef = useRef(false)
  // Track whether initial data load is complete (to avoid auto-saving on mount)
  const initialLoadComplete = useRef(false)
  // Stable ref to autoSave to avoid re-triggering the effect when version changes
  const autoSaveRef = useRef<() => Promise<void>>(async () => {})
  // Always-current scores ref so saves never use stale closures
  const scoresRef = useRef<(number | null)[]>(Array(18).fill(null))
  // Queue: if a save is in progress when another is requested, run it after
  const saveQueuedRef = useRef(false)
  // Track dirty state (unsaved changes exist)
  const [isDirty, setIsDirty] = useState(false)
  const isDirtyRef = useRef(false)
  // Track version in a ref too (for save function to always read latest)
  const versionRef = useRef(0)

  // Offline resilience
  const [isOnline, setIsOnline] = useState(true)
  const [syncFailed, setSyncFailed] = useState(false)
  const retryTimer = useRef<NodeJS.Timeout | null>(null)

  // Keep refs in sync with state
  useEffect(() => { scoresRef.current = scores }, [scores])
  useEffect(() => { versionRef.current = version }, [version])
  useEffect(() => { isDirtyRef.current = isDirty }, [isDirty])

  // Online/offline detection + auto-retry when connection returns
  useEffect(() => {
    const goOnline = () => {
      setIsOnline(true)
      // Connection returned — retry if we have unsynced scores
      if (syncFailed && initialLoadComplete.current) {
        autoSaveRef.current()
      }
    }
    const goOffline = () => setIsOnline(false)

    setIsOnline(navigator.onLine)
    window.addEventListener('online', goOnline)
    window.addEventListener('offline', goOffline)
    return () => {
      window.removeEventListener('online', goOnline)
      window.removeEventListener('offline', goOffline)
    }
  }, [syncFailed])

  // Refs for auto-advance functionality
  const inputRefs = useRef<(HTMLInputElement | null)[]>(Array(18).fill(null))

  const draftKey = `${DRAFT_KEY_PREFIX}${outingId}${isGuestEntry ? `-guest-${guestIndex}` : ''}${scoreId ? `-${scoreId}` : ''}`

  // Track whether initial data has been loaded (prevents re-fetch when scoreId
  // changes after handicap confirmation — the confirmation already updates data)
  const dataLoadedRef = useRef(false)

  // Load scorecard data — only on mount
  useEffect(() => {
    if (dataLoadedRef.current) return
    const fetchData = async () => {
      try {
        let url = `/api/outings/${outingId}/scorecard`
        if (scoreIdProp) {
          url += `?scoreId=${scoreIdProp}`
          if (isGuestEntry) {
            url += `&guestName=${encodeURIComponent(guestName!)}&guestIndex=${guestIndex}`
          }
        } else if (isGuestEntry) {
          url += `?guestName=${encodeURIComponent(guestName!)}&guestIndex=${guestIndex}`
        }

        const response = await fetch(url)
        const json = await response.json()

        if (!response.ok) {
          throw new Error(json.error || 'Failed to load scorecard')
        }

        dataLoadedRef.current = true
        setData(json)

        // Initialize submission state
        if (json.score?.isSubmitted) {
          setIsSubmitted(true)
        }

        // Check if handicap has been confirmed (for both members and guests)
        if (json.score?.handicapConfirmedAt) {
          setHandicapConfirmed(true)
        } else {
          // Show confirmation modal
          setShowHandicapConfirm(true)
        }

        // Load scores: merge server data with localStorage draft
        // The draft may have holes entered offline that haven't synced yet
        let loadedScores: (number | null)[] | null = null
        const serverScores: (number | null)[] | null = json.score?.holeScores?.length
          ? json.score.holeScores.map((h: HoleScore) => h.grossScore)
          : null

        // Check localStorage for draft
        let draftScores: (number | null)[] | null = null
        const draft = localStorage.getItem(draftKey)
        if (draft) {
          try {
            const parsed = JSON.parse(draft)
            if (Array.isArray(parsed.scores) && (parsed.scores.length === 9 || parsed.scores.length === 18)) {
              draftScores = parsed.scores
            }
          } catch {
            localStorage.removeItem(draftKey)
          }
        }

        if (serverScores && draftScores) {
          // Both exist — merge carefully to avoid restoring stale offline data
          const serverFilled = serverScores.filter(s => s !== null).length
          const draftFilled = draftScores.filter(s => s !== null).length

          // Check draft age — only prefer draft if saved within last 2 hours
          let draftAge = Infinity
          try {
            const raw = localStorage.getItem(draftKey)
            if (raw) {
              const parsed = JSON.parse(raw)
              if (parsed.savedAt) {
                draftAge = Date.now() - new Date(parsed.savedAt).getTime()
              }
            }
          } catch { /* ignore */ }
          const draftIsRecent = draftAge < 2 * 60 * 60 * 1000 // 2 hours

          if (draftFilled > serverFilled && draftIsRecent) {
            // Draft has more recent scores — use draft, it has offline entries
            loadedScores = draftScores
            setScores(draftScores)
            setHasDraft(true)
            setSyncFailed(true)
            setTimeout(() => {
              scoresRef.current = draftScores
              autoSaveRef.current()
            }, 500)
          } else {
            // Server is up to date, or draft is stale — use server
            loadedScores = serverScores
            setScores(serverScores)
            if (draftFilled > serverFilled && !draftIsRecent) {
              // Stale draft — clean it up
              localStorage.removeItem(draftKey)
            }
          }
          setVersion(json.score.version)
        } else if (serverScores) {
          loadedScores = serverScores
          setScores(serverScores)
          setVersion(json.score.version)
        } else if (draftScores) {
          loadedScores = draftScores
          setScores(draftScores)
          setHasDraft(true)
        } else {
          // Fresh card - size the score array to the course's hole count (9 or 18)
          setScores(Array(json.holes?.length ?? 18).fill(null))
        }

        // Auto-select Back 9 tab if front 9 is complete and player has moved on (18-hole only)
        if (loadedScores && (json.holes?.length ?? 18) === 18) {
          const front9Filled = loadedScores.slice(0, 9).every(s => s !== null)
          const back9HasEntry = loadedScores.slice(9).some(s => s !== null)
          if (front9Filled || back9HasEntry) {
            setActiveNine('back')
          }
        }
      } catch (err: any) {
        setError(err.message)
      } finally {
        setLoading(false)
        // Allow a tick for state to settle before enabling auto-save
        setTimeout(() => { initialLoadComplete.current = true }, 100)
      }
    }

    fetchData()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [outingId, scoreIdProp])

  // Auto-save draft to localStorage
  useEffect(() => {
    if (!data || data.score?.isVerified) return

    const hasAnyScore = scores.some(s => s !== null)
    if (hasAnyScore) {
      localStorage.setItem(draftKey, JSON.stringify({
        scores,
        savedAt: new Date().toISOString()
      }))
    }
  }, [scores, data, draftKey])

  // Handle handicap confirmation (works for both members and guests)
  const handleConfirmHandicap = async (confirmed: boolean, updatedHandicap?: number) => {
    setConfirmingHandicap(true)
    try {
      const bodyPayload: Record<string, unknown> = {
        confirmed,
        newHandicap: updatedHandicap,
      }
      // If confirming for a guest, include guest identity
      if (isGuestEntry) {
        bodyPayload.guestName = guestName
        bodyPayload.guestIndex = guestIndex
      }

      const response = await fetch(`/api/outings/${outingId}/scorecard`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(bodyPayload),
      })

      const json = await response.json()
      if (!response.ok) {
        throw new Error(json.error || 'Failed to confirm handicap')
      }

      // Update local state
      setHandicapConfirmed(true)
      setShowHandicapConfirm(false)
      setShowHandicapEdit(false)

      // Update data with new handicap info
      if (data && json.member) {
        if (isGuestEntry) {
          // For guests, update the guest info and score
          setData({
            ...data,
            guest: {
              handicapIndex: json.member.handicapIndex,
              playingHandicap: json.member.playingHandicap,
            },
            score: data.score ? {
              ...data.score,
              playingHandicap: json.member.playingHandicap,
              handicapConfirmedAt: json.score.handicapConfirmedAt,
            } : {
              id: json.score.id,
              playerName: guestName!,
              playingHandicap: json.member.playingHandicap,
              handicapConfirmedAt: json.score.handicapConfirmedAt,
              totalPoints: null,
              isSubmitted: false,
              submittedAt: null,
              isVerified: false,
              entryMethod: 'member',
              version: 0,
              holeScores: [],
            },
          })
        } else {
          // For members, update member info and score
          setData({
            ...data,
            member: {
              ...data.member,
              handicapIndex: json.member.handicapIndex,
              playingHandicap: json.member.playingHandicap,
            },
            score: data.score ? {
              ...data.score,
              playingHandicap: json.member.playingHandicap,
              handicapConfirmedAt: json.score.handicapConfirmedAt,
            } : {
              id: json.score.id,
              playerName: data.member.name,
              playingHandicap: json.member.playingHandicap,
              handicapConfirmedAt: json.score.handicapConfirmedAt,
              totalPoints: null,
              isSubmitted: false,
              submittedAt: null,
              isVerified: false,
              entryMethod: 'member',
              version: 0,
              holeScores: [],
            },
          })
        }
      }
    } catch (err: any) {
      setError(err.message)
    } finally {
      setConfirmingHandicap(false)
    }
  }

  const updateScore = useCallback((holeIndex: number, value: string, autoAdvance: boolean = false) => {
    // Handle blob/picked up - store as 0 (not a valid golf score, so unambiguous)
    const isBlob = value === 'blob'

    if (isBlob) {
      setScores(prev => {
        const next = [...prev]
        next[holeIndex] = 0
        return next
      })
    } else {
      // Value is already validated by HoleRow (only digits, max 2 chars)
      const numValue = value === '' ? null : parseInt(value)

      // Final validation
      if (numValue !== null && (numValue < 1 || numValue > 20)) return

      setScores(prev => {
        const next = [...prev]
        next[holeIndex] = numValue
        return next
      })

      // Don't auto-advance if clearing the score
      if (!autoAdvance || numValue === null) return
    }

    // Auto-advance to next hole if a valid score or blob was entered
    // Only advance if the next hole is empty — don't blank existing scores
    // Uses setTimeout to let React paint the points update before switching tabs
    if (autoAdvance && holeIndex < 17) {
      setTimeout(() => {
        setScores(prev => {
          if (prev[holeIndex + 1] !== null) return prev // Next hole filled — skip advance

          if (holeIndex === 8) {
            setActiveNine('back')
            window.scrollTo({ top: 0, behavior: 'smooth' })
            setTimeout(() => inputRefs.current[9]?.focus(), 100)
          } else {
            setTimeout(() => {
              const nextInput = inputRefs.current[holeIndex + 1]
              if (nextInput) {
                nextInput.scrollIntoView({ behavior: 'smooth', block: 'center' })
                nextInput.focus()
              }
            }, 50)
          }
          return prev // Don't modify scores — just reading
        })
      }, 50)
    }
  }, [])

  const calculateHoleData = useCallback((holeIndex: number) => {
    if (!data) return null

    const setup = data.holes[holeIndex]
    // Use score's playing handicap if exists, otherwise use calculated from member's handicap index
    const playingHandicap = data.score?.playingHandicap ?? data.member.playingHandicap
    const grossScore = scores[holeIndex]
    const strokesReceived = calculateStrokesReceived(playingHandicap, setup.strokeIndex, data.holes.length)

    // Handle blob (grossScore === 0) - picked up, 0 points
    const isBlob = grossScore === 0
    const points = grossScore === null
      ? null
      : isBlob
        ? 0
        : calculateStablefordPoints(grossScore, setup.par, strokesReceived)

    return {
      ...setup,
      grossScore,
      strokesReceived,
      points,
      isBlob,
      netScore: grossScore !== null && !isBlob ? grossScore - strokesReceived : null
    }
  }, [data, scores])

  const getTotalPoints = useCallback(() => {
    return scores.reduce((sum: number, score, index) => {
      const holeData = calculateHoleData(index)
      return sum + (holeData?.points ?? 0)
    }, 0)
  }, [scores, calculateHoleData])

  const getCompletedHoles = useCallback(() => {
    return scores.filter(s => s !== null).length
  }, [scores])

  const getFrontNinePoints = useCallback(() => {
    return scores.slice(0, 9).reduce((sum: number, s, i) => sum + (calculateHoleData(i)?.points ?? 0), 0)
  }, [scores, calculateHoleData])

  const getBackNinePoints = useCallback(() => {
    return scores.slice(9, 18).reduce((sum: number, s, i) => sum + (calculateHoleData(i + 9)?.points ?? 0), 0)
  }, [scores, calculateHoleData])

  const getFrontNineCompleted = useCallback(() => {
    return scores.slice(0, 9).filter(s => s !== null).length
  }, [scores])

  const getBackNineCompleted = useCallback(() => {
    return scores.slice(9, 18).filter(s => s !== null).length
  }, [scores])

  // Core save function — reads from refs so it ALWAYS has the latest scores
  // Returns a promise that resolves when the save completes
  const doSave = useCallback(async (): Promise<void> => {
    if (!data || data.score?.isVerified || isSubmitted) return
    if (isSavingRef.current) {
      // Another save is in progress — queue this one to run after
      saveQueuedRef.current = true
      return
    }
    isSavingRef.current = true

    try {
      let url = `/api/outings/${outingId}/scorecard`
      if (scoreId) {
        url += `?scoreId=${scoreId}`
      }

      // Read from refs — always the latest values
      const currentScores = scoresRef.current
      const currentVersion = versionRef.current

      const holes = currentScores.map((grossScore, index) => ({
        holeNumber: index + 1,
        grossScore
      }))

      const completedCount = currentScores.filter(s => s !== null).length

      const requestBody: any = {
        holes,
        version: currentVersion,
        isComplete: completedCount === currentScores.length
      }

      if (isGuestEntry) {
        requestBody.isGuest = true
        requestBody.guestName = guestName
        requestBody.guestIndex = guestIndex
      }

      const response = await fetch(url, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(requestBody)
      })

      const json = await response.json()

      if (response.status === 409) {
        // Version conflict — fetch latest version and retry
        console.log('Auto-save version conflict, refetching...')
        try {
          let refetchUrl = `/api/outings/${outingId}/scorecard`
          if (scoreId) {
            refetchUrl += `?scoreId=${scoreId}`
          } else if (isGuestEntry) {
            refetchUrl += `?guestName=${encodeURIComponent(guestName!)}&guestIndex=${guestIndex}`
          }
          const refetch = await fetch(refetchUrl)
          if (refetch.ok) {
            const latest = await refetch.json()
            if (latest.score?.version) {
              // Update both state AND ref so the retry reads the fresh version
              setVersion(latest.score.version)
              versionRef.current = latest.score.version
            }
          }
        } catch {
          // Ignore — retry below will handle it
        }
        // Schedule retry after a tick (let state settle)
        isSavingRef.current = false
        if (retryTimer.current) clearTimeout(retryTimer.current)
        retryTimer.current = setTimeout(() => autoSaveRef.current(), 500)
        return
      }

      if (!response.ok) {
        throw new Error(json.error || 'Failed to auto-save')
      }

      // Clear draft and dirty state on successful save
      localStorage.removeItem(draftKey)
      setHasDraft(false)
      setIsDirty(false)
      isDirtyRef.current = false
      setSyncFailed(false)

      // Update version for optimistic locking
      if (json.score?.version) {
        setVersion(json.score.version)
      }

    } catch (err: any) {
      console.error('Auto-save failed:', err)
      // Mark as unsynced — scores are safe in localStorage, will retry
      setSyncFailed(true)
      // Schedule automatic retry — 5 seconds, always try (navigator.onLine is unreliable)
      if (retryTimer.current) clearTimeout(retryTimer.current)
      retryTimer.current = setTimeout(() => {
        autoSaveRef.current()
      }, 5000)
    } finally {
      isSavingRef.current = false
      // If another save was queued while we were saving, run it now
      if (saveQueuedRef.current) {
        saveQueuedRef.current = false
        doSave()
      }
    }
  }, [data, outingId, scoreId, isGuestEntry, guestName, guestIndex, draftKey, isSubmitted])

  // Keep autoSave ref in sync (avoids re-triggering effect when version changes)
  useEffect(() => {
    autoSaveRef.current = doSave
  }, [doSave])

  // Flush: cancel any pending debounce and save immediately
  // Returns a promise that resolves when the save is complete
  const flushSave = useCallback(async () => {
    if (autoSaveTimer.current) {
      clearTimeout(autoSaveTimer.current)
      autoSaveTimer.current = null
    }
    // Sync ref from latest state in case useEffect hasn't fired yet
    scoresRef.current = scores
    // If a save is already in progress, wait for it + any queued save
    if (isSavingRef.current) {
      saveQueuedRef.current = true
      // Poll until save completes (short intervals, bounded)
      for (let i = 0; i < 50; i++) {
        await new Promise(r => setTimeout(r, 100))
        if (!isSavingRef.current) break
      }
      return
    }
    await autoSaveRef.current()
  }, [scores])

  useImperativeHandle(ref, () => ({ flushSave }), [flushSave])

  // Auto-save on every score change (debounced 800ms — fast enough for mobile)
  // Only depends on `scores` — uses ref for autoSave to avoid version-change loops
  useEffect(() => {
    if (!initialLoadComplete.current) return

    // Skip auto-save when all scores are null (e.g. after reset)
    const hasAnyScore = scores.some(s => s !== null)
    if (!hasAnyScore) return

    setIsDirty(true)
    isDirtyRef.current = true

    if (autoSaveTimer.current) {
      clearTimeout(autoSaveTimer.current)
    }
    autoSaveTimer.current = setTimeout(() => {
      autoSaveRef.current()
    }, 800)

    return () => {
      if (autoSaveTimer.current) {
        clearTimeout(autoSaveTimer.current)
      }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scores])

  // Fire-and-forget keepalive PUT built from refs (no React state needed) — used
  // on beforeunload and on unmount as the last line of defence
  const keepaliveSaveRef = useRef<() => void>(() => {})
  keepaliveSaveRef.current = () => {
    // Use fetch with keepalive as last resort for page unload/unmount
    // keepalive allows the request to outlive the page
    const currentScores = scoresRef.current
    const currentVersion = versionRef.current
    const holes = currentScores.map((grossScore, index) => ({
      holeNumber: index + 1,
      grossScore
    }))
    const completedCount = currentScores.filter(s => s !== null).length
    const body: any = {
      holes,
      version: currentVersion,
      isComplete: completedCount === currentScores.length
    }
    if (isGuestEntry) {
      body.isGuest = true
      body.guestName = guestName
      body.guestIndex = guestIndex
    }
    let url = `/api/outings/${outingId}/scorecard`
    if (scoreId) url += `?scoreId=${scoreId}`
    try {
      fetch(url, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        keepalive: true,
      })
    } catch {
      // Best-effort — if this fails, localStorage draft is the backup
    }
  }

  // Save on visibility change (user switches tabs / locks phone) and beforeunload
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden' && isDirty) {
        // Cancel debounce and save immediately
        if (autoSaveTimer.current) {
          clearTimeout(autoSaveTimer.current)
          autoSaveTimer.current = null
        }
        autoSaveRef.current()
      }
    }

    const handleBeforeUnload = () => {
      if (isDirty) {
        if (autoSaveTimer.current) {
          clearTimeout(autoSaveTimer.current)
          autoSaveTimer.current = null
        }
        keepaliveSaveRef.current()
      }
    }

    document.addEventListener('visibilitychange', handleVisibilityChange)
    window.addEventListener('beforeunload', handleBeforeUnload)

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      window.removeEventListener('beforeunload', handleBeforeUnload)
      if (retryTimer.current) clearTimeout(retryTimer.current)
    }
  }, [isDirty, outingId, scoreId, isGuestEntry, guestName, guestIndex])

  // Unmount safeguard: the debounce effect's cleanup only CLEARS the pending
  // timer, so a card swapped out mid-debounce (group scoring hub) would lose
  // its last taps. The hub awaits flushSave() first; this covers any other
  // unmount path. Skipped if a save is already in flight (fetch outlives us).
  useEffect(() => {
    return () => {
      if (autoSaveTimer.current) {
        clearTimeout(autoSaveTimer.current)
        autoSaveTimer.current = null
      }
      if (isDirtyRef.current && !isSavingRef.current) {
        keepaliveSaveRef.current()
      }
    }
  }, [])

  const clearDraft = () => {
    localStorage.removeItem(draftKey)
    setScores(Array(holeCount).fill(null))
    setHasDraft(false)
    setConfirmClearDraft(false)
  }

  const resetScorecard = async () => {
    // Cancel any pending auto-save FIRST to prevent stale scores being saved
    if (autoSaveTimer.current) {
      clearTimeout(autoSaveTimer.current)
      autoSaveTimer.current = null
    }
    // Clear local state
    localStorage.removeItem(draftKey)
    setHasDraft(false)
    setConfirmResetCard(false)
    setActiveNine('front')
    setIsDirty(false)
    isDirtyRef.current = false
    setSyncFailed(false)
    if (retryTimer.current) { clearTimeout(retryTimer.current); retryTimer.current = null }
    // Delete from database BEFORE clearing local scores
    // (prevents auto-save effect from re-saving stale data)
    try {
      const url = scoreId
        ? `/api/outings/${outingId}/scorecard?scoreId=${scoreId}`
        : `/api/outings/${outingId}/scorecard`
      const res = await fetch(url, { method: 'DELETE' })
      if (res.ok) {
        const json = await res.json()
        if (json.version) setVersion(json.version)
      }
    } catch {
      // DB error is non-critical — local state will still be cleared
    }
    // Clear scores last — the auto-save effect will fire but isDirty is false
    // and the timer is cancelled, so no stale save will occur
    setScores(Array(holeCount).fill(null))
  }

  const handleSubmitCard = async () => {
    setSubmitting(true)
    setError(null)
    try {
      // Flush any pending auto-save before submitting
      await flushSave()

      const url = scoreId
        ? `/api/outings/${outingId}/scorecard?scoreId=${scoreId}`
        : `/api/outings/${outingId}/scorecard`

      const response = await fetch(url, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'submit' })
      })

      const json = await response.json()

      if (!response.ok) {
        if (json.missingHoles) {
          const missingStr = json.missingHoles.join(', ')
          setError(`Missing scores for hole${json.missingHoles.length > 1 ? 's' : ''}: ${missingStr}`)
          // Switch to the nine that has the first missing hole
          if (json.missingHoles[0] <= 9) {
            setActiveNine('front')
          } else {
            setActiveNine('back')
          }
        } else {
          setError(json.error || 'Failed to submit scorecard')
        }
        return
      }

      setIsSubmitted(true)

      // Notify parent hub if callback provided
      if (onCardSubmitted && json.score?.id) {
        onCardSubmitted(json.score.id, json.totalPoints ?? 0)
      }
    } catch (err: any) {
      setError(!navigator.onLine
        ? 'No connection — please submit when you have signal'
        : (err.message || 'Failed to submit scorecard'))
    } finally {
      setSubmitting(false)
    }
  }

  const handleWithdrawCard = async () => {
    setSubmitting(true)
    setError(null)
    setConfirmWithdraw(false)
    try {
      const url = scoreId
        ? `/api/outings/${outingId}/scorecard?scoreId=${scoreId}`
        : `/api/outings/${outingId}/scorecard`

      const response = await fetch(url, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'withdraw' })
      })

      const json = await response.json()

      if (!response.ok) {
        setError(json.error || 'Failed to withdraw scorecard')
        return
      }

      setIsSubmitted(false)
    } catch (err: any) {
      setError(!navigator.onLine
        ? 'No connection — please try when you have signal'
        : (err.message || 'Failed to withdraw scorecard'))
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="w-8 h-8 animate-spin text-green-600" />
      </div>
    )
  }

  if (error && !data) {
    return (
      <div className="max-w-lg mx-auto p-4 pt-8">
        <Card className="border-red-200 bg-red-50">
          <CardContent className="py-8 text-center">
            <AlertCircle className="w-12 h-12 mx-auto text-red-500 mb-4" />
            <h3 className="text-lg font-medium text-red-800 mb-2">Unable to Load Scorecard</h3>
            <p className="text-red-600 mb-4">{error}</p>
            <Link href="/member/my-golf">
              <Button variant="outline">Back to My Golf</Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    )
  }

  if (!data) return null

  const isVerified = data.score?.isVerified
  const isEditable = !isVerified && !isSubmitted

  return (
    <div className="pb-40">
      {/* Header — hidden when embedded in scoring hub */}
      {!hideHeader && (
        <PageHeader
          size="compact"
          maxWidth="max-w-lg"
          gradient={isGuestEntry ? 'from-blue-800 via-blue-700 to-indigo-800' : 'from-green-800 via-green-700 to-emerald-800'}
          onBack={async () => {
            await flushSave()
            if (onBack) {
              onBack()
            } else {
              router.push('/member/my-golf')
            }
          }}
          backLabel="My Golf"
          showMenu={false}
          title={data.outing.title}
          subtitle={
            <div className="flex items-center gap-2">
              <span>{formatDateUK(new Date(data.outing.date))}</span>
              {isGuestEntry ? (
                <Badge className="bg-blue-600 text-white text-xs">Guest: {guestName}</Badge>
              ) : (
                <Badge className="bg-green-600 text-white text-xs">Your Score</Badge>
              )}
            </div>
          }
        />
      )}

      {/* Course Info — hidden when embedded in scoring hub */}
      <div className="max-w-lg mx-auto px-4 py-4">
        {!hideHeader && (
        <Card className={`mb-4 ${data.member.handicapCut > 0 ? 'border-amber-200 bg-gradient-to-r from-amber-50/50 to-white' : ''}`}>
          <CardContent className="py-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-semibold text-gray-900">{data.course.name}</h2>
                <p className="text-sm text-gray-500">
                  {data.tee.name} Tees • Par {data.tee.par}
                  {data.tee.slopeRating && ` • Slope ${data.tee.slopeRating}`}
                </p>
              </div>
              <div className="text-right">
                {data.member.handicapCut > 0 ? (
                  <>
                    <p className="text-sm text-gray-500">Playing H/cap</p>
                    <p className="font-bold text-xl text-green-700 flex items-center justify-end gap-1.5" data-testid="member-playing-handicap">
                      {data.score?.playingHandicap ?? data.member.playingHandicap}
                      <span className="inline-flex items-center gap-0.5 text-xs font-medium text-amber-700">
                        <Trophy className="w-3 h-3 text-amber-600" />
                        ↓{data.member.handicapCut}
                      </span>
                    </p>
                    <p className="text-xs text-gray-500">
                      was {data.member.officialHandicap}
                    </p>
                  </>
                ) : (
                  <>
                    <p className="text-sm text-gray-500">Playing H/cap</p>
                    <p className="font-semibold text-lg" data-testid="member-playing-handicap">
                      {data.score?.playingHandicap ?? data.member.playingHandicap}
                    </p>
                    {!data.score && (
                      <p className="text-xs text-gray-400">
                        (H/I: {data.member.handicapIndex})
                      </p>
                    )}
                  </>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
        )}

        {/* Status Messages */}
        {isVerified && (
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 mb-4 flex items-center gap-2">
            <CheckCircle className="w-5 h-5 text-blue-500 flex-shrink-0" />
            <p className="text-blue-700 text-sm">This scorecard has been verified and cannot be modified</p>
          </div>
        )}

        {isSubmitted && !isVerified && (
          <div className="bg-green-50 border border-green-200 rounded-lg p-3 mb-4 flex items-center gap-2">
            <Lock className="w-5 h-5 text-green-600 flex-shrink-0" />
            <p className="text-green-700 text-sm font-medium">Card Submitted — scores are locked</p>
          </div>
        )}

        {/* Save / connection status indicator */}
        {isEditable && syncFailed && (
          <div className="bg-red-50 border border-red-200 rounded-lg px-3 py-2 mb-4 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-red-500 flex-shrink-0" />
            <div className="flex-1">
              <p className="text-red-700 text-xs font-medium">{isOnline ? 'Sync failed — retrying' : 'No connection'}</p>
              <p className="text-red-600 text-[10px]">Your scores are saved on this device and will sync when connection returns</p>
            </div>
          </div>
        )}
        {isEditable && !syncFailed && isDirty && (
          <div className="bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 mb-4 flex items-center gap-2">
            <Loader2 className="w-4 h-4 text-amber-600 animate-spin flex-shrink-0" />
            <p className="text-amber-700 text-xs">Saving...</p>
          </div>
        )}

        {error && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-3 mb-4 flex items-center gap-2">
            <AlertCircle className="w-5 h-5 text-red-500 flex-shrink-0" />
            <p className="text-red-700 text-sm">{error}</p>
          </div>
        )}



        {/* Score Summary - Sticky Header */}
        <div className={`sticky ${hideHeader ? 'top-[52px]' : 'top-0'} z-10 bg-white -mx-4 px-4 py-2 border-b border-gray-100 shadow-sm`}>
          {/* Player name banner — prominent when in group scoring */}
          {hideHeader && (
            <div className={`-mx-4 -mt-2 px-4 py-1.5 mb-2 flex items-center justify-between text-white ${isGuestEntry ? 'bg-blue-600' : 'bg-green-700'}`}>
              <span className="font-bold text-sm">
                {isGuestEntry ? guestName : 'Your Card'}
              </span>
              <div className="flex items-center gap-2 text-sm">
                <span className="bg-white/15 rounded-full px-2 py-0.5 font-medium">
                  H/I: {isGuestEntry ? data.guest!.handicapIndex : data.member.handicapIndex}
                </span>
                <span className="bg-white/25 rounded-full px-2.5 py-0.5 font-bold">
                  PH: {isGuestEntry ? (data.score?.playingHandicap ?? data.guest!.playingHandicap) : (data.score?.playingHandicap ?? data.member.playingHandicap)}
                </span>
              </div>
            </div>
          )}
          <div className="flex items-center justify-between bg-green-50 border border-green-200 rounded-lg px-3 py-2">
            <div className="flex items-center gap-1.5">
              <span className="text-xs text-green-700">Pts</span>
              <span className="text-xl font-bold text-green-800 tabular-nums">{getTotalPoints()}</span>
            </div>
            <div className="flex items-center gap-2">
              {syncFailed ? (
                <span title="Not synced — will retry"><WifiOff className="w-3.5 h-3.5 text-red-500" /></span>
              ) : !isOnline ? (
                <span title="Offline — scores saved locally"><WifiOff className="w-3.5 h-3.5 text-amber-500" /></span>
              ) : (
                <span title="Connected"><Wifi className="w-3.5 h-3.5 text-green-500" /></span>
              )}
              <div className="flex items-center gap-1.5">
                <span className="text-xs text-green-700">{getCompletedHoles()}/{holeCount}</span>
              </div>
              {isEditable && getCompletedHoles() > 0 && (
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); setConfirmResetCard(true) }}
                  className="p-1 rounded text-gray-300 hover:text-red-500 transition-colors"
                  title="Start over"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Front 9 / Back 9 Tabs (single section for 9-hole courses) */}
        <div className="mt-4">
          {/* Tab Buttons */}
          {holeCount === 18 && (
          <div className="flex gap-2 mb-3">
            <button
              type="button"
              data-testid="tab-front-9"
              onClick={() => setActiveNine('front')}
              className={`flex-1 py-2.5 px-4 rounded-lg font-medium text-sm transition-colors ${
                activeNine === 'front'
                  ? 'bg-green-600 text-white shadow-md'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              <div className="flex items-center justify-between">
                <div>
                  <span>Front 9</span>
                  <span className="block text-[10px] opacity-70 font-normal">Holes 1-9</span>
                </div>
                <span className="text-xs opacity-80">
                  {getFrontNineCompleted()}/9 • {getFrontNinePoints()} pts
                </span>
              </div>
            </button>
            <button
              type="button"
              data-testid="tab-back-9"
              onClick={() => setActiveNine('back')}
              className={`flex-1 py-2.5 px-4 rounded-lg font-medium text-sm transition-colors ${
                activeNine === 'back'
                  ? 'bg-green-600 text-white shadow-md'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              <div className="flex items-center justify-between">
                <div>
                  <span>Back 9</span>
                  <span className="block text-[10px] opacity-70 font-normal">Holes 10-18</span>
                </div>
                <span className="text-xs opacity-80">
                  {getBackNineCompleted()}/9 • {getBackNinePoints()} pts
                </span>
              </div>
            </button>
          </div>
          )}

          {/* Front 9 Holes */}
          {activeNine === 'front' && (
            <div className="space-y-2 mb-6">
              {[0,1,2,3,4,5,6,7,8].map(index => {
                const holeData = calculateHoleData(index)
                if (!holeData) return null

                return (
                  <HoleRow
                    key={index}
                    holeIndex={index}
                    holeNumber={index + 1}
                    par={holeData.par}
                    strokeIndex={holeData.strokeIndex}
                    strokesReceived={holeData.strokesReceived}
                    grossScore={scores[index]}
                    points={holeData.points}
                    isBlob={holeData.isBlob}
                    onChange={(value, autoAdvance) => updateScore(index, value, autoAdvance)}
                    disabled={!isEditable}
                    inputRef={(el) => { inputRefs.current[index] = el }}
                  />
                )
              })}
              <div className="flex justify-between items-center py-3 px-4 bg-green-100 rounded-lg font-semibold text-green-800">
                <span>{holeCount === 9 ? 'Total' : 'Front 9 Total'}</span>
                <span>{getFrontNinePoints()} pts</span>
              </div>
            </div>
          )}

          {/* Back 9 Holes (18-hole courses only) */}
          {holeCount === 18 && activeNine === 'back' && (
            <div className="space-y-2 mb-6">
              {[9,10,11,12,13,14,15,16,17].map(index => {
                const holeData = calculateHoleData(index)
                if (!holeData) return null

                return (
                  <HoleRow
                    key={index}
                    holeIndex={index}
                    holeNumber={index + 1}
                    par={holeData.par}
                    strokeIndex={holeData.strokeIndex}
                    strokesReceived={holeData.strokesReceived}
                    grossScore={scores[index]}
                    points={holeData.points}
                    isBlob={holeData.isBlob}
                    onChange={(value, autoAdvance) => updateScore(index, value, autoAdvance)}
                    disabled={!isEditable}
                    inputRef={(el) => { inputRefs.current[index] = el }}
                  />
                )
              })}
              <div className="flex justify-between items-center py-3 px-4 bg-green-100 rounded-lg font-semibold text-green-800">
                <span>Back 9 Total</span>
                <span>{getBackNinePoints()} pts</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Fixed bottom bar - Submit/Withdraw/Leaderboard */}
      <div className="fixed left-0 right-0 bottom-[calc(var(--bottom-nav-height)+env(safe-area-inset-bottom,0px))] bg-white border-t p-4 shadow-lg z-40">
        <div className="max-w-lg mx-auto space-y-2">
          {/* Submit button - show when all holes filled and not yet submitted */}
          {!isSubmitted && !isVerified && getCompletedHoles() === holeCount && (
            <Button
              className="w-full h-12 text-base font-semibold bg-green-600 hover:bg-green-700"
              onClick={handleSubmitCard}
              disabled={submitting}
            >
              {submitting ? (
                <>
                  <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                  Submitting...
                </>
              ) : (
                <>
                  <Send className="w-5 h-5 mr-2" />
                  Submit Scorecard
                </>
              )}
            </Button>
          )}

          {/* Withdraw button - show when submitted but not verified */}
          {isSubmitted && !isVerified && (
            <Button
              variant="outline"
              className="w-full h-10 text-sm"
              onClick={() => setConfirmWithdraw(true)}
              disabled={submitting}
            >
              <Undo2 className="w-4 h-4 mr-2" />
              Withdraw Card
            </Button>
          )}

          {/* View Leaderboard — saves all pending scores first */}
          {data.outing.showLiveLeaderboard && (
            <Button
              variant={isSubmitted ? 'default' : 'outline'}
              className={`w-full h-10 text-sm font-medium ${isSubmitted ? 'bg-green-600 hover:bg-green-700' : ''}`}
              disabled={navigating}
              onClick={async () => {
                setNavigating(true)
                try {
                  await flushSave()
                } catch {
                  // Navigate anyway — scores are in localStorage draft
                }
                router.push(`/outings/${outingId}/leaderboard`)
              }}
            >
              {navigating ? (
                <>
                  <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <Trophy className="w-4 h-4 mr-1.5" />
                  View Leaderboard
                </>
              )}
            </Button>
          )}
        </div>
      </div>

      {/* Clear Draft Confirmation */}
      <Dialog open={confirmClearDraft} onOpenChange={setConfirmClearDraft}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Clear Draft?</DialogTitle>
            <DialogDescription>
              This will remove all unsaved scores. This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmClearDraft(false)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={clearDraft}>
              Clear Draft
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reset Scorecard Confirmation */}
      <Dialog open={confirmResetCard} onOpenChange={setConfirmResetCard}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Start Over?</DialogTitle>
            <DialogDescription>
              This will clear all {getCompletedHoles()} scores you&apos;ve entered. You&apos;ll need to re-enter your round from scratch.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmResetCard(false)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={resetScorecard}>
              Clear All Scores
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Withdraw Confirmation */}
      <Dialog open={confirmWithdraw} onOpenChange={setConfirmWithdraw}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Withdraw Scorecard?</DialogTitle>
            <DialogDescription>
              This will unlock your scorecard for editing. You can re-submit once you&apos;ve made your changes.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmWithdraw(false)}>
              Cancel
            </Button>
            <Button onClick={handleWithdrawCard} disabled={submitting}>
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 mr-1 animate-spin" />
                  Withdrawing...
                </>
              ) : (
                'Withdraw'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Handicap Confirmation Modal */}
      <Dialog open={showHandicapConfirm} onOpenChange={() => {}}>
        <DialogContent className="sm:max-w-md p-0 overflow-hidden">
          <DialogTitle className="sr-only">
            {showHandicapEdit
              ? (isGuestEntry ? `Update ${guestName}'s Handicap` : 'Update Your Handicap')
              : (isGuestEntry ? `Confirm ${guestName}'s Handicap` : 'Is This Your Handicap?')
            }
          </DialogTitle>
          {!showHandicapEdit ? (
            <>
              {/* Header with gradient */}
              <div className={`px-6 py-5 text-white ${isGuestEntry ? 'bg-gradient-to-br from-blue-600 to-blue-700' : 'bg-gradient-to-br from-green-600 to-green-700'}`}>
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-full bg-white/20 flex items-center justify-center">
                    <Flag className="h-6 w-6" />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold">
                      {isGuestEntry ? `${guestName}'s Handicap` : 'Is This Your Handicap?'}
                    </h2>
                    <p className={`text-sm ${isGuestEntry ? 'text-blue-100' : 'text-green-100'}`}>
                      {isGuestEntry ? 'Confirm before entering scores' : 'Check this before you start'}
                    </p>
                  </div>
                </div>
              </div>

              {/* Content */}
              <div className="px-6 py-6">
                {/* Handicap display card */}
                <div className="bg-gradient-to-br from-gray-50 to-gray-100 rounded-xl p-5 border border-gray-200 shadow-sm mb-5">
                  {/* Show winner's cut badge if applicable (members only) */}
                  {!isGuestEntry && (data?.member.handicapCut ?? 0) > 0 && (
                    <div className="flex justify-center mb-3">
                      <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-semibold bg-amber-100 text-amber-800 border border-amber-200">
                        <Trophy className="w-4 h-4" />
                        Winner&apos;s Cut: ↓{data?.member.handicapCut}
                      </span>
                    </div>
                  )}

                  {/* Main handicap display */}
                  <div className="text-center">
                    <p className="text-xs uppercase tracking-wider text-gray-500 font-medium mb-1">
                      {isGuestEntry
                        ? 'Handicap Index'
                        : (data?.member.handicapCut ?? 0) > 0 ? 'Playing Handicap Index' : 'Handicap Index'
                      }
                    </p>
                    <p className="text-5xl font-bold text-gray-900">
                      {isGuestEntry
                        ? (data?.guest?.handicapIndex?.toFixed(1) ?? '28.0')
                        : (data?.member.handicapIndex?.toFixed(1) ?? '0.0')
                      }
                    </p>
                    {/* Show official handicap if there's a cut (members only) */}
                    {!isGuestEntry && (data?.member.handicapCut ?? 0) > 0 && (
                      <p className="text-sm text-gray-500 mt-1">
                        Official: {data?.member.officialHandicap?.toFixed(1)}
                      </p>
                    )}
                  </div>

                  {/* Divider */}
                  <div className="my-4 border-t border-gray-200" />

                  {/* Course calculation breakdown */}
                  <div className="space-y-2">
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-500">{data?.tee?.name} Tees</span>
                      <span className="text-gray-700 font-medium">Slope {data?.tee?.slopeRating}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-gray-500 text-sm">Playing Handicap</span>
                      <span className={`text-2xl font-bold ${isGuestEntry ? 'text-blue-700' : 'text-green-700'}`}>
                        {isGuestEntry
                          ? (data?.guest?.playingHandicap ?? 0)
                          : (data?.member.playingHandicap ?? 0)
                        }
                      </span>
                    </div>
                  </div>
                </div>

                <p className="text-center text-gray-600 mb-5 text-sm">
                  {isGuestEntry
                    ? `Is this handicap correct for ${guestName}?`
                    : 'Is this handicap correct for today\u0027s round?'
                  }
                </p>

                {/* Buttons */}
                <div className="space-y-3">
                  <button
                    type="button"
                    onClick={() => handleConfirmHandicap(true)}
                    disabled={confirmingHandicap}
                    className={`w-full h-14 rounded-lg text-white text-base font-semibold flex items-center justify-center gap-2 disabled:opacity-50 ${
                      isGuestEntry ? 'bg-blue-600 hover:bg-blue-700' : 'bg-green-600 hover:bg-green-700'
                    }`}
                  >
                    {confirmingHandicap ? (
                      <>
                        <Loader2 className="h-5 w-5 animate-spin" />
                        Confirming...
                      </>
                    ) : (
                      <>
                        <CheckCircle className="h-5 w-5" />
                        Yes, Continue
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowHandicapEdit(true)}
                    disabled={confirmingHandicap}
                    className="w-full h-14 rounded-lg border border-gray-300 bg-white hover:bg-gray-50 text-gray-700 text-base font-medium flex items-center justify-center disabled:opacity-50"
                  >
                    {isGuestEntry ? 'Handicap Has Changed' : 'My Handicap Has Changed'}
                  </button>
                </div>
              </div>
            </>
          ) : (
            <>
              {/* Header for edit mode */}
              <div className="bg-gradient-to-br from-blue-600 to-blue-700 px-6 py-5 text-white">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-full bg-white/20 flex items-center justify-center">
                    <Flag className="h-6 w-6" />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold">
                      {isGuestEntry ? `Update ${guestName}'s Handicap` : 'Update Your Handicap'}
                    </h2>
                    <p className="text-blue-100 text-sm">
                      {isGuestEntry ? 'Enter their current handicap index' : 'Enter your current handicap index'}
                    </p>
                  </div>
                </div>
              </div>

              {/* Edit content */}
              <div className="px-6 py-6">
                <div className="space-y-4">
                  <div>
                    <label className="text-sm font-medium text-gray-700 block mb-2">
                      {isGuestEntry ? 'New Handicap Index' : 'New Official Handicap Index'}
                    </label>
                    <Input
                      type="text"
                      inputMode="decimal"
                      pattern="[0-9]*\.?[0-9]*"
                      placeholder="0.0"
                      value={newHandicap}
                      onChange={(e) => setNewHandicap(e.target.value)}
                      className="text-center text-2xl h-14 font-semibold"
                      style={{ fontSize: '24px' }}
                      autoFocus
                    />
                    {!isGuestEntry && (data?.member.handicapCut ?? 0) > 0 && (
                      <p className="text-sm text-amber-700 mt-2 text-center">
                        Your winner&apos;s cut (-{data?.member.handicapCut}) will still be applied
                      </p>
                    )}
                  </div>
                  <p className="text-sm text-gray-500 bg-gray-50 border border-gray-200 rounded-lg p-3">
                    {isGuestEntry
                      ? `Enter ${guestName}'s current handicap index. This will update their booking details.`
                      : 'Enter your handicap index from your golf union (e.g., England Golf, GUI, Scottish Golf). This will also update your profile.'
                    }
                  </p>
                </div>

                {/* Buttons */}
                <div className="space-y-3 mt-6">
                  <button
                    type="button"
                    onClick={() => {
                      const handicapValue = parseFloat(newHandicap)
                      if (!isNaN(handicapValue) && handicapValue >= -10 && handicapValue <= 54) {
                        handleConfirmHandicap(true, handicapValue)
                      }
                    }}
                    disabled={confirmingHandicap || !newHandicap || isNaN(parseFloat(newHandicap))}
                    className="w-full h-14 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-base font-semibold flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    {confirmingHandicap ? (
                      <>
                        <Loader2 className="h-5 w-5 animate-spin" />
                        Updating...
                      </>
                    ) : (
                      'Update & Continue'
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowHandicapEdit(false)
                      setNewHandicap('')
                    }}
                    disabled={confirmingHandicap}
                    className="w-full h-14 rounded-lg border border-gray-300 bg-white hover:bg-gray-50 text-gray-700 text-base font-medium flex items-center justify-center disabled:opacity-50"
                  >
                    Back
                  </button>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
})

// Hole Row Component
interface HoleRowProps {
  holeIndex: number
  holeNumber: number
  par: number
  strokeIndex: number
  strokesReceived: number
  grossScore: number | null
  points: number | null
  isBlob?: boolean
  onChange: (value: string, autoAdvance?: boolean) => void
  disabled?: boolean
  inputRef: (el: HTMLInputElement | null) => void
}

function HoleRow({
  holeIndex,
  holeNumber,
  par,
  strokeIndex,
  strokesReceived,
  grossScore,
  points,
  isBlob,
  onChange,
  disabled,
  inputRef
}: HoleRowProps) {
  const scoreColor = getScoreVsParColor(grossScore, par)
  const localInputRef = useRef<HTMLInputElement | null>(null)
  // Track editing state for mobile keyboard - clear field on focus, restore on blur if unchanged
  const [isEditing, setIsEditing] = useState(false)
  const [editValue, setEditValue] = useState('')
  const previousValueRef = useRef<number | null>(null)

  // Quick score buttons - centered around par (par-1 to par+4)
  const quickScores = [par - 1, par, par + 1, par + 2, par + 3, par + 4].filter(s => s >= 1)

  // Handle quick score button tap - auto-advances
  const handleQuickScore = (score: number) => {
    if (disabled) return
    setIsEditing(false)
    onChange(score.toString(), true)
  }

  // Handle blob button tap - auto-advances
  const handleBlob = () => {
    if (disabled) return
    setIsEditing(false)
    onChange('blob', true)
  }

  // Handle "more" button — focus the input for manual entry of higher scores
  const handleMore = () => {
    if (disabled) return
    localInputRef.current?.focus()
    // Scroll input into view above the keyboard on mobile
    setTimeout(() => {
      localInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }, 300)
  }

  // On focus: clear field for fresh input (select() doesn't work reliably on mobile)
  const handleFocus = () => {
    previousValueRef.current = grossScore
    setEditValue('')
    setIsEditing(true)
    // Scroll input above keyboard on mobile
    setTimeout(() => {
      localInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }, 300)
  }

  // On blur: commit the value or restore previous if empty
  const handleBlur = () => {
    if (editValue === '' && previousValueRef.current !== null) {
      // User didn't type anything, keep the old value
      setIsEditing(false)
      return
    }
    // Commit the edit value
    if (editValue !== '') {
      onChange(editValue, false)
    }
    setIsEditing(false)
  }

  // Handle typing in edit mode — commit to parent immediately so auto-save picks it up
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value.replace(/[^0-9]/g, '') // Only digits
    if (value.length > 2) return // Max 2 digits
    setEditValue(value)
    // Immediately push to parent state so the score is captured even if blur doesn't fire
    // (e.g. user navigates away mid-typing)
    onChange(value, false)
  }

  // Golf standard card background colors based on gross score vs par
  const getCardStyle = () => {
    if (isBlob) return 'bg-slate-100 border-slate-300'
    return scoreColor.cardClass
  }

  return (
    <div
      data-testid={`hole-row-${holeNumber}`}
      data-hole={holeNumber}
      data-par={par}
      data-gross={grossScore}
      data-points={points}
      data-strokes-received={strokesReceived}
      className={`p-3 rounded-lg border ${getCardStyle()}`}
    >
      {/* Main row */}
      <div className="flex items-center gap-2">
        {/* Hole Number */}
        <div className={`w-8 h-8 rounded-full text-white flex items-center justify-center text-sm font-bold flex-shrink-0 ${
          isBlob ? 'bg-slate-500' : 'bg-gray-800'
        }`}>
          {holeNumber}
        </div>

        {/* Hole Info */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium">Par {par}</span>
            <span className="text-xs text-gray-500">SI {strokeIndex}</span>
            {strokesReceived > 0 && (
              <Badge variant="outline" className="text-xs">
                +{strokesReceived}
              </Badge>
            )}
          </div>
        </div>

        {/* Score Input - Numeric keyboard */}
        <div className="w-16 flex-shrink-0">
          {isBlob ? (
            // Show X for blob - tappable to clear
            <button
              type="button"
              onClick={() => !disabled && onChange('')}
              disabled={disabled}
              className={`w-full h-10 text-center text-lg font-bold rounded-lg border ${
                disabled
                  ? 'bg-slate-100 border-slate-200 text-slate-400'
                  : 'bg-slate-200 border-slate-400 text-slate-600 hover:bg-slate-300'
              }`}
            >
              ✕
            </button>
          ) : (
            <input
              ref={(el) => { localInputRef.current = el; inputRef(el) }}
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={2}
              value={isEditing ? editValue : (grossScore ?? '')}
              onChange={handleInputChange}
              onFocus={handleFocus}
              onBlur={handleBlur}
              disabled={disabled}
              placeholder="-"
              className={`w-full h-10 text-center text-lg font-semibold rounded-lg border ${
                disabled
                  ? 'bg-gray-100 border-gray-200 text-gray-500'
                  : 'bg-white border-gray-300 focus:border-green-500 focus:ring-2 focus:ring-green-500'
              }`}
            />
          )}
        </div>

        {/* Points */}
        <div className={`w-12 h-10 rounded-lg flex items-center justify-center font-bold text-lg flex-shrink-0 ${
          isBlob ? 'bg-slate-200 text-slate-600' : scoreColor.badgeClass
        }`}>
          {points !== null ? points : '-'}
        </div>
      </div>

      {/* Quick Score Buttons - neutral colors, result card shows the Stableford color */}
      {!disabled && (
        <div className="mt-2">
          <div className="flex gap-1.5 justify-center">
            {quickScores.map(score => (
              <button
                key={score}
                type="button"
                data-testid={`hole-${holeNumber}-score-${score}`}
                onClick={() => handleQuickScore(score)}
                className={`w-10 h-9 rounded-md text-sm font-medium border transition-colors ${
                  !isBlob && grossScore === score
                    ? 'ring-2 ring-green-500 bg-green-100 border-green-400 text-green-800'
                    : 'bg-white border-gray-300 text-gray-800 hover:bg-gray-100 active:bg-gray-200'
                }`}
              >
                {score}
              </button>
            ))}
            {/* "Other" button — tap to type a higher score */}
            <button
              type="button"
              onClick={handleMore}
              className="w-10 h-9 rounded-md text-[10px] font-semibold border bg-blue-50 border-blue-300 text-blue-700 hover:bg-blue-100 active:bg-blue-200 transition-colors leading-tight"
              title="Tap to enter a different score"
            >
              Other
            </button>
            {/* Blob button - picked up / no score */}
            <button
              type="button"
              data-testid={`hole-${holeNumber}-blob`}
              onClick={handleBlob}
              className={`w-10 h-9 rounded-md text-sm font-medium border transition-colors ${
                isBlob
                  ? 'ring-2 ring-green-500 bg-green-100 border-green-400 text-green-800'
                  : 'bg-slate-100 border-slate-300 text-slate-500 hover:bg-slate-200 active:bg-slate-300'
              }`}
              title="Picked up / no score"
            >
              <span>✕</span>
              <span className="text-[10px] block leading-none mt-0.5">N/S</span>
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
