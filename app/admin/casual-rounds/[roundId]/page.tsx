import { redirect } from 'next/navigation'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { CasualRoundScoringClient } from '@/components/casual-round-scoring-client'

export default async function CasualRoundPage({
  params,
}: {
  params: Promise<{ roundId: string }>
}) {
  const session = await getServerSession(authOptions)

  if (!session || session.user.role !== 'admin') {
    redirect('/auth/signin')
  }

  const { roundId } = await params

  return <CasualRoundScoringClient roundId={roundId} />
}
