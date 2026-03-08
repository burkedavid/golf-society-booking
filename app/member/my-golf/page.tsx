import { redirect } from 'next/navigation'
import { getServerSession } from 'next-auth'
import Link from 'next/link'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { ClientUserMenu } from '@/components/client-user-menu'
import { MyScores } from '@/components/my-scores'
import { PendingScorecards } from '@/components/pending-scorecards'
import { Home, TrendingUp } from 'lucide-react'

export const dynamic = 'force-dynamic'

export default async function MyGolfPage() {
  const session = await getServerSession(authOptions)

  if (!session?.user) {
    redirect('/auth/signin')
  }

  const userId = session.user.id

  // Fetch both datasets in parallel
  const [pendingScorecards, scoresData] = await Promise.all([
    fetchPendingScorecards(userId),
    fetchScores(userId),
  ])

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 via-white to-emerald-50">
      {/* Header */}
      <div className="sticky top-0 z-20 bg-gradient-to-r from-green-800 via-green-700 to-emerald-800 shadow-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-4 sm:py-6">
            <div className="flex items-center space-x-2 sm:space-x-4 min-w-0">
              <Link href="/dashboard" className="flex-shrink-0">
                <Button variant="ghost" size="icon" className="text-white hover:bg-green-700 w-9 h-9">
                  <Home className="w-5 h-5" />
                </Button>
              </Link>
              <div className="min-w-0">
                <h1 className="text-lg sm:text-3xl font-bold text-white flex items-center">
                  <TrendingUp className="w-5 h-5 sm:w-8 sm:h-8 mr-1 sm:mr-3 text-amber-400 flex-shrink-0" />
                  <span className="hidden sm:inline">My Golf</span>
                  <span className="sm:hidden">My Golf</span>
                </h1>
                <p className="text-green-100 text-xs sm:text-base truncate">
                  Your scores, stats, and achievements
                </p>
              </div>
            </div>
            <ClientUserMenu variant="header" />
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
        {/* Pending Scorecards Section */}
        <div id="scorecards">
          <PendingScorecards initialData={pendingScorecards} />
        </div>

        <Card className="shadow-xl border-0 bg-white/90 backdrop-blur-sm">
          <CardHeader className="bg-gradient-to-r from-amber-500 to-yellow-500 text-white rounded-t-lg p-4 sm:p-6">
            <CardTitle className="text-lg sm:text-2xl flex items-center">
              <TrendingUp className="w-5 h-5 sm:w-6 sm:h-6 mr-2 sm:mr-3" />
              Performance History
            </CardTitle>
            <CardDescription className="text-amber-100 text-sm sm:text-base">
              Your results and achievements from society outings
            </CardDescription>
          </CardHeader>
          <CardContent className="p-4 sm:p-8">
            <MyScores initialScores={scoresData.scores} initialStats={scoresData.stats} />
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

// Server-side data fetching - replicated from API routes

async function fetchPendingScorecards(userId: string) {
  const bookings = await prisma.booking.findMany({
    where: {
      userId,
      outing: {
        eventType: 'golf_outing',
        allowMemberScoreEntry: true,
        date: { lte: new Date() },
        courseSetup: { isNot: null },
      },
    },
    include: {
      outing: {
        include: {
          courseSetup: {
            include: {
              tee: { include: { course: true } },
            },
          },
        },
      },
    },
    orderBy: { outing: { date: 'desc' } },
    take: 10,
  })

  const outingIds = bookings.map(b => b.outingId)
  const scores = await prisma.score.findMany({
    where: {
      outingId: { in: outingIds },
      OR: [
        { playerId: userId },
        { bookingId: { in: bookings.map(b => b.id) } },
      ],
    },
  })

  const scoresByOutingId = new Map<string, typeof scores>()
  scores.forEach(score => {
    const existing = scoresByOutingId.get(score.outingId) || []
    existing.push(score)
    scoresByOutingId.set(score.outingId, existing)
  })

  const now = new Date()

  const pendingScorecards = bookings.map(booking => {
    const outing = booking.outing
    const outingScores = scoresByOutingId.get(outing.id) || []

    const memberScore = outingScores.find(s =>
      !s.isGuest && (
        s.playerId === userId ||
        (s.bookingId === booking.id && !s.guestName)
      )
    )

    const guests = JSON.parse(booking.guests as string || '[]') as Array<{ name: string; handicap?: number }>
    const guestScores = guests.map((guest, index) => {
      const guestScore = outingScores.find(s =>
        !s.playerId &&
        s.bookingId === booking.id &&
        s.guestName === guest.name
      )
      return {
        id: guestScore?.id || `guest-${index}`,
        guestName: guest.name,
        totalPoints: guestScore?.totalPoints ?? null,
        isSubmitted: guestScore?.isSubmitted || false,
        isVerified: guestScore?.isVerified || false,
        enteredByMember: guestScore?.enteredByMember || false,
      }
    })

    const deadline = outing.memberEntryDeadline ? new Date(outing.memberEntryDeadline) : null
    const isDeadlinePassed = deadline ? now > deadline : false

    return {
      outingId: outing.id,
      outingTitle: outing.name,
      outingDate: outing.date.toISOString(),
      venue: outing.venue,
      courseName: outing.courseSetup?.tee.course.name || null,
      teeName: outing.courseSetup?.tee.name || null,
      teeColour: (outing.courseSetup?.tee as any).colour || null,
      par: outing.courseSetup?.tee.par || null,
      courseRating: outing.courseSetup?.tee.courseRating || null,
      slopeRating: outing.courseSetup?.tee.slopeRating || null,
      memberEntryDeadline: outing.memberEntryDeadline?.toISOString() || null,
      isDeadlinePassed,
      memberScore: memberScore ? {
        id: memberScore.id,
        totalPoints: memberScore.totalPoints ?? null,
        isSubmitted: memberScore.isSubmitted,
        isVerified: memberScore.isVerified,
        enteredByMember: memberScore.enteredByMember,
      } : null,
      guestScores,
    }
  })

  return pendingScorecards.filter(sc => {
    const memberNeedsAttention = !sc.memberScore?.totalPoints || !sc.memberScore?.isVerified
    const guestsNeedAttention = sc.guestScores.some(g => !g.totalPoints || !g.isVerified)
    return !sc.isDeadlinePassed && (memberNeedsAttention || guestsNeedAttention)
  })
}

async function fetchScores(userId: string) {
  const scores = await prisma.score.findMany({
    where: {
      playerId: userId,
      didNotPlay: false,
      totalPoints: { not: null },
    },
    include: {
      outing: {
        select: {
          id: true,
          name: true,
          date: true,
          venue: true,
        },
      },
    },
    orderBy: { outing: { date: 'desc' } },
  })

  const completedRounds = scores.length
  const totalPoints = scores.reduce((sum, s) => sum + (s.totalPoints || 0), 0)
  const averagePoints = completedRounds > 0 ? totalPoints / completedRounds : 0
  const bestScore = completedRounds > 0 ? Math.max(...scores.map(s => s.totalPoints || 0)) : null
  const worstScore = completedRounds > 0 ? Math.min(...scores.map(s => s.totalPoints || 0)) : null

  const wins = scores.filter(s => s.isWinner).length
  const podiums = scores.filter(s => s.isWinner || s.isRunnerUp || s.isThird).length
  const bestGuestWins = scores.filter(s => s.isBestGuest).length
  const longestDriveWins = scores.filter(s => s.isLongestDrive).length
  const nearestPinWins = scores.filter(s => s.isNearestPin).length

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
      outingDate: score.outing.date.toISOString(),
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

  return {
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
    },
  }
}
