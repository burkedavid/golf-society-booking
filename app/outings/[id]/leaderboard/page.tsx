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
    },
  })

  if (!outing || !outing.showLiveLeaderboard) {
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

  return (
    <LiveLeaderboardPageClient
      outingId={outing.id}
      outingName={outing.name}
      currentUserId={session.user.id}
      scoreStatus={scoreStatus}
    />
  )
}
