import { redirect } from 'next/navigation'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { AdminHeader } from '@/components/admin-header'
import { CasualUsageClient } from '@/components/casual-usage-client'

export default async function CasualUsagePage() {
  const session = await getServerSession(authOptions)

  if (!session || session.user.role !== 'admin') {
    redirect('/auth/signin')
  }

  return (
    <div className="admin-page">

      <AdminHeader title="Casual Rounds Usage" />
      <p className="admin-intro">Activity only. Individual scores are private.</p>
      {/* Main Content */}
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-6">
        <CasualUsageClient />
      </div>
    </div>
  )
}
