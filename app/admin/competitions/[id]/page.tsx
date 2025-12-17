import { redirect, notFound } from 'next/navigation'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { AdminCompetitionDetailClient } from '@/components/admin-competition-detail-client'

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
        include: {
          player1: {
            select: { id: true, name: true, memberNumber: true, handicap: true, profileImageUrl: true }
          },
          player2: {
            select: { id: true, name: true, memberNumber: true, handicap: true, profileImageUrl: true }
          },
          winner: {
            select: { id: true, name: true }
          }
        },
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

  // Build a map of entry IDs to placeholder info for quick lookup
  const placeholderMap = new Map<string, { name: string; handicap: number | null }>()
  for (const entry of competition.entries) {
    if (!entry.userId && entry.placeholderName) {
      placeholderMap.set(entry.id, {
        name: entry.placeholderName,
        handicap: entry.placeholderHandicap
      })
    }
  }

  // Enrich matches with placeholder info where User relation is null
  const enrichedMatches = competition.matches.map(match => {
    const enriched: any = { ...match }

    // If player1 relation is null but player1Id exists, check for placeholder
    if (!match.player1 && match.player1Id) {
      const placeholder = placeholderMap.get(match.player1Id)
      if (placeholder) {
        enriched.player1 = {
          id: match.player1Id,
          name: placeholder.name,
          memberNumber: null,
          handicap: placeholder.handicap,
          profileImageUrl: null,
          isPlaceholder: true
        }
      }
    }

    // If player2 relation is null but player2Id exists, check for placeholder
    if (!match.player2 && match.player2Id) {
      const placeholder = placeholderMap.get(match.player2Id)
      if (placeholder) {
        enriched.player2 = {
          id: match.player2Id,
          name: placeholder.name,
          memberNumber: null,
          handicap: placeholder.handicap,
          profileImageUrl: null,
          isPlaceholder: true
        }
      }
    }

    // If winner relation is null but winnerId exists, check for placeholder
    if (!match.winner && match.winnerId) {
      const placeholder = placeholderMap.get(match.winnerId)
      if (placeholder) {
        enriched.winner = {
          id: match.winnerId,
          name: placeholder.name,
          isPlaceholder: true
        }
      }
    }

    return enriched
  })

  // Create enriched competition object
  const enrichedCompetition = {
    ...competition,
    matches: enrichedMatches
  }

  return <AdminCompetitionDetailClient competition={JSON.parse(JSON.stringify(enrichedCompetition))} />
}
