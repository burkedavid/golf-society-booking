import { redirect } from 'next/navigation'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { LiveLeaderboardPageClient } from '@/components/live-leaderboard-page-client'

export const dynamic = 'force-dynamic'

interface PageProps {
  params: Promise<{ id: string }>
}

export default async function LeaderboardPage({ params }: PageProps) {
  const session = await getServerSession(authOptions)

  if (!session) {
    redirect('/auth/signin')
  }

  const { id } = await params

  const outing = await prisma.outing.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      showLiveLeaderboard: true,
      scoresStatus: true,
    },
  })

  // Allow access if live leaderboard is on OR if scores exist (past events)
  const hasScores = outing?.scoresStatus && outing.scoresStatus !== 'no_scores'
  if (!outing || (!outing.showLiveLeaderboard && !hasScores)) {
    redirect('/dashboard')
  }

  // Check if current user has a submitted/verified scorecard for this outing
  const userScore = await prisma.score.findFirst({
    where: {
      outingId: id,
      playerId: session.user.id,
      isGuest: false,
    },
    select: {
      isSubmitted: true,
      isVerified: true,
      totalPoints: true,
    },
  })

  const scoreStatus = userScore
    ? userScore.isVerified
      ? 'verified'
      : userScore.isSubmitted
        ? 'submitted'
        : userScore.totalPoints !== null
          ? 'in_progress'
          : 'not_started'
    : 'no_score'

  // Check if member has guests (to link to scoring group hub instead of individual scorecard)
  const booking = await prisma.booking.findFirst({
    where: { outingId: id, userId: session.user.id },
    select: { guests: true },
  })
  // Only players (booked, or already holding a score row entered by an admin)
  // get the score-entry CTA. Spectators following the leaderboard do not.
  const isPlayer = !!booking || !!userScore
  let hasGuests = false
  if (booking?.guests) {
    try {
      const guests = JSON.parse(booking.guests as string || '[]')
      hasGuests = Array.isArray(guests) && guests.length > 0
    } catch {}
  }

  // If live leaderboard is off, this is a past results view
  const isLive = !!outing.showLiveLeaderboard

  return (
    <LiveLeaderboardPageClient
      outingId={outing.id}
      outingName={outing.name}
      currentUserId={session.user.id}
      scoreStatus={scoreStatus}
      isLive={isLive}
      hasGuests={hasGuests}
      isPlayer={isPlayer}
    />
  )
}
