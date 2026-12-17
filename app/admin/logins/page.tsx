import { redirect } from 'next/navigation'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { AdminHeader } from '@/components/admin-header'
import { AdminLoginsClient } from '@/components/admin-logins-client'

export default async function LoginsPage() {
  const session = await getServerSession(authOptions)

  if (!session || session.user.role !== 'admin') {
    redirect('/auth/signin')
  }

  return (
    <div className="admin-page">

      <AdminHeader title="Login Activity" />
      {/* Main Content */}
      <div className="max-w-[1600px] mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-8">
        <AdminLoginsClient />
      </div>
    </div>
  )
}
