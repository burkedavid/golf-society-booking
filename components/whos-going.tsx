'use client'

import { useState } from 'react'
import { Users, ChevronDown, ChevronRight } from 'lucide-react'

interface WhosGoingProps {
  attendees: string[]
  guestCount?: number
  defaultOpen?: boolean
  title?: string
}

export function WhosGoing({ attendees, guestCount = 0, defaultOpen = false, title = "Who's Going" }: WhosGoingProps) {
  const [isOpen, setIsOpen] = useState(defaultOpen)

  if (attendees.length === 0) return null

  return (
    <button
      type="button"
      onClick={() => setIsOpen(!isOpen)}
      className="w-full bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2 active:bg-emerald-100 transition-colors text-left min-h-[44px]"
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <Users className="w-3.5 h-3.5 text-emerald-600" />
          <span className="text-xs font-semibold text-emerald-800">
            {title}
          </span>
          <span className="text-[10px] bg-emerald-200 text-emerald-800 rounded-full px-1.5 py-0.5 font-bold">
            {attendees.length}{guestCount > 0 ? ` + ${guestCount}` : ''}
          </span>
        </div>
        {isOpen ? <ChevronDown className="w-3.5 h-3.5 text-emerald-400" /> : <ChevronRight className="w-3.5 h-3.5 text-emerald-400" />}
      </div>
      {isOpen && (
        <div className="flex flex-wrap gap-1 mt-2">
          {attendees.map((name, i) => (
            <span key={i} className="text-[11px] bg-white text-emerald-800 border border-emerald-200 rounded-full px-2 py-0.5">
              {name}
            </span>
          ))}
          {guestCount > 0 && (
            <span className="text-[11px] bg-amber-50 text-amber-700 border border-amber-200 rounded-full px-2 py-0.5">
              +{guestCount} guest{guestCount !== 1 ? 's' : ''}
            </span>
          )}
        </div>
      )}
    </button>
  )
}
