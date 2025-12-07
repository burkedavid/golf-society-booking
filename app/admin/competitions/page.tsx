import { redirect } from 'next/navigation'
import { getServerSession } from 'next-auth'
import Link from 'next/link'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { Button } from '@/components/ui/button'
import { ClientUserMenu } from '@/components/client-user-menu'
import { ArrowLeft, Trophy, Plus } from 'lucide-react'
import { AdminCompetitionsClient } from '@/components/admin-competitions-client'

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
    orderBy: [
      { status: 'asc' },
      { startDate: 'desc' }
    ]
  })

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 via-white to-emerald-50">
      {/* Header */}
      <div className="bg-gradient-to-r from-emerald-800 via-green-700 to-emerald-800 shadow-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-4 sm:py-6">
            <div className="flex items-center space-x-2 sm:space-x-4 min-w-0">
              <Link href="/admin/dashboard" className="flex-shrink-0">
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
                  <span className="hidden sm:inline truncate">Manage Competitions</span>
                  <span className="sm:hidden truncate">Competitions</span>
                </h1>
                <p className="text-green-100 text-xs sm:text-base truncate">
                  Create and manage matchplay tournaments
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Link href="/admin/competitions/create">
                <Button className="bg-white text-emerald-800 hover:bg-green-100 text-sm">
                  <Plus className="w-4 h-4 sm:mr-2" />
                  <span className="hidden sm:inline">Create Competition</span>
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
