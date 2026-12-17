'use client'

import { useState } from 'react'
import { CalendarDays, History } from 'lucide-react'

interface AdminOutingTabsProps {
  upcomingCount: number
  pastCount: number
  upcomingContent: React.ReactNode
  pastContent: React.ReactNode
}

export function AdminOutingTabs({ upcomingCount, pastCount, upcomingContent, pastContent }: AdminOutingTabsProps) {
  const [tab, setTab] = useState<'upcoming' | 'past'>('upcoming')

  return (
    <div>
      <div className="flex gap-1 mb-3">
        <button
          aria-pressed={tab === 'upcoming'}
          onClick={() => setTab('upcoming')}
          className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-lg text-sm font-semibold transition-colors min-h-[44px] ${
            tab === 'upcoming'
              ? 'bg-club-green text-white'
              : 'bg-gray-100 text-gray-600 active:bg-gray-200'
          }`}
        >
          <CalendarDays className="w-4 h-4" />
          Upcoming ({upcomingCount})
        </button>
        <button
          aria-pressed={tab === 'past'}
          onClick={() => setTab('past')}
          className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-lg text-sm font-semibold transition-colors min-h-[44px] ${
            tab === 'past'
              ? 'bg-club-green text-white'
              : 'bg-gray-100 text-gray-600 active:bg-gray-200'
          }`}
        >
          <History className="w-4 h-4" />
          Previous ({pastCount})
        </button>
      </div>
      {tab === 'upcoming' ? upcomingContent : pastContent}
    </div>
  )
}
