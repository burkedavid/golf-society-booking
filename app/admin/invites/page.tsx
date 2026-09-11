import { redirect } from 'next/navigation'
import { getServerSession } from 'next-auth'
import Link from 'next/link'
import { authOptions } from '@/lib/auth'
import { Button } from '@/components/ui/button'
import { ClientUserMenu } from '@/components/client-user-menu'
import { AdminInvitesClient } from '@/components/admin-invites-client'
import { InviteMemberModal } from '@/components/invite-member-modal'
import { Home, Send, Users } from 'lucide-react'

export default async function InvitesPage() {
  const session = await getServerSession(authOptions)

  if (!session || session.user.role !== 'admin') {
    redirect('/auth/signin')
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 via-white to-emerald-50">
      {/* Header */}
      <div className="app-header bg-gradient-to-r from-green-800 via-green-700 to-emerald-800 shadow-xl">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-4">
            <div className="flex items-center space-x-3">
              <Link href="/admin/dashboard">
                <Button variant="ghost" size="icon" className="text-white hover:bg-green-700 w-9 h-9">
                  <Home className="w-5 h-5" />
                </Button>
              </Link>
              <div>
                <h1 className="text-lg sm:text-2xl font-bold text-white">Invitations</h1>
                <p className="text-green-100 text-xs sm:text-sm hidden sm:block">Track and manage member invites</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Link href="/admin/members">
                <Button size="sm" variant="ghost" className="text-white hover:bg-green-700 h-9">
                  <Users className="w-4 h-4 sm:mr-1.5" />
                  <span className="hidden sm:inline">Members</span>
                </Button>
              </Link>
              <InviteMemberModal />
              <ClientUserMenu variant="header" />
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-12">
        <AdminInvitesClient />
      </div>
    </div>
  )
}
