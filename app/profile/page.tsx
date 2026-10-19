import { redirect } from 'next/navigation'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { ProfilePageClient } from '@/components/profile-page-client'
import { getActiveCuts, getEffectiveCut, getDaysUntilExpiry } from '@/lib/handicap-cuts'

export default async function ProfilePage() {
  const session = await getServerSession(authOptions)

  if (!session) {
    redirect('/auth/signin')
  }

  // Read the member FRESH from the database. The JWT session copy refreshes only
  // every 5 minutes, so right after saving a new handicap the session still holds
  // the old one and the form would reopen showing it.
  const [freshUser, activeCuts, totalCut] = await Promise.all([
    prisma.user.findUnique({
      where: { id: session.user.id },
      select: { id: true, name: true, email: true, phone: true, memberNumber: true, handicap: true, role: true, profileImageUrl: true, homeGolfClub: true },
    }),
    getActiveCuts(session.user.id),
    getEffectiveCut(session.user.id),
  ])
  if (!freshUser) {
    redirect('/auth/signin')
  }

  const cuts = activeCuts.map(cut => ({
    id: cut.id,
    amount: cut.amount,
    reason: cut.reason,
    appliedAt: cut.appliedAt.toISOString(),
    expiresAt: cut.expiresAt.toISOString(),
    daysUntilExpiry: getDaysUntilExpiry(cut.expiresAt),
  }))

  return <ProfilePageClient user={freshUser} initialCuts={cuts} initialTotalCut={totalCut} />
}
