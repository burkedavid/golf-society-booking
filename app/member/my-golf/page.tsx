'use client'

import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { ClientUserMenu } from '@/components/client-user-menu'
import { MyScores } from '@/components/my-scores'
import { PendingScorecards } from '@/components/pending-scorecards'
import { Home, TrendingUp } from 'lucide-react'

export default function MyGolfPage() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 via-white to-emerald-50">
      {/* Header */}
      <div className="sticky top-0 z-20 bg-gradient-to-r from-green-800 via-green-700 to-emerald-800 shadow-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-4 sm:py-6">
            <div className="flex items-center space-x-2 sm:space-x-4 min-w-0">
              <Link href="/dashboard" className="flex-shrink-0">
                <Button variant="ghost" size="icon" className="text-white hover:bg-green-700 w-9 h-9">
                  <Home className="w-5 h-5" />
                </Button>
              </Link>
              <div className="min-w-0">
                <h1 className="text-lg sm:text-3xl font-bold text-white flex items-center">
                  <TrendingUp className="w-5 h-5 sm:w-8 sm:h-8 mr-1 sm:mr-3 text-amber-400 flex-shrink-0" />
                  <span className="hidden sm:inline">My Golf</span>
                  <span className="sm:hidden">My Golf</span>
                </h1>
                <p className="text-green-100 text-xs sm:text-base truncate">
                  Your scores, stats, and achievements
                </p>
              </div>
            </div>
            <ClientUserMenu variant="header" />
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
        {/* Pending Scorecards Section */}
        <div id="scorecards">
          <PendingScorecards />
        </div>

        <Card className="shadow-xl border-0 bg-white/90 backdrop-blur-sm">
          <CardHeader className="bg-gradient-to-r from-amber-500 to-yellow-500 text-white rounded-t-lg p-4 sm:p-6">
            <CardTitle className="text-lg sm:text-2xl flex items-center">
              <TrendingUp className="w-5 h-5 sm:w-6 sm:h-6 mr-2 sm:mr-3" />
              Performance History
            </CardTitle>
            <CardDescription className="text-amber-100 text-sm sm:text-base">
              Your results and achievements from society outings
            </CardDescription>
          </CardHeader>
          <CardContent className="p-4 sm:p-8">
            <MyScores />
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
