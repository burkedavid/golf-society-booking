'use client'

import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { ArrowLeft, Trophy, RotateCcw, Swords, Target } from 'lucide-react'
import {
  type HoleSetup,
  calculateStrokesReceived,
  calculateStablefordPoints,
} from '@/lib/stableford'
import {
  type CasualPlayer,
  type MatchplayState,
  type StablefordStanding,
} from '@/lib/casual-scoring'

interface RoundForResult {
  id: string
  format: 'stableford' | 'matchplay'
  allowance: number
  courseName: string
  teeName: string
  par: number
  holes: HoleSetup[]
  players: CasualPlayer[]
  resultSummary: string | null
  playedAt: string
}

export function CasualRoundResult({
  round,
  matchState,
  standings,
  onReopen,
  onBack,
}: {
  round: RoundForResult
  matchState: MatchplayState | null
  standings: StablefordStanding[] | null
  onReopen: () => void
  onBack: () => void
}) {
  const isMatchplay = round.format === 'matchplay'
  const holes = round.holes
  const holeCount = holes.length
  const front = holes.slice(0, Math.min(9, holeCount))
  const back = holeCount === 18 ? holes.slice(9) : []

  const grossCell = (player: CasualPlayer, holeIndex: number) => {
    const gross = player.grossScores[holeIndex]
    if (gross === null || gross === undefined) return '·'
    if (gross === 0) return '–'
    return gross
  }

  // Shots on a hole: matchplay strokes come from the PH difference (read from
  // the match state); Stableford uses the player's full playing handicap
  const strokesAt = (player: CasualPlayer, holeIndex: number): number => {
    if (matchState) {
      return player.position === 1
        ? matchState.holeResults[holeIndex].p1StrokesReceived
        : matchState.holeResults[holeIndex].p2StrokesReceived
    }
    return calculateStrokesReceived(player.playingHandicap, holes[holeIndex].strokeIndex, holeCount)
  }

  const pointsFor = (player: CasualPlayer, holeIndex: number) => {
    const hole = holes[holeIndex]
    const sr = calculateStrokesReceived(player.playingHandicap, hole.strokeIndex, holeCount)
    return calculateStablefordPoints(player.grossScores[holeIndex] ?? null, hole.par, sr)
  }

  const scoreTable = (tableHoles: HoleSetup[], offset: number, label: string) => (
    <div className="overflow-x-auto">
      <p className="text-xs font-semibold text-gray-500 uppercase mb-1">{label}</p>
      <table className="w-full text-xs border-collapse">
        <thead>
          <tr className="text-gray-500">
            <th className="text-left py-1 pr-2 font-medium">Hole</th>
            {tableHoles.map(h => (
              <th key={h.hole} className="w-7 text-center font-medium">{h.hole}</th>
            ))}
          </tr>
          <tr className="text-gray-400 border-b border-gray-200">
            <th className="text-left py-1 pr-2 font-normal">Par</th>
            {tableHoles.map(h => (
              <th key={h.hole} className="text-center font-normal">{h.par}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {round.players.map(player => (
            <tr key={player.position} className="border-b border-gray-100">
              <td className="py-1.5 pr-2 font-medium text-gray-900 whitespace-nowrap max-w-[90px] truncate">
                {player.name.split(' ')[0]}
              </td>
              {tableHoles.map((h, i) => {
                const holeIndex = offset + i
                const winner = isMatchplay && matchState ? matchState.holeResults[holeIndex].winner : null
                const isWinner =
                  winner === (player.position === 1 ? 'p1' : 'p2')
                const shots = strokesAt(player, holeIndex)
                return (
                  <td
                    key={h.hole}
                    className={`relative text-center py-1.5 ${
                      isWinner ? 'bg-purple-50 font-bold text-purple-800' : 'text-gray-700'
                    }`}
                    title={!isMatchplay ? `${pointsFor(player, holeIndex)} pts` : undefined}
                  >
                    {grossCell(player, holeIndex)}
                    {shots !== 0 && (
                      <span className="absolute top-0.5 left-1/2 -translate-x-1/2 flex gap-[2px]">
                        {Array.from({ length: Math.abs(shots) }).map((_, dotIndex) => (
                          <span
                            key={dotIndex}
                            className={`w-1 h-1 rounded-full ${shots > 0 ? 'bg-blue-500' : 'bg-red-500'}`}
                          />
                        ))}
                      </span>
                    )}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 via-white to-emerald-50 pb-28 sm:pb-12">

      {/* Header */}
      <div className={`bg-gradient-to-r shadow-xl ${isMatchplay ? 'from-purple-800 via-purple-700 to-indigo-800' : 'from-green-800 via-green-700 to-emerald-800'}`}>
        <div className="max-w-3xl mx-auto px-4">
          <div className="flex items-center gap-2 py-3">
            <Button
              variant="ghost"
              size="icon"
              className={`text-white w-9 h-9 ${isMatchplay ? 'hover:bg-purple-700' : 'hover:bg-green-700'}`}
              onClick={onBack}
            >
              <ArrowLeft className="w-5 h-5" />
            </Button>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-bold text-white truncate">{round.courseName}</h1>
              <p className="text-xs text-white/80 truncate">
                {round.teeName} · {isMatchplay ? 'Matchplay' : `Stableford ${round.allowance}%`} ·{' '}
                {new Date(round.playedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-3xl mx-auto px-4 py-5 space-y-4">

        {/* Result card */}
        <Card className={`border-2 ${isMatchplay ? 'border-purple-200 bg-purple-50/50' : 'border-green-200 bg-green-50/50'}`}>
          <CardContent className="py-6 text-center">
            <div className={`w-14 h-14 mx-auto rounded-full flex items-center justify-center mb-3 ${isMatchplay ? 'bg-purple-100' : 'bg-green-100'}`}>
              {round.resultSummary?.includes('halved') || round.resultSummary?.startsWith('Tied')
                ? (isMatchplay ? <Swords className="w-7 h-7 text-purple-600" /> : <Target className="w-7 h-7 text-green-600" />)
                : <Trophy className={`w-7 h-7 ${isMatchplay ? 'text-purple-600' : 'text-green-600'}`} />}
            </div>
            <p className="text-xl font-bold text-gray-900" data-testid="result-summary">{round.resultSummary}</p>
          </CardContent>
        </Card>

        {/* Stableford standings */}
        {!isMatchplay && standings && (
          <Card>
            <CardContent className="p-4 space-y-2">
              {standings.map(s => (
                <div key={s.position} className="flex items-center gap-3 py-1">
                  <span className={`w-7 h-7 rounded-full flex items-center justify-center text-sm font-bold flex-shrink-0 ${
                    s.rank === 1 ? 'bg-amber-100 text-amber-800' : 'bg-gray-100 text-gray-600'
                  }`}>
                    {s.rank}
                  </span>
                  <span className="flex-1 font-medium text-gray-900 truncate">{s.name}</span>
                  {holeCount === 18 && s.backPoints !== null && (
                    <span className="text-xs text-gray-400 whitespace-nowrap">
                      {s.frontPoints} / {s.backPoints}
                    </span>
                  )}
                  <span className="font-bold text-green-700 whitespace-nowrap">{s.totalPoints} pts</span>
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        {/* Full scorecard */}
        <Card>
          <CardContent className="p-4 space-y-4">
            {scoreTable(front, 0, holeCount === 18 ? 'Front 9' : 'Holes')}
            {back.length > 0 && scoreTable(back, 9, 'Back 9')}
            <p className="text-[11px] text-gray-400">
              <span className="inline-flex items-center gap-[2px] mr-1 align-middle">
                <span className="w-1 h-1 rounded-full bg-blue-500" />
              </span>
              = shot received on that hole (two dots = 2 shots) · – = picked up{isMatchplay ? ' (hole conceded) · highlighted cells show holes won' : ''}
            </p>
          </CardContent>
        </Card>

        <div className="flex gap-2">
          <Button variant="outline" className="flex-1 h-11" onClick={onReopen} data-testid="reopen-round">
            <RotateCcw className="w-4 h-4 mr-2" />
            Reopen & Edit
          </Button>
          <Button
            className={`flex-1 h-11 ${isMatchplay ? 'bg-purple-600 hover:bg-purple-700' : 'bg-green-600 hover:bg-green-700'}`}
            onClick={onBack}
          >
            Done
          </Button>
        </div>
      </div>
    </div>
  )
}
