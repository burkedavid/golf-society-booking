/**
 * Standard golf scorecard notation: circles for under par, boxes for over par
 * Used on leaderboard, admin scorecard view, and member score history
 */

interface GolfScoreNotationProps {
  gross: number | null
  par: number
  size?: 'sm' | 'md'  // sm = leaderboard grid, md = table view
}

export function GolfScoreNotation({ gross, par, size = 'md' }: GolfScoreNotationProps) {
  if (gross === null) return <span className="text-gray-400">-</span>
  if (gross === 0) return <span className="text-gray-400">✕</span>

  const diff = gross - par
  const dim = size === 'sm' ? 'w-[18px] h-[18px] text-[10px]' : 'w-[22px] h-[22px] text-sm'
  const cell = `inline-flex items-center justify-center ${dim} font-medium`

  // Ace
  if (gross === 1 && diff <= -1) {
    return <span className={`${cell} rounded-full border-2 border-amber-500 text-amber-700 bg-amber-50`} title="Ace!">{gross}</span>
  }
  // Albatross (-3 or better): triple circle
  if (diff <= -3) {
    return <span className={`${cell} rounded-full border border-amber-500 text-amber-700 ring-1 ring-amber-500 ring-offset-1`}>{gross}</span>
  }
  // Eagle (-2): double circle
  if (diff === -2) {
    return <span className={`${cell} rounded-full border-2 border-amber-500 text-amber-700`}>{gross}</span>
  }
  // Birdie (-1): single circle
  if (diff === -1) {
    return <span className={`${cell} rounded-full border border-red-500 text-gray-900`}>{gross}</span>
  }
  // Par (0): plain
  if (diff === 0) {
    return <span className={`${size === 'sm' ? 'text-[10px]' : 'text-sm'} font-medium text-gray-700`}>{gross}</span>
  }
  // Bogey (+1): single box
  if (diff === 1) {
    return <span className={`${cell} border border-blue-500 text-gray-900`}>{gross}</span>
  }
  // Double bogey (+2): double box
  if (diff === 2) {
    return <span className={`${cell} border-2 border-blue-500 text-gray-900`}>{gross}</span>
  }
  // Triple bogey+ (+3 or worse): triple box
  return <span className={`${cell} border border-blue-700 text-gray-900 ring-1 ring-blue-700 ring-offset-1`}>{gross}</span>
}
