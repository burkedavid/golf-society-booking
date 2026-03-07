import { redirect } from 'next/navigation'
import { getServerSession } from 'next-auth'
import Link from 'next/link'
import Image from 'next/image'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { ClientUserMenu } from '@/components/client-user-menu'
import { ScrollToTop } from '@/components/scroll-to-top'
import { DashboardTabsClient } from '@/components/dashboard-tabs-client'
import { CalendarDays, Users, Clock, Trophy, Star, Shield } from 'lucide-react'

// Force dynamic rendering to prevent caching issues with booking state
export const dynamic = 'force-dynamic'
export const revalidate = 0

// Helper: Check if an event day is still "current" (today or future)
// Events stay in "current bookings" until midnight of the day AFTER the event
function isEventDayCurrent(eventDate: Date | string): boolean {
  const now = new Date()
  const eventDateObj = new Date(eventDate)
  // Set to end of event day (midnight of next day)
  const endOfEventDay = new Date(eventDateObj)
  endOfEventDay.setDate(endOfEventDay.getDate() + 1)
  endOfEventDay.setHours(0, 0, 0, 0)
  return now < endOfEventDay
}


export default async function Dashboard() {
  const session = await getServerSession(authOptions)

  if (!session) {
    redirect('/auth/signin')
  }

  // Fetch all outings
  const allOutings = await prisma.outing.findMany({
    include: {
      bookings: {
        include: {
          user: true
        }
      },
      _count: {
        select: {
          bookings: true
        }
      }
    },
    orderBy: {
      date: 'desc'
    }
  })

  // Find today's outing with live leaderboard enabled
  const liveLeaderboardOuting = allOutings.find(o => {
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const tomorrow = new Date(today)
    tomorrow.setDate(tomorrow.getDate() + 1)
    const d = new Date(o.date)
    d.setHours(0, 0, 0, 0)
    return o.showLiveLeaderboard && d >= today && d < tomorrow
  })

  // Fetch user's bookings first
  const allUserBookings = await prisma.booking.findMany({
    where: {
      userId: session.user.id
    },
    include: {
      outing: {
        include: {
          courseSetup: {
            include: {
              tee: { select: { name: true, par: true, courseRating: true, slopeRating: true, course: { select: { name: true } } } }
            }
          }
        }
      }
    },
    orderBy: {
      createdAt: 'desc'
    }
  })

  // Filter user bookings to only show current events (today or future)
  // Past events are shown in Previous Events section - events move to "past" at midnight AFTER the event day
  const now = new Date()
  const userBookings = allUserBookings.filter(booking => isEventDayCurrent(booking.outing.date))
  const pastUserBookings = allUserBookings.filter(booking => !isEventDayCurrent(booking.outing.date)).slice(0, 5) // Last 5 past bookings

  // Get IDs of outings the user has already booked (use all bookings, not just upcoming ones)
  const bookedOutingIds = new Set(allUserBookings.map(booking => booking.outing.id))
  
  // Debug logging - remove in production
  console.log('Dashboard Debug:', {
    userId: session.user.id,
    userEmail: session.user.email,
    totalBookings: allUserBookings.length,
    bookedOutingIds: Array.from(bookedOutingIds),
    totalOutings: allOutings.length
  })

  // Separate upcoming and past outings, excluding ones the user has already booked
  // Also hide cancelled events from members
  // Compare dates only (ignore time) to include today's events
  const todayStart = new Date(now)
  todayStart.setHours(0, 0, 0, 0)

  const upcomingOutings = allOutings
    .filter(outing => {
      const outingDate = new Date(outing.date)
      outingDate.setHours(0, 0, 0, 0)
      const isUpcoming = outingDate >= todayStart // Today's events are still "upcoming"
      const notBooked = !bookedOutingIds.has(outing.id)
      const notCancelled = outing.status !== 'cancelled'

      // Debug specific outing
      if (outing.name.includes('Christmas')) {
        console.log(`Christmas Dinner Debug:`, {
          outingId: outing.id,
          isUpcoming,
          notBooked,
          status: outing.status,
          inBookedIds: bookedOutingIds.has(outing.id),
          allBookedIds: Array.from(bookedOutingIds)
        })
      }

      return isUpcoming && notBooked && notCancelled
    })
    .reverse() // Show earliest upcoming first

  // Split into available (open) and coming soon (draft)
  const availableOutings = upcomingOutings.filter(outing => outing.status === 'open')
  const comingSoonOutings = upcomingOutings.filter(outing => outing.status === 'draft')

  // Past outings are ones before today (date comparison only)
  const pastOutings = allOutings.filter(outing => {
    const outingDate = new Date(outing.date)
    outingDate.setHours(0, 0, 0, 0)
    return outingDate < todayStart
  }).slice(0, 5) // Limit to last 5 past events

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 via-white to-emerald-50">
      <ScrollToTop />
      {/* Header with Golf Theme - sticky so user always knows where they are */}
      <div className="sticky top-0 z-20 bg-gradient-to-r from-green-800 via-green-700 to-emerald-800 shadow-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-4 sm:py-6">
            <div className="flex items-center space-x-3 sm:space-x-6">
              {/* Logo Section */}
              <div className="flex-shrink-0">
                <Image
                  src="/image-640x886.png"
                  alt="Irish Golf Society Scotland Logo"
                  width={50}
                  height={69}
                  priority
                  className="sm:w-[60px] sm:h-[83px] rounded-lg shadow-md"
                />
              </div>
              <div>
                <h1 className="text-xl sm:text-3xl font-bold text-white flex items-center">
                  <Trophy className="w-5 h-5 sm:w-8 sm:h-8 mr-2 sm:mr-3 text-yellow-400" />
                  <span className="hidden sm:inline">Member Dashboard</span>
                  <span className="sm:hidden">Dashboard</span>
                </h1>
                <p className="text-white text-sm sm:text-lg">Welcome, {session.user.name?.split(' ')[0]} {session.user.name?.split(' ')[1]?.[0] ? `${session.user.name.split(' ')[1][0]}.` : ''}</p>
              </div>
            </div>
            <div className="flex items-center space-x-2 sm:space-x-6">
              <div className="hidden sm:block text-right text-xs text-green-100 bg-green-900/30 rounded-lg p-2 backdrop-blur-sm">
                <div className="flex items-center">
                  <Star className="w-3 h-3 mr-1 text-yellow-400" />
                  <span>Member #{session.user.memberNumber} • HC: {session.user.handicap}</span>
                </div>
              </div>
              {session.user.role === 'admin' && (
                <Link href="/admin/dashboard">
                  <Button className="bg-white text-green-800 hover:bg-green-50 border-2 border-white shadow-lg h-9 px-2 sm:px-3 font-semibold">
                    <Shield className="w-4 h-4 mr-1" />
                    <span className="text-xs sm:text-sm">Admin</span>
                  </Button>
                </Link>
              )}
              <ClientUserMenu variant="header" />
            </div>
          </div>

        </div>
      </div>

      {/* Compact Hero Section */}
      <div className="bg-gradient-to-r from-green-600 to-emerald-600 text-white py-3 sm:py-6">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="text-xl sm:text-3xl font-bold mb-1 sm:mb-2">Irish Golf Society Scotland</h2>
          <p className="text-xs sm:text-base text-green-100 max-w-3xl mx-auto leading-tight">
            Join us celebrating golf and Irish connections in Scotland through our events.
          </p>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2 sm:py-6">
        {/* Ultra-Compact Stats Cards for Mobile - 4 columns on mobile */}
        <div className="grid grid-cols-4 gap-1.5 sm:gap-3 lg:gap-6 mb-4 sm:mb-8 lg:mb-12">
          {/* Available - Green (action/go) */}
          <Card className="bg-gradient-to-br from-green-50 to-green-100 border-green-200 shadow-lg hover:shadow-xl transition-all duration-300">
            <CardContent className="p-1.5 sm:p-3 lg:p-6">
              <div className="flex flex-col items-center text-center space-y-0.5 sm:space-y-1">
                <div className="p-1 sm:p-2 lg:p-3 bg-green-600 rounded-full">
                  <CalendarDays className="w-3 h-3 sm:w-4 sm:h-4 lg:w-6 lg:h-6 text-white" />
                </div>
                <div>
                  <p className="text-[10px] sm:text-xs font-medium text-green-700 leading-tight">Available</p>
                  <p className="text-base sm:text-lg lg:text-2xl font-bold text-gray-900">{availableOutings.length}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Future - Purple (anticipation/upcoming) */}
          <Card className="bg-gradient-to-br from-purple-50 to-purple-100 border-purple-200 shadow-lg hover:shadow-xl transition-all duration-300">
            <CardContent className="p-1.5 sm:p-3 lg:p-6">
              <div className="flex flex-col items-center text-center space-y-0.5 sm:space-y-1">
                <div className="p-1 sm:p-2 lg:p-3 bg-purple-600 rounded-full">
                  <Clock className="w-3 h-3 sm:w-4 sm:h-4 lg:w-6 lg:h-6 text-white" />
                </div>
                <div>
                  <p className="text-[10px] sm:text-xs font-medium text-purple-700 leading-tight">Future</p>
                  <p className="text-base sm:text-lg lg:text-2xl font-bold text-gray-900">{comingSoonOutings.length}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Booked - Blue (confirmed/trust) */}
          <Card className="bg-gradient-to-br from-blue-50 to-blue-100 border-blue-200 shadow-lg hover:shadow-xl transition-all duration-300">
            <CardContent className="p-1.5 sm:p-3 lg:p-6">
              <div className="flex flex-col items-center text-center space-y-0.5 sm:space-y-1">
                <div className="p-1 sm:p-2 lg:p-3 bg-blue-600 rounded-full">
                  <Users className="w-3 h-3 sm:w-4 sm:h-4 lg:w-6 lg:h-6 text-white" />
                </div>
                <div>
                  <p className="text-[10px] sm:text-xs font-medium text-blue-700 leading-tight">Booked</p>
                  <p className="text-base sm:text-lg lg:text-2xl font-bold text-gray-900">{userBookings.length}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Handicap - Yellow/Gold (achievement/trophy) - Shows cut if applicable */}
          <Card className={`shadow-lg hover:shadow-xl transition-all duration-300 ${
            session.user.handicapCut > 0
              ? 'bg-gradient-to-br from-amber-50 to-yellow-100 border-amber-300 ring-2 ring-amber-200'
              : 'bg-gradient-to-br from-yellow-50 to-yellow-100 border-yellow-200'
          }`}>
            <CardContent className="p-1.5 sm:p-3 lg:p-6">
              <div className="flex flex-col items-center text-center space-y-0.5 sm:space-y-1">
                <div className={`p-1 sm:p-2 lg:p-3 rounded-full ${
                  session.user.handicapCut > 0 ? 'bg-amber-500' : 'bg-yellow-600'
                }`}>
                  <Trophy className="w-3 h-3 sm:w-4 sm:h-4 lg:w-6 lg:h-6 text-white" />
                </div>
                <div>
                  <p className={`text-[10px] sm:text-xs font-medium leading-tight ${
                    session.user.handicapCut > 0 ? 'text-amber-700' : 'text-yellow-700'
                  }`}>Handicap</p>
                  <p className="text-base sm:text-lg lg:text-2xl font-bold text-gray-900 flex items-center justify-center gap-0.5">
                    {session.user.handicapCut > 0
                      ? (session.user.handicap - session.user.handicapCut).toFixed(1)
                      : session.user.handicap
                    }
                    {session.user.handicapCut > 0 && (
                      <span className="text-[10px] sm:text-xs text-amber-600 font-semibold">↓{session.user.handicapCut}<span className="hidden sm:inline"> cut</span></span>
                    )}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Tabbed Content - Events & Bookings */}
        <Card data-testid="dashboard-tabs" className="shadow-xl border-0 bg-white/80 backdrop-blur-sm">
          <DashboardTabsClient
            upcomingOutings={JSON.parse(JSON.stringify(upcomingOutings))}
            userBookings={JSON.parse(JSON.stringify(userBookings))}
            pastUserBookings={JSON.parse(JSON.stringify(pastUserBookings))}
            session={{ user: { handicap: session.user.handicap, handicapCut: session.user.handicapCut } }}
            liveLeaderboardOutingId={liveLeaderboardOuting?.id}
            currentUserId={session.user.id}
          />
        </Card>
      </div>
    </div>
  )
} 