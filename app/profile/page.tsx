import { redirect } from 'next/navigation'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { ProfilePageClient } from '@/components/profile-page-client'
import { getActiveCuts, getEffectiveCut, getDaysUntilExpiry } from '@/lib/handicap-cuts'

export default async function ProfilePage() {
  const session = await getServerSession(authOptions)

  if (!session) {
    redirect('/auth/signin')
  }

  // Fetch handicap cuts server-side so the profile loads instantly (no spinner)
  const [activeCuts, totalCut] = await Promise.all([
    getActiveCuts(session.user.id),
    getEffectiveCut(session.user.id),
  ])

  const cuts = activeCuts.map(cut => ({
    id: cut.id,
    amount: cut.amount,
    reason: cut.reason,
    appliedAt: cut.appliedAt.toISOString(),
    expiresAt: cut.expiresAt.toISOString(),
    daysUntilExpiry: getDaysUntilExpiry(cut.expiresAt),
  }))

  return <ProfilePageClient user={session.user} initialCuts={cuts} initialTotalCut={totalCut} />
}
