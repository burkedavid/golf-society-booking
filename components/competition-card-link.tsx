'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Trophy, Users, Swords, Loader2 } from 'lucide-react'

interface CompetitionCardLinkProps {
  id: string
  name: string
  status: string
  entriesCount: number
  matchesCount: number
  colors: {
    bg: string
    border: string
    icon: string
    accent: string
  }
}

export function CompetitionCardLink({
  id,
  name,
  status,
  entriesCount,
  matchesCount,
  colors
}: CompetitionCardLinkProps) {
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(false)

  const handleClick = () => {
    setIsLoading(true)
    router.push(`/admin/competitions/${id}`)
  }

  return (
    <button
      onClick={handleClick}
      disabled={isLoading}
      className={`w-full text-left p-3 sm:p-4 ${colors.bg} border-2 ${colors.border} rounded-xl hover:shadow-lg transition-all cursor-pointer ${isLoading ? 'opacity-70' : ''}`}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <div className={`p-2 sm:p-2.5 ${colors.icon} rounded-xl flex-shrink-0`}>
            {isLoading ? (
              <Loader2 className="w-5 h-5 sm:w-6 sm:h-6 text-gray-500 animate-spin" />
            ) : (
              <Trophy className="w-5 h-5 sm:w-6 sm:h-6 text-yellow-600" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <h4 className="font-bold text-gray-800 text-sm sm:text-base truncate">{name}</h4>
            <div className="flex items-center gap-3 text-xs sm:text-sm text-gray-600 mt-1">
              <span className="flex items-center whitespace-nowrap">
                <Users className="w-3.5 h-3.5 mr-1 flex-shrink-0 text-gray-500" />
                <span>{entriesCount} {entriesCount === 1 ? 'entry' : 'entries'}</span>
              </span>
              {matchesCount > 0 && (
                <span className="flex items-center whitespace-nowrap">
                  <Swords className="w-3.5 h-3.5 mr-1 flex-shrink-0 text-gray-500" />
                  <span>{matchesCount} {matchesCount === 1 ? 'match' : 'matches'}</span>
                </span>
              )}
            </div>
          </div>
        </div>
        <span className={`text-xs px-2.5 py-1.5 rounded-full font-semibold whitespace-nowrap flex-shrink-0 ${
          status === 'open' ? 'bg-green-100 text-green-700 border border-green-200' :
          status === 'draw_made' ? 'bg-blue-100 text-blue-700 border border-blue-200' :
          'bg-amber-100 text-amber-700 border border-amber-200'
        }`}>
          {isLoading ? 'Loading...' : (
            status === 'open' ? 'Open' :
            status === 'draw_made' ? 'Draw' : 'Active'
          )}
        </span>
      </div>
    </button>
  )
}
