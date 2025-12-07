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
        include: {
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

  // Check if user has entered
  const userEntry = competition.entries.find(e => e.user.id === session.user.id)

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 via-white to-emerald-50">
      {/* Header */}
      <div className="bg-gradient-to-r from-emerald-800 via-green-700 to-emerald-800 shadow-xl">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Top row: Back button and User menu */}
          <div className="flex justify-between items-center pt-4">
            <Link href="/matchplay">
              <Button variant="ghost" size="icon" className="sm:hidden w-8 h-8 rounded-full text-white hover:bg-green-700">
                <ArrowLeft className="w-4 h-4" />
              </Button>
              <Button variant="ghost" size="sm" className="hidden sm:flex text-white hover:bg-green-700">
                <ArrowLeft className="w-4 h-4 mr-2" />
                Back to Competitions
              </Button>
            </Link>
            <ClientUserMenu variant="header" />
          </div>

          {/* Title and description row */}
          <div className="pb-4 sm:pb-6 pt-2">
            <h1 className="text-xl sm:text-3xl font-bold text-white flex items-center">
              <Trophy className="w-5 h-5 sm:w-8 sm:h-8 mr-2 sm:mr-3 text-yellow-400 flex-shrink-0" />
              {competition.name}
            </h1>
            {competition.description && (
              <p className="text-green-100 text-sm sm:text-base mt-2 ml-7 sm:ml-11">
                {competition.description}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        <MatchplayDetailClient
          competition={JSON.parse(JSON.stringify(competition))}
          userId={session.user.id}
          isEntered={!!userEntry}
        />
      </div>
    </div>
  )
}
