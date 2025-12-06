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
    <div className="min-h-screen bg-gradient-to-br from-purple-50 via-white to-indigo-50">
      {/* Header */}
      <div className="bg-gradient-to-r from-purple-800 via-purple-700 to-indigo-800 shadow-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center py-4 sm:py-6 space-y-3 sm:space-y-0">
            <div className="flex items-center space-x-2 sm:space-x-4">
              <Link href="/admin/dashboard">
                <Button variant="ghost" size="sm" className="text-white hover:bg-purple-700">
                  <ArrowLeft className="w-4 h-4 mr-1 sm:mr-2" />
                  <span className="hidden sm:inline">Back to Dashboard</span>
                  <span className="sm:hidden">Back</span>
                </Button>
              </Link>
              <div>
                <h1 className="text-xl sm:text-3xl font-bold text-white flex items-center">
                  <Trophy className="w-5 h-5 sm:w-8 sm:h-8 mr-2 sm:mr-3 text-purple-200" />
                  <span className="hidden sm:inline">Manage Competitions</span>
                  <span className="sm:hidden">Competitions</span>
                </h1>
                <p className="text-purple-100 text-sm sm:text-base">
                  Create and manage matchplay tournaments
                </p>
              </div>
            </div>
            <div className="flex items-center space-x-3">
              <Link href="/admin/competitions/create">
                <Button className="bg-white text-purple-800 hover:bg-purple-100">
                  <Plus className="w-4 h-4 mr-2" />
                  Create Competition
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
