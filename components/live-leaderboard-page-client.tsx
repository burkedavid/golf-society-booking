'use client'

import { useState, useCallback } from 'react'
import Link from 'next/link'
import { ArrowLeft, Trophy, CheckCircle, ClipboardList, Users, UserCheck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { LiveLeaderboard } from '@/components/live-leaderboard'
import type { LeaderboardData } from '@/hooks/use-leaderboard-polling'

interface LiveLeaderboardPageClientProps {
  outingId: string
  outingName: string
  currentUserId: string
  scoreStatus: 'no_score' | 'not_started' | 'in_progress' | 'submitted' | 'verified'
  isLive?: boolean
  hasGuests?: boolean
}

export function LiveLeaderboardPageClient({
  outingId,
  outingName,
  currentUserId,
  scoreStatus,
  isLive = true,
  hasGuests = false,
}: LiveLeaderboardPageClientProps) {
  const [showScoreEntry, setShowScoreEntry] = useState(false)
  const [activeTab, setActiveTab] = useState<'members' | 'guests'>('members')
  const [hasGuestScores, setHasGuestScores] = useState(false)

  const handleDataUpdate = useCallback((data: LeaderboardData) => {
    setShowScoreEntry(isLive && !!data.outing.allowMemberScoreEntry)
    setHasGuestScores(data.leaderboard.some(e => e.isGuest))
  }, [isLive])

  // Determine button text and style based on score status
  const getScoreButton = () => {
    if (!showScoreEntry) return null

    switch (scoreStatus) {
      case 'submitted':
      case 'verified':
        return {
          label: 'View My Scorecard',
          icon: <CheckCircle className="w-5 h-5 mr-2" />,
          className: 'w-full h-12 text-base font-semibold bg-gray-600 hover:bg-gray-700 text-white',
        }
      case 'in_progress':
        return {
          label: 'Continue My Scorecard',
          icon: <ClipboardList className="w-5 h-5 mr-2" />,
          className: 'w-full h-12 text-base font-semibold bg-amber-600 hover:bg-amber-700 text-white',
        }
      default:
        return {
          label: 'Enter My Score',
          icon: null,
          className: 'w-full h-12 text-base font-semibold bg-green-600 hover:bg-green-700 text-white',
        }
    }
  }

  const button = getScoreButton()

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 via-white to-emerald-50 flex flex-col">
      {/* Header */}
      <div className="sticky top-0 z-20 bg-gradient-to-r from-green-800 via-green-700 to-emerald-800 shadow-xl">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center py-3 sm:py-4 gap-2">
            <Link href="/dashboard" className="flex-shrink-0">
              <Button variant="ghost" size="icon" className="w-10 h-10 rounded-full text-white hover:bg-green-700">
                <ArrowLeft className="w-5 h-5" />
              </Button>
            </Link>
            <div className="min-w-0 flex-1">
              <h1 className="text-lg sm:text-xl font-bold text-white flex items-center gap-1.5">
                <Trophy className="w-5 h-5 text-yellow-400 flex-shrink-0" />
                <span className="truncate">{outingName}</span>
              </h1>
              <p className="text-green-200 text-xs">{isLive ? 'Live Leaderboard' : 'Results'}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs - only show when guest scores exist */}
      {hasGuestScores && (
        <div className="max-w-4xl mx-auto w-full px-0 sm:px-6 lg:px-8 pt-2">
          <div className="flex bg-gray-100 sm:rounded-t-xl rounded-none p-1 gap-1">
            <button
              onClick={() => setActiveTab('members')}
              className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-sm font-medium transition-all ${
                activeTab === 'members'
                  ? 'bg-white text-green-700 shadow-sm'
                  : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              <UserCheck className="w-4 h-4" />
              Members
            </button>
            <button
              onClick={() => setActiveTab('guests')}
              className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-sm font-medium transition-all ${
                activeTab === 'guests'
                  ? 'bg-white text-purple-700 shadow-sm'
                  : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              <Users className="w-4 h-4" />
              Best Guest
            </button>
          </div>
        </div>
      )}

      {/* Leaderboard */}
      <div className={`flex-1 max-w-4xl mx-auto w-full px-0 sm:px-6 lg:px-8 ${hasGuestScores ? 'pb-2 sm:pb-4' : 'py-2 sm:py-4'}`}>
        <div className={`bg-white sm:shadow-lg overflow-hidden ${hasGuestScores ? 'sm:rounded-b-xl' : 'sm:rounded-xl'}`}>
          <LiveLeaderboard
            outingId={outingId}
            compact={false}
            currentUserId={currentUserId}
            onDataUpdate={handleDataUpdate}
            filter={activeTab === 'guests' ? 'guests' : hasGuestScores ? 'members' : undefined}
          />
        </div>
      </div>

      {/* Fixed bottom bar - contextual score button */}
      {button && (
        <div className="sticky bottom-0 z-10 bg-white border-t border-gray-200 p-3 sm:p-4">
          <div className="max-w-4xl mx-auto">
            <Link href={
              scoreStatus === 'submitted' || scoreStatus === 'verified'
                ? `/member/my-golf`
                : hasGuests
                  ? `/outings/${outingId}/scoring-group`
                  : `/member/scorecard/${outingId}`
            }>
              <Button className={button.className}>
                {button.icon}
                {button.label}
              </Button>
            </Link>
          </div>
        </div>
      )}
    </div>
  )
}
