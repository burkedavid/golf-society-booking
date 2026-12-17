'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { Trophy, ChevronRight } from 'lucide-react'
import dynamic from 'next/dynamic'

const LiveLeaderboard = dynamic(() => import('@/components/live-leaderboard').then(mod => mod.LiveLeaderboard))

interface DashboardLeaderboardCardProps {
  outingId: string
  outingName: string
  currentUserId?: string
}

export function DashboardLeaderboardCard({ outingId, outingName, currentUserId }: DashboardLeaderboardCardProps) {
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
      <div className="overflow-hidden rounded-xl border border-club-line bg-white">
        {/* Card header */}
        <div className="flex items-center justify-between gap-2 bg-club-navy px-3 py-2.5">
          <div className="min-w-0">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
              <Trophy aria-hidden className="h-4 w-4 shrink-0 text-club-gold" />Live Leaderboard
            </h2>
            <p className="mt-0.5 break-words text-sm text-club-gold">{outingName}</p>
          </div>
          <Link
            href={`/outings/${outingId}/leaderboard`}
            className="flex min-h-11 shrink-0 items-center gap-0.5 text-sm font-medium text-white hover:underline"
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
