import { redirect, notFound } from 'next/navigation'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { AdminCompetitionDetailClient } from '@/components/admin-competition-detail-client'

export const dynamic = 'force-dynamic'

interface PageProps {
  params: Promise<{ id: string }>
}

export default async function AdminCompetitionDetailPage({ params }: PageProps) {
  const session = await getServerSession(authOptions)

  if (!session || session.user.role !== 'admin') {
    redirect('/auth/signin')
  }

  const { id } = await params

  const competition = await prisma.competition.findUnique({
    where: { id },
    include: {
      entries: {
        where: { withdrawn: false },
        select: {
          id: true,
          userId: true,
          placeholderName: true,
          placeholderHandicap: true,
          enteredAt: true,
          enteredByAdmin: true,
          user: {
            select: {
              id: true,
              name: true,
              email: true,
              memberNumber: true,
              handicap: true,
              phone: true,
              profileImageUrl: true
            }
          }
        },
        orderBy: { enteredAt: 'asc' }
      },
      matches: {
        orderBy: [
          { roundNumber: 'asc' },
          { matchNumber: 'asc' }
        ]
      },
      creator: {
        select: { name: true }
      }
    }
  })

  if (!competition) {
    notFound()
  }

  // Self-heal: if final match is completed but competition status isn't, fix it
  if (competition.status !== 'completed' && competition.matches.length > 0) {
    const maxRound = Math.max(...competition.matches.map(m => m.roundNumber))
    const finalMatch = competition.matches.find(m => m.roundNumber === maxRound)
    if (finalMatch?.winnerId) {
      await prisma.competition.update({
        where: { id },
        data: { status: 'completed' }
      })
      competition.status = 'completed'
    }
  }

  // Build maps for looking up player info by ID
  const playerMap = new Map<string, {
    id: string
    name: string
    memberNumber: string | null
    handicap: number | null
    profileImageUrl: string | null
    isPlaceholder: boolean
  }>()

  for (const entry of competition.entries) {
    if (entry.userId && entry.user) {
      // Registered user - map by userId
      playerMap.set(entry.userId, {
        id: entry.userId,
        name: entry.user.name,
        memberNumber: entry.user.memberNumber,
        handicap: entry.user.handicap,
        profileImageUrl: entry.user.profileImageUrl,
        isPlaceholder: false
      })
    } else if (entry.placeholderName) {
      // Placeholder - map by entry.id
      playerMap.set(entry.id, {
        id: entry.id,
        name: entry.placeholderName,
        memberNumber: null,
        handicap: entry.placeholderHandicap,
        profileImageUrl: null,
        isPlaceholder: true
      })
    }
  }

  // Helper to get player info
  const getPlayer = (playerId: string | null) => {
    if (!playerId) return null
    return playerMap.get(playerId) || null
  }

  // Enrich matches with player info
  const enrichedMatches = competition.matches.map(match => ({
    ...match,
    player1: getPlayer(match.player1Id),
    player2: getPlayer(match.player2Id),
    winner: getPlayer(match.winnerId)
  }))

  // Create enriched competition object
  const enrichedCompetition = {
    ...competition,
    matches: enrichedMatches
  }

  return <AdminCompetitionDetailClient competition={JSON.parse(JSON.stringify(enrichedCompetition))} />
}
