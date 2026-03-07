import { redirect } from 'next/navigation'
import { getServerSession } from 'next-auth'
import Link from 'next/link'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { Button } from '@/components/ui/button'
import { ClientUserMenu } from '@/components/client-user-menu'
import { ArrowLeft, Trophy } from 'lucide-react'
import { MatchplayListClient } from '@/components/matchplay-list-client'

export const dynamic = 'force-dynamic'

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
        where: { withdrawn: false },
        select: {
          id: true,
          userId: true,
          placeholderName: true,
          placeholderHandicap: true
        }
      },
      matches: {
        orderBy: [
          { roundNumber: 'asc' },
          { matchNumber: 'asc' }
        ]
      }
    },
    orderBy: { startDate: 'desc' }
  })

  // Sort by relevance: open/active first, completed last
  const statusOrder: Record<string, number> = {
    open: 0,
    in_progress: 1,
    draw_made: 2,
    completed: 3,
  }
  competitions.sort((a, b) => {
    const aOrder = statusOrder[a.status] ?? 99
    const bOrder = statusOrder[b.status] ?? 99
    if (aOrder !== bOrder) return aOrder - bOrder
    return new Date(b.startDate).getTime() - new Date(a.startDate).getTime()
  })

  // Fetch all users for all competitions in one query
  const allUserIds = new Set<string>()
  competitions.forEach(comp => {
    comp.entries.forEach(entry => {
      if (entry.userId) allUserIds.add(entry.userId)
    })
  })
  const users = await prisma.user.findMany({
    where: { id: { in: Array.from(allUserIds) } },
    select: { id: true, name: true, email: true, phone: true, profileImageUrl: true }
  })
  const userMap = new Map(users.map(u => [u.id, u]))

  // Transform competitions to include winner info
  const competitionsWithWinner = competitions.map(comp => {
    // Build player map for this competition with contact details
    const playerMap = new Map<string, {
      id: string
      name: string
      email: string
      phone: string | null
      profileImageUrl: string | null
    }>()
    for (const entry of comp.entries) {
      if (entry.userId) {
        const user = userMap.get(entry.userId)
        if (user) {
          playerMap.set(entry.userId, {
            id: entry.userId,
            name: user.name,
            email: user.email,
            phone: user.phone,
            profileImageUrl: user.profileImageUrl
          })
        }
      } else if (entry.placeholderName) {
        playerMap.set(entry.id, {
          id: entry.id,
          name: entry.placeholderName,
          email: '',
          phone: null,
          profileImageUrl: null
        })
      }
    }

    const getPlayer = (playerId: string | null) => playerId ? playerMap.get(playerId) || null : null

    // Find final match (highest round number) to determine total rounds
    const finalMatch = comp.matches.length > 0
      ? comp.matches.reduce((max, m) => m.roundNumber > max.roundNumber ? m : max, comp.matches[0])
      : null
    const winner = finalMatch?.winnerId ? getPlayer(finalMatch.winnerId) : null
    const totalRounds = finalMatch?.roundNumber || 0

    // Enrich matches with player info
    const enrichedMatches = comp.matches.map(m => ({
      ...m,
      player1: getPlayer(m.player1Id),
      player2: getPlayer(m.player2Id),
      winner: getPlayer(m.winnerId)
    }))

    // Helper to find a feeder match
    const findFeederMatch = (match: typeof enrichedMatches[0], slot: 'player1' | 'player2') => {
      if (match.roundNumber <= 1) return null
      const feederMatchNum = slot === 'player1'
        ? (2 * match.matchNumber - 1)
        : (2 * match.matchNumber)
      const feederRound = match.roundNumber - 1
      return enrichedMatches.find(fm => fm.roundNumber === feederRound && fm.matchNumber === feederMatchNum) || null
    }

    // Helper to recursively get display names for feeder match players
    const getFeederDisplayNames = (feederMatch: typeof enrichedMatches[0] | null): { name1: string | null, name2: string | null } => {
      if (!feederMatch) return { name1: null, name2: null }

      // Get player 1 name - if TBD, look deeper
      let name1: string | null = null
      if (feederMatch.player1) {
        name1 = feederMatch.player1.name
      } else if (feederMatch.roundNumber > 1) {
        const deeperFeeder = findFeederMatch(feederMatch, 'player1')
        if (deeperFeeder) {
          const deeperNames = getFeederDisplayNames(deeperFeeder)
          if (deeperNames.name1 && deeperNames.name2) {
            name1 = `${deeperNames.name1}/${deeperNames.name2}`
          } else if (deeperNames.name1) {
            name1 = deeperNames.name1
          }
        }
      }

      // Get player 2 name - if TBD (and not a BYE), look deeper
      let name2: string | null = null
      const isBye = feederMatch.status === 'bye' ||
        (!feederMatch.player2Id && feederMatch.player1Id && feederMatch.winnerId === feederMatch.player1Id)

      if (feederMatch.player2) {
        name2 = feederMatch.player2.name
      } else if (isBye) {
        name2 = null // It's a BYE
      } else if (feederMatch.roundNumber > 1) {
        const deeperFeeder = findFeederMatch(feederMatch, 'player2')
        if (deeperFeeder) {
          const deeperNames = getFeederDisplayNames(deeperFeeder)
          if (deeperNames.name1 && deeperNames.name2) {
            name2 = `${deeperNames.name1}/${deeperNames.name2}`
          } else if (deeperNames.name1) {
            name2 = deeperNames.name1
          }
        }
      }

      return { name1, name2 }
    }

    // Filter to user's pending matches for the list display
    const userPendingMatches = enrichedMatches.filter(m =>
      (m.player1Id === session.user.id || m.player2Id === session.user.id) && !m.winnerId
    ).map(m => {
      // If opponent is TBD, find the feeder match that determines the opponent
      let feederMatch: { player1: { id: string; name: string } | null; player2: { id: string; name: string } | null } | null = null

      const opponent = m.player1Id === session.user.id ? m.player2 : m.player1
      const isPlayer1 = m.player1Id === session.user.id

      if (!opponent && m.roundNumber > 1) {
        // For match M in round R:
        // - Player 1 slot is filled by winner of match (2*M - 1) in round R-1
        // - Player 2 slot is filled by winner of match (2*M) in round R-1
        // So if user is player1, opponent comes from match (2*M), else from match (2*M - 1)
        const opponentFeederMatchNum = isPlayer1 ? (2 * m.matchNumber) : (2 * m.matchNumber - 1)
        const feederRound = m.roundNumber - 1

        const feeder = enrichedMatches.find(
          fm => fm.roundNumber === feederRound && fm.matchNumber === opponentFeederMatchNum
        )

        if (feeder) {
          // Get resolved display names (recursively resolving TBDs)
          const displayNames = getFeederDisplayNames(feeder)
          const isBye = feeder.status === 'bye' ||
            (!feeder.player2Id && feeder.player1Id && feeder.winnerId === feeder.player1Id)

          feederMatch = {
            player1: displayNames.name1 ? { id: 'resolved', name: displayNames.name1 } : null,
            player2: displayNames.name2 ? { id: 'resolved', name: displayNames.name2 } : (isBye ? null : { id: 'tbd', name: 'TBD' })
          }
        }
      }

      return {
        ...m,
        feederMatch
      }
    })

    // Check if user is entered
    const isUserEntered = comp.entries.some(e => e.userId === session.user.id)

    return {
      ...comp,
      entries: isUserEntered ? [{ id: 'user-entry' }] : [],
      matches: userPendingMatches,
      winner,
      totalRounds
    }
  })

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 via-white to-emerald-50">
      {/* Header */}
      <div className="sticky top-0 z-20 bg-gradient-to-r from-emerald-800 via-green-700 to-emerald-800 shadow-xl">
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
