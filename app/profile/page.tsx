import { redirect } from 'next/navigation'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { ProfilePageClient } from '@/components/profile-page-client'

export default async function ProfilePage() {
  const session = await getServerSession(authOptions)

  if (!session || session.user.role !== 'member') {
    redirect('/auth/signin')
  }

  return <ProfilePageClient user={session.user} />
}
