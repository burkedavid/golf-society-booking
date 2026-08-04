import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'

function getOrdinalSuffix(n: number): string {
  const s = ['th', 'st', 'nd', 'rd']
  const v = n % 100
  return s[(v - 20) % 10] || s[v] || s[0]
}

function formatPosition(position: number, isTied: boolean): string {
  const suffix = getOrdinalSuffix(position)
  return isTied ? `T${position}${suffix}` : `${position}${suffix}`
}

// GET - Get leaderboard with calculated positions
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: outingId } = await params
    const session = await getServerSession(authOptions)

    if (!session?.user || session.user.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const outing = await prisma.outing.findUnique({
      where: { id: outingId },
      include: {
        scores: {
          include: {
            player: {
              select: {
                id: true,
                name: true,
                profileImageUrl: true,
              }
            }
          }
        },
        bookings: {
          select: { guests: true }
        }
      }
    })

    if (!outing) {
      return NextResponse.json({ error: 'Outing not found' }, { status: 404 })
    }

    // Calculate total expected players
    let totalPlayers = outing.bookings.length
    outing.bookings.forEach(b => {
      const guests = JSON.parse(b.guests || '[]')
      totalPlayers += guests.length
    })

    // Sort scores for leaderboard
    const scoredPlayers = outing.scores.filter(s => !s.didNotPlay && s.totalPoints != null)
    const dnsPlayers = outing.scores.filter(s => s.didNotPlay)

    // Sort by total points (desc), then countback fields
    const sorted = [...scoredPlayers].sort((a, b) => {
      if ((b.totalPoints ?? 0) !== (a.totalPoints ?? 0)) return (b.totalPoints ?? 0) - (a.totalPoints ?? 0)
      // Prize assignments override countback — admin's decision is final
      const prizeA = a.isWinner ? 1 : a.isRunnerUp ? 2 : a.isThird ? 3 : a.isBestGuest ? 3 : 4
      const prizeB = b.isWinner ? 1 : b.isRunnerUp ? 2 : b.isThird ? 3 : b.isBestGuest ? 3 : 4
      if (prizeA !== prizeB) return prizeA - prizeB
      // Then countback for non-prize players
      if ((b.back9Points ?? 0) !== (a.back9Points ?? 0)) return (b.back9Points ?? 0) - (a.back9Points ?? 0)
      if ((b.back6Points ?? 0) !== (a.back6Points ?? 0)) return (b.back6Points ?? 0) - (a.back6Points ?? 0)
      if ((b.back3Points ?? 0) !== (a.back3Points ?? 0)) return (b.back3Points ?? 0) - (a.back3Points ?? 0)
      return (b.lastHolePoints ?? 0) - (a.lastHolePoints ?? 0)
    })

    // Check if two scores are equal
    const isSameScore = (a: typeof sorted[0], b: typeof sorted[0]) => {
      return a.totalPoints === b.totalPoints &&
             (a.back9Points ?? 0) === (b.back9Points ?? 0) &&
             (a.back6Points ?? 0) === (b.back6Points ?? 0) &&
             (a.back3Points ?? 0) === (b.back3Points ?? 0) &&
             (a.lastHolePoints ?? 0) === (b.lastHolePoints ?? 0)
    }

    // Build leaderboard with positions
    let position = 1
    const leaderboard = sorted.map((score, index) => {
      const prev = sorted[index - 1]
      const isTied = prev ? isSameScore(score, prev) : false

      if (!isTied && index > 0) {
        position = index + 1
      }

      // Build prizes array
      const prizes: string[] = []
      if (score.isWinner) prizes.push('🥇 1st')
      if (score.isRunnerUp) prizes.push('🥈 2nd')
      if (score.isThird) prizes.push('🥉 3rd')
      if (score.isBestGuest) prizes.push('⭐ Best Guest')
      if (score.isLongestDrive) prizes.push('🚗 Longest Drive')
      if (score.isNearestPin) prizes.push('🎯 Nearest Pin')

      // Format countback string (three-slot form for 9-hole rounds, which have no back 9)
      const countback = score.back9Points != null
        ? `${score.back9Points} / ${score.back6Points ?? '-'} / ${score.back3Points ?? '-'} / ${score.lastHolePoints ?? '-'}`
        : score.back6Points != null
          ? `${score.back6Points} / ${score.back3Points ?? '-'} / ${score.lastHolePoints ?? '-'}`
          : null

      return {
        id: score.id,
        position,
        displayPosition: formatPosition(position, isTied),
        isTied,
        playerName: score.isGuest ? score.guestName : score.player?.name,
        playerId: score.playerId,
        profileImageUrl: score.player?.profileImageUrl || null,
        isGuest: score.isGuest,
        totalPoints: score.totalPoints,
        countback,
        prizes,
        didNotPlay: false,
      }
    })

    // Add DNS players at the end
    dnsPlayers.forEach(score => {
      leaderboard.push({
        id: score.id,
        position: 0,
        displayPosition: '-',
        isTied: false,
        playerName: score.isGuest ? score.guestName : score.player?.name,
        playerId: score.playerId,
        profileImageUrl: score.player?.profileImageUrl || null,
        isGuest: score.isGuest,
        totalPoints: null,
        countback: null,
        prizes: [],
        didNotPlay: true,
      })
    })

    // Detect countback warnings (ties in prize positions without countback data)
    const countbackWarnings: Array<{ position: number; players: string[]; message: string }> = []
    const podiumPositions = [1, 2, 3]

    for (const pos of podiumPositions) {
      const playersAtPosition = leaderboard.filter(l => l.position === pos && !l.didNotPlay)
      if (playersAtPosition.length > 1) {
        // Check if any lack countback data
        const missingCountback = playersAtPosition.some(p => !p.countback || p.countback.includes('-'))
        if (missingCountback) {
          countbackWarnings.push({
            position: pos,
            players: playersAtPosition.map(p => p.playerName || 'Unknown'),
            message: `Tie at position ${pos} - countback data needed to resolve`
          })
        }
      }
    }

    return NextResponse.json({
      outing: {
        id: outing.id,
        name: outing.name,
        date: outing.date,
        venue: outing.venue,
        guestsEligibleForPodium: outing.guestsEligibleForPodium,
        scoresStatus: outing.scoresStatus,
        scoresFinalized: outing.scoresFinalized,
        allowMemberScoreEntry: outing.allowMemberScoreEntry,
        memberEntryDeadline: outing.memberEntryDeadline,
        showLiveLeaderboard: outing.showLiveLeaderboard,
      },
      leaderboard,
      countbackWarnings,
      stats: {
        totalPlayers,
        scoresEntered: scoredPlayers.length,
        didNotPlay: dnsPlayers.length,
      }
    })
  } catch (error) {
    console.error('Error fetching leaderboard:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
