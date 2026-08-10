'use client'

import { Fragment } from 'react'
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
  type CasualFormat,
  type MatchplayState,
  type StablefordStanding,
  type FourballMatchState,
  type FourballTeamStanding,
  isMatchFormat,
  isFourball as isFourballFormat,
  isStrokeplay,
  initialsLabels,
  formatLabel,
  type StrokeplayStanding,
} from '@/lib/casual-scoring'
import { CasualHandicapWorkings } from '@/components/casual-handicap-workings'

interface RoundForResult {
  id: string
  format: CasualFormat
  allowance: number
  courseName: string
  teeName: string
  par: number
  courseRating: number | null
  slopeRating: number | null
  holes: HoleSetup[]
  players: CasualPlayer[]
  resultSummary: string | null
  playedAt: string
}

export function CasualRoundResult({
  round,
  matchState,
  standings,
  strokeplayStandings,
  fourballState,
  teamStandings,
  onReopen,
  onBack,
}: {
  round: RoundForResult
  matchState: MatchplayState | null
  standings: StablefordStanding[] | null
  strokeplayStandings: StrokeplayStanding[] | null
  fourballState: FourballMatchState | null
  teamStandings: FourballTeamStanding[] | null
  onReopen: () => void
  onBack: () => void
}) {
  const isMatchplay = isMatchFormat(round.format)
  const isFourball = isFourballFormat(round.format)
  const holes = round.holes
  const holeCount = holes.length
  // Compact scorecard row labels ("David Burke" → "DB", "Player 2" → "P2")
  const playerCardLabels = initialsLabels(round.players.map(p => p.name))
  const isSolo = round.players.length === 1
  const isMedal = isStrokeplay(round.format)

  const medalStandingsCard = !isMatchplay && !isFourball && strokeplayStandings ? (
    <Card data-testid="strokeplay-standings">
      <CardContent className="p-4 space-y-2">
        {isSolo && !isMedal && (
          <p className="text-xs font-medium text-gray-400 uppercase tracking-wide">Medal equivalent</p>
        )}
        {strokeplayStandings.map(s => (
          <div key={s.position} className="flex items-center gap-3 py-1">
            <span className={`w-7 h-7 rounded-full flex items-center justify-center text-sm font-bold flex-shrink-0 ${
              s.rank === 1 ? 'bg-amber-100 text-amber-800' : 'bg-gray-100 text-gray-600'
            }`}>
              {s.rank}
            </span>
            <span className="flex-1 font-medium text-gray-900 truncate">{s.name}</span>
            {s.cappedCount > 0 && (
              <span className="text-[10px] font-bold text-amber-700 bg-amber-50 border border-amber-200 rounded-full px-1.5 py-0.5 whitespace-nowrap">
                {s.cappedCount} capped
              </span>
            )}
            <span className="text-xs text-gray-400 whitespace-nowrap">gross {s.grossTotal}</span>
            <span className="font-bold text-green-700 whitespace-nowrap">net {s.netTotal}</span>
          </div>
        ))}
      </CardContent>
    </Card>
  ) : null

  const pointsStandingsCard = !isMatchplay && !isFourball && standings ? (
    <Card data-testid="stableford-standings">
      <CardContent className="p-4 space-y-2">
        {isSolo && isMedal && (
          <p className="text-xs font-medium text-gray-400 uppercase tracking-wide">Also playing to Stableford</p>
        )}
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
  ) : null
  const front = holes.slice(0, Math.min(9, holeCount))
  const back = holeCount === 18 ? holes.slice(9) : []

  const grossCell = (player: CasualPlayer, holeIndex: number) => {
    const gross = player.grossScores[holeIndex]
    if (gross === null || gross === undefined) return '·'
    // In medal play a pickup still counts - show the net-double-bogey score it
    // was capped at (ringed by cappedCell below), not a dash
    if (gross === 0) {
      return isMedal || isSolo
        ? strokeplayStandings?.find(s => s.position === player.position)?.holeGross[holeIndex] ?? '–'
        : '–'
    }
    return gross
  }

  /** True when this cell is a pickup shown at its net-double-bogey cap. */
  const cappedCell = (player: CasualPlayer, holeIndex: number): boolean =>
    (isMedal || isSolo) &&
    (strokeplayStandings?.find(s => s.position === player.position)?.holeCapped[holeIndex] ?? false)

  // Shots on a hole: match formats allocate from the PH difference (read from
  // the match state); Stableford formats use the player's own playing handicap
  const strokesAt = (player: CasualPlayer, holeIndex: number): number => {
    if (matchState) {
      return player.position === 1
        ? matchState.holeResults[holeIndex].p1StrokesReceived
        : matchState.holeResults[holeIndex].p2StrokesReceived
    }
    if (fourballState) {
      return fourballState.holeResults[holeIndex].balls
        .find(b => b.position === player.position)?.strokesReceived ?? 0
    }
    return calculateStrokesReceived(player.playingHandicap, holes[holeIndex].strokeIndex, holeCount)
  }

  // Fourball: is this player's ball the one that counted on the hole?
  const ballCounts = (player: CasualPlayer, holeIndex: number): boolean => {
    if (fourballState) {
      const hr = fourballState.holeResults[holeIndex]
      return !!hr.winner && (hr.balls.find(b => b.position === player.position)?.counts ?? false)
    }
    if (teamStandings) {
      const standing = teamStandings.find(t => t.team === player.team)
      return standing?.countingPositions[holeIndex]?.includes(player.position) ?? false
    }
    return false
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
          {(isFourball ? ([1, 2] as const) : ([null] as const)).map(team => {
            const rowPlayers = team === null
              ? round.players
              : round.players.filter(p => p.team === team)
            const teamStanding = team !== null ? teamStandings?.find(t => t.team === team) : null

            return (
              <Fragment key={team ?? 0}>
                {rowPlayers.map(player => (
                  <tr key={player.position} className="border-b border-gray-100">
                    <td className="py-1.5 pr-2 font-medium text-gray-900 whitespace-nowrap" title={player.name}>
                      {team !== null && (
                        <span className={`inline-block w-1.5 h-1.5 rounded-full mr-1 align-middle ${team === 1 ? 'bg-emerald-500' : 'bg-sky-500'}`} />
                      )}
                      {playerCardLabels[round.players.indexOf(player)]}
                    </td>
                    {tableHoles.map((h, i) => {
                      const holeIndex = offset + i
                      // Singles: winner highlight on the player; fourball: on the team row
                      const winner = round.format === 'matchplay' && matchState
                        ? matchState.holeResults[holeIndex].winner
                        : null
                      const isWinner = winner === (player.position === 1 ? 'p1' : 'p2')
                      const counts = isFourball && ballCounts(player, holeIndex)
                      const shots = strokesAt(player, holeIndex)
                      return (
                        <td
                          key={h.hole}
                          className={`relative text-center py-1.5 ${
                            isWinner ? 'bg-purple-50 font-bold text-purple-800' : 'text-gray-700'
                          }`}
                          title={!isMatchplay ? `${pointsFor(player, holeIndex)} pts` : undefined}
                        >
                          <span
                            data-testid={`card-cell-${player.position}-${h.hole}`}
                            data-capped={cappedCell(player, holeIndex) ? 'true' : undefined}
                            className={
                            cappedCell(player, holeIndex)
                              ? 'inline-block min-w-[18px] rounded ring-1 ring-amber-400 bg-amber-50 text-amber-800 font-bold'
                              : counts
                                ? `inline-block min-w-[18px] rounded ring-1 font-bold ${
                                    isMatchplay ? 'ring-purple-400 bg-purple-50 text-purple-800' : 'ring-green-400 bg-green-50 text-green-800'
                                  }`
                                : undefined}>
                            {grossCell(player, holeIndex)}
                          </span>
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
                {team !== null && (
                  <tr className={`border-b-2 ${team === 1 ? 'border-emerald-200 bg-emerald-50/40' : 'border-sky-200 bg-sky-50/40'}`}>
                    <td className="py-1.5 pr-2 text-[11px] font-bold uppercase whitespace-nowrap text-gray-500">
                      Team {team} {fourballState ? 'net' : 'pts'}
                    </td>
                    {tableHoles.map((h, i) => {
                      const holeIndex = offset + i
                      if (fourballState) {
                        const hr = fourballState.holeResults[holeIndex]
                        const net = team === 1 ? hr.team1Net : hr.team2Net
                        const won = hr.winner === `team${team}`
                        return (
                          <td key={h.hole} className={`text-center py-1.5 font-bold ${
                            won ? 'bg-purple-100 text-purple-800' : 'text-gray-600'
                          }`}>
                            {hr.winner === null ? '·' : net ?? '–'}
                          </td>
                        )
                      }
                      const pts = teamStanding?.holePoints[holeIndex]
                      return (
                        <td key={h.hole} className="text-center py-1.5 font-bold text-gray-700">
                          {pts ?? '·'}
                        </td>
                      )
                    })}
                  </tr>
                )}
              </Fragment>
            )
          })}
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
                {round.teeName} · {formatLabel(round.format, round.allowance)}
                {isSolo ? ' · Solo' : ''} ·{' '}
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

        {/* Fourball stableford: team standings + individual points for transparency */}
        {teamStandings && (
          <Card>
            <CardContent className="p-4 space-y-2">
              {teamStandings.map(t => (
                <div key={t.team} className="flex items-center gap-3 py-1" data-testid={`team-standing-${t.team}`}>
                  <span className={`w-7 h-7 rounded-full flex items-center justify-center text-sm font-bold flex-shrink-0 ${
                    t.rank === 1 ? 'bg-amber-100 text-amber-800' : 'bg-gray-100 text-gray-600'
                  }`}>
                    {t.rank}
                  </span>
                  <span className={`w-2 h-2 rounded-full flex-shrink-0 ${t.team === 1 ? 'bg-emerald-500' : 'bg-sky-500'}`} />
                  <span className="flex-1 font-medium text-gray-900 truncate">{t.name}</span>
                  {holeCount === 18 && t.backPoints !== null && (
                    <span className="text-xs text-gray-400 whitespace-nowrap">
                      {t.frontPoints} / {t.backPoints}
                    </span>
                  )}
                  <span className="font-bold text-green-700 whitespace-nowrap">{t.totalPoints} pts</span>
                </div>
              ))}
              {standings && (
                <div className="pt-2 mt-1 border-t border-gray-100 flex flex-wrap gap-x-4 gap-y-1">
                  {standings.map((s, i) => (
                    <span key={s.position} className="text-xs text-gray-500 whitespace-nowrap">
                      {initialsLabels(standings.map(x => x.name))[i]}: <span className="font-semibold text-gray-700">{s.totalPoints}</span> own pts
                    </span>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Individual standings. A solo round renders BOTH, chosen format
            first - the parent is a plain block, so order by render order. */}
        {isMedal
          ? <>{medalStandingsCard}{pointsStandingsCard}</>
          : <>{pointsStandingsCard}{medalStandingsCard}</>}

        {/* Full scorecard */}
        <Card>
          <CardContent className="p-4 space-y-4">
            {scoreTable(front, 0, holeCount === 18 ? 'Front 9' : 'Holes')}
            {back.length > 0 && scoreTable(back, 9, 'Back 9')}
            {round.players.some((p, i) => playerCardLabels[i] !== p.name) && (
              <p className="text-[11px] text-gray-400" data-testid="scorecard-legend">
                {round.players
                  .map((p, i) => ({ label: playerCardLabels[i], name: p.name }))
                  .filter(x => x.label !== x.name)
                  .map(x => `${x.label} = ${x.name}`)
                  .join(' · ')}
              </p>
            )}
            <p className="text-[11px] text-gray-400">
              <span className="inline-flex items-center gap-[2px] mr-1 align-middle">
                <span className="w-1 h-1 rounded-full bg-blue-500" />
              </span>
              = shot received on that hole (two dots = 2 shots) ·{' '}
              {isMedal || isSolo
                ? 'amber ringed score = picked up, capped at net double bogey (par + 2 + shots)'
                : `– = picked up${isMatchplay ? ' (hole conceded)' : ''}`}
              {isFourball
                ? ' · ringed score = the ball that counted for the team'
                : ''}
              {isMatchplay ? ' · highlighted cells show holes won' : ''}
            </p>
          </CardContent>
        </Card>

        {/* Workings recap - completed rounds must still answer "why did Pat get 27 shots?" */}
        <CasualHandicapWorkings round={round} />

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
