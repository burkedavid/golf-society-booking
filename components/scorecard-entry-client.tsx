'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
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
  Save,
  Loader2,
  Flag,
  AlertCircle,
  CheckCircle,
  Clock,
  Trash2,
  Trophy,
} from 'lucide-react'
import { formatDateUK } from '@/lib/utils'
import {
  calculateStrokesReceived,
  calculateStablefordPoints,
  getPointsDisplay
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
  score: {
    id: string
    playerName: string
    playingHandicap: number
    handicapConfirmedAt: string | null
    totalPoints: number | null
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
}

const DRAFT_KEY_PREFIX = 'scorecard-draft-'

export function ScorecardEntryClient({ outingId, scoreId, guestIndex, guestName }: ScorecardEntryClientProps) {
  const isGuestEntry = guestIndex !== undefined && guestName !== undefined
  const router = useRouter()
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)
  const [data, setData] = useState<ScorecardData | null>(null)

  // Local score state
  const [scores, setScores] = useState<(number | null)[]>(Array(18).fill(null))
  const [version, setVersion] = useState(0)
  const [hasDraft, setHasDraft] = useState(false)
  const [confirmClearDraft, setConfirmClearDraft] = useState(false)
  const [confirmResetCard, setConfirmResetCard] = useState(false)
  const [activeNine, setActiveNine] = useState<'front' | 'back'>('front')
  const [autoSaveStatus, setAutoSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle')

  // Handicap confirmation state
  const [showHandicapConfirm, setShowHandicapConfirm] = useState(false)
  const [handicapConfirmed, setHandicapConfirmed] = useState(false)
  const [showHandicapEdit, setShowHandicapEdit] = useState(false)
  const [newHandicap, setNewHandicap] = useState('')
  const [confirmingHandicap, setConfirmingHandicap] = useState(false)

  // Track which nines have been auto-saved to avoid repeated saves
  const frontNineAutoSaved = useRef(false)
  const backNineAutoSaved = useRef(false)

  // Refs for auto-advance functionality
  const inputRefs = useRef<(HTMLInputElement | null)[]>(Array(18).fill(null))

  const draftKey = `${DRAFT_KEY_PREFIX}${outingId}${isGuestEntry ? `-guest-${guestIndex}` : ''}${scoreId ? `-${scoreId}` : ''}`

  // Load scorecard data
  useEffect(() => {
    const fetchData = async () => {
      try {
        const url = scoreId
          ? `/api/outings/${outingId}/scorecard?scoreId=${scoreId}`
          : `/api/outings/${outingId}/scorecard`

        const response = await fetch(url)
        const json = await response.json()

        if (!response.ok) {
          throw new Error(json.error || 'Failed to load scorecard')
        }

        setData(json)

        // Check if handicap has been confirmed (skip for guest entries)
        const isGuestScore = guestIndex !== undefined && guestName !== undefined
        if (!isGuestScore) {
          if (json.score?.handicapConfirmedAt) {
            setHandicapConfirmed(true)
          } else {
            // Show confirmation modal
            setShowHandicapConfirm(true)
          }
        } else {
          // Guests don't need to confirm handicap
          setHandicapConfirmed(true)
        }

        // Load existing scores or draft
        if (json.score?.holeScores?.length) {
          const loadedScores = json.score.holeScores.map((h: HoleScore) => h.grossScore)
          setScores(loadedScores)
          setVersion(json.score.version)

          // Mark nines as already saved if they have scores
          const frontComplete = loadedScores.slice(0, 9).filter((s: number | null) => s !== null).length === 9
          const backComplete = loadedScores.slice(9, 18).filter((s: number | null) => s !== null).length === 9
          if (frontComplete) frontNineAutoSaved.current = true
          if (backComplete) backNineAutoSaved.current = true
        } else {
          // Check for draft in localStorage
          const draft = localStorage.getItem(draftKey)
          if (draft) {
            try {
              const parsed = JSON.parse(draft)
              setScores(parsed.scores)
              setHasDraft(true)
            } catch {
              localStorage.removeItem(draftKey)
            }
          }
        }
      } catch (err: any) {
        setError(err.message)
      } finally {
        setLoading(false)
      }
    }

    fetchData()
  }, [outingId, scoreId, draftKey])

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

  // Handle handicap confirmation
  const handleConfirmHandicap = async (confirmed: boolean, updatedHandicap?: number) => {
    setConfirmingHandicap(true)
    try {
      const response = await fetch(`/api/outings/${outingId}/scorecard`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          confirmed,
          newHandicap: updatedHandicap,
        }),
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
            isVerified: false,
            entryMethod: 'member',
            version: 0,
            holeScores: [],
          },
        })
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
    if (autoAdvance && holeIndex < 17) {
      // If completing hole 9 (index 8), switch to back 9 tab
      if (holeIndex === 8) {
        setActiveNine('back')
        // Scroll to top so hole 10 is visible
        window.scrollTo({ top: 0, behavior: 'smooth' })
        setTimeout(() => {
          inputRefs.current[9]?.focus()
        }, 100)
      } else {
        setTimeout(() => {
          const nextInput = inputRefs.current[holeIndex + 1]
          if (nextInput) {
            // Scroll the next hole into view so quick score buttons are visible
            nextInput.scrollIntoView({ behavior: 'smooth', block: 'center' })
            nextInput.focus()
          }
        }, 50)
      }
    }
  }, [])

  const calculateHoleData = useCallback((holeIndex: number) => {
    if (!data) return null

    const setup = data.holes[holeIndex]
    // Use score's playing handicap if exists, otherwise use calculated from member's handicap index
    const playingHandicap = data.score?.playingHandicap ?? data.member.playingHandicap
    const grossScore = scores[holeIndex]
    const strokesReceived = calculateStrokesReceived(playingHandicap, setup.strokeIndex)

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
      return sum + (holeData?.points || 0)
    }, 0)
  }, [scores, calculateHoleData])

  const getCompletedHoles = useCallback(() => {
    return scores.filter(s => s !== null).length
  }, [scores])

  const getFrontNinePoints = useCallback(() => {
    return scores.slice(0, 9).reduce((sum: number, s, i) => sum + (calculateHoleData(i)?.points || 0), 0)
  }, [scores, calculateHoleData])

  const getBackNinePoints = useCallback(() => {
    return scores.slice(9, 18).reduce((sum: number, s, i) => sum + (calculateHoleData(i + 9)?.points || 0), 0)
  }, [scores, calculateHoleData])

  const getFrontNineCompleted = useCallback(() => {
    return scores.slice(0, 9).filter(s => s !== null).length
  }, [scores])

  const getBackNineCompleted = useCallback(() => {
    return scores.slice(9, 18).filter(s => s !== null).length
  }, [scores])

  // Auto-save function (doesn't redirect)
  const autoSave = useCallback(async () => {
    if (!data || data.score?.isVerified) return

    setAutoSaveStatus('saving')

    try {
      let url = `/api/outings/${outingId}/scorecard`
      if (scoreId) {
        url += `?scoreId=${scoreId}`
      }

      const holes = scores.map((grossScore, index) => ({
        holeNumber: index + 1,
        grossScore
      }))

      const requestBody: any = {
        holes,
        version,
        isComplete: getCompletedHoles() === 18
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

      if (!response.ok) {
        throw new Error(json.error || 'Failed to auto-save')
      }

      // Clear draft on successful save
      localStorage.removeItem(draftKey)
      setHasDraft(false)

      // Update version for optimistic locking
      if (json.score?.version) {
        setVersion(json.score.version)
      }

      setAutoSaveStatus('saved')

      // Clear saved status after 2 seconds
      setTimeout(() => {
        setAutoSaveStatus('idle')
      }, 2000)

    } catch (err: any) {
      console.error('Auto-save failed:', err)
      setAutoSaveStatus('error')
      setTimeout(() => {
        setAutoSaveStatus('idle')
      }, 3000)
    }
  }, [data, outingId, scoreId, scores, version, getCompletedHoles, isGuestEntry, guestName, guestIndex, draftKey])

  // Watch for completion of each nine and auto-save
  useEffect(() => {
    if (!data || data.score?.isVerified) return

    const frontNineComplete = getFrontNineCompleted() === 9
    const backNineComplete = getBackNineCompleted() === 9

    // Auto-save when front 9 is completed (and hasn't been auto-saved yet)
    if (frontNineComplete && !frontNineAutoSaved.current) {
      frontNineAutoSaved.current = true
      autoSave()
    }

    // Auto-save when back 9 is completed (and hasn't been auto-saved yet)
    if (backNineComplete && !backNineAutoSaved.current) {
      backNineAutoSaved.current = true
      autoSave()
    }
  }, [getFrontNineCompleted, getBackNineCompleted, autoSave, data])

  const saveScorecard = async () => {
    if (!data) return
    setSaving(true)
    setError(null)

    try {
      // Build URL with scoreId if editing existing
      let url = `/api/outings/${outingId}/scorecard`
      if (scoreId) {
        url += `?scoreId=${scoreId}`
      }

      const holes = scores.map((grossScore, index) => ({
        holeNumber: index + 1,
        grossScore
      }))

      // Include guest info if entering a guest score
      const requestBody: any = {
        holes,
        version,
        isComplete: getCompletedHoles() === 18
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

      if (!response.ok) {
        throw new Error(json.error || 'Failed to save scorecard')
      }

      // Clear draft on successful save
      localStorage.removeItem(draftKey)
      setHasDraft(false)
      setSuccess(true)

      // Update version for optimistic locking
      if (json.score?.version) {
        setVersion(json.score.version)
      }

      // Redirect after short delay
      setTimeout(() => {
        router.push('/member/my-golf')
      }, 1500)
    } catch (err: any) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  const clearDraft = () => {
    localStorage.removeItem(draftKey)
    setScores(Array(18).fill(null))
    setHasDraft(false)
    setConfirmClearDraft(false)
  }

  const resetScorecard = () => {
    // Clear all scores and local draft
    localStorage.removeItem(draftKey)
    setScores(Array(18).fill(null))
    setHasDraft(false)
    setConfirmResetCard(false)
    setActiveNine('front')
    // Reset auto-save tracking
    frontNineAutoSaved.current = false
    backNineAutoSaved.current = false
    setAutoSaveStatus('idle')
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
  const isEditable = !isVerified

  return (
    <div className="pb-40 sm:pb-24">
      {/* Header */}
      <div className={`shadow-xl ${isGuestEntry ? 'bg-gradient-to-r from-blue-800 via-blue-700 to-indigo-800' : 'bg-gradient-to-r from-green-800 via-green-700 to-emerald-800'}`}>
        <div className="max-w-lg mx-auto px-4 py-4">
          <div className="flex items-center gap-3">
            <Link href="/member/my-golf">
              <Button variant="ghost" size="icon" className={`text-white ${isGuestEntry ? 'hover:bg-blue-700' : 'hover:bg-green-700'}`}>
                <ArrowLeft className="w-5 h-5" />
              </Button>
            </Link>
            <div className="flex-1">
              <h1 className="text-lg font-bold text-white truncate">{data.outing.title}</h1>
              <div className="flex items-center gap-2">
                <p className={`text-sm ${isGuestEntry ? 'text-blue-100' : 'text-green-100'}`}>
                  {formatDateUK(new Date(data.outing.date))}
                </p>
                {isGuestEntry ? (
                  <Badge className="bg-blue-600 text-white text-xs">Guest: {guestName}</Badge>
                ) : (
                  <Badge className="bg-green-600 text-white text-xs">Your Score</Badge>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Course Info */}
      <div className="max-w-lg mx-auto px-4 py-4">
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
                    <p className="font-bold text-xl text-green-700 flex items-center justify-end gap-1.5">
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
                    <p className="font-semibold text-lg">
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

        {/* Status Messages */}
        {isVerified && (
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 mb-4 flex items-center gap-2">
            <CheckCircle className="w-5 h-5 text-blue-500 flex-shrink-0" />
            <p className="text-blue-700 text-sm">This scorecard has been verified and cannot be modified</p>
          </div>
        )}

        {hasDraft && isEditable && (
          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3 mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Clock className="w-5 h-5 text-yellow-600 flex-shrink-0" />
              <p className="text-yellow-700 text-sm">Unsaved draft restored</p>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setConfirmClearDraft(true)}
              className="text-yellow-700 hover:text-yellow-800"
            >
              <Trash2 className="w-4 h-4 mr-1" />
              Clear
            </Button>
          </div>
        )}

        {error && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-3 mb-4 flex items-center gap-2">
            <AlertCircle className="w-5 h-5 text-red-500 flex-shrink-0" />
            <p className="text-red-700 text-sm">{error}</p>
          </div>
        )}

        {success && (
          <div className="bg-green-50 border border-green-200 rounded-lg p-3 mb-4 flex items-center gap-2">
            <CheckCircle className="w-5 h-5 text-green-500 flex-shrink-0" />
            <p className="text-green-700 text-sm">Scorecard saved successfully!</p>
          </div>
        )}

        {/* Score Summary - Sticky Header */}
        <div className="sticky top-0 z-10 bg-white -mx-4 px-4 py-2 border-b border-gray-100 shadow-sm">
          <Card className="bg-green-50 border-green-200">
            <CardContent className="py-3">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-green-700">Total Points</p>
                  <p className="text-2xl font-bold text-green-800">{getTotalPoints()}</p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-green-700">Completed</p>
                  <p className="text-lg font-semibold text-green-800">{getCompletedHoles()} / 18</p>
                </div>
              </div>
              {/* Auto-save status indicator */}
              {autoSaveStatus !== 'idle' && (
                <div className={`mt-2 flex items-center justify-center gap-2 py-1.5 rounded-md text-xs font-medium ${
                  autoSaveStatus === 'saving' ? 'bg-blue-100 text-blue-700' :
                  autoSaveStatus === 'saved' ? 'bg-green-200 text-green-800' :
                  'bg-red-100 text-red-700'
                }`}>
                  {autoSaveStatus === 'saving' && (
                    <>
                      <Loader2 className="w-3 h-3 animate-spin" />
                      Auto-saving...
                    </>
                  )}
                  {autoSaveStatus === 'saved' && (
                    <>
                      <CheckCircle className="w-3 h-3" />
                      Saved automatically
                    </>
                  )}
                  {autoSaveStatus === 'error' && (
                    <>
                      <AlertCircle className="w-3 h-3" />
                      Auto-save failed
                    </>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
          {/* Subtle reset option - only show when editable and has scores */}
          {isEditable && getCompletedHoles() > 0 && (
            <div className="flex justify-center mt-2">
              <button
                type="button"
                onClick={() => setConfirmResetCard(true)}
                className="text-xs text-gray-400 hover:text-red-500 transition-colors flex items-center gap-1"
              >
                <Trash2 className="w-3 h-3" />
                Start over
              </button>
            </div>
          )}
        </div>

        {/* Front 9 / Back 9 Tabs */}
        <div className="mt-4">
          {/* Tab Buttons */}
          <div className="flex gap-2 mb-3">
            <button
              type="button"
              onClick={() => setActiveNine('front')}
              className={`flex-1 py-2.5 px-4 rounded-lg font-medium text-sm transition-colors ${
                activeNine === 'front'
                  ? 'bg-green-600 text-white shadow-md'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              <div className="flex items-center justify-between">
                <span>Front 9</span>
                <span className="text-xs opacity-80">
                  {getFrontNineCompleted()}/9 • {getFrontNinePoints()} pts
                </span>
              </div>
            </button>
            <button
              type="button"
              onClick={() => setActiveNine('back')}
              className={`flex-1 py-2.5 px-4 rounded-lg font-medium text-sm transition-colors ${
                activeNine === 'back'
                  ? 'bg-green-600 text-white shadow-md'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              <div className="flex items-center justify-between">
                <span>Back 9</span>
                <span className="text-xs opacity-80">
                  {getBackNineCompleted()}/9 • {getBackNinePoints()} pts
                </span>
              </div>
            </button>
          </div>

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
                <span>Front 9 Total</span>
                <span>{getFrontNinePoints()} pts</span>
              </div>
            </div>
          )}

          {/* Back 9 Holes */}
          {activeNine === 'back' && (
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

      {/* Fixed Save Button - positioned above bottom nav (h-16) */}
      {isEditable && (
        <div className="fixed bottom-16 left-0 right-0 bg-white border-t p-4 shadow-lg z-40 sm:bottom-0">
          <div className="max-w-lg mx-auto">
            <Button
              className={`w-full h-12 text-lg ${isGuestEntry ? 'bg-blue-600 hover:bg-blue-700' : 'bg-green-600 hover:bg-green-700'}`}
              onClick={saveScorecard}
              disabled={saving || getCompletedHoles() === 0}
            >
              {saving ? (
                <>
                  <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <Save className="w-5 h-5 mr-2" />
                  Save {isGuestEntry ? `${guestName}'s` : ''} Scorecard ({getTotalPoints()} pts)
                </>
              )}
            </Button>
          </div>
        </div>
      )}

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

      {/* Handicap Confirmation Modal */}
      <Dialog open={showHandicapConfirm} onOpenChange={() => {}}>
        <DialogContent className="sm:max-w-md p-0 overflow-hidden">
          <DialogTitle className="sr-only">
            {showHandicapEdit ? 'Update Your Handicap' : 'Confirm Your Handicap'}
          </DialogTitle>
          {!showHandicapEdit ? (
            <>
              {/* Header with gradient */}
              <div className="bg-gradient-to-br from-green-600 to-green-700 px-6 py-5 text-white">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-full bg-white/20 flex items-center justify-center">
                    <Flag className="h-6 w-6" />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold">Confirm Your Handicap</h2>
                    <p className="text-green-100 text-sm">Before entering your scores</p>
                  </div>
                </div>
              </div>

              {/* Content */}
              <div className="px-6 py-6">
                {/* Handicap display card */}
                <div className="bg-gradient-to-br from-gray-50 to-gray-100 rounded-xl p-5 border border-gray-200 shadow-sm mb-5">
                  {/* Show winner's cut badge if applicable */}
                  {(data?.member.handicapCut ?? 0) > 0 && (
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
                      {(data?.member.handicapCut ?? 0) > 0 ? 'Playing Handicap Index' : 'Handicap Index'}
                    </p>
                    <p className="text-5xl font-bold text-gray-900">
                      {data?.member.handicapIndex?.toFixed(1) ?? '0.0'}
                    </p>
                    {/* Show official handicap if there's a cut */}
                    {(data?.member.handicapCut ?? 0) > 0 && (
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
                      <span className="text-2xl font-bold text-green-700">{data?.member.playingHandicap ?? 0}</span>
                    </div>
                  </div>
                </div>

                <p className="text-center text-gray-600 mb-5 text-sm">
                  Is this handicap correct for today&apos;s round?
                </p>

                {/* Buttons */}
                <div className="space-y-3">
                  <button
                    type="button"
                    onClick={() => handleConfirmHandicap(true)}
                    disabled={confirmingHandicap}
                    className="w-full h-14 rounded-lg bg-green-600 hover:bg-green-700 text-white text-base font-semibold flex items-center justify-center gap-2 disabled:opacity-50"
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
                    No, It&apos;s Changed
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
                    <h2 className="text-xl font-bold">Update Your Handicap</h2>
                    <p className="text-blue-100 text-sm">Enter your current handicap index</p>
                  </div>
                </div>
              </div>

              {/* Edit content */}
              <div className="px-6 py-6">
                <div className="space-y-4">
                  <div>
                    <label className="text-sm font-medium text-gray-700 block mb-2">
                      New Official Handicap Index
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
                    {(data?.member.handicapCut ?? 0) > 0 && (
                      <p className="text-sm text-amber-700 mt-2 text-center">
                        Your winner&apos;s cut (-{data?.member.handicapCut}) will still be applied
                      </p>
                    )}
                  </div>
                  <p className="text-sm text-gray-500 bg-gray-50 border border-gray-200 rounded-lg p-3">
                    Enter your handicap index from your golf union (e.g., England Golf, GUI, Scottish Golf). This will also update your profile.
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
}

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
  const pointsDisplay = getPointsDisplay(points)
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

  // On focus: clear field for fresh input (select() doesn't work reliably on mobile)
  const handleFocus = () => {
    previousValueRef.current = grossScore
    setEditValue('')
    setIsEditing(true)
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

  // Handle typing in edit mode
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value.replace(/[^0-9]/g, '') // Only digits
    if (value.length > 2) return // Max 2 digits
    setEditValue(value)
  }

  // Golf standard card background colors based on score
  const getCardStyle = () => {
    if (isBlob) return 'bg-slate-100 border-slate-300'
    if (grossScore === null) return 'bg-gray-50 border-gray-200'
    if (points === null) return 'bg-white border-gray-200'
    if (points >= 4) return 'bg-amber-50 border-amber-200' // Eagle+
    if (points === 3) return 'bg-red-50 border-red-200' // Birdie
    if (points === 2) return 'bg-white border-gray-200' // Par
    if (points === 1) return 'bg-sky-50 border-sky-200' // Bogey
    return 'bg-slate-100 border-slate-300' // Double bogey+
  }

  return (
    <div className={`p-3 rounded-lg border ${getCardStyle()}`}>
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
              ref={inputRef}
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
          isBlob ? 'bg-slate-200 text-slate-600' : pointsDisplay.colorClass
        }`}>
          {points !== null ? points : '-'}
        </div>
      </div>

      {/* Quick Score Buttons - neutral colors, result card shows the Stableford color */}
      {!disabled && grossScore === null && (
        <div className="mt-2">
          <div className="flex gap-1.5 justify-center">
            {quickScores.map(score => (
              <button
                key={score}
                type="button"
                onClick={() => handleQuickScore(score)}
                className="w-10 h-9 rounded-md text-sm font-medium border transition-colors bg-white border-gray-300 text-gray-800 hover:bg-gray-100 active:bg-gray-200"
              >
                {score}
              </button>
            ))}
            {/* Blob button - picked up / no score */}
            <button
              type="button"
              onClick={handleBlob}
              className="w-10 h-9 rounded-md text-sm font-medium border transition-colors bg-slate-100 border-slate-300 text-slate-500 hover:bg-slate-200 active:bg-slate-300"
              title="Blob - picked up"
            >
              ✕
            </button>
          </div>
          <p className="text-[10px] text-gray-400 text-center mt-1">or tap score above to type</p>
        </div>
      )}
    </div>
  )
}
