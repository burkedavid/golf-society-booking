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

  return (
    <LiveLeaderboardPageClient
      outingId={outing.id}
      outingName={outing.name}
      currentUserId={session.user.id}
    />
  )
}
