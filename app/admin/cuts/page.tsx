import { redirect } from 'next/navigation'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { AdminHeader } from '@/components/admin-header'
import { AdminCutsClient } from '@/components/admin-cuts-client'

export default async function CutsPage() {
  const session = await getServerSession(authOptions)

  if (!session || session.user.role !== 'admin') {
    redirect('/auth/signin')
  }

  return (
    <div className="admin-page">
      <AdminHeader title="Handicap Cuts" />
      {/* Main Content */}
      <div className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-6">
        <AdminCutsClient />
      </div>
    </div>
  )
}
