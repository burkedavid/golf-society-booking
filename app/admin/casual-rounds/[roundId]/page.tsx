import { redirect } from 'next/navigation'

// Casual rounds moved to /casual-rounds when the feature opened to all
// members (2026-08-05); keep old admin links working
export default async function AdminCasualRoundRedirect({
  params,
}: {
  params: Promise<{ roundId: string }>
}) {
  const { roundId } = await params
  redirect(`/casual-rounds/${roundId}`)
}
