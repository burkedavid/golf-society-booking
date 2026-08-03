'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { ChevronRight, Loader2, Trophy, TreePine, UserCheck, Star } from 'lucide-react'

interface PastOutingCardLinkProps {
  id: string
  name: string
  date: Date
  totalPeople: number
  totalRevenue: number
  unpaidCount: number
  eventType: string // 'golf_outing' | 'agm' | 'christmas_dinner'
}

// Get the appropriate icon for the event type
function getEventIcon(eventType: string) {
  switch (eventType) {
    case 'agm':
      return UserCheck
    case 'christmas_dinner':
      return TreePine
    case 'captains_pick':
      return Star
    default:
      return Trophy
  }
}

export function PastOutingCardLink({
  id,
  name,
  date,
  totalPeople,
  totalRevenue,
  unpaidCount,
  eventType
}: PastOutingCardLinkProps) {
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(false)

  const EventIcon = getEventIcon(eventType)

  const handleClick = () => {
    setIsLoading(true)
    router.push(`/admin/bookings/${id}`)
  }

  return (
    <button
      onClick={handleClick}
      disabled={isLoading}
      className={`w-full text-left bg-white border-2 rounded-lg p-2 sm:p-3 hover:shadow-md transition-all cursor-pointer group ${
        isLoading ? 'opacity-70' : ''
      } ${
        unpaidCount > 0
          ? 'border-red-200 bg-red-50/50 hover:border-red-400'
          : 'border-gray-200 hover:border-blue-400'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          {isLoading ? (
            <Loader2 className="w-4 h-4 text-gray-400 flex-shrink-0 animate-spin" />
          ) : (
            <EventIcon className="w-4 h-4 text-gray-500 flex-shrink-0" />
          )}
          <div className="min-w-0">
            <h4 className="font-medium text-gray-800 text-sm truncate">{name}</h4>
            <p className="text-xs text-gray-500">
              {date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0">
          <span className="text-xs text-gray-500 hidden sm:inline">{totalPeople} booked</span>
          <span className="text-xs font-medium text-green-700">£{totalRevenue.toFixed(0)}</span>
          {unpaidCount > 0 && (
            <span className="text-[10px] sm:text-xs font-semibold text-red-700 bg-red-100 px-1.5 sm:px-2 py-0.5 rounded-full">
              {unpaidCount}
            </span>
          )}
          {isLoading ? (
            <span className="text-[10px] text-gray-500">...</span>
          ) : (
            <ChevronRight className="w-4 h-4 text-gray-400 group-hover:text-blue-500 transition-colors flex-shrink-0" />
          )}
        </div>
      </div>
    </button>
  )
}
