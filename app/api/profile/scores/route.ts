import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'

// GET - Get current member's score history
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)

    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const userId = session.user.id

    // Fetch all scores for this member
    const scores = await prisma.score.findMany({
      where: {
        playerId: userId,
        didNotPlay: false,
        totalPoints: { not: null }
      },
      include: {
        outing: {
          select: {
            id: true,
            name: true,
            date: true,
            venue: true,
          }
        }
      },
      orderBy: {
        outing: {
          date: 'desc'
        }
      }
    })

    // Calculate statistics
    const completedRounds = scores.length
    const totalPoints = scores.reduce((sum, s) => sum + (s.totalPoints || 0), 0)
    const averagePoints = completedRounds > 0 ? totalPoints / completedRounds : 0
    const bestScore = completedRounds > 0 ? Math.max(...scores.map(s => s.totalPoints || 0)) : null
    const worstScore = completedRounds > 0 ? Math.min(...scores.map(s => s.totalPoints || 0)) : null

    // Count prizes
    const wins = scores.filter(s => s.isWinner).length
    const podiums = scores.filter(s => s.isWinner || s.isRunnerUp || s.isThird).length
    const bestGuestWins = scores.filter(s => s.isBestGuest).length
    const longestDriveWins = scores.filter(s => s.isLongestDrive).length
    const nearestPinWins = scores.filter(s => s.isNearestPin).length

    // Format scores for response
    const formattedScores = scores.map(score => {
      const prizes: string[] = []
      if (score.isWinner) prizes.push('1st')
      if (score.isRunnerUp) prizes.push('2nd')
      if (score.isThird) prizes.push('3rd')
      if (score.isBestGuest) prizes.push('Best Guest')
      if (score.isLongestDrive) prizes.push('Longest Drive')
      if (score.isNearestPin) prizes.push('Nearest Pin')

      return {
        id: score.id,
        outingId: score.outing.id,
        outingName: score.outing.name,
        outingDate: score.outing.date,
        venue: score.outing.venue,
        totalPoints: score.totalPoints,
        position: score.position,
        isTied: score.isTied,
        prizes,
        countback: score.back9Points != null ? {
          back9: score.back9Points,
          back6: score.back6Points,
          back3: score.back3Points,
          lastHole: score.lastHolePoints,
        } : null,
        playingHandicap: score.playingHandicap,
      }
    })

    return NextResponse.json({
      scores: formattedScores,
      stats: {
        completedRounds,
        averagePoints: Math.round(averagePoints * 10) / 10,
        bestScore,
        worstScore,
        wins,
        podiums,
        bestGuestWins,
        longestDriveWins,
        nearestPinWins,
      }
    })
  } catch (error) {
    console.error('Error fetching member scores:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
