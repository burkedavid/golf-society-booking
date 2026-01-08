import { redirect } from 'next/navigation'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { ScorecardEntryClient } from '@/components/scorecard-entry-client'

interface PageProps {
  params: Promise<{ outingId: string }>
  searchParams: Promise<{ scoreId?: string; guest?: string; name?: string }>
}

export default async function ScorecardEntryPage({ params, searchParams }: PageProps) {
  const session = await getServerSession(authOptions)

  if (!session) {
    redirect('/auth/signin')
  }

  const { outingId } = await params
  const { scoreId, guest, name } = await searchParams

  // Determine if this is for a guest
  const guestIndex = guest !== undefined ? parseInt(guest) : undefined
  const guestName = name ? decodeURIComponent(name) : undefined

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 via-white to-emerald-50">
      <ScorecardEntryClient
        outingId={outingId}
        scoreId={scoreId}
        guestIndex={guestIndex}
        guestName={guestName}
      />
    </div>
  )
}
