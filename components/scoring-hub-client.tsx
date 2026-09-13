'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import {
  ArrowLeft,
  Loader2,
  AlertCircle,
  CheckCircle,
  Clock,
  Trophy,
  Users,
} from 'lucide-react'
import { ScorecardEntryClient, type ScorecardEntryClientHandle } from '@/components/scorecard-entry-client'

interface Player {
  type: 'member' | 'guest'
  scoreId: string | null
  name: string
  guestIndex?: number
  guestName?: string
  isSubmitted: boolean
  totalPoints: number | null
}

interface ScoringGroupData {
  outingName: string
  memberEntryDeadline: string | null
  member: {
    scoreId: string | null
    name: string
    isSubmitted: boolean
    totalPoints: number | null
  }
  guests: {
    scoreId: string | null
    guestIndex: number
    guestName: string
    isSubmitted: boolean
    totalPoints: number | null
  }[]
}

interface ScoringHubClientProps {
  outingId: string
}

export function ScoringHubClient({ outingId }: ScoringHubClientProps) {
  const router = useRouter()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [data, setData] = useState<ScoringGroupData | null>(null)
  const [players, setPlayers] = useState<Player[]>([])
  const [activeIndex, setActiveIndex] = useState(0)
  const [toast, setToast] = useState<string | null>(null)
  // The active scorecard is keyed by player, so changing activeIndex UNMOUNTS
  // it - flush its pending (800ms debounced) auto-save before every swap
  const cardRef = useRef<ScorecardEntryClientHandle>(null)

  const switchPlayer = useCallback(async (index: number) => {
    await cardRef.current?.flushSave()
    setActiveIndex(index)
  }, [])

  const goBack = useCallback(async () => {
    await cardRef.current?.flushSave()
    router.push('/member/my-golf')
  }, [router])

  const fetchGroup = useCallback(async () => {
    try {
      const response = await fetch(`/api/outings/${outingId}/scoring-group`)
      if (!response.ok) {
        const json = await response.json()
        throw new Error(json.error || 'Failed to load scoring group')
      }
      const groupData: ScoringGroupData = await response.json()
      setData(groupData)

      // Build player list
      const playerList: Player[] = [
        {
          type: 'member',
          scoreId: groupData.member.scoreId,
          name: groupData.member.name,
          isSubmitted: groupData.member.isSubmitted,
          totalPoints: groupData.member.totalPoints,
        },
        ...groupData.guests.map(g => ({
          type: 'guest' as const,
          scoreId: g.scoreId,
          name: g.guestName,
          guestIndex: g.guestIndex,
          guestName: g.guestName,
          isSubmitted: g.isSubmitted,
          totalPoints: g.totalPoints,
        })),
      ]
      setPlayers(playerList)
    } catch (err: any) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [outingId])

  useEffect(() => {
    fetchGroup()
  }, [fetchGroup])

  const handleCardSubmitted = useCallback((playerIndex: number, scoreId: string, totalPoints: number) => {
    setPlayers(prev => {
      const updated = [...prev]
      updated[playerIndex] = {
        ...updated[playerIndex],
        scoreId,
        isSubmitted: true,
        totalPoints,
      }
      return updated
    })

    // Find next unsubmitted player
    const nextIndex = players.findIndex((p, i) => i > playerIndex && !p.isSubmitted)
    if (nextIndex !== -1) {
      const nextPlayer = players[nextIndex]
      setToast(`Saved! Moving to ${nextPlayer.name}...`)
      setTimeout(() => {
        setToast(null)
        switchPlayer(nextIndex)
      }, 1500)
    } else {
      // Check if there are any unsubmitted before the current player
      const earlierIndex = players.findIndex((p, i) => i < playerIndex && !p.isSubmitted)
      if (earlierIndex !== -1) {
        const nextPlayer = players[earlierIndex]
        setToast(`Saved! Moving to ${nextPlayer.name}...`)
        setTimeout(() => {
          setToast(null)
          switchPlayer(earlierIndex)
        }, 1500)
      }
      // If all submitted, toast will show but we stay — completion screen renders
    }
  }, [players, switchPlayer])

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gray-50">
        <div className="text-center">
          <Loader2 className="w-8 h-8 animate-spin text-green-600 mx-auto" />
          <p className="text-gray-500 mt-2 text-sm">Loading scoring group...</p>
        </div>
      </div>
    )
  }

  if (error || !data) {
    return (
      <div className="min-h-screen bg-gray-50 p-4">
        <div className="max-w-lg mx-auto">
          <div className="bg-red-50 border border-red-200 rounded-lg p-4 flex items-center gap-2">
            <AlertCircle className="w-5 h-5 text-red-500 flex-shrink-0" />
            <p className="text-red-700 text-sm">{error || 'Failed to load'}</p>
          </div>
          <Button
            variant="outline"
            className="mt-4"
            onClick={() => router.push('/member/my-golf')}
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Dashboard
          </Button>
        </div>
      </div>
    )
  }

  const allSubmitted = players.every(p => p.isSubmitted)
  const activePlayer = players[activeIndex]

  // Completion screen
  if (allSubmitted) {
    return (
      <div className="min-h-screen bg-gray-50">
        <div className="bg-gradient-to-r from-green-700 to-green-600 px-4 py-4">
          <div className="max-w-lg mx-auto flex items-center gap-3">
            <Button
              variant="ghost"
              size="icon"
              className="text-white hover:bg-green-700"
              onClick={() => router.push('/member/my-golf')}
            >
              <ArrowLeft className="w-5 h-5" />
            </Button>
            <div>
              <h1 className="text-lg font-bold text-white">{data.outingName}</h1>
              <p className="text-sm text-green-100">All Scorecards Complete</p>
            </div>
          </div>
        </div>

        <div className="max-w-lg mx-auto p-4 space-y-4">
          <Card className="border-green-200 bg-green-50">
            <CardContent className="py-6 text-center">
              <div className="w-16 h-16 rounded-full bg-green-100 flex items-center justify-center mx-auto mb-4">
                <Trophy className="w-8 h-8 text-green-600" />
              </div>
              <h2 className="text-xl font-bold text-green-800 mb-2">All Cards Submitted!</h2>
              <p className="text-green-600 text-sm">All scorecards have been submitted successfully.</p>
            </CardContent>
          </Card>

          <div className="space-y-2">
            {players.map((player) => (
              <div
                key={`${player.type}-${player.guestIndex ?? 'member'}`}
                className="flex items-center justify-between p-3 rounded-lg bg-white border border-gray-200"
              >
                <div className="flex items-center gap-2">
                  <CheckCircle className="w-5 h-5 text-green-500" />
                  <span className="text-sm font-medium text-gray-900">{player.name}</span>
                  {player.type === 'guest' && (
                    <span className="text-xs text-gray-500">(Guest)</span>
                  )}
                </div>
                <span className="text-sm font-bold text-green-700">
                  {player.totalPoints ?? 0} pts
                </span>
              </div>
            ))}
          </div>

          <Button
            className="w-full bg-green-600 hover:bg-green-700"
            onClick={() => router.push('/member/my-golf')}
          >
            Back to Dashboard
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-gradient-to-r from-green-700 to-green-600 px-4 py-3">
        <div className="max-w-lg mx-auto flex items-center gap-3">
          <Button
            variant="ghost"
            size="icon"
            className="text-white hover:bg-green-700"
            onClick={goBack}
          >
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div className="flex-1 min-w-0">
            <h1 className="text-lg font-bold text-white truncate">{data.outingName}</h1>
            <div className="flex items-center gap-1.5 text-sm text-green-100">
              <Users className="w-3.5 h-3.5" />
              <span>Group Scoring ({players.filter(p => p.isSubmitted).length}/{players.length} done)</span>
            </div>
          </div>
        </div>
      </div>

      {/* Player pill row — sticky so it's always accessible */}
      <div className="sticky top-0 z-20 bg-white shadow-sm">
        <div className="max-w-lg mx-auto px-4 py-2">
          <div className="flex gap-2 overflow-x-auto pb-1 -mb-1 scrollbar-hide">
            {players.map((player, index) => {
              const isActive = index === activeIndex
              return (
                <button
                  key={`pill-${player.type}-${player.guestIndex ?? 'member'}`}
                  onClick={() => switchPlayer(index)}
                  className={`flex items-center gap-1.5 px-3 py-2 rounded-full text-sm font-medium whitespace-nowrap transition-all flex-shrink-0 ${
                    isActive
                      ? 'bg-green-600 text-white shadow-md'
                      : player.isSubmitted
                        ? 'bg-green-50 text-green-700 border border-green-200'
                        : player.totalPoints !== null
                          ? 'bg-amber-50 text-amber-700 border border-amber-200'
                          : 'bg-gray-100 text-gray-600 border border-gray-200'
                  }`}
                >
                  {player.isSubmitted ? (
                    <CheckCircle className="w-4 h-4 flex-shrink-0" />
                  ) : player.totalPoints !== null ? (
                    <Clock className="w-4 h-4 flex-shrink-0" />
                  ) : (
                    <span className="w-2 h-2 rounded-full bg-gray-400 flex-shrink-0" />
                  )}
                  <span className="max-w-[100px] truncate">
                    {player.type === 'member' ? 'You' : player.name.split(' ')[0]}
                  </span>
                  {player.isSubmitted && player.totalPoints !== null && (
                    <span className={`text-xs px-1.5 py-0.5 rounded-full ${
                      isActive ? 'bg-green-500 text-white' : 'bg-green-100 text-green-700'
                    }`}>
                      {player.totalPoints}
                    </span>
                  )}
                </button>
              )
            })}
          </div>
        </div>
      </div>

      {/* Toast notification */}
      {toast && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 bg-green-600 text-white px-4 py-2 rounded-full shadow-lg text-sm font-medium animate-in fade-in slide-in-from-top-2">
          {toast}
        </div>
      )}

      {/* Scorecard area */}
      <div className="max-w-lg mx-auto">
        <ScorecardEntryClient
          ref={cardRef}
          key={`${activePlayer.type}-${activePlayer.guestIndex ?? 'member'}`}
          outingId={outingId}
          scoreId={activePlayer.scoreId ?? undefined}
          guestIndex={activePlayer.type === 'guest' ? activePlayer.guestIndex : undefined}
          guestName={activePlayer.type === 'guest' ? activePlayer.guestName : undefined}
          onBack={() => router.push('/member/my-golf')}
          onCardSubmitted={(scoreId, totalPoints) => {
            handleCardSubmitted(activeIndex, scoreId, totalPoints)
          }}
          hideHeader
        />
      </div>
    </div>
  )
}
