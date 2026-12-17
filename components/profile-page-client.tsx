'use client'

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { User, Settings } from 'lucide-react'
import Link from 'next/link'
import { ClientUserMenu } from '@/components/client-user-menu'
import { ProfileClient } from '@/components/profile-client'
import { PageHeader } from '@/components/page-header'

interface User {
  id: string
  name: string
  email: string
  phone: string | null
  memberNumber: string
  handicap: number
  role: string
  profileImageUrl?: string | null
}

interface HandicapCut {
  id: string
  amount: number
  reason: string | null
  appliedAt: string
  expiresAt: string
  daysUntilExpiry: number
}

interface ProfilePageClientProps {
  user: User
  initialCuts?: HandicapCut[]
  initialTotalCut?: number
}

export function ProfilePageClient({ user, initialCuts, initialTotalCut }: ProfilePageClientProps) {
  return (
    <div className="club-page">

      {/* Header - Mobile Optimized */}
      <PageHeader
        sticky
        maxWidth="max-w-4xl"
        data-testid="profile-header"
        icon={<User className="w-5 h-5 sm:w-8 sm:h-8 mr-1 sm:mr-3 text-green-200 flex-shrink-0" />}
        title="My Profile"
        shortTitle="Profile"
        subtitle="Update your personal information"
      />

      {/* Main Content - Mobile Optimized */}
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-12">
        <Card className="club-panel">
          <CardHeader className="club-section rounded-t-xl p-4 sm:p-6">
            <CardTitle className="text-lg sm:text-2xl flex items-center">
              <Settings className="w-5 h-5 sm:w-6 sm:h-6 mr-2 sm:mr-3" />
              Profile Settings
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 sm:p-8">
            <ProfileClient user={user} initialCuts={initialCuts} initialTotalCut={initialTotalCut} />
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
