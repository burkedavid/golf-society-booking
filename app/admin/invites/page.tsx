import { redirect } from 'next/navigation'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { AdminHeader } from '@/components/admin-header'
import { AdminInvitesClient } from '@/components/admin-invites-client'
import { InviteMemberModal } from '@/components/invite-member-modal'

export default async function InvitesPage() {
  const session = await getServerSession(authOptions)

  if (!session || session.user.role !== 'admin') {
    redirect('/auth/signin')
  }

  return (
    <div className="admin-page">
      <AdminHeader title="Invitations" backHref="/admin/members" backLabel="Members" />
      <div className="admin-toolbar"><InviteMemberModal /></div>
      {/* Main Content */}
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-6">
        <AdminInvitesClient />
      </div>
    </div>
  )
}
