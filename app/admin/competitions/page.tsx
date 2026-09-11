import { redirect } from 'next/navigation'
import { getServerSession } from 'next-auth'
import Link from 'next/link'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { Button } from '@/components/ui/button'
import { ClientUserMenu } from '@/components/client-user-menu'
import { Home, Trophy, Plus } from 'lucide-react'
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
    <div className="min-h-screen bg-gradient-to-br from-green-50 via-white to-emerald-50">
      {/* Header */}
      <div className="app-header bg-gradient-to-r from-green-800 via-green-700 to-emerald-800 shadow-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-4">
            <div className="flex items-center space-x-3">
              <Link href="/admin/dashboard">
                <Button variant="ghost" size="icon" className="text-white hover:bg-green-700 w-9 h-9">
                  <Home className="w-5 h-5" />
                </Button>
              </Link>
              <div>
                <h1 className="text-lg sm:text-2xl font-bold text-white">Competitions</h1>
                <p className="text-green-100 text-xs sm:text-sm hidden sm:block">Manage matchplay tournaments</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Link href="/admin/competitions/create">
                <Button size="sm" className="bg-white text-emerald-800 hover:bg-green-100">
                  <Plus className="w-4 h-4 mr-1" />
                  New
                </Button>
              </Link>
              <ClientUserMenu variant="header" />
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        <AdminCompetitionsClient competitions={JSON.parse(JSON.stringify(competitions))} />
      </div>
    </div>
  )
}
