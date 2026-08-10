'use client'

import { useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { type HoleSetup } from '@/lib/stableford'
import {
  type CasualPlayer,
  buildHandicapWorkings,
  initialsLabels,
  isMatchFormat,
  isFourball,
  isStrokeplay,
} from '@/lib/casual-scoring'

/**
 * "How the handicaps were worked out" - the no-arguments panel.
 * Shows every player's full chain: HI → course handicap → × allowance →
 * playing handicap → (match formats) minus the lowest → strokes received.
 * Works for all four formats and uses the exact maths the round was created with.
 */
export function CasualHandicapWorkings({
  round,
}: {
  round: {
    format: string
    allowance: number
    courseRating: number | null
    slopeRating: number | null
    par: number
    holes: HoleSetup[]
    players: CasualPlayer[]
  }
}) {
  const [open, setOpen] = useState(false)
  const rows = buildHandicapWorkings(round)
  const isMatch = isMatchFormat(round.format)
  const fourball = isFourball(round.format)
  const allowancePercent = rows[0]?.allowancePercent ?? 100
  const lowest = rows.find(r => isMatch && r.strokes === 0)
  // Initials keep the 7-column table readable on phones ("David Burke" → "DB")
  const rowLabels = initialsLabels(rows.map(r => r.name))

  return (
    <div className="rounded-lg border border-gray-200 bg-white">
      <button
        type="button"
        className="w-full flex items-center justify-between px-3 h-11 text-sm font-medium text-gray-700"
        onClick={() => setOpen(o => !o)}
        data-testid="toggle-handicap-workings"
      >
        <span>How the handicaps were worked out</span>
        <ChevronDown className={`w-4 h-4 text-gray-400 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="px-3 pb-3 space-y-2" data-testid="handicap-workings">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="text-gray-400 border-b border-gray-200">
                  <th className="text-left py-1 pr-2 font-medium">Player</th>
                  {fourball && <th className="text-center px-1 font-medium">Team</th>}
                  <th className="text-center px-1 font-medium">HI</th>
                  <th className="text-center px-1 font-medium whitespace-nowrap">Course HC</th>
                  <th className="text-center px-1 font-medium whitespace-nowrap">× {allowancePercent}%</th>
                  <th className="text-center px-1 font-medium">PH</th>
                  <th className="text-center px-1 font-medium">Shots</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row, rowIndex) => (
                  <tr key={row.position} className="border-b border-gray-100" data-testid={`workings-row-${row.position}`}>
                    <td className="py-1.5 pr-2 font-medium text-gray-900 whitespace-nowrap" title={row.name}>
                      {rowLabels[rowIndex]}
                    </td>
                    {fourball && (
                      <td className="text-center px-1">
                        <span className={`inline-block w-4 h-4 rounded-full text-[10px] font-bold leading-4 text-white ${
                          row.team === 1 ? 'bg-emerald-500' : 'bg-sky-500'
                        }`}>
                          {row.team}
                        </span>
                      </td>
                    )}
                    <td className="text-center px-1 text-gray-700">{row.handicapIndex}</td>
                    <td className="text-center px-1 text-gray-700">{row.rawCourseHandicap.toFixed(1)}</td>
                    <td className="text-center px-1 text-gray-700">{row.allowedRaw.toFixed(1)}</td>
                    <td className="text-center px-1 font-semibold text-gray-900">{row.allowedHandicap}</td>
                    <td className={`text-center px-1 font-bold ${row.strokes === 0 ? 'text-gray-400' : 'text-blue-700'}`}>
                      {row.strokes === 0 && isMatch ? 'scratch' : row.strokes}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {rows.some((r, i) => rowLabels[i] !== r.name) && (
            <p className="text-[11px] text-gray-400" data-testid="workings-legend">
              {rows
                .map((r, i) => ({ label: rowLabels[i], name: r.name }))
                .filter(x => x.label !== x.name)
                .map(x => `${x.label} = ${x.name}`)
                .join(' · ')}
            </p>
          )}
          <p className="text-[11px] text-gray-500">
            Course HC = handicap index adjusted for this tee (slope ÷ 113, plus CR − par
            {round.holes.length === 9 ? '; half the index on 9-hole courses' : ''}), then × {allowancePercent}%
            {allowancePercent !== 100 ? ' (the WHS allowance for this format)' : ''} and rounded = PH.
            {isMatch && lowest && (
              <> <span className="font-semibold">{lowest.name}</span> (lowest PH) plays off
              scratch — everyone else receives the difference, taken at the hardest holes by stroke index.</>
            )}
            {!isMatch && ' Everyone plays off their own PH - shots fall at the hardest holes by stroke index.'}
            {isStrokeplay(round.format) && (
              <> Net is your gross minus that PH{allowancePercent !== 100
                ? ` (the ${allowancePercent}% figure, not your full course handicap)`
                : ''}, and any hole you pick up on scores net double bogey - par + 2 + your shots on
                that hole.</>
            )}
          </p>
        </div>
      )}
    </div>
  )
}
