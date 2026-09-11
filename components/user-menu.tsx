'use client'

import { useState } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import { signOut, useSession } from 'next-auth/react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { User, LogOut, ChevronDown, Settings, Trophy, HelpCircle, Users, Menu, TrendingUp, Activity, Swords } from 'lucide-react'
import { ProfileAvatar } from '@/components/profile-avatar'

interface UserMenuProps {
  variant?: 'default' | 'header'
}

export function UserMenu({ variant = 'default' }: UserMenuProps) {
  const { data: session, status } = useSession()
  const router = useRouter()
  const pathname = usePathname()
  const [isOpen, setIsOpen] = useState(false)

  // Show loading state while session is being fetched
  if (status === 'loading') {
    return (
      <div className="flex items-center space-x-2">
        <div className="animate-pulse w-8 h-8 bg-gray-200 rounded-full" />
      </div>
    )
  }

  if (!session) {
    return null
  }

  const handleLogout = async () => {
    // Clear browser storage
    if (typeof window !== 'undefined') {
      localStorage.clear()
      sessionStorage.clear()
    }

    await signOut({
      callbackUrl: '/auth/signin',
      redirect: true
    })
  }

  const handleSettings = () => {
    setIsOpen(false)
    router.push('/admin/settings')
  }

  const handleProfile = () => {
    setIsOpen(false)
    router.push('/profile')
  }

  const handleCompetitions = () => {
    setIsOpen(false)
    router.push('/matchplay')
  }

  const handleCasualRounds = () => {
    setIsOpen(false)
    router.push('/casual-rounds')
  }

  const handleHelp = () => {
    setIsOpen(false)
    router.push('/admin/help')
  }

  const handleActivity = () => {
    setIsOpen(false)
    router.push('/admin/logins')
  }

  const handleCasualUsage = () => {
    setIsOpen(false)
    router.push('/admin/casual-rounds/usage')
  }

  const handleDirectory = () => {
    setIsOpen(false)
    router.push('/member/directory')
  }

  const handleMyGolf = () => {
    setIsOpen(false)
    router.push('/member/my-golf')
  }

  const isOnAdminPages = pathname.startsWith('/admin')

  // Show admin menu only when admin AND on admin pages
  // When admin is on member pages, show member menu
  const showAdminMenu = session.user.role === 'admin' && isOnAdminPages

  // Member menu view: Show when not admin, OR when admin is on member pages
  if (!showAdminMenu) {
    return (
      <>
        {/* Mobile: Simple logout button */}
        <Button
          variant="ghost"
          size="sm"
          onClick={handleLogout}
          className={`desk:hidden ${variant === 'header' ? 'text-white hover:bg-white/10' : 'text-red-600 hover:bg-red-50'}`}
        >
          <LogOut className="w-4 h-4" />
        </Button>

        {/* Desktop: Full dropdown menu */}
        <div className="relative hidden desk:block">
          <Button
            variant="ghost"
            onClick={() => setIsOpen(!isOpen)}
            className={variant === 'header'
              ? "flex items-center space-x-2 text-white hover:text-green-100 hover:bg-white/10 h-10 px-4"
              : "flex items-center space-x-2 text-gray-700 hover:text-gray-900 h-10 px-4"
            }
          >
            <Menu className={`w-5 h-5 ${variant === 'header' ? 'text-white' : ''}`} />
            <span>Menu</span>
            <ChevronDown className={`w-4 h-4 ${variant === 'header' ? 'text-white' : ''}`} />
          </Button>

          {isOpen && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setIsOpen(false)} />
              <Card className="absolute right-0 mt-2 w-80 z-50 shadow-xl border-2">
                <CardContent className="p-4">
                  <div className="flex items-center space-x-3 mb-4">
                    <ProfileAvatar
                      user={{ name: session.user.name, profileImageUrl: session.user.profileImageUrl }}
                      size="md"
                    />
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-gray-900 truncate">{session.user.name}</p>
                      <p className="text-sm text-gray-500 truncate">{session.user.email}</p>
                    </div>
                  </div>

                  <div className="border-t pt-3 space-y-2">
                    <div className="text-xs text-gray-500 space-y-1">
                      <div>Member #{session.user.memberNumber}</div>
                      <div>Handicap: {session.user.handicap}</div>
                    </div>

                    <Button onClick={handleDirectory} variant="outline" size="sm" className="w-full mt-3 text-blue-600 border-blue-200 hover:bg-blue-50">
                      <Users className="w-4 h-4 mr-2" />
                      Member Directory
                    </Button>
                    <Button onClick={handleCompetitions} variant="outline" size="sm" className="w-full mt-2 text-purple-600 border-purple-200 hover:bg-purple-50">
                      <Trophy className="w-4 h-4 mr-2" />
                      Competitions
                    </Button>
                    <Button onClick={handleCasualRounds} variant="outline" size="sm" className="w-full mt-2 text-purple-600 border-purple-200 hover:bg-purple-50">
                      <Swords className="w-4 h-4 mr-2" />
                      Casual Rounds
                    </Button>
                    <Button onClick={handleMyGolf} variant="outline" size="sm" className="w-full mt-2 text-amber-600 border-amber-200 hover:bg-amber-50">
                      <TrendingUp className="w-4 h-4 mr-2" />
                      My Golf
                    </Button>
                    <Button onClick={handleProfile} variant="outline" size="sm" className="w-full mt-2 text-green-600 border-green-200 hover:bg-green-50">
                      <User className="w-4 h-4 mr-2" />
                      Profile
                    </Button>
                    <Button onClick={handleLogout} variant="outline" size="sm" className="w-full mt-3 text-red-600 border-red-200 hover:bg-red-50">
                      <LogOut className="w-4 h-4 mr-2" />
                      Sign Out
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </>
          )}
        </div>
      </>
    )
  }

  // Admin menu view: Only shown when admin is on admin pages
  const buttonClasses = variant === 'header'
    ? "flex items-center space-x-2 text-white hover:text-green-100 hover:bg-white/10 h-12 sm:h-10 px-3 sm:px-4"
    : "flex items-center space-x-2 text-gray-700 hover:text-gray-900 h-12 sm:h-10 px-3 sm:px-4"

  const iconClasses = variant === 'header' ? "text-white" : ""

  return (
    <div className="relative">
      <Button
        variant="ghost"
        onClick={() => setIsOpen(!isOpen)}
        className={buttonClasses}
      >
        <Menu className={`w-5 h-5 ${iconClasses}`} />
        <span className="hidden sm:block">Menu</span>
        <ChevronDown className={`w-4 h-4 ${iconClasses}`} />
      </Button>

      {isOpen && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setIsOpen(false)} />
          <Card className="absolute right-0 mt-2 w-80 z-50 shadow-xl border-2">
            <CardContent className="p-4">
              <div className="flex items-center space-x-3 mb-4">
                <ProfileAvatar
                  user={{ name: session.user.name, profileImageUrl: session.user.profileImageUrl }}
                  size="md"
                />
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-gray-900 truncate">{session.user.name}</p>
                  <p className="text-sm text-gray-500 truncate">{session.user.email}</p>
                </div>
              </div>

              <div className="border-t pt-3 space-y-2">
                <div className="text-xs text-gray-500 space-y-1">
                  <div>Member #{session.user.memberNumber}</div>
                  <div className="capitalize">Role: {session.user.role}</div>
                </div>

                <Button onClick={handleHelp} variant="outline" size="sm" className="w-full mt-3 text-emerald-600 border-emerald-200 hover:bg-emerald-50">
                  <HelpCircle className="w-4 h-4 mr-2" />
                  Help Guide
                </Button>
                <Button onClick={handleActivity} variant="outline" size="sm" className="w-full mt-2 text-purple-600 border-purple-200 hover:bg-purple-50">
                  <Activity className="w-4 h-4 mr-2" />
                  Login Activity
                </Button>
                <Button onClick={handleCasualUsage} variant="outline" size="sm" className="w-full mt-2 text-green-600 border-green-200 hover:bg-green-50" data-testid="casual-usage-link">
                  <TrendingUp className="w-4 h-4 mr-2" />
                  Casual Rounds Usage
                </Button>
                <Button onClick={handleSettings} variant="outline" size="sm" className="w-full mt-2 text-blue-600 border-blue-200 hover:bg-blue-50">
                  <Settings className="w-4 h-4 mr-2" />
                  Settings
                </Button>
                <Button onClick={handleLogout} variant="outline" size="sm" className="w-full mt-3 text-red-600 border-red-200 hover:bg-red-50">
                  <LogOut className="w-4 h-4 mr-2" />
                  Sign Out
                </Button>
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  )
} 