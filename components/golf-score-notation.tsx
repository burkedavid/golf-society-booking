/**
 * Standard golf scorecard notation: circles for under par, boxes for over par
 * Used on leaderboard, admin scorecard view, and member score history
 *
 * Convention:
 *   Albatross (-3+): triple circle, gold
 *   Eagle (-2):      double circle, green
 *   Birdie (-1):     single circle, green
 *   Par (0):         plain score, grey
 *   Bogey (+1):      single box, red
 *   Double bogey (+2): double box, red
 *   Triple bogey+ (+3+): triple box, dark red
 *   Ace (hole-in-one): standard notation + "Ace!" tooltip
 *   Blob (picked up): ✕, grey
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
  const isAce = gross === 1
  const dim = size === 'sm' ? 'w-[16px] h-[16px] text-[10px]' : 'w-[22px] h-[22px] text-sm'
  const cell = `inline-flex items-center justify-center ${dim} font-medium`
  const aceTitle = isAce ? 'Ace!' : undefined

  // Albatross (-3 or better): triple circle, gold
  if (diff <= -3) {
    return <span className={`${cell} rounded-full border border-amber-500 text-amber-700 ring-1 ring-amber-500 ring-offset-0`} title={aceTitle}>{gross}</span>
  }
  // Eagle (-2): double circle, green
  if (diff === -2) {
    return <span className={`${cell} rounded-full border border-green-600 text-green-700 ring-1 ring-green-600 ring-offset-0`} title={aceTitle}>{gross}</span>
  }
  // Birdie (-1): single circle, green
  if (diff === -1) {
    return <span className={`${cell} rounded-full border border-green-600 text-green-700`} title={aceTitle}>{gross}</span>
  }
  // Par (0): plain
  if (diff === 0) {
    return <span className={`${size === 'sm' ? 'text-[10px]' : 'text-sm'} font-medium text-gray-700`}>{gross}</span>
  }
  // Bogey (+1): single box, red
  if (diff === 1) {
    return <span className={`${cell} border border-red-500 text-red-700`}>{gross}</span>
  }
  // Double bogey (+2): double box, red
  if (diff === 2) {
    return <span className={`${cell} border border-red-500 text-red-700 ring-1 ring-red-500 ring-offset-0`}>{gross}</span>
  }
  // Triple bogey+ (+3 or worse): triple box, dark red
  return <span className={`${cell} border border-red-800 text-red-900 ring-1 ring-red-800 ring-offset-0 bg-red-50`}>{gross}</span>
}
