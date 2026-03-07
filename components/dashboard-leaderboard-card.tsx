'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { Trophy, ChevronRight } from 'lucide-react'
import { LiveLeaderboard } from '@/components/live-leaderboard'

interface DashboardLeaderboardCardProps {
  outingId: string
  currentUserId?: string
}

export function DashboardLeaderboardCard({ outingId, currentUserId }: DashboardLeaderboardCardProps) {
  const cardRef = useRef<HTMLDivElement>(null)
  const [isVisible, setIsVisible] = useState(true)

  useEffect(() => {
    const el = cardRef.current
    if (!el) return

    const observer = new IntersectionObserver(
      ([entry]) => setIsVisible(entry.isIntersecting),
      { threshold: 0.1 }
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  return (
    <div ref={cardRef} className="mb-4 sm:mb-6">
      <div className="bg-white rounded-xl shadow-lg border border-green-200 overflow-hidden">
        {/* Card header */}
        <div className="flex items-center justify-between px-3 py-2.5 bg-gradient-to-r from-green-600 to-emerald-600">
          <div className="flex items-center gap-2">
            <Trophy className="w-4 h-4 text-yellow-400" />
            <span className="text-sm font-semibold text-white">Live Leaderboard</span>
          </div>
          <Link
            href={`/outings/${outingId}/leaderboard`}
            className="flex items-center gap-0.5 text-xs text-green-100 hover:text-white transition-colors min-h-[44px] px-2"
          >
            View Full
            <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {/* Compact leaderboard - only poll when visible */}
        {isVisible ? (
          <LiveLeaderboard
            outingId={outingId}
            compact={true}
            currentUserId={currentUserId}
          />
        ) : (
          <div className="px-3 py-6 text-center text-sm text-gray-400">
            Paused - scroll to view
          </div>
        )}
      </div>
    </div>
  )
}
