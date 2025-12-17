import { redirect, notFound } from 'next/navigation'
import { getServerSession } from 'next-auth'
import Link from 'next/link'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { Button } from '@/components/ui/button'
import { ClientUserMenu } from '@/components/client-user-menu'
import { ArrowLeft, Trophy } from 'lucide-react'
import { MatchplayDetailClient } from '@/components/matchplay-detail-client'

interface PageProps {
  params: Promise<{ id: string }>
}

export default async function MatchplayDetailPage({ params }: PageProps) {
  const session = await getServerSession(authOptions)

  if (!session) {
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
          user: {
            select: {
              id: true,
              name: true,
              memberNumber: true,
              handicap: true,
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
            select: { id: true, name: true, memberNumber: true, handicap: true, profileImageUrl: true }
          }
        },
        orderBy: [
          { roundNumber: 'asc' },
          { matchNumber: 'asc' }
        ]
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
          memberNumber: null,
          handicap: placeholder.handicap,
          profileImageUrl: null,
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

  // Check if user has entered
  const userEntry = competition.entries.find(e => e.user?.id === session.user.id)

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 via-white to-emerald-50">
      {/* Header */}
      <div className="bg-gradient-to-r from-emerald-800 via-green-700 to-emerald-800 shadow-xl">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-start py-3 sm:py-4">
            {/* Left side: Back + Title */}
            <div className="flex items-start space-x-2 sm:space-x-3 min-w-0 flex-1">
              <Link href="/matchplay" className="flex-shrink-0 mt-0.5">
                <Button variant="ghost" size="icon" className="w-8 h-8 rounded-full text-white hover:bg-green-700">
                  <ArrowLeft className="w-4 h-4" />
                </Button>
              </Link>
              <div className="min-w-0 flex-1">
                <h1 className="text-lg sm:text-2xl font-bold text-white flex items-center">
                  <Trophy className="w-5 h-5 sm:w-6 sm:h-6 mr-1.5 sm:mr-2 text-yellow-400 flex-shrink-0" />
                  <span className="truncate">{competition.name}</span>
                </h1>
                {competition.description && (
                  <p className="text-green-100 text-xs sm:text-sm mt-1 line-clamp-2">
                    {competition.description}
                  </p>
                )}
              </div>
            </div>
            {/* Right side: User menu */}
            <div className="flex-shrink-0 ml-2">
              <ClientUserMenu variant="header" />
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        <MatchplayDetailClient
          competition={JSON.parse(JSON.stringify(enrichedCompetition))}
          userId={session.user.id}
          isEntered={!!userEntry}
        />
      </div>
    </div>
  )
}
