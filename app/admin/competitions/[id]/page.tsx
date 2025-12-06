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
        include: {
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

  return <AdminCompetitionDetailClient competition={JSON.parse(JSON.stringify(competition))} />
}
