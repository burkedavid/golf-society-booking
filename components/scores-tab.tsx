'use client'

import { useState, useEffect, useCallback, useRef, useMemo } from 'react'
import { calculatePlayingHandicap, calculateStrokesReceived, calculateStablefordPoints, calculateTotalPoints, calculateCountback, getHoleCount } from '@/lib/stableford'
import { isGolfEvent } from '@/lib/booking'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import {
  Dialog,
  DialogContent,
  DialogDescription,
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
import { useToast } from '@/components/ui/use-toast'
import { ProfileAvatar } from '@/components/profile-avatar'
import { GolfScoreNotation } from '@/components/golf-score-notation'
import {
  Trophy,
  Medal,
  Target,
  Car,
  Star,
  Save,
  RefreshCw,
  AlertTriangle,
  Check,
  X,
  ChevronDown,
  ChevronUp,
  Lock,
  Unlock,
  MapPin,
  Flag,
  ClipboardList,
  CheckCircle,
  Clock,
  Settings2,
  Eye,
  Loader2,
  Info,
  Undo2
} from 'lucide-react'

interface Player {
  id: string
  name: string
  isGuest: boolean
  handicap: number | null
  handicapCut: number | null
  cutFromThisOuting: boolean
  profileImageUrl: string | null
  bookingId: string
  score: Score | null
}

interface Score {
  id: string
  playerId: string | null
  guestName: string | null
  isGuest: boolean
  totalPoints: number | null
  back9Points: number | null
  back6Points: number | null
  back3Points: number | null
  lastHolePoints: number | null
  didNotPlay: boolean
  playingHandicap: number | null
  notes: string | null
  isWinner: boolean
  isRunnerUp: boolean
  isThird: boolean
  isBestGuest: boolean
  isLongestDrive: boolean
  isNearestPin: boolean
  entryMethod?: string
  enteredByMember?: boolean
  isSubmitted?: boolean
  isVerified?: boolean
  verifiedBy?: { name: string } | null
}

interface CourseSetup {
  id: string
  tee: {
    id: string
    name: string
    colour: string | null
    gender: string
    courseRating: number | null
    slopeRating: number | null
    par: number
    holes?: unknown
    course: {
      id: string
      name: string
      location: string | null
    }
  }
}

interface Course {
  id: string
  name: string
  location: string | null
  tees: {
    id: string
    name: string
    colour: string | null
    gender: string
    courseRating: number | null
    slopeRating: number | null
    par: number
  }[]
}

interface LeaderboardEntry {
  id: string
  position: number
  displayPosition: string
  isTied: boolean
  playerName: string | null
  playerId: string | null
  profileImageUrl: string | null
  isGuest: boolean
  totalPoints: number | null
  countback: string | null
  prizes: string[]
  didNotPlay: boolean
}

interface OutingInfo {
  id: string
  name: string
  date: string
  venue: string | null
  guestsEligibleForPodium: boolean
  scoresStatus: string
  scoresFinalized: string | null
  allowMemberScoreEntry: boolean
  memberEntryDeadline: string | null
  showLiveLeaderboard: boolean
}

interface ScoresTabProps {
  outingId: string
  outingName: string
  eventDate: Date
  eventType: string
  /** Fires when the pending score-edit map becomes non-empty / empty (false after a successful save) */
  onDirtyChange?: (dirty: boolean) => void
}

export function ScoresTab({ outingId, outingName, eventDate, eventType, onDirtyChange }: ScoresTabProps) {
  const { toast } = useToast()
  const [activeView, setActiveView] = useState<'entry' | 'leaderboard' | 'prizes'>('entry')
  const [scoreSort, setScoreSort] = useState<'default' | 'alpha'>('alpha')

  // Admin card entry modal state
  const [adminCardPlayer, setAdminCardPlayer] = useState<Player | null>(null)
  const [adminCardScores, setAdminCardScores] = useState<(number | null)[]>(Array(18).fill(null))
  const [adminCardSaving, setAdminCardSaving] = useState(false)
  const [adminCardNine, setAdminCardNine] = useState<'front' | 'back'>('front')
  const [adminCardLoading, setAdminCardLoading] = useState(false)
  const [scoreFilter, setScoreFilter] = useState<'all' | 'missing'>('all')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [players, setPlayers] = useState<Player[]>([])
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([])
  const [outingInfo, setOutingInfo] = useState<OutingInfo | null>(null)
  const [stats, setStats] = useState({ totalPlayers: 0, scoresEntered: 0, didNotPlay: 0 })
  const [countbackWarnings, setCountbackWarnings] = useState<Array<{ position: number; players: string[]; message: string }>>([])
  const [refreshingLeaderboard, setRefreshingLeaderboard] = useState(false)

  // Course setup state
  const [courseSetup, setCourseSetup] = useState<CourseSetup | null>(null)
  // Round length for the selected tee (9 or 18)
  const teeHoleCount = courseSetup ? getHoleCount(courseSetup.tee) : 18
  const [courses, setCourses] = useState<Course[]>([])
  const [selectedCourseId, setSelectedCourseId] = useState<string | null>(null)
  const [selectedTeeId, setSelectedTeeId] = useState<string | null>(null)
  const [savingCourseSetup, setSavingCourseSetup] = useState(false)
  const [showCourseSetup, setShowCourseSetup] = useState(false)
  const [togglingMemberEntry, setTogglingMemberEntry] = useState(false)
  const [togglingLeaderboard, setTogglingLeaderboard] = useState(false)

  // Score entry state
  const [scoreEdits, setScoreEdits] = useState<Record<string, Partial<Score>>>({})
  const [expandedPlayers, setExpandedPlayers] = useState<Set<string>>(new Set())

  // Prize assignment state
  const [prizeAssignments, setPrizeAssignments] = useState({
    winnerId: null as string | null,
    runnerUpId: null as string | null,
    thirdId: null as string | null,
    bestGuestId: null as string | null,
    longestDriveId: null as string | null,
    nearestPinId: null as string | null,
  })
  const [eligiblePlayers, setEligiblePlayers] = useState<{ all: any[]; guests: any[] }>({ all: [], guests: [] })

  // View scorecard state
  const [viewingScorecard, setViewingScorecard] = useState<{
    player: Player
    holeScores: Array<{
      holeNumber: number
      par: number
      strokeIndex: number
      grossScore: number | null
      strokesReceived: number
      netScore: number | null
      points: number | null
    }>
  } | null>(null)
  const [loadingScorecard, setLoadingScorecard] = useState(false)
  const [editingScorecard, setEditingScorecard] = useState(false)
  const [editedHoleScores, setEditedHoleScores] = useState<Array<{ holeNumber: number; grossScore: number | null }>>([])
  const [savingScorecard, setSavingScorecard] = useState(false)

  // Handicap cut state
  const [winnerCutInfo, setWinnerCutInfo] = useState<{
    handicapCut: number
    handicapCutReason: string | null
    cutAlreadyAppliedForOuting: boolean
  } | null>(null)
  const [winnerPlayerId, setWinnerPlayerId] = useState<string | null>(null)  // User ID for handicap cut API
  const [selectedCutStrokes, setSelectedCutStrokes] = useState<number>(1)
  const [applyingCut, setApplyingCut] = useState(false)
  const [cutApplied, setCutApplied] = useState(false)
  const [showCutConfirm, setShowCutConfirm] = useState(false)
  const [cutSuccess, setCutSuccess] = useState<{
    memberName: string
    previousCut: number
    newCut: number
    outingName: string
  } | null>(null)

  // Ref for scrolling to handicap cut section
  const handicapCutRef = useRef<HTMLDivElement>(null)

  // Only show scores tab for golf outings
  if (!isGolfEvent(eventType)) {
    return null
  }

  // Fetch course setup
  const fetchCourseSetup = useCallback(async () => {
    try {
      const response = await fetch(`/api/admin/outings/${outingId}/course-setup`)
      if (response.ok) {
        const data = await response.json()
        setCourseSetup(data.courseSetup)
        if (data.courseSetup) {
          setSelectedTeeId(data.courseSetup.tee.id)
          setSelectedCourseId(data.courseSetup.tee.course.id)
        }
      }
    } catch (error) {
      console.error('Failed to fetch course setup:', error)
    }
  }, [outingId])

  // Fetch courses list
  const fetchCourses = useCallback(async () => {
    try {
      const response = await fetch('/api/admin/courses')
      if (response.ok) {
        const data = await response.json()
        setCourses(data.courses)
      }
    } catch (error) {
      console.error('Failed to fetch courses:', error)
    }
  }, [])

  // Save course setup
  const saveCourseSetup = async () => {
    if (!selectedTeeId) return
    setSavingCourseSetup(true)

    try {
      const response = await fetch(`/api/admin/outings/${outingId}/course-setup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ teeId: selectedTeeId })
      })

      if (!response.ok) throw new Error('Failed to save course setup')

      const data = await response.json()
      setCourseSetup(data.courseSetup)
      setShowCourseSetup(false)

      toast({
        title: 'Course setup saved',
        description: `Using ${data.courseSetup.tee.name} tees at ${data.courseSetup.tee.course.name}`
      })
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Failed to save course setup'
      })
    } finally {
      setSavingCourseSetup(false)
    }
  }

  // Toggle member score entry
  const toggleMemberScoreEntry = async () => {
    if (!outingInfo) return
    setTogglingMemberEntry(true)

    try {
      const newValue = !outingInfo.allowMemberScoreEntry
      const response = await fetch(`/api/admin/outings/${outingId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ allowMemberScoreEntry: newValue })
      })

      if (!response.ok) throw new Error('Failed to update setting')

      setOutingInfo(prev => prev ? { ...prev, allowMemberScoreEntry: newValue } : null)
      toast({
        title: newValue ? 'Member entry enabled' : 'Member entry disabled',
        description: newValue
          ? 'Members can now enter their own scores'
          : 'Only admins can enter scores'
      })
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Failed to update member entry setting'
      })
    } finally {
      setTogglingMemberEntry(false)
    }
  }

  // Toggle live leaderboard visibility
  const toggleLiveLeaderboard = async () => {
    if (!outingInfo) return
    setTogglingLeaderboard(true)

    try {
      const newValue = !outingInfo.showLiveLeaderboard
      const response = await fetch(`/api/admin/outings/${outingId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ showLiveLeaderboard: newValue })
      })

      if (!response.ok) throw new Error('Failed to update setting')

      setOutingInfo(prev => prev ? { ...prev, showLiveLeaderboard: newValue } : null)
      toast({
        title: newValue ? 'Live leaderboard enabled' : 'Live leaderboard disabled',
        description: newValue
          ? 'Members can view live scores during the round'
          : 'Live leaderboard is hidden from members'
      })
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Failed to update live leaderboard setting'
      })
    } finally {
      setTogglingLeaderboard(false)
    }
  }

  // Toggle finalize scores
  const [togglingFinalize, setTogglingFinalize] = useState(false)
  const [showFinalizeConfirm, setShowFinalizeConfirm] = useState(false)
  const toggleFinalizeScores = async () => {
    if (!outingInfo) return
    const isFinalized = !!outingInfo.scoresFinalized
    if (!isFinalized) {
      setShowFinalizeConfirm(true)
      return
    }

    await doFinalizeToggle()
  }
  const doFinalizeToggle = async () => {
    if (!outingInfo) return
    const isFinalized = !!outingInfo.scoresFinalized
    setTogglingFinalize(true)
    try {
      const response = await fetch(`/api/admin/outings/${outingId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scoresFinalized: !isFinalized })
      })

      if (!response.ok) throw new Error('Failed to update setting')

      setOutingInfo(prev => prev ? { ...prev, scoresFinalized: !isFinalized ? new Date().toISOString() : null } : null)
      toast({
        title: !isFinalized ? 'Scores finalized' : 'Scores unlocked',
        description: !isFinalized
          ? 'Scores are now locked. Members will see final results.'
          : 'Scores are unlocked. Members and admins can edit again.'
      })
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Failed to update finalize setting'
      })
    } finally {
      setTogglingFinalize(false)
    }
  }

  // Verify a member-entered score
  const verifyScore = async (scoreId: string, verify: boolean) => {
    try {
      const response = await fetch(`/api/admin/outings/${outingId}/scorecard`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scoreId, isVerified: verify })
      })

      if (!response.ok) throw new Error('Failed to update verification')

      // Update local state
      setPlayers(prev => prev.map(p => {
        if (p.score?.id === scoreId) {
          return {
            ...p,
            score: { ...p.score, isVerified: verify }
          }
        }
        return p
      }))

      toast({
        title: verify ? 'Score verified' : 'Verification removed',
        description: verify
          ? 'The member-entered score has been verified'
          : 'Verification has been removed from this score'
      })
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Failed to update verification status'
      })
    }
  }

  const returnToMember = async (scoreId: string) => {
    if (!window.confirm('Return this scorecard to the member? They will be able to edit and resubmit it.')) return
    try {
      const response = await fetch(`/api/admin/outings/${outingId}/scorecard/${scoreId}`, {
        method: 'PATCH',
      })

      if (!response.ok) throw new Error('Failed to return scorecard')

      setPlayers(prev => prev.map(p => {
        if (p.score?.id === scoreId) {
          return {
            ...p,
            score: { ...p.score, isSubmitted: false, isVerified: false }
          }
        }
        return p
      }))

      toast({
        title: 'Scorecard returned',
        description: 'The member can now edit and resubmit their scorecard'
      })
    } catch {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Failed to return scorecard'
      })
    }
  }

  // Open admin card entry modal for a player
  const openAdminCardEntry = async (player: Player) => {
    setAdminCardScores(Array(teeHoleCount).fill(null))
    setAdminCardNine('front')
    setAdminCardPlayer(player)

    // Load existing hole scores if the player has a score record
    if (player.score?.id) {
      setAdminCardLoading(true)
      try {
        const res = await fetch(`/api/admin/outings/${outingId}/scorecard`)
        if (res.ok) {
          const data = await res.json()
          const playerScore = data.scores?.find((s: any) => s.id === player.score?.id)
          if (playerScore?.holeScores?.length) {
            const loaded = Array(teeHoleCount).fill(null) as (number | null)[]
            playerScore.holeScores.forEach((h: any) => {
              if (h.holeNumber >= 1 && h.holeNumber <= teeHoleCount) {
                loaded[h.holeNumber - 1] = h.grossScore
              }
            })
            setAdminCardScores(loaded)
          }
        }
      } catch {
        // Non-critical — start with empty card
      } finally {
        setAdminCardLoading(false)
      }
    }
  }

  // Calculate hole data for admin card entry
  // Uses the stored playing handicap from the Score record if available,
  // otherwise calculates from current handicap (for new entries)
  const getAdminCardPlayingHandicap = (): number => {
    if (adminCardPlayer?.score?.playingHandicap != null) {
      return adminCardPlayer.score.playingHandicap
    }
    if (!courseSetup || !adminCardPlayer) return 0
    const effectiveCut = adminCardPlayer.handicapCut && !adminCardPlayer.cutFromThisOuting ? adminCardPlayer.handicapCut : 0
    const cutAdj = (adminCardPlayer.handicap ?? 0) - effectiveCut
    return calculatePlayingHandicap(cutAdj, courseSetup.tee.courseRating, courseSetup.tee.slopeRating, courseSetup.tee.par, getHoleCount(courseSetup.tee))
  }

  const getAdminCardHoleData = (holeIndex: number) => {
    if (!courseSetup || !adminCardPlayer) return null
    const holes = (courseSetup.tee as any).holes as Array<{ hole: number; par: number; strokeIndex: number }> | undefined
    if (!holes || !holes[holeIndex]) return null

    const hole = holes[holeIndex]
    const ph = getAdminCardPlayingHandicap()
    const strokesReceived = calculateStrokesReceived(ph, hole.strokeIndex, holes.length)
    const gross = adminCardScores[holeIndex]
    const isBlob = gross === 0
    const points = gross === null ? null : isBlob ? 0 : calculateStablefordPoints(gross, hole.par, strokesReceived)

    return { par: hole.par, strokeIndex: hole.strokeIndex, strokesReceived, gross, points, isBlob }
  }

  const getAdminCardTotal = (start: number, end: number) => {
    let total = 0
    for (let i = start; i < end; i++) {
      const h = getAdminCardHoleData(i)
      if (h?.points != null) total += h.points
    }
    return total
  }

  // Save admin card entry
  const saveAdminCard = async () => {
    if (!adminCardPlayer || !courseSetup) return
    if (outingInfo?.scoresFinalized) {
      toast({ title: 'Scores locked', description: 'Toggle Finalize off to make changes', variant: 'destructive' })
      return
    }
    setAdminCardSaving(true)
    try {
      let scoreId = adminCardPlayer.score?.id

      // If no score record exists, create one first via bulk save
      if (!scoreId) {
        const ph = getAdminCardPlayingHandicap()

        const createRes = await fetch(`/api/admin/outings/${outingId}/scores`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            scores: [{
              playerId: adminCardPlayer.isGuest ? null : (adminCardPlayer.id.startsWith('guest-') ? null : adminCardPlayer.id),
              guestName: adminCardPlayer.isGuest ? adminCardPlayer.name : null,
              isGuest: adminCardPlayer.isGuest,
              bookingId: adminCardPlayer.bookingId,
              totalPoints: 0,
              playingHandicap: ph,
            }]
          })
        })
        if (!createRes.ok) {
          const errData = await createRes.json().catch(() => ({}))
          throw new Error(errData.error || 'Failed to create score record')
        }

        // Fetch the score ID from the scores API directly (avoids stale state issue)
        const scoresRes = await fetch(`/api/admin/outings/${outingId}/scorecard`)
        if (scoresRes.ok) {
          const scoresData = await scoresRes.json()
          // Find the newly created score by matching player
          const matchingScore = scoresData.scores?.find((s: any) => {
            if (adminCardPlayer.isGuest) {
              return s.isGuest && s.guestName === adminCardPlayer.name && s.bookingId === adminCardPlayer.bookingId
            }
            return s.playerId === adminCardPlayer.id
          })
          scoreId = matchingScore?.id
        }
        if (!scoreId) throw new Error('Could not find score record — please try saving again')
      }

      // Save hole-by-hole via existing admin scorecard API
      const holesPayload = adminCardScores.map((gross, i) => ({
        holeNumber: i + 1,
        grossScore: gross,
      }))

      const res = await fetch(`/api/admin/outings/${outingId}/scorecard/${scoreId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ holes: holesPayload })
      })

      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.error || 'Failed to save scorecard')
      }

      toast({ title: 'Scorecard saved', description: `${adminCardPlayer.name}'s card has been entered` })
      setAdminCardPlayer(null)
      fetchScores()
    } catch (error: any) {
      toast({ title: 'Error', description: error.message, variant: 'destructive' })
    } finally {
      setAdminCardSaving(false)
    }
  }

  // View member's hole-by-hole scorecard
  const viewScorecard = async (player: Player) => {
    if (!player.score?.id) return
    setLoadingScorecard(true)
    setEditingScorecard(false)

    try {
      const response = await fetch(`/api/admin/outings/${outingId}/scorecard`)
      if (!response.ok) throw new Error('Failed to fetch scorecard')

      const data = await response.json()
      const scoreWithHoles = data.scores.find((s: any) => s.id === player.score?.id)

      if (scoreWithHoles?.holeScores?.length > 0) {
        setViewingScorecard({
          player,
          holeScores: scoreWithHoles.holeScores
        })
        // Initialize edited scores with current values
        setEditedHoleScores(scoreWithHoles.holeScores.map((h: any) => ({
          holeNumber: h.holeNumber,
          grossScore: h.grossScore
        })))
      } else {
        toast({
          variant: 'destructive',
          title: 'No hole scores',
          description: 'This score was entered as a total only, no hole-by-hole data available'
        })
      }
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Failed to load scorecard details'
      })
    } finally {
      setLoadingScorecard(false)
    }
  }

  // Start editing the scorecard
  const startEditingScorecard = () => {
    if (viewingScorecard) {
      setEditedHoleScores(viewingScorecard.holeScores.map(h => ({
        holeNumber: h.holeNumber,
        grossScore: h.grossScore
      })))
      setEditingScorecard(true)
    }
  }

  // Cancel editing
  const cancelEditingScorecard = () => {
    setEditingScorecard(false)
    if (viewingScorecard) {
      setEditedHoleScores(viewingScorecard.holeScores.map(h => ({
        holeNumber: h.holeNumber,
        grossScore: h.grossScore
      })))
    }
  }

  // Update a hole score while editing
  const updateEditedHoleScore = (holeNumber: number, grossScore: number | null) => {
    setEditedHoleScores(prev => prev.map(h =>
      h.holeNumber === holeNumber ? { ...h, grossScore } : h
    ))
  }

  // Save edited scorecard - sends to API which recalculates everything
  const saveEditedScorecard = async () => {
    if (!viewingScorecard?.player.score?.id) return

    setSavingScorecard(true)
    try {
      const response = await fetch(`/api/admin/outings/${outingId}/scorecard/${viewingScorecard.player.score.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          holes: editedHoleScores.map(h => ({
            holeNumber: h.holeNumber,
            grossScore: h.grossScore
          }))
        })
      })

      if (!response.ok) throw new Error('Failed to save scorecard')

      const data = await response.json()

      toast({
        title: 'Scorecard Updated',
        description: 'The scorecard has been saved and all points recalculated'
      })

      // Refresh the scorecard view with new data
      if (data.score?.holeScores) {
        setViewingScorecard({
          player: {
            ...viewingScorecard.player,
            score: {
              ...viewingScorecard.player.score,
              totalPoints: data.score.totalPoints,
              back9Points: data.score.back9Points,
              back6Points: data.score.back6Points,
              back3Points: data.score.back3Points,
              lastHolePoints: data.score.lastHolePoints,
            }
          },
          holeScores: data.score.holeScores
        })
        setEditedHoleScores(data.score.holeScores.map((h: any) => ({
          holeNumber: h.holeNumber,
          grossScore: h.grossScore
        })))
      }

      setEditingScorecard(false)

      // Refresh the main scores list
      fetchScores()
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Failed to save scorecard changes'
      })
    } finally {
      setSavingScorecard(false)
    }
  }

  // Fetch scores data
  const fetchScores = useCallback(async () => {
    try {
      setLoading(true)
      const response = await fetch(`/api/admin/outings/${outingId}/scores`)
      if (!response.ok) throw new Error('Failed to fetch scores')
      const data = await response.json()

      setPlayers(data.players)
      setOutingInfo(data.outing)
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Failed to load scores data'
      })
    } finally {
      setLoading(false)
    }
  }, [outingId, toast])

  // Fetch leaderboard
  const fetchLeaderboard = useCallback(async () => {
    try {
      setRefreshingLeaderboard(true)
      const response = await fetch(`/api/admin/outings/${outingId}/leaderboard`)
      if (!response.ok) throw new Error('Failed to fetch leaderboard')
      const data = await response.json()

      setLeaderboard(data.leaderboard)
      setOutingInfo(data.outing)
      setStats(data.stats)
      setCountbackWarnings(data.countbackWarnings || [])
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Failed to load leaderboard'
      })
    } finally {
      setRefreshingLeaderboard(false)
    }
  }, [outingId, toast])

  // Fetch prizes
  const fetchPrizes = useCallback(async () => {
    try {
      const response = await fetch(`/api/admin/outings/${outingId}/prizes`)
      if (!response.ok) throw new Error('Failed to fetch prizes')
      const data = await response.json()

      setPrizeAssignments({
        winnerId: data.currentPrizes.winner?.id || null,
        runnerUpId: data.currentPrizes.runnerUp?.id || null,
        thirdId: data.currentPrizes.third?.id || null,
        bestGuestId: data.currentPrizes.bestGuest?.id || null,
        longestDriveId: data.currentPrizes.longestDrive?.id || null,
        nearestPinId: data.currentPrizes.nearestPin?.id || null,
      })
      setEligiblePlayers(data.eligiblePlayers)

      // Fetch winner's handicap cut info if winner is a member (not a guest)
      // Use playerId (User ID) not id (Score ID) for the handicap-cut API
      if (data.currentPrizes.winner?.playerId && !data.currentPrizes.winner?.isGuest) {
        setWinnerPlayerId(data.currentPrizes.winner.playerId)
        fetchWinnerCutInfo(data.currentPrizes.winner.playerId)
        setCutApplied(false)  // Reset when winner changes
      } else {
        setWinnerPlayerId(null)
        setWinnerCutInfo(null)
        setCutApplied(false)  // Reset when no valid winner
      }
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Failed to load prize data'
      })
    }
  }, [outingId, toast])

  // Fetch winner's current handicap cut info
  const fetchWinnerCutInfo = async (userId: string) => {
    try {
      const response = await fetch(`/api/admin/members/${userId}/handicap-cut?outingId=${outingId}`)
      if (response.ok) {
        const data = await response.json()
        setWinnerCutInfo({
          handicapCut: data.handicapCut || 0,
          handicapCutReason: data.handicapCutReason || null,
          cutAlreadyAppliedForOuting: data.cutAlreadyAppliedForOuting || false
        })
        // If cut was already applied for this outing, set cutApplied to true
        if (data.cutAlreadyAppliedForOuting) {
          setCutApplied(true)
        }
      }
    } catch (error) {
      console.error('Failed to fetch winner cut info:', error)
    }
  }

  // Apply handicap cut to winner
  const applyHandicapCut = async () => {
    if (!winnerPlayerId || selectedCutStrokes < 1) return

    const previousCut = winnerCutInfo?.handicapCut || 0
    setApplyingCut(true)
    setShowCutConfirm(false)

    try {
      const response = await fetch(`/api/admin/members/${winnerPlayerId}/handicap-cut`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          addStrokes: selectedCutStrokes,
          outingId: outingId
        })
      })

      if (!response.ok) throw new Error('Failed to apply handicap cut')

      const data = await response.json()

      // Update local state
      setWinnerCutInfo({
        handicapCut: data.newCut,
        handicapCutReason: data.member.handicapCutReason,
        cutAlreadyAppliedForOuting: true
      })
      setCutApplied(true)

      // Show success dialog
      setCutSuccess({
        memberName: data.member.name,
        previousCut: previousCut,
        newCut: data.newCut,
        outingName: outingName
      })

    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Failed to apply handicap cut'
      })
    } finally {
      setApplyingCut(false)
    }
  }

  // Load data on mount
  useEffect(() => {
    fetchScores()
    fetchCourseSetup()
    fetchCourses()
  }, [fetchScores, fetchCourseSetup, fetchCourses])

  // Load view-specific data when switching tabs
  useEffect(() => {
    if (activeView === 'leaderboard') {
      fetchLeaderboard()
    } else if (activeView === 'prizes') {
      fetchPrizes()
    }
  }, [activeView, fetchLeaderboard, fetchPrizes])

  // Handle score field change
  const handleScoreChange = (playerId: string, field: keyof Score, value: any) => {
    setScoreEdits(prev => ({
      ...prev,
      [playerId]: {
        ...prev[playerId],
        [field]: value
      }
    }))
  }

  // Get current numeric score value (from edits or original)
  const getNumericScoreValue = (player: Player, field: 'totalPoints' | 'back9Points' | 'back6Points' | 'back3Points' | 'lastHolePoints' | 'playingHandicap'): number | null => {
    const edit = scoreEdits[player.id]
    if (edit && field in edit) {
      return edit[field] as number | null
    }
    return player.score?.[field] ?? null
  }

  // Get current boolean score value (from edits or original)
  const getBooleanScoreValue = (player: Player, field: 'didNotPlay'): boolean => {
    const edit = scoreEdits[player.id]
    if (edit && field in edit) {
      return edit[field] as boolean
    }
    return player.score?.[field] ?? false
  }

  // Get current string score value (from edits or original)
  const getStringScoreValue = (player: Player, field: 'notes'): string | null => {
    const edit = scoreEdits[player.id]
    if (edit && field in edit) {
      return edit[field] as string | null
    }
    return player.score?.[field] ?? null
  }

  // Save all scores
  const saveScores = async () => {
    try {
      setSaving(true)

      const scoresToSave = players.map(player => {
        const edit = scoreEdits[player.id] || {}
        const existingScore = player.score

        return {
          id: existingScore?.id,
          playerId: player.isGuest ? null : player.id,
          guestName: player.isGuest ? player.name : null,
          isGuest: player.isGuest,
          bookingId: player.bookingId,
          totalPoints: edit.totalPoints ?? existingScore?.totalPoints ?? null,
          back9Points: edit.back9Points ?? existingScore?.back9Points ?? null,
          back6Points: edit.back6Points ?? existingScore?.back6Points ?? null,
          back3Points: edit.back3Points ?? existingScore?.back3Points ?? null,
          lastHolePoints: edit.lastHolePoints ?? existingScore?.lastHolePoints ?? null,
          didNotPlay: edit.didNotPlay ?? existingScore?.didNotPlay ?? false,
          playingHandicap: edit.playingHandicap ?? existingScore?.playingHandicap ?? null,
          notes: edit.notes ?? existingScore?.notes ?? null,
        }
      }).filter(s =>
        s.totalPoints != null || s.didNotPlay || s.id // Only save if has data or is existing record
      )

      const response = await fetch(`/api/admin/outings/${outingId}/scores`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scores: scoresToSave })
      })

      if (!response.ok) throw new Error('Failed to save scores')

      const result = await response.json()

      toast({
        title: 'Scores saved',
        description: `Saved ${result.saved} new, updated ${result.updated} scores`
      })

      // Clear edits and refresh
      setScoreEdits({})
      fetchScores()
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Failed to save scores'
      })
    } finally {
      setSaving(false)
    }
  }

  // Save prize assignments
  const savePrizes = async () => {
    try {
      setSaving(true)

      const response = await fetch(`/api/admin/outings/${outingId}/prizes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(prizeAssignments)
      })

      if (!response.ok) {
        const data = await response.json().catch(() => ({}))
        throw new Error(data.error || 'Failed to save prizes')
      }

      toast({
        title: 'Prizes assigned',
        description: 'Prize assignments have been saved'
      })

      fetchPrizes()
      fetchLeaderboard()

      // If there's a winner who is a member, scroll to the handicap cut section
      if (prizeAssignments.winnerId) {
        const winner = eligiblePlayers.all.find(p => p.id === prizeAssignments.winnerId)
        if (winner?.playerId && !winner.isGuest) {
          setTimeout(() => {
            handicapCutRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
          }, 300)
        }
      }
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: error.message || 'Failed to save prize assignments'
      })
    } finally {
      setSaving(false)
    }
  }

  // Handle winner dropdown change - also updates handicap cut state immediately
  const handleWinnerChange = (scoreId: string) => {
    const isNone = scoreId === 'none'

    // Update prize assignment
    setPrizeAssignments(prev => ({ ...prev, winnerId: isNone ? null : scoreId }))

    // Update handicap cut related state immediately
    if (isNone) {
      setWinnerPlayerId(null)
      setWinnerCutInfo(null)
      setCutApplied(false)
    } else {
      // Find the player to get their playerId (User ID)
      const player = eligiblePlayers.all.find(p => p.id === scoreId)
      if (player?.playerId && !player.isGuest) {
        setWinnerPlayerId(player.playerId)
        fetchWinnerCutInfo(player.playerId)
        setCutApplied(false)
      } else {
        // Guest winner - no handicap cut
        setWinnerPlayerId(null)
        setWinnerCutInfo(null)
        setCutApplied(false)
      }
    }
  }

  // Auto-assign podium based on leaderboard
  const autoAssignPodium = () => {
    // Use memoized podiumEligiblePlayers for better performance
    const sortedByPoints = [...podiumEligiblePlayers].sort((a, b) => (b.totalPoints ?? 0) - (a.totalPoints ?? 0))

    const newWinner = sortedByPoints[0] || null

    setPrizeAssignments(prev => ({
      ...prev,
      winnerId: newWinner?.id || null,
      runnerUpId: sortedByPoints[1]?.id || null,
      thirdId: sortedByPoints[2]?.id || null,
      bestGuestId: eligiblePlayers.guests[0]?.id || null, // Highest scoring guest
    }))

    // Update handicap cut state for the new winner
    if (newWinner?.playerId && !newWinner.isGuest) {
      setWinnerPlayerId(newWinner.playerId)
      fetchWinnerCutInfo(newWinner.playerId)
      setCutApplied(false)
    } else {
      setWinnerPlayerId(null)
      setWinnerCutInfo(null)
      setCutApplied(false)
    }
  }

  // Toggle player expansion for countback entry
  const togglePlayer = (playerId: string) => {
    setExpandedPlayers(prev => {
      const next = new Set(prev)
      if (next.has(playerId)) {
        next.delete(playerId)
      } else {
        next.add(playerId)
      }
      return next
    })
  }

  // Memoize expensive calculations to prevent unnecessary re-renders
  const hasUnsavedChanges = useMemo(() => Object.keys(scoreEdits).length > 0, [scoreEdits])

  // Let the parent guard tab switches (the tab unmounts on switch, which would
  // drop every pending edit); reset to clean when this tab goes away
  useEffect(() => {
    onDirtyChange?.(hasUnsavedChanges)
  }, [hasUnsavedChanges, onDirtyChange])
  useEffect(() => () => onDirtyChange?.(false), [onDirtyChange])

  // Memoize score entry stats
  const scoreEntryStats = useMemo(() => ({
    totalPlayers: players.length,
    scoresEntered: players.filter(p => p.score?.totalPoints != null || p.score?.didNotPlay).length
  }), [players])

  // Memoize podium-eligible players for prize assignment
  const podiumEligiblePlayers = useMemo(() => {
    if (!outingInfo) return []
    return eligiblePlayers.all.filter(p => !p.isGuest || outingInfo.guestsEligibleForPodium)
  }, [eligiblePlayers.all, outingInfo])

  // Memoize selected course to avoid recalculating on every render
  const selectedCourse = useMemo(() =>
    courses.find(c => c.id === selectedCourseId),
    [courses, selectedCourseId]
  )

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <RefreshCw className="w-8 h-8 animate-spin text-gray-400" />
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {/* Course Setup Section */}
      <Card className="border-green-200 bg-green-50">
        <CardContent className="py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-green-100 flex items-center justify-center">
                <MapPin className="w-5 h-5 text-green-600" />
              </div>
              {courseSetup ? (
                <div>
                  <p className="font-medium text-gray-900">{courseSetup.tee.course.name}</p>
                  <div className="flex items-center gap-2 mt-1 flex-wrap">
                    <span className="text-sm font-medium text-gray-700">{courseSetup.tee.name} Tees</span>
                    <div className="flex items-center gap-1.5">
                      <span className="px-1.5 py-0.5 bg-gray-100 rounded text-xs text-gray-600">Par {courseSetup.tee.par}</span>
                      {courseSetup.tee.courseRating != null && (
                        <span className="px-1.5 py-0.5 bg-blue-50 rounded text-xs text-blue-700">CR {courseSetup.tee.courseRating}</span>
                      )}
                      {courseSetup.tee.slopeRating && (
                        <span className="px-1.5 py-0.5 bg-green-50 rounded text-xs text-green-700">Slope {courseSetup.tee.slopeRating}</span>
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                <div>
                  <p className="font-medium text-gray-900">No course configured</p>
                  <p className="text-sm text-gray-600">Set up course to enable hole-by-hole scoring</p>
                </div>
              )}
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowCourseSetup(!showCourseSetup)}
            >
              <Settings2 className="w-4 h-4 mr-1" />
              {courseSetup ? 'Change' : 'Setup'}
            </Button>
          </div>

          {/* Course Setup Form */}
          {showCourseSetup && (
            <div className="mt-4 pt-4 border-t border-green-200 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <Label className="text-sm text-gray-600">Course</Label>
                  <Select
                    value={selectedCourseId || ''}
                    onValueChange={(v) => {
                      setSelectedCourseId(v)
                      setSelectedTeeId(null)
                    }}
                  >
                    <SelectTrigger className="mt-1">
                      <SelectValue placeholder="Select course..." />
                    </SelectTrigger>
                    <SelectContent>
                      {courses.map(course => (
                        <SelectItem key={course.id} value={course.id}>
                          {course.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label className="text-sm text-gray-600">Tee</Label>
                  <Select
                    value={selectedTeeId || ''}
                    onValueChange={setSelectedTeeId}
                    disabled={!selectedCourseId}
                  >
                    <SelectTrigger className="mt-1">
                      <SelectValue placeholder="Select tee..." />
                    </SelectTrigger>
                    <SelectContent>
                      {selectedCourse?.tees.map(tee => (
                        <SelectItem key={tee.id} value={tee.id}>
                          {tee.name} ({tee.gender === 'mens' ? 'M' : 'L'}) - Par {tee.par}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="flex items-start gap-2 p-2 bg-amber-50 border border-amber-200 rounded text-xs text-amber-800">
                <Info className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" />
                <p>Verify ratings match the scorecard on the day - they may have changed.</p>
              </div>
              <div className="flex gap-2">
                <Button
                  onClick={saveCourseSetup}
                  disabled={!selectedTeeId || savingCourseSetup}
                  size="sm"
                  className="bg-green-600 hover:bg-green-700"
                >
                  {savingCourseSetup ? (
                    <RefreshCw className="w-4 h-4 mr-1 animate-spin" />
                  ) : (
                    <Check className="w-4 h-4 mr-1" />
                  )}
                  Save
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowCourseSetup(false)}
                >
                  Cancel
                </Button>
              </div>
            </div>
          )}

          {/* Member Entry Toggle */}
          {courseSetup && (
            <div className="mt-4 pt-4 border-t border-green-200">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <ClipboardList className="w-4 h-4 text-gray-600" />
                  <div>
                    <p className="text-sm font-medium text-gray-900">Allow Member Score Entry</p>
                    <p className="text-xs text-gray-500">Members can enter their own hole-by-hole scores</p>
                  </div>
                </div>
                <button
                  onClick={toggleMemberScoreEntry}
                  disabled={togglingMemberEntry}
                  className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-offset-2 ${
                    outingInfo?.allowMemberScoreEntry ? 'bg-green-600' : 'bg-gray-200'
                  } ${togglingMemberEntry ? 'opacity-50 cursor-not-allowed' : ''}`}
                >
                  <span
                    className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                      outingInfo?.allowMemberScoreEntry ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
              {outingInfo?.allowMemberScoreEntry && outingInfo.memberEntryDeadline && (
                <p className="text-xs text-gray-500 mt-2 ml-6">
                  Deadline: {new Date(outingInfo.memberEntryDeadline).toLocaleDateString()}
                </p>
              )}

              <div className="mt-4 pt-4 border-t border-green-200">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Eye className="w-4 h-4 text-gray-600" />
                    <div>
                      <p className="text-sm font-medium text-gray-900">Show Live Leaderboard</p>
                      <p className="text-xs text-gray-500">Members can view live scores during the round</p>
                    </div>
                  </div>
                  <button
                    onClick={toggleLiveLeaderboard}
                    disabled={togglingLeaderboard}
                    className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-offset-2 ${
                      outingInfo?.showLiveLeaderboard ? 'bg-green-600' : 'bg-gray-200'
                    } ${togglingLeaderboard ? 'opacity-50 cursor-not-allowed' : ''}`}
                  >
                    <span
                      className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                        outingInfo?.showLiveLeaderboard ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              </div>

              {/* Finalize Scores */}
              <div className="mt-4 pt-4 border-t border-green-200">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Lock className="w-4 h-4 text-gray-600" />
                    <div>
                      <p className="text-sm font-medium text-gray-900">Finalize Scores</p>
                      <p className="text-xs text-gray-500">
                        {outingInfo?.scoresFinalized
                          ? 'Scores are locked — members see final results'
                          : 'Lock scores and show final results to members'}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={toggleFinalizeScores}
                    disabled={togglingFinalize}
                    className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-offset-2 ${
                      outingInfo?.scoresFinalized ? 'bg-green-600' : 'bg-gray-200'
                    } ${togglingFinalize ? 'opacity-50 cursor-not-allowed' : ''}`}
                  >
                    <span
                      className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                        outingInfo?.scoresFinalized ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* View Tabs */}
      <div className="flex gap-2 border-b pb-2">
        <Button
          variant={activeView === 'entry' ? 'default' : 'ghost'}
          size="sm"
          onClick={() => setActiveView('entry')}
          className={activeView === 'entry' ? 'bg-green-600 hover:bg-green-700' : ''}
        >
          Score Entry
        </Button>
        <Button
          variant={activeView === 'leaderboard' ? 'default' : 'ghost'}
          size="sm"
          onClick={() => setActiveView('leaderboard')}
          className={activeView === 'leaderboard' ? 'bg-blue-600 hover:bg-blue-700' : ''}
        >
          Leaderboard
        </Button>
        <Button
          variant={activeView === 'prizes' ? 'default' : 'ghost'}
          size="sm"
          onClick={() => setActiveView('prizes')}
          className={activeView === 'prizes' ? 'bg-yellow-600 hover:bg-yellow-700' : ''}
        >
          <Trophy className="w-4 h-4 mr-1" />
          Prizes
        </Button>
      </div>

      {/* Score Entry View */}
      {activeView === 'entry' && (
        <div className="space-y-4">
          {/* Stats Bar */}
          <div className="flex flex-wrap gap-4 items-center justify-between bg-gray-50 rounded-lg p-3">
            <div className="flex gap-4 text-sm">
              <span className="text-gray-600">
                <span className="font-semibold">{scoreEntryStats.totalPlayers}</span> players
              </span>
              <span className="text-gray-600">
                <span className="font-semibold">{scoreEntryStats.scoresEntered}</span> scores entered
              </span>
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={fetchScores}
              >
                <RefreshCw className="w-4 h-4 mr-1" />
                Refresh
              </Button>
              <Button
                onClick={saveScores}
                disabled={saving || !hasUnsavedChanges || !!outingInfo?.scoresFinalized}
                size="sm"
                className="bg-green-600 hover:bg-green-700"
              >
                {saving ? (
                  <RefreshCw className="w-4 h-4 mr-1 animate-spin" />
                ) : (
                  <Save className="w-4 h-4 mr-1" />
                )}
                Save All
              </Button>
            </div>
          </div>

          {/* Finalized warning */}
          {outingInfo?.scoresFinalized && (
            <div className="bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 flex items-center gap-2">
              <Lock className="w-4 h-4 text-amber-600 flex-shrink-0" />
              <p className="text-xs text-amber-700">Scores are locked. Toggle <strong>Finalize</strong> off above to make changes.</p>
            </div>
          )}

          {/* Sort & Filter */}
          <div className="flex items-center gap-2">
            <Button
              variant={scoreSort === 'alpha' ? 'default' : 'outline'}
              size="sm"
              className={`h-9 px-3 text-xs ${scoreSort === 'alpha' ? 'bg-blue-600 hover:bg-blue-700' : ''}`}
              onClick={() => setScoreSort(scoreSort === 'alpha' ? 'default' : 'alpha')}
            >
              A-Z
            </Button>
            <Button
              variant={scoreFilter === 'missing' ? 'default' : 'outline'}
              size="sm"
              className={`h-9 px-3 text-xs ${scoreFilter === 'missing' ? 'bg-amber-600 hover:bg-amber-700' : ''}`}
              onClick={() => setScoreFilter(scoreFilter === 'missing' ? 'all' : 'missing')}
            >
              Missing ({players.filter(p => p.score?.totalPoints == null && !p.score?.didNotPlay).length})
            </Button>
          </div>

          {/* Score Entry Cards */}
          <div className="space-y-2">
            {players
              .filter(player => {
                if (scoreFilter === 'missing') {
                  return player.score?.totalPoints == null && !player.score?.didNotPlay
                }
                return true
              })
              .sort((a, b) => {
                if (scoreSort === 'alpha') return a.name.localeCompare(b.name)
                return 0 // default order from API
              })
              .map(player => {
              const isExpanded = expandedPlayers.has(player.id)
              const totalPoints = getNumericScoreValue(player, 'totalPoints')
              const didNotPlay = getBooleanScoreValue(player, 'didNotPlay')
              const hasEdits = !!scoreEdits[player.id]

              return (
                <div
                  key={player.id}
                  data-testid={`player-score-card-${player.name.replace(/\s+/g, '-').toLowerCase()}`}
                  data-player={player.name}
                  data-points={totalPoints}
                  data-handicap={player.handicap}
                  data-score-ph={player.score?.playingHandicap ?? ''}
                  data-playing-handicap={(() => {
                    if (!courseSetup || !player.handicap) return null
                    const eCut = player.handicapCut && !player.cutFromThisOuting ? player.handicapCut : 0
                    const cutAdj = player.handicap - eCut
                    return calculatePlayingHandicap(cutAdj, courseSetup.tee.courseRating, courseSetup.tee.slopeRating, courseSetup.tee.par, getHoleCount(courseSetup.tee))
                  })()}
                  className={`border rounded-lg p-3 transition-all ${
                    hasEdits ? 'border-yellow-400 bg-yellow-50' : 'border-gray-200 bg-white'
                  }`}
                >
                  {/* Top section: Name row then score controls */}
                  <div className="space-y-2">
                    {/* Name row - full width */}
                    <div className="flex items-center gap-2">
                      <ProfileAvatar
                        user={{ name: player.name, profileImageUrl: player.profileImageUrl }}
                        size="sm"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-medium text-gray-900">{player.name}</span>
                          {player.isGuest && (
                            <Badge variant="secondary" className="text-[10px] px-1.5 py-0">Guest</Badge>
                          )}
                          {player.score?.enteredByMember && (
                            player.score?.isVerified ? (
                              <Badge
                                variant="default"
                                className="text-[10px] px-1.5 py-0.5 bg-green-600 active:bg-green-800 cursor-pointer"
                                onClick={() => player.score?.id && verifyScore(player.score.id, false)}
                                title="Tap to remove verification"
                              >
                                <CheckCircle className="w-2.5 h-2.5 mr-0.5" />
                                Verified
                              </Badge>
                            ) : player.score?.isSubmitted ? (
                              <Badge
                                variant="outline"
                                className="text-[10px] px-1.5 py-0.5 border-amber-400 text-amber-700 bg-amber-50 active:bg-amber-100 cursor-pointer"
                                onClick={() => player.score?.id && returnToMember(player.score.id)}
                                title="Tap to return to member for re-entry"
                              >
                                <Undo2 className="w-2.5 h-2.5 mr-0.5" />
                                Submitted
                              </Badge>
                            ) : (
                              <Badge variant="outline" className="text-[10px] px-1.5 py-0.5 border-yellow-500 text-yellow-700 bg-yellow-50">
                                <Clock className="w-2.5 h-2.5 mr-0.5" />
                                Member Entry
                              </Badge>
                            )
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Score controls row - handicap info + inputs */}
                    <div className="flex items-center justify-between pl-10">
                      {/* Handicap info */}
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {player.handicap != null && (() => {
                          const effectiveCut = player.handicapCut && !player.cutFromThisOuting ? player.handicapCut : 0
                          const cutAdjustedHandicap = player.handicap - effectiveCut
                          const tee = courseSetup?.tee
                          const playingHandicap = tee?.slopeRating && tee?.courseRating != null && tee?.par != null
                            ? calculatePlayingHandicap(cutAdjustedHandicap, tee.courseRating, tee.slopeRating, tee.par, getHoleCount(tee))
                            : null

                          return (
                            <>
                              <span className="text-xs text-gray-500">
                                {effectiveCut > 0 ? (
                                  <span title={`Official ${player.handicap} with ${effectiveCut} cut = ${cutAdjustedHandicap.toFixed(1)}`}>
                                    H: <span className="text-amber-700 font-medium">{cutAdjustedHandicap.toFixed(1)}</span>
                                    <span className="text-amber-600 ml-0.5">↓{effectiveCut}</span>
                                  </span>
                                ) : (
                                  <span title="Handicap Index">H: {player.handicap}</span>
                                )}
                              </span>
                              {playingHandicap != null && (
                                <span className="text-xs text-green-700" title="Playing handicap (WHS formula)">
                                  Play: <span className="font-medium">{playingHandicap}</span>
                                </span>
                              )}
                            </>
                          )
                        })()}
                        {player.handicap != null && !courseSetup?.tee?.slopeRating && player.score?.playingHandicap != null && (
                          <span className="text-xs text-green-700" title="Playing handicap used on the day">
                            Play: <span className="font-medium">{player.score.playingHandicap}</span>
                          </span>
                        )}
                      </div>

                      {/* Score inputs */}
                      <div className="flex items-center gap-1.5 flex-shrink-0">
                        <label className="flex items-center gap-1 text-xs text-gray-600 cursor-pointer" title="Did Not Start">
                          <input
                            type="checkbox"
                            checked={!!didNotPlay}
                            onChange={(e) => handleScoreChange(player.id, 'didNotPlay', e.target.checked)}
                            className="rounded w-3.5 h-3.5"
                          />
                          <span>DNS</span>
                        </label>

                        <Input
                          type="number"
                          inputMode="numeric"
                          min={0}
                          max={120}
                          value={totalPoints ?? ''}
                          onChange={(e) => handleScoreChange(
                            player.id,
                            'totalPoints',
                            e.target.value ? parseInt(e.target.value) : null
                          )}
                          disabled={!!didNotPlay}
                          className="w-16 h-8 px-2 py-1 text-center"
                          style={{ fontSize: '16px' }}
                          placeholder="Pts"
                        />

                        {courseSetup && !didNotPlay && (
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-8 px-2 text-[10px] text-blue-600 border-blue-200"
                            disabled={!!outingInfo?.scoresFinalized}
                            onClick={() => openAdminCardEntry(player)}
                          >
                            <ClipboardList className="w-3 h-3 mr-0.5" />
                            Card
                          </Button>
                        )}

                      </div>
                    </div>
                  </div>

                  {/* View/Approve/Return buttons for member-entered scores */}
                  {player.score?.enteredByMember && (player.score?.isSubmitted || !player.score?.isVerified) && (
                    <div className="flex items-center gap-2 mt-2 pt-2 border-t border-gray-100">
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-8 px-3 text-xs flex-1 sm:flex-none"
                        onClick={() => viewScorecard(player)}
                        disabled={loadingScorecard}
                      >
                        {loadingScorecard ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <>
                            <Eye className="w-3.5 h-3.5 mr-1.5" />
                            View
                          </>
                        )}
                      </Button>
                      {player.score?.isSubmitted && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-8 px-3 text-xs flex-1 sm:flex-none border-amber-300 text-amber-700 active:bg-amber-100"
                          onClick={() => player.score?.id && returnToMember(player.score.id)}
                        >
                          <Undo2 className="w-3.5 h-3.5 mr-1.5" />
                          Return
                        </Button>
                      )}
                      {!player.score?.isVerified && player.score?.isSubmitted && (
                        <Button
                          size="sm"
                          className="h-8 px-3 text-xs bg-green-600 hover:bg-green-700 active:bg-green-800 text-white flex-1 sm:flex-none"
                          onClick={() => player.score?.id && verifyScore(player.score.id, true)}
                        >
                          <Check className="w-3.5 h-3.5 mr-1.5" />
                          Approve
                        </Button>
                      )}
                    </div>
                  )}

                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Leaderboard View */}
      {activeView === 'leaderboard' && (
        <div className="space-y-4">
          {/* Stats Bar */}
          <div className="flex flex-wrap gap-4 items-center justify-between bg-gray-50 rounded-lg p-3">
            <div className="flex gap-4 text-sm">
              <span className="text-gray-600">
                <span className="font-semibold">{stats.scoresEntered}</span> / {stats.totalPlayers} scores
              </span>
              {stats.didNotPlay > 0 && (
                <span className="text-gray-600">
                  <span className="font-semibold">{stats.didNotPlay}</span> DNS
                </span>
              )}
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={fetchLeaderboard}
              disabled={refreshingLeaderboard}
            >
              <RefreshCw className={`w-4 h-4 mr-1 ${refreshingLeaderboard ? 'animate-spin' : ''}`} />
              {refreshingLeaderboard ? 'Refreshing...' : 'Refresh'}
            </Button>
          </div>

          {/* Countback Warnings */}
          {countbackWarnings.length > 0 && (
            <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3">
              <div className="flex items-center gap-2 text-yellow-800 font-medium mb-2">
                <AlertTriangle className="w-4 h-4" />
                Tiebreaker Data Needed
              </div>
              {countbackWarnings.map((warning, i) => (
                <p key={i} className="text-sm text-yellow-700">
                  {warning.message}: {warning.players.join(', ')}
                </p>
              ))}
            </div>
          )}

          {/* Leaderboard Table */}
          <div className="border rounded-lg overflow-hidden">
            <table className="w-full">
              <thead className="bg-gray-50 border-b">
                <tr>
                  <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">Pos</th>
                  <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">Player</th>
                  <th className="px-3 py-2 text-center text-xs font-medium text-gray-500 uppercase">Pts</th>
                  <th className="px-3 py-2 text-center text-xs font-medium text-gray-500 uppercase hidden sm:table-cell">Countback</th>
                  <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">Prizes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {leaderboard.map((entry, index) => (
                  <tr
                    key={entry.id}
                    className={`${
                      entry.didNotPlay ? 'bg-gray-50 text-gray-400' :
                      index < 3 && !entry.didNotPlay ? 'bg-yellow-50' : ''
                    }`}
                  >
                    <td className="px-3 py-2 text-sm font-medium">
                      {entry.didNotPlay ? '-' : entry.displayPosition}
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex items-center gap-2">
                        <ProfileAvatar
                          user={{ name: entry.playerName || '', profileImageUrl: entry.profileImageUrl }}
                          size="sm"
                        />
                        <span className="text-sm truncate">{entry.playerName}</span>
                        {entry.isGuest && (
                          <Badge variant="secondary" className="text-xs">G</Badge>
                        )}
                      </div>
                    </td>
                    <td className="px-3 py-2 text-center text-sm font-semibold">
                      {entry.didNotPlay ? 'DNS' : entry.totalPoints ?? '-'}
                    </td>
                    <td className="px-3 py-2 text-center text-xs text-gray-500 hidden sm:table-cell">
                      {entry.countback || '-'}
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex flex-wrap gap-1">
                        {entry.prizes.map((prize, i) => (
                          <span key={i} className="text-xs">{prize}</span>
                        ))}
                      </div>
                    </td>
                  </tr>
                ))}
                {leaderboard.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-3 py-8 text-center text-gray-500">
                      No scores entered yet. Go to Score Entry to add scores.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Prizes View */}
      {activeView === 'prizes' && (
        <div className="space-y-4">
          {/* Auto-assign button */}
          <div className="bg-gray-50 rounded-lg p-3 space-y-3 sm:space-y-0 sm:flex sm:justify-between sm:items-center">
            <span className="text-sm text-gray-600 block">
              Assign prizes based on scores
            </span>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={autoAssignPodium}
                className="flex-1 sm:flex-none text-xs sm:text-sm"
              >
                Auto-Assign
              </Button>
              <Button
                onClick={savePrizes}
                disabled={saving}
                size="sm"
                className="bg-yellow-600 hover:bg-yellow-700 flex-1 sm:flex-none text-xs sm:text-sm"
              >
                {saving ? (
                  <RefreshCw className="w-4 h-4 mr-1 animate-spin" />
                ) : (
                  <Save className="w-4 h-4 mr-1" />
                )}
                Save
              </Button>
            </div>
          </div>

          {/* Prize Assignment Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Podium Positions */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-lg flex items-center gap-2">
                  <Medal className="w-5 h-5 text-yellow-600" />
                  Podium Positions
                </CardTitle>
                <CardDescription>1st, 2nd, and 3rd place winners</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* 1st Place */}
                <div>
                  <Label className="flex items-center gap-2 mb-2">
                    <span className="text-lg">🥇</span> 1st Place
                  </Label>
                  <Select
                    value={prizeAssignments.winnerId || 'none'}
                    onValueChange={handleWinnerChange}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select winner..." />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">None</SelectItem>
                      {podiumEligiblePlayers.map(p => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.name} ({p.totalPoints} pts)
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* 2nd Place */}
                <div>
                  <Label className="flex items-center gap-2 mb-2">
                    <span className="text-lg">🥈</span> 2nd Place
                  </Label>
                  <Select
                    value={prizeAssignments.runnerUpId || 'none'}
                    onValueChange={(v) => setPrizeAssignments(prev => ({ ...prev, runnerUpId: v === 'none' ? null : v }))}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select runner-up..." />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">None</SelectItem>
                      {podiumEligiblePlayers.map(p => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.name} ({p.totalPoints} pts)
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* 3rd Place */}
                <div>
                  <Label className="flex items-center gap-2 mb-2">
                    <span className="text-lg">🥉</span> 3rd Place
                  </Label>
                  <Select
                    value={prizeAssignments.thirdId || 'none'}
                    onValueChange={(v) => setPrizeAssignments(prev => ({ ...prev, thirdId: v === 'none' ? null : v }))}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select 3rd place..." />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">None</SelectItem>
                      {podiumEligiblePlayers.map(p => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.name} ({p.totalPoints} pts)
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </CardContent>
            </Card>

            {/* Special Prizes */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-lg flex items-center gap-2">
                  <Star className="w-5 h-5 text-purple-600" />
                  Special Prizes
                </CardTitle>
                <CardDescription>Additional competition prizes</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Best Guest */}
                <div>
                  <Label className="flex items-center gap-2 mb-2">
                    <span className="text-lg">⭐</span> Best Guest
                  </Label>
                  <Select
                    value={prizeAssignments.bestGuestId || 'none'}
                    onValueChange={(v) => setPrizeAssignments(prev => ({ ...prev, bestGuestId: v === 'none' ? null : v }))}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select best guest..." />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">None</SelectItem>
                      {eligiblePlayers.guests.map(p => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.name} ({p.totalPoints} pts)
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Longest Drive */}
                <div>
                  <Label className="flex items-center gap-2 mb-2">
                    <Car className="w-4 h-4 text-blue-600" /> Longest Drive
                  </Label>
                  <Select
                    value={prizeAssignments.longestDriveId || 'none'}
                    onValueChange={(v) => setPrizeAssignments(prev => ({ ...prev, longestDriveId: v === 'none' ? null : v }))}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select winner..." />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">None</SelectItem>
                      {eligiblePlayers.all.map(p => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Nearest Pin */}
                <div>
                  <Label className="flex items-center gap-2 mb-2">
                    <Target className="w-4 h-4 text-red-600" /> Nearest the Pin
                  </Label>
                  <Select
                    value={prizeAssignments.nearestPinId || 'none'}
                    onValueChange={(v) => setPrizeAssignments(prev => ({ ...prev, nearestPinId: v === 'none' ? null : v }))}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select winner..." />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">None</SelectItem>
                      {eligiblePlayers.all.map(p => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Handicap Cut Section - Only show when winner is a member (has playerId) */}
          <div ref={handicapCutRef}>
          {winnerPlayerId && winnerCutInfo !== null && (
            <Card className="border-amber-200 bg-gradient-to-r from-amber-50/50 to-white">
              <CardContent className="pt-4 pb-4">
                {(() => {
                  const winner = eligiblePlayers.all.find(p => p.id === prizeAssignments.winnerId)
                  if (!winner) return null

                  const currentCut = winnerCutInfo.handicapCut || 0
                  const newCut = currentCut + selectedCutStrokes

                  return (
                    <div className="space-y-4">
                      {/* Winner header */}
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Trophy className="w-5 h-5 text-amber-600" />
                          <div>
                            <p className="font-semibold text-gray-900">{winner.name}</p>
                            <p className="text-xs text-gray-500">{winner.totalPoints} pts • Winner</p>
                          </div>
                        </div>
                        <div className="text-right">
                          {currentCut > 0 ? (
                            <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-amber-100 text-amber-800">
                              ↓{currentCut} cut
                            </span>
                          ) : (
                            <span className="text-xs text-gray-500">No cut</span>
                          )}
                        </div>
                      </div>

                      {/* Cut Selection or Applied Message */}
                      {!cutApplied ? (
                        <div className="bg-white rounded-lg border border-amber-200 p-3 space-y-3">
                          <div className="flex items-center justify-between">
                            <span className="text-sm text-gray-600">Apply cut:</span>
                            <div className="flex gap-1.5">
                              {[1, 2, 3].map(strokes => (
                                <button
                                  key={strokes}
                                  onClick={() => setSelectedCutStrokes(strokes)}
                                  className={`w-9 h-9 rounded-lg text-sm font-semibold transition-all ${
                                    selectedCutStrokes === strokes
                                      ? 'bg-amber-600 text-white shadow-sm'
                                      : 'bg-amber-50 text-amber-700 hover:bg-amber-100 border border-amber-200'
                                  }`}
                                >
                                  +{strokes}
                                </button>
                              ))}
                            </div>
                          </div>

                          <div className="flex items-center justify-between pt-2 border-t border-amber-100">
                            <div className="text-sm">
                              <span className="text-gray-500">New cut: </span>
                              <span className="font-semibold text-amber-700">↓{newCut}</span>
                            </div>
                            <Button
                              onClick={() => setShowCutConfirm(true)}
                              disabled={applyingCut}
                              size="sm"
                              className="bg-amber-600 hover:bg-amber-700 h-8"
                            >
                              {applyingCut ? (
                                <RefreshCw className="w-4 h-4 animate-spin" />
                              ) : (
                                'Apply'
                              )}
                            </Button>
                          </div>

                          {winnerCutInfo.handicapCutReason && (
                            <p className="text-xs text-gray-500 pt-1">Previous: {winnerCutInfo.handicapCutReason}</p>
                          )}
                        </div>
                      ) : (
                        <div className="bg-green-50 border border-green-200 rounded-lg p-3 flex items-center gap-2">
                          <Check className="w-4 h-4 text-green-600" />
                          <span className="text-green-800 text-sm font-medium">Cut applied for this outing</span>
                        </div>
                      )}
                    </div>
                  )
                })()}
              </CardContent>
            </Card>
          )}
          </div>

          {/* Guest winner message - show when winner is assigned but has no playerId (guest) */}
          {prizeAssignments.winnerId && !winnerPlayerId && (
            <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 text-sm text-gray-600">
              <div className="flex items-center gap-2">
                <Trophy className="w-4 h-4 text-gray-400" />
                <span>Guest winners are not eligible for handicap cuts.</span>
              </div>
            </div>
          )}
        </div>
      )}

      {/* View Scorecard Dialog */}
      <Dialog open={!!viewingScorecard} onOpenChange={(open) => {
        if (!open) {
          setViewingScorecard(null)
          setEditingScorecard(false)
        }
      }}>
        <DialogContent className="max-w-md max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ClipboardList className="w-5 h-5" />
              {viewingScorecard?.player.name}'s Scorecard
              {viewingScorecard?.player.isGuest && (
                <Badge variant="secondary" className="text-xs">Guest</Badge>
              )}
              {editingScorecard && (
                <Badge className="bg-blue-600 text-xs">Editing</Badge>
              )}
            </DialogTitle>
            <DialogDescription asChild>
              <div className="flex flex-wrap gap-x-3 gap-y-1 text-sm text-muted-foreground">
                {(() => {
                  const player = viewingScorecard?.player
                  const effectiveCut = player?.handicapCut && !player?.cutFromThisOuting ? player.handicapCut : 0
                  const cutAdjustedHandicap = (player?.handicap ?? 0) - effectiveCut
                  return effectiveCut > 0 ? (
                    <span title={`Official ${player?.handicap} with ${effectiveCut} cut`}>
                      H/cap: <span className="text-amber-700 font-medium">{cutAdjustedHandicap.toFixed(1)}</span>
                      <span className="text-amber-600 ml-0.5">↓{effectiveCut}</span>
                    </span>
                  ) : (
                    <span>H/cap: {player?.handicap ?? '-'}</span>
                  )
                })()}
                <span>Playing: {viewingScorecard?.player.score?.playingHandicap ?? '-'}</span>
                <span className="font-medium">Total: {viewingScorecard?.player.score?.totalPoints ?? '-'} pts</span>
              </div>
            </DialogDescription>
          </DialogHeader>

          {viewingScorecard && (
            <div className="space-y-4">
              {/* Front 9 (all holes for a 9-hole course) */}
              <div>
                <h4 className="font-medium text-sm text-gray-700 mb-2">{viewingScorecard.holeScores.length > 9 ? 'Front 9' : 'Holes 1-9'}</h4>
                <div className="border rounded-lg overflow-hidden">
                  <table className="w-full text-sm">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-1.5 py-1 text-left text-xs text-gray-500">Hole</th>
                        <th className="px-1 py-1 text-center text-xs text-gray-500">Par</th>
                        <th className="px-1 py-1 text-center text-xs text-gray-500">SI</th>
                        <th className="px-1 py-1 text-center text-xs text-gray-400" title="Shots received">+</th>
                        <th className="px-1.5 py-1 text-center text-xs text-gray-500">Gross</th>
                        <th className="px-1.5 py-1 text-center text-xs text-gray-500">Pts</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {viewingScorecard.holeScores.slice(0, 9).map(hole => {
                        const editedHole = editedHoleScores.find(h => h.holeNumber === hole.holeNumber)
                        return (
                          <tr key={hole.holeNumber}>
                            <td className="px-1.5 py-1 font-medium text-sm">{hole.holeNumber}</td>
                            <td className="px-1 py-1 text-center text-sm text-gray-600">{hole.par}</td>
                            <td className="px-1 py-1 text-center text-gray-500 text-xs">{hole.strokeIndex}</td>
                            <td className="px-1 py-1 text-center text-xs text-gray-400">
                              {hole.strokesReceived > 0 ? `+${hole.strokesReceived}` : '-'}
                            </td>
                            <td className="px-1.5 py-1 text-center">
                              {editingScorecard ? (
                                <input
                                  type="text"
                                  inputMode="numeric"
                                  pattern="[0-9]*"
                                  maxLength={2}
                                  className="w-11 h-8 text-center rounded border border-gray-300 focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                                  style={{ fontSize: '16px' }}
                                  value={editedHole?.grossScore ?? ''}
                                  onChange={(e) => {
                                    const val = e.target.value === '' ? null : parseInt(e.target.value)
                                    if (val !== null && (val < 0 || val > 15)) return
                                    updateEditedHoleScore(hole.holeNumber, val)
                                  }}
                                  onFocus={(e) => {
                                    setTimeout(() => {
                                      e.target.scrollIntoView({ behavior: 'smooth', block: 'center' })
                                    }, 300)
                                  }}
                                />
                              ) : (
                                <GolfScoreNotation gross={hole.grossScore} par={hole.par} />
                              )}
                            </td>
                            <td className={`px-1.5 py-1 text-center text-sm font-bold ${
                              editingScorecard ? 'text-gray-400' :
                              hole.points === null ? 'text-gray-400' :
                              hole.points >= 3 ? 'text-green-600' :
                              hole.points === 2 ? 'text-blue-600' :
                              hole.points === 1 ? 'text-yellow-600' : 'text-red-600'
                            }`}>
                              {editingScorecard ? '-' : (hole.points ?? '-')}
                            </td>
                          </tr>
                        )
                      })}
                      <tr className="bg-gray-100 font-medium text-sm">
                        <td colSpan={5} className="px-1.5 py-1">Front 9</td>
                        <td className="px-1.5 py-1 text-center">
                          {editingScorecard ? '-' : viewingScorecard.holeScores.slice(0, 9).reduce((sum, h) => sum + (h.points ?? 0), 0)}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Back 9 (18-hole rounds only) */}
              {viewingScorecard.holeScores.length > 9 && (
              <div>
                <h4 className="font-medium text-sm text-gray-700 mb-2">Back 9</h4>
                <div className="border rounded-lg overflow-hidden">
                  <table className="w-full text-sm">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-1.5 py-1 text-left text-xs text-gray-500">Hole</th>
                        <th className="px-1 py-1 text-center text-xs text-gray-500">Par</th>
                        <th className="px-1 py-1 text-center text-xs text-gray-500">SI</th>
                        <th className="px-1 py-1 text-center text-xs text-gray-400" title="Shots received">+</th>
                        <th className="px-1.5 py-1 text-center text-xs text-gray-500">Gross</th>
                        <th className="px-1.5 py-1 text-center text-xs text-gray-500">Pts</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {viewingScorecard.holeScores.slice(9, 18).map(hole => {
                        const editedHole = editedHoleScores.find(h => h.holeNumber === hole.holeNumber)
                        return (
                          <tr key={hole.holeNumber}>
                            <td className="px-1.5 py-1 font-medium text-sm">{hole.holeNumber}</td>
                            <td className="px-1 py-1 text-center text-sm text-gray-600">{hole.par}</td>
                            <td className="px-1 py-1 text-center text-gray-500 text-xs">{hole.strokeIndex}</td>
                            <td className="px-1 py-1 text-center text-xs text-gray-400">
                              {hole.strokesReceived > 0 ? `+${hole.strokesReceived}` : '-'}
                            </td>
                            <td className="px-1.5 py-1 text-center">
                              {editingScorecard ? (
                                <input
                                  type="text"
                                  inputMode="numeric"
                                  pattern="[0-9]*"
                                  maxLength={2}
                                  className="w-11 h-8 text-center rounded border border-gray-300 focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                                  style={{ fontSize: '16px' }}
                                  value={editedHole?.grossScore ?? ''}
                                  onChange={(e) => {
                                    const val = e.target.value === '' ? null : parseInt(e.target.value)
                                    if (val !== null && (val < 0 || val > 15)) return
                                    updateEditedHoleScore(hole.holeNumber, val)
                                  }}
                                  onFocus={(e) => {
                                    setTimeout(() => {
                                      e.target.scrollIntoView({ behavior: 'smooth', block: 'center' })
                                    }, 300)
                                  }}
                                />
                              ) : (
                                <GolfScoreNotation gross={hole.grossScore} par={hole.par} />
                              )}
                            </td>
                            <td className={`px-1.5 py-1 text-center text-sm font-bold ${
                              editingScorecard ? 'text-gray-400' :
                              hole.points === null ? 'text-gray-400' :
                              hole.points >= 3 ? 'text-green-600' :
                              hole.points === 2 ? 'text-blue-600' :
                              hole.points === 1 ? 'text-yellow-600' : 'text-red-600'
                            }`}>
                              {editingScorecard ? '-' : (hole.points ?? '-')}
                            </td>
                          </tr>
                        )
                      })}
                      <tr className="bg-gray-100 font-medium text-sm">
                        <td colSpan={5} className="px-1.5 py-1">Back 9</td>
                        <td className="px-1.5 py-1 text-center">
                          {editingScorecard ? '-' : viewingScorecard.holeScores.slice(9, 18).reduce((sum, h) => sum + (h.points ?? 0), 0)}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
              )}

              {/* Info message when editing */}
              {editingScorecard && (
                <p className="text-xs text-gray-500 text-center">
                  Points will be recalculated when you save
                </p>
              )}

              {/* Actions */}
              <div className="flex justify-end gap-2 pt-2 border-t">
                {editingScorecard ? (
                  <>
                    <Button variant="outline" onClick={cancelEditingScorecard} disabled={savingScorecard}>
                      Cancel
                    </Button>
                    <Button
                      className="bg-blue-600 hover:bg-blue-700"
                      onClick={saveEditedScorecard}
                      disabled={savingScorecard}
                    >
                      {savingScorecard ? (
                        <>
                          <Loader2 className="w-4 h-4 mr-1 animate-spin" />
                          Saving...
                        </>
                      ) : (
                        <>
                          <Save className="w-4 h-4 mr-1" />
                          Save Changes
                        </>
                      )}
                    </Button>
                  </>
                ) : (
                  <>
                    <Button variant="outline" onClick={() => setViewingScorecard(null)}>
                      Close
                    </Button>
                    <Button variant="outline" onClick={startEditingScorecard}>
                      <Settings2 className="w-4 h-4 mr-1" />
                      Edit
                    </Button>
                    {viewingScorecard.player.score?.enteredByMember && viewingScorecard.player.score?.isSubmitted && (
                      <Button
                        variant="outline"
                        className="text-amber-700 border-amber-300 hover:bg-amber-50"
                        onClick={() => {
                          if (viewingScorecard.player.score?.id) {
                            returnToMember(viewingScorecard.player.score.id)
                            setViewingScorecard(null)
                          }
                        }}
                      >
                        <Undo2 className="w-4 h-4 mr-1" />
                        Return
                      </Button>
                    )}
                    {viewingScorecard.player.score?.enteredByMember && !viewingScorecard.player.score?.isVerified && (
                      <Button
                        className="bg-green-600 hover:bg-green-700"
                        onClick={() => {
                          if (viewingScorecard.player.score?.id) {
                            verifyScore(viewingScorecard.player.score.id, true)
                            setViewingScorecard(null)
                          }
                        }}
                      >
                        <Check className="w-4 h-4 mr-1" />
                        Approve
                      </Button>
                    )}
                  </>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Handicap Cut Confirmation Dialog */}
      <AlertDialog open={showCutConfirm} onOpenChange={setShowCutConfirm}>
        <AlertDialogContent className="max-w-sm">
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <Trophy className="w-5 h-5 text-amber-600" />
              Apply Handicap Cut?
            </AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-4 pt-2">
                {(() => {
                  const winner = eligiblePlayers.all.find(p => p.id === prizeAssignments.winnerId)
                  const currentCut = winnerCutInfo?.handicapCut || 0
                  const newCut = currentCut + selectedCutStrokes

                  return winner ? (
                    <>
                      <div className="bg-amber-50 rounded-lg p-3 border border-amber-200">
                        <p className="font-semibold text-gray-900 text-base">{winner.name}</p>
                        <p className="text-sm text-gray-600 mt-1">Winner with {winner.totalPoints} points</p>
                      </div>

                      <div className="grid grid-cols-2 gap-3 text-center">
                        <div className="bg-gray-50 rounded-lg p-3">
                          <p className="text-xs text-gray-500 uppercase tracking-wide">Current</p>
                          <p className="text-xl font-bold text-gray-700 mt-1">
                            {currentCut > 0 ? `↓${currentCut}` : 'None'}
                          </p>
                        </div>
                        <div className="bg-amber-100 rounded-lg p-3">
                          <p className="text-xs text-amber-700 uppercase tracking-wide">New</p>
                          <p className="text-xl font-bold text-amber-700 mt-1">↓{newCut}</p>
                        </div>
                      </div>

                      <p className="text-sm text-gray-600">
                        This will reduce their playing handicap by <span className="font-semibold">{newCut} strokes</span> at future outings.
                      </p>
                    </>
                  ) : null
                })()}
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2 sm:gap-0">
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={applyHandicapCut}
              className="bg-amber-600 hover:bg-amber-700"
            >
              <Trophy className="w-4 h-4 mr-2" />
              Apply Cut
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Handicap Cut Success Dialog */}
      <Dialog open={!!cutSuccess} onOpenChange={(open) => !open && setCutSuccess(null)}>
        <DialogContent className="max-w-sm">
          <div className="text-center py-4">
            <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <Check className="w-8 h-8 text-green-600" />
            </div>
            <DialogTitle className="text-xl mb-2">Cut Applied!</DialogTitle>
            <DialogDescription asChild>
              <div className="space-y-4">
                <div className="bg-gradient-to-r from-amber-50 to-yellow-50 rounded-lg p-4 border border-amber-200">
                  <p className="font-semibold text-gray-900 text-lg">{cutSuccess?.memberName}</p>
                  <div className="flex items-center justify-center gap-3 mt-3">
                    <div className="text-center">
                      <p className="text-xs text-gray-500">Was</p>
                      <p className="text-lg font-medium text-gray-500">
                        {cutSuccess?.previousCut ? `↓${cutSuccess.previousCut}` : 'None'}
                      </p>
                    </div>
                    <div className="text-gray-400">→</div>
                    <div className="text-center">
                      <p className="text-xs text-amber-600">Now</p>
                      <p className="text-2xl font-bold text-amber-700">↓{cutSuccess?.newCut}</p>
                    </div>
                  </div>
                </div>
                <p className="text-sm text-gray-600">
                  Their playing handicap will be reduced by {cutSuccess?.newCut} strokes at all future outings.
                </p>
              </div>
            </DialogDescription>
            <Button
              onClick={() => setCutSuccess(null)}
              className="mt-6 w-full bg-green-600 hover:bg-green-700"
            >
              Done
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Admin Card Entry Modal */}
      <Dialog open={!!adminCardPlayer} onOpenChange={(open) => { if (!open) setAdminCardPlayer(null) }}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto p-0">
          <DialogHeader className="p-4 pb-2">
            <DialogTitle className="flex items-center gap-2 text-base">
              <ClipboardList className="w-5 h-5" />
              {adminCardPlayer?.name}
            </DialogTitle>
            <DialogDescription>
              {(() => {
                if (!adminCardPlayer || !courseSetup) return null
                const eCut = adminCardPlayer.handicapCut && !adminCardPlayer.cutFromThisOuting ? adminCardPlayer.handicapCut : 0
                const cutAdj = (adminCardPlayer.handicap ?? 0) - eCut
                const ph = adminCardPlayer.score?.playingHandicap ?? calculatePlayingHandicap(cutAdj, courseSetup.tee.courseRating, courseSetup.tee.slopeRating, courseSetup.tee.par, getHoleCount(courseSetup.tee))
                return `HI: ${cutAdj.toFixed(1)} · PH: ${ph} · ${courseSetup.tee.name} Tee`
              })()}
            </DialogDescription>
          </DialogHeader>

          {adminCardLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
            </div>
          ) : courseSetup && (courseSetup.tee as any).holes ? (
            <div className="px-4 pb-4">
              {/* Warning if replacing a total-only score */}
              {adminCardPlayer?.score?.totalPoints != null && adminCardScores.every(s => s === null) && (
                <div className="bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 mb-3 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0" />
                  <p className="text-xs text-amber-700">This player has <strong>{adminCardPlayer.score.totalPoints} pts</strong> entered. Saving a full card will replace this with the calculated total.</p>
                </div>
              )}
              {/* Front/Back tabs (single section for 9-hole courses) */}
              {teeHoleCount === 18 && (
              <div className="flex gap-1 mb-3">
                <Button
                  size="sm"
                  variant={adminCardNine === 'front' ? 'default' : 'outline'}
                  className={`flex-1 h-9 text-xs ${adminCardNine === 'front' ? 'bg-green-600 hover:bg-green-700' : ''}`}
                  onClick={() => setAdminCardNine('front')}
                >
                  Front 9 ({getAdminCardTotal(0, 9)} pts)
                </Button>
                <Button
                  size="sm"
                  variant={adminCardNine === 'back' ? 'default' : 'outline'}
                  className={`flex-1 h-9 text-xs ${adminCardNine === 'back' ? 'bg-green-600 hover:bg-green-700' : ''}`}
                  onClick={() => setAdminCardNine('back')}
                >
                  Back 9 ({getAdminCardTotal(9, 18)} pts)
                </Button>
              </div>
              )}

              {/* Hole cards */}
              <div className="space-y-2">
                {((courseSetup.tee as any).holes as Array<{ hole: number; par: number; strokeIndex: number }>)
                  .slice(adminCardNine === 'front' ? 0 : 9, adminCardNine === 'front' ? 9 : 18)
                  .map((hole, idx) => {
                    const holeIndex = adminCardNine === 'front' ? idx : idx + 9
                    const hData = getAdminCardHoleData(holeIndex)
                    if (!hData) return null
                    const quickScores = [hData.par - 1, hData.par, hData.par + 1, hData.par + 2, hData.par + 3, hData.par + 4].filter(s => s >= 1)

                    return (
                      <div key={hole.hole} className={`p-2.5 rounded-lg border ${
                        hData.gross === 0 ? 'bg-slate-50 border-slate-200' :
                        hData.points != null && hData.points >= 3 ? 'bg-green-50 border-green-200' :
                        hData.points != null && hData.points === 0 ? 'bg-red-50 border-red-200' :
                        hData.gross != null ? 'bg-gray-50 border-gray-200' :
                        'border-gray-200'
                      }`}>
                        {/* Hole info row */}
                        <div className="flex items-center justify-between mb-1.5">
                          <div className="flex items-center gap-2">
                            <span className="w-7 h-7 rounded-full bg-gray-800 text-white flex items-center justify-center text-xs font-bold">{hole.hole}</span>
                            <span className="text-xs text-gray-600">Par {hData.par}</span>
                            <span className="text-[10px] text-gray-400">SI {hData.strokeIndex}</span>
                            {hData.strokesReceived > 0 && (
                              <span className="text-[10px] px-1 py-0.5 bg-blue-100 text-blue-700 rounded">+{hData.strokesReceived}</span>
                            )}
                          </div>
                          <div className="flex items-center gap-2">
                            {hData.gross != null && (
                              <GolfScoreNotation gross={hData.gross} par={hData.par} size="sm" />
                            )}
                            <span className={`text-sm font-bold ${
                              hData.points == null ? 'text-gray-300' :
                              hData.points >= 3 ? 'text-green-700' :
                              hData.points === 0 ? 'text-red-600' :
                              'text-gray-700'
                            }`}>
                              {hData.points ?? '-'}
                            </span>
                          </div>
                        </div>
                        {/* Quick score buttons */}
                        <div className="flex gap-1">
                          {quickScores.map(s => (
                            <button
                              key={s}
                              type="button"
                              onClick={() => {
                                const next = [...adminCardScores]
                                next[holeIndex] = s
                                setAdminCardScores(next)
                              }}
                              className={`flex-1 h-9 rounded text-sm font-medium border transition-colors ${
                                adminCardScores[holeIndex] === s
                                  ? 'bg-green-100 border-green-400 text-green-800 ring-2 ring-green-500'
                                  : 'bg-white border-gray-300 text-gray-800 active:bg-gray-100'
                              }`}
                            >
                              {s}
                            </button>
                          ))}
                          <input
                            type="text"
                            inputMode="numeric"
                            pattern="[0-9]*"
                            maxLength={2}
                            value={adminCardScores[holeIndex] != null && !quickScores.includes(adminCardScores[holeIndex]!) && adminCardScores[holeIndex] !== 0
                              ? adminCardScores[holeIndex]!.toString()
                              : ''}
                            placeholder="+"
                            onChange={(e) => {
                              const val = e.target.value.replace(/[^0-9]/g, '')
                              const num = val === '' ? null : Math.min(15, parseInt(val))
                              const next = [...adminCardScores]
                              next[holeIndex] = num
                              setAdminCardScores(next)
                            }}
                            className={`w-9 h-9 rounded text-sm font-medium border text-center transition-colors ${
                              adminCardScores[holeIndex] != null && !quickScores.includes(adminCardScores[holeIndex]!) && adminCardScores[holeIndex] !== 0
                                ? 'bg-blue-100 border-blue-400 text-blue-800 ring-2 ring-blue-500'
                                : 'bg-white border-gray-300 text-gray-500'
                            }`}
                            style={{ fontSize: '16px' }}
                            title="Enter other score"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const next = [...adminCardScores]
                              next[holeIndex] = 0
                              setAdminCardScores(next)
                            }}
                            className={`w-9 h-9 rounded text-xs font-medium border transition-colors ${
                              adminCardScores[holeIndex] === 0
                                ? 'bg-slate-200 border-slate-400 text-slate-600 ring-2 ring-slate-500'
                                : 'bg-white border-gray-300 text-gray-500 active:bg-gray-100'
                            }`}
                            title="Picked up / No score"
                          >
                            ✕
                          </button>
                        </div>
                      </div>
                    )
                  })}
              </div>

              {/* Total bar */}
              <div className="mt-3 bg-green-50 border border-green-200 rounded-lg p-3 flex items-center justify-between">
                <div className="flex gap-4 text-xs text-green-700">
                  {teeHoleCount === 18 ? (
                    <>
                      <span>Front: <strong>{getAdminCardTotal(0, 9)}</strong></span>
                      <span>Back: <strong>{getAdminCardTotal(9, 18)}</strong></span>
                    </>
                  ) : (
                    <span>9 holes</span>
                  )}
                </div>
                <div className="text-lg font-black text-green-800">
                  {getAdminCardTotal(0, teeHoleCount)} pts
                </div>
              </div>

              {/* Save/Cancel */}
              <div className="flex gap-2 mt-3">
                <Button variant="outline" className="flex-1" onClick={() => setAdminCardPlayer(null)} disabled={adminCardSaving}>
                  Cancel
                </Button>
                <Button className="flex-1 bg-green-600 hover:bg-green-700" onClick={saveAdminCard} disabled={adminCardSaving}>
                  {adminCardSaving ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Save className="w-4 h-4 mr-2" />}
                  {adminCardSaving ? 'Saving...' : 'Save Card'}
                </Button>
              </div>
            </div>
          ) : (
            <div className="p-8 text-center text-gray-500">
              <p>Course setup required to enter hole-by-hole scores</p>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Finalize Scores Confirmation Dialog */}
      <AlertDialog open={showFinalizeConfirm} onOpenChange={setShowFinalizeConfirm}>
        <AlertDialogContent className="max-w-sm">
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <Lock className="w-5 h-5 text-green-600" />
              Finalize Scores?
            </AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-3 pt-2">
                <p className="text-sm text-gray-600">
                  This will close out the event and show final results to members.
                </p>
                <div className="bg-blue-50 rounded-lg p-3 border border-blue-200 space-y-1">
                  <p className="text-xs text-blue-800">
                    <strong>{players.filter(p => p.score?.totalPoints != null && !p.score?.isSubmitted).length}</strong> unsubmitted cards will be auto-submitted
                  </p>
                  <p className="text-xs text-blue-800">
                    <strong>{players.filter(p => p.score?.totalPoints != null && !p.score?.isVerified).length}</strong> scores will be auto-verified
                  </p>
                  <p className="text-xs text-blue-800">
                    <strong>{players.filter(p => p.score?.totalPoints == null && !p.score?.didNotPlay).length}</strong> players with no score marked as DNS
                  </p>
                  <p className="text-xs text-blue-800">
                    Pending scorecards removed from all members
                  </p>
                </div>
                <div className="bg-green-50 rounded-lg p-3 border border-green-200">
                  <p className="text-xs text-green-800 font-medium">You can undo this by toggling the switch off again.</p>
                </div>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2 sm:gap-0">
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                setShowFinalizeConfirm(false)
                doFinalizeToggle()
              }}
              className="bg-green-600 hover:bg-green-700"
            >
              <Lock className="w-4 h-4 mr-2" />
              Finalize
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
