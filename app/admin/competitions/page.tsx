import { redirect } from 'next/navigation'
import { getServerSession } from 'next-auth'
import Link from 'next/link'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { AdminHeader } from '@/components/admin-header'
import { Plus } from 'lucide-react'
import { AdminCompetitionsClient } from '@/components/admin-competitions-client'

export const dynamic = 'force-dynamic'

export default async function AdminCompetitionsPage() {
  const session = await getServerSession(authOptions)

  if (!session || session.user.role !== 'admin') {
    redirect('/auth/signin')
  }

  // Fetch competitions
  const competitions = await prisma.competition.findMany({
    where: {
      status: { not: 'archived' }
    },
    include: {
      _count: {
        select: {
          entries: { where: { withdrawn: false } },
          matches: true
        }
      },
      creator: {
        select: { name: true }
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
    cancelled: 4,
  }
  competitions.sort((a, b) => {
    const aOrder = statusOrder[a.status] ?? 99
    const bOrder = statusOrder[b.status] ?? 99
    if (aOrder !== bOrder) return aOrder - bOrder
    return new Date(b.startDate).getTime() - new Date(a.startDate).getTime()
  })

  return (
    <div className="admin-page">
      <AdminHeader title="Competitions" />
      <div className="admin-toolbar"><Link href="/admin/competitions/create" className="club-primary"><Plus aria-hidden size={18} />New competition</Link></div>
      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-6">
        <AdminCompetitionsClient competitions={JSON.parse(JSON.stringify(competitions))} />
      </div>
    </div>
  )
}
