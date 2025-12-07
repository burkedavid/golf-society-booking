import { redirect } from 'next/navigation'
import { getServerSession } from 'next-auth'
import Link from 'next/link'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { Button } from '@/components/ui/button'
import { ClientUserMenu } from '@/components/client-user-menu'
import { ArrowLeft, Trophy } from 'lucide-react'
import { MatchplayListClient } from '@/components/matchplay-list-client'

export default async function MatchplayPage() {
  const session = await getServerSession(authOptions)

  if (!session) {
    redirect('/auth/signin')
  }

  // Fetch competitions the member can see (open, active, and completed ones)
  const competitions = await prisma.competition.findMany({
    where: {
      status: { in: ['open', 'draw_made', 'in_progress', 'completed'] }
    },
    include: {
      _count: {
        select: {
          entries: { where: { withdrawn: false } }
        }
      },
      entries: {
        where: {
          userId: session.user.id,
          withdrawn: false
        },
        select: { id: true }
      },
      matches: {
        include: {
          player1: { select: { id: true, name: true, email: true, phone: true, profileImageUrl: true } },
          player2: { select: { id: true, name: true, email: true, phone: true, profileImageUrl: true } },
          winner: { select: { id: true, name: true } }
        },
        orderBy: [
          { roundNumber: 'asc' },
          { matchNumber: 'asc' }
        ]
      }
    },
    orderBy: [
      { status: 'asc' },
      { startDate: 'desc' }
    ]
  })

  // Transform competitions to include winner info
  const competitionsWithWinner = competitions.map(comp => {
    // Find final match (highest round number) to determine total rounds
    const finalMatch = comp.matches.length > 0
      ? comp.matches.reduce((max, m) => m.roundNumber > max.roundNumber ? m : max, comp.matches[0])
      : null
    const winner = finalMatch?.winner || null
    const totalRounds = finalMatch?.roundNumber || 0

    // Filter to user's pending matches for the list display
    // Use player1?.id and player2?.id since we're using include (not raw fields)
    const userPendingMatches = comp.matches.filter(m =>
      (m.player1?.id === session.user.id || m.player2?.id === session.user.id) && !m.winnerId
    )

    return {
      ...comp,
      matches: userPendingMatches,
      winner,
      totalRounds
    }
  })

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 via-white to-emerald-50">
      {/* Header */}
      <div className="bg-gradient-to-r from-emerald-800 via-green-700 to-emerald-800 shadow-xl">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-4 sm:py-6">
            <div className="flex items-center space-x-2 sm:space-x-4 min-w-0">
              <Link href="/dashboard" className="flex-shrink-0">
                <Button variant="ghost" size="icon" className="sm:hidden w-8 h-8 rounded-full text-white hover:bg-green-700">
                  <ArrowLeft className="w-4 h-4" />
                </Button>
                <Button variant="ghost" size="sm" className="hidden sm:flex text-white hover:bg-green-700">
                  <ArrowLeft className="w-4 h-4 mr-2" />
                  Back to Dashboard
                </Button>
              </Link>
              <div className="min-w-0">
                <h1 className="text-lg sm:text-3xl font-bold text-white flex items-center">
                  <Trophy className="w-5 h-5 sm:w-8 sm:h-8 mr-1 sm:mr-3 text-yellow-400 flex-shrink-0" />
                  <span className="truncate">Competitions</span>
                </h1>
                <p className="text-green-100 text-xs sm:text-base truncate">
                  Enter matchplay tournaments
                </p>
              </div>
            </div>
            <ClientUserMenu variant="header" />
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        <MatchplayListClient
          competitions={JSON.parse(JSON.stringify(competitionsWithWinner))}
          userId={session.user.id}
        />
      </div>
    </div>
  )
}
