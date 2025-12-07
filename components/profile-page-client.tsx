'use client'

import { useState } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { ArrowLeft, User, Settings, Trophy } from 'lucide-react'
import Link from 'next/link'
import { ClientUserMenu } from '@/components/client-user-menu'
import { ProfileClient } from '@/components/profile-client'
import { MyScores } from '@/components/my-scores'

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

interface ProfilePageClientProps {
  user: User
}

export function ProfilePageClient({ user }: ProfilePageClientProps) {
  const [activeTab, setActiveTab] = useState<'profile' | 'scores'>('profile')

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 via-white to-emerald-50">

      {/* Header - Mobile Optimized */}
      <div className="bg-gradient-to-r from-green-800 via-green-700 to-emerald-800 shadow-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-4 sm:py-6">
            <div className="flex items-center space-x-2 sm:space-x-4 min-w-0">
              <Link href="/dashboard" className="flex-shrink-0">
                <Button variant="ghost" size="icon" className="sm:hidden w-8 h-8 rounded-full text-white hover:bg-green-700">
                  <ArrowLeft className="w-4 h-4" />
                </Button>
                <Button variant="ghost" size="sm" className="hidden sm:flex text-white hover:bg-green-700">
                  <ArrowLeft className="w-4 h-4 mr-2" />
                  Back to Dashboard
                </Button>
              </Link>
              <div className="min-w-0">
                <h1 className="text-lg sm:text-3xl font-bold text-white flex items-center">
                  <User className="w-5 h-5 sm:w-8 sm:h-8 mr-1 sm:mr-3 text-green-200 flex-shrink-0" />
                  <span className="hidden sm:inline">My Profile</span>
                  <span className="sm:hidden">Profile</span>
                </h1>
                <p className="text-green-100 text-xs sm:text-base truncate">
                  {activeTab === 'profile' ? 'Update your personal information' : 'View your score history'}
                </p>
              </div>
            </div>
            <ClientUserMenu variant="header" />
          </div>
        </div>
      </div>

      {/* Main Content - Mobile Optimized */}
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-12">
        {/* Tab Navigation */}
        <div className="flex gap-2 mb-6">
          <Button
            variant={activeTab === 'profile' ? 'default' : 'outline'}
            onClick={() => setActiveTab('profile')}
            className={activeTab === 'profile' ? 'bg-green-600 hover:bg-green-700' : ''}
          >
            <Settings className="w-4 h-4 mr-2" />
            Profile Settings
          </Button>
          <Button
            variant={activeTab === 'scores' ? 'default' : 'outline'}
            onClick={() => setActiveTab('scores')}
            className={activeTab === 'scores' ? 'bg-green-600 hover:bg-green-700' : ''}
          >
            <Trophy className="w-4 h-4 mr-2" />
            My Scores
          </Button>
        </div>

        {/* Profile Tab */}
        {activeTab === 'profile' && (
          <Card className="shadow-xl border-0 bg-white/90 backdrop-blur-sm">
            <CardHeader className="bg-gradient-to-r from-green-600 to-emerald-600 text-white rounded-t-lg p-4 sm:p-6">
              <CardTitle className="text-lg sm:text-2xl flex items-center">
                <Settings className="w-5 h-5 sm:w-6 sm:h-6 mr-2 sm:mr-3" />
                Profile Settings
              </CardTitle>
              <CardDescription className="text-green-100 text-sm sm:text-base">
                Keep your information up to date for the best experience
              </CardDescription>
            </CardHeader>
            <CardContent className="p-4 sm:p-8">
              <ProfileClient user={user} />
            </CardContent>
          </Card>
        )}

        {/* Scores Tab */}
        {activeTab === 'scores' && (
          <Card className="shadow-xl border-0 bg-white/90 backdrop-blur-sm">
            <CardHeader className="bg-gradient-to-r from-yellow-500 to-amber-500 text-white rounded-t-lg p-4 sm:p-6">
              <CardTitle className="text-lg sm:text-2xl flex items-center">
                <Trophy className="w-5 h-5 sm:w-6 sm:h-6 mr-2 sm:mr-3" />
                My Scores
              </CardTitle>
              <CardDescription className="text-yellow-100 text-sm sm:text-base">
                Your performance history from society outings
              </CardDescription>
            </CardHeader>
            <CardContent className="p-4 sm:p-8">
              <MyScores />
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  )
}
