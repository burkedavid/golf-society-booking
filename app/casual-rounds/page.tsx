import { redirect } from 'next/navigation'
import { getServerSession } from 'next-auth'
import Link from 'next/link'
import { authOptions } from '@/lib/auth'
import { Button } from '@/components/ui/button'
import { ClientUserMenu } from '@/components/client-user-menu'

import { CasualRoundsClient } from '@/components/casual-rounds-client'
import { PageHeader } from '@/components/page-header'

export default async function CasualRoundsPage() {
  const session = await getServerSession(authOptions)

  if (!session) {
    redirect('/auth/signin')
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 via-white to-emerald-50">

      {/* Header */}
      <PageHeader
        maxWidth="max-w-3xl"
        title="Casual Rounds"
        subtitle="Score friendly games against players outside the society"
      />

      {/* Main Content */}
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-12">
        <CasualRoundsClient />
      </div>
    </div>
  )
}
