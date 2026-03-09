import { redirect } from 'next/navigation'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { ScoringHubClient } from '@/components/scoring-hub-client'

export const dynamic = 'force-dynamic'

interface PageProps {
  params: Promise<{ id: string }>
}

export default async function ScoringGroupPage({ params }: PageProps) {
  const session = await getServerSession(authOptions)

  if (!session) {
    redirect('/auth/signin')
  }

  const { id } = await params

  // Verify outing exists and allows member entry
  const outing = await prisma.outing.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      allowMemberScoreEntry: true,
    },
  })

  if (!outing) {
    redirect('/member/my-golf')
  }

  if (!outing.allowMemberScoreEntry) {
    redirect('/member/my-golf')
  }

  // Verify member has a booking
  const booking = await prisma.booking.findFirst({
    where: {
      outingId: id,
      userId: session.user.id,
    },
    select: { id: true },
  })

  if (!booking) {
    redirect('/member/my-golf')
  }

  return <ScoringHubClient outingId={id} />
}
