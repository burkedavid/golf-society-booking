import React from 'react'
import { redirect } from 'next/navigation'
import { getServerSession } from 'next-auth'
import Link from 'next/link'
import Image from 'next/image'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { ClientUserMenu } from '@/components/client-user-menu'
import { ScrollToTop } from '@/components/scroll-to-top'
import { CalendarDays, Users, Clock, MapPin, Trophy, Star, TrendingUp, PoundSterling, TreePine, UserCheck, History, ChevronDown, Settings, Shield } from 'lucide-react'
import { formatDateUK } from '@/lib/utils'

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

// Helper function to get event-specific styling and icons
function getEventConfig(eventType: string) {
  switch (eventType) {
    case 'agm':
      return {
        icon: UserCheck,
        colors: {
          iconColor: 'text-blue-600',
          cardBg: 'bg-gradient-to-r from-white to-blue-50',
          cardBorder: 'border-blue-100'
        },
        displayName: 'AGM'
      }
    case 'christmas_dinner':
      return {
        icon: TreePine,
        colors: {
          iconColor: 'text-red-600',
          cardBg: 'bg-gradient-to-r from-white to-red-50',
          cardBorder: 'border-red-100'
        },
        displayName: 'Christmas Dinner'
      }
    default:
      return {
        icon: CalendarDays,
        colors: {
          iconColor: 'text-green-600',
          cardBg: 'bg-gradient-to-r from-white to-green-50',
          cardBorder: 'border-green-100'
        },
        displayName: 'Golf Outing'
      }
  }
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

  // Fetch user's bookings first
  const allUserBookings = await prisma.booking.findMany({
    where: {
      userId: session.user.id
    },
    include: {
      outing: true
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
      {/* Header with Golf Theme */}
      <div className="bg-gradient-to-r from-green-800 via-green-700 to-emerald-800 shadow-xl">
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

        {/* Available Outings - Compact Mobile Layout */}
        <Card className="shadow-xl border-0 bg-white/80 backdrop-blur-sm mb-6">
          <CardHeader className="bg-gradient-to-r from-green-600 to-emerald-600 text-white rounded-t-lg p-3 sm:p-6">
            <CardTitle data-testid="upcoming-events-header" className="text-lg sm:text-2xl flex items-center">
              <CalendarDays className="w-4 h-4 sm:w-6 sm:h-6 mr-2 sm:mr-3" />
              Upcoming Society Events
            </CardTitle>
            <CardDescription className="text-green-100 text-xs sm:text-base">
              Book your place at upcoming events
            </CardDescription>
          </CardHeader>
          <CardContent className="p-3 sm:p-8">
            <div className="space-y-4 sm:space-y-8">
              {upcomingOutings.map((outing: any) => {
                // Calculate total people (members + guests) not just bookings
                const totalPeople = outing.bookings.reduce((total: number, booking: any) => {
                  const guests = JSON.parse(booking.guests || '[]')
                  return total + 1 + guests.length // 1 member + number of guests
                }, 0)
                const availableSpaces = outing.capacity - totalPeople
                const progressPercentage = (totalPeople / outing.capacity) * 100
                const daysUntilDeadline = outing.registrationDeadline
                  ? Math.ceil((new Date(outing.registrationDeadline).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24))
                  : null
                const registrationOpen = outing.registrationDeadline
                  ? new Date(outing.registrationDeadline) >= now
                  : false // If no deadline set, registration isn't open yet
                
                // Get event-specific configuration
                const eventConfig = getEventConfig(outing.eventType)
                const EventIcon = eventConfig.icon

                return (
                  <div key={outing.id} className={`${eventConfig.colors.cardBg} border-2 ${eventConfig.colors.cardBorder} rounded-xl p-3 sm:p-8 hover:shadow-lg transition-all duration-300`}>
                    {/* Mobile-First Compact Layout */}
                    <div className="flex flex-col lg:flex-row lg:justify-between lg:items-start gap-3 lg:gap-6">
                      <div className="flex-1">
                        <h3 className="text-base sm:text-2xl font-bold text-gray-900 mb-1 sm:mb-3 flex items-center">
                          <EventIcon className={`w-4 h-4 sm:w-6 sm:h-6 mr-1 sm:mr-3 ${eventConfig.colors.iconColor}`} />
                          {outing.name}
                        </h3>
                        <p className="text-gray-600 mb-3 sm:mb-6 text-xs sm:text-lg leading-relaxed">{outing.description}</p>
                        
                        {/* Mobile-First Compact Information Grid */}
                        {/* Row 1: Date, Deadline, Price - 3 columns on mobile */}
                        <div className="grid grid-cols-3 sm:grid-cols-2 xl:grid-cols-4 gap-1.5 sm:gap-4 lg:gap-6 mb-2 sm:mb-4">
                          {/* Date & Time */}
                          <div className="bg-blue-50 rounded-lg p-1.5 sm:p-4 border border-blue-100">
                            <div className="flex items-center mb-0.5 sm:mb-2">
                              <CalendarDays className="w-2.5 h-2.5 sm:w-4 sm:h-4 mr-0.5 sm:mr-2 text-blue-600" />
                              <span className="font-semibold text-blue-800 text-[10px] sm:text-sm">Date</span>
                            </div>
                            <p className="text-gray-900 font-medium text-[10px] sm:text-base leading-tight">{formatDateUK(outing.date)}</p>
                            <p className="text-gray-600 text-[9px] sm:text-sm mt-0 sm:mt-1">{outing.time || 'TBC'}</p>
                          </div>

                          {/* Registration Deadline */}
                          <div className="bg-yellow-50 rounded-lg p-1.5 sm:p-4 border border-yellow-100">
                            <div className="flex items-center mb-0.5 sm:mb-2">
                              <Clock className="w-2.5 h-2.5 sm:w-4 sm:h-4 mr-0.5 sm:mr-2 text-yellow-600" />
                              <span className="font-semibold text-yellow-800 text-[10px] sm:text-sm">Deadline</span>
                            </div>
                            <p className="text-gray-900 font-medium text-[10px] sm:text-base leading-tight">
                              {daysUntilDeadline === null ? 'TBC' :
                               daysUntilDeadline > 0 ? `${daysUntilDeadline} days` : 'Closed'}
                            </p>
                          </div>

                          {/* Pricing */}
                          <div className="bg-green-50 rounded-lg p-1.5 sm:p-4 border border-green-100">
                            <div className="flex items-center mb-0.5 sm:mb-2">
                              <PoundSterling className="w-2.5 h-2.5 sm:w-4 sm:h-4 mr-0.5 sm:mr-2 text-green-600" />
                              <span className="font-semibold text-green-800 text-[10px] sm:text-sm">Price</span>
                            </div>
                            <p className="text-gray-900 font-medium text-[10px] sm:text-base leading-tight">
                              {outing.memberPrice != null ? `£${outing.memberPrice}` : 'TBC'}
                            </p>
                            {outing.eventType !== 'agm' && (
                              outing.guestsEnabled ? (
                                <p className="text-gray-600 text-[9px] sm:text-xs mt-0 sm:mt-1">
                                  {outing.guestPrice != null ? `Guest: £${outing.guestPrice}` : 'Guest: TBC'}
                                </p>
                              ) : (
                                <p className="text-purple-600 text-[9px] sm:text-xs mt-0 sm:mt-1 font-medium">
                                  Members only
                                </p>
                              )
                            )}
                          </div>

                          {/* Venue - Full width below on mobile, in grid on desktop */}
                          <div className="bg-cyan-50 rounded-lg p-1.5 sm:p-4 border border-cyan-100 col-span-3 sm:col-span-1">
                            <div className="flex items-center mb-0.5 sm:mb-2">
                              <MapPin className="w-2.5 h-2.5 sm:w-4 sm:h-4 mr-0.5 sm:mr-2 text-cyan-600 flex-shrink-0" />
                              <span className="font-semibold text-cyan-700 text-[10px] sm:text-sm">Venue</span>
                            </div>
                            <p className="text-gray-900 font-medium text-[10px] sm:text-base leading-snug break-words">{outing.venue}</p>
                          </div>
                        </div>

                        {/* Compact Booking Status for Mobile - Hidden for draft events */}
                        {outing.status !== 'draft' && (
                          <div className="bg-gray-50 rounded-lg p-2 sm:p-4 border border-gray-200">
                            <div className="flex items-center justify-between mb-2 sm:mb-3">
                              <div className="flex items-center">
                                <Users className="w-3 h-3 sm:w-4 sm:h-4 mr-1 sm:mr-2 text-gray-600" />
                                <span className="font-semibold text-gray-800 text-xs sm:text-sm">Status</span>
                              </div>
                              <span className={`px-1 sm:px-2 py-0.5 sm:py-1 rounded-full text-xs font-medium ${
                                outing.status === 'open' && daysUntilDeadline !== null && daysUntilDeadline > 7 ? 'bg-green-100 text-green-700' :
                                outing.status === 'open' && daysUntilDeadline !== null && daysUntilDeadline > 0 ? 'bg-yellow-100 text-yellow-700' :
                                'bg-red-100 text-red-700'
                              }`}>
                                {outing.status === 'open' && daysUntilDeadline !== null && daysUntilDeadline > 7 ? 'Open' :
                                 outing.status === 'open' && daysUntilDeadline !== null && daysUntilDeadline > 0 ? 'Closing Soon' : 'Closed'}
                              </span>
                            </div>

                            {/* Compact Progress Bar */}
                            <div className="mb-1 sm:mb-2">
                              <div className="flex justify-between text-xs sm:text-sm text-gray-600 mb-1">
                                <span>{totalPeople} booked</span>
                                <span>{availableSpaces} left</span>
                              </div>
                              <div className="w-full bg-gray-200 rounded-full h-2 sm:h-3">
                                <div
                                  className={`h-2 sm:h-3 rounded-full transition-all duration-300 ${
                                    progressPercentage >= 90 ? 'bg-red-500' :
                                    progressPercentage >= 70 ? 'bg-yellow-500' : 'bg-green-500'
                                  }`}
                                  style={{ width: `${Math.min(progressPercentage, 100)}%` }}
                                ></div>
                              </div>
                              <div className="text-center text-xs text-gray-500 mt-0.5 sm:mt-1">
                                {Math.round(progressPercentage)}% full • {outing.capacity} total
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                      
                      {/* Compact Book Now Button */}
                      <div className="flex-shrink-0 lg:ml-8">
                        <div className="text-center lg:text-right">
                          {outing.status === 'open' && registrationOpen ? (
                            <Link href={`/book/${outing.id}`} data-testid="book-now-button">
                              <Button
                                className={`w-full lg:w-auto ${outing.eventType === 'christmas_dinner' ? 'bg-red-600 hover:bg-red-700' : 'bg-green-600 hover:bg-green-700'} text-white font-semibold px-4 sm:px-8 py-2 sm:py-4 rounded-lg shadow-lg hover:shadow-xl transition-all duration-300 text-sm sm:text-lg min-w-[120px] sm:min-w-[140px]`}
                              >
                                Book Now
                              </Button>
                            </Link>
                          ) : (
                            <Button
                              className={`w-full lg:w-auto ${outing.eventType === 'christmas_dinner' ? 'bg-red-600' : 'bg-green-600'} text-white font-semibold px-4 sm:px-8 py-2 sm:py-4 rounded-lg shadow-lg transition-all duration-300 text-sm sm:text-lg min-w-[120px] sm:min-w-[140px] opacity-50 cursor-not-allowed`}
                              disabled
                            >
                              {outing.status === 'draft' ? 'Coming Soon' :
                               outing.status === 'closed' ? 'Reg Closed' :
                               outing.status === 'cancelled' ? 'Cancelled' : 'Reg Closed'}
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          </CardContent>
        </Card>

        {/* Compact My Bookings */}
        <Card data-testid="my-event-bookings" className="shadow-xl border-0 bg-white/80 backdrop-blur-sm">
          <CardHeader className="bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-t-lg p-3 sm:p-6">
            <CardTitle className="text-lg sm:text-2xl flex items-center">
              <Users className="w-4 h-4 sm:w-6 sm:h-6 mr-2 sm:mr-3" />
              My Event Bookings
            </CardTitle>
            <CardDescription className="text-blue-100 text-xs sm:text-base">
              Your booking history and upcoming society events
            </CardDescription>
          </CardHeader>
          <CardContent className="p-3 sm:p-8">
            {userBookings.length === 0 ? (
              <div className="text-center py-8 sm:py-16">
                <div className="bg-gradient-to-br from-gray-100 to-gray-200 rounded-full w-16 h-16 sm:w-24 sm:h-24 flex items-center justify-center mx-auto mb-3 sm:mb-6">
                  <Users className="h-8 w-8 sm:h-12 sm:w-12 text-gray-400" />
                </div>
                <h3 className="text-base sm:text-xl font-semibold text-gray-900 mb-2">No upcoming bookings</h3>
                <p className="text-gray-600 max-w-md mx-auto text-xs sm:text-base">
                  Browse the available events above to book your next society outing.
                </p>
              </div>
            ) : (
              <div className="space-y-3 sm:space-y-6">
                {userBookings.map((booking: any) => {
                  // Parse booking data
                  const guests = JSON.parse(booking.guests || '[]')
                  const memberMeals = JSON.parse(booking.memberMeals || '{}')
                  const guestMeals = JSON.parse(booking.guestMeals || '[]')
                  
                  // Get event-specific styling for booked events
                  const bookingEventConfig = getEventConfig(booking.outing.eventType)
                  
                  return (
                    <div key={booking.id} className={`${bookingEventConfig.colors.cardBg} border-2 ${bookingEventConfig.colors.cardBorder} rounded-xl p-3 sm:p-6 hover:shadow-lg transition-all duration-300`}>
                      <div className="flex flex-col space-y-3 sm:space-y-4">
                        {/* Mobile-First Header Section */}
                        <div className="space-y-3">
                          {/* Event Info */}
                          <div className="flex items-start justify-between">
                            <div className="flex-1 min-w-0">
                              <h4 className="text-base sm:text-xl font-bold text-gray-900 mb-1 sm:mb-2 flex items-center">
                                {React.createElement(bookingEventConfig.icon, { className: `w-3 h-3 sm:w-5 sm:h-5 mr-1 sm:mr-2 flex-shrink-0 ${bookingEventConfig.colors.iconColor}` })}
                                <span className="truncate">{booking.outing.name}</span>
                              </h4>
                              <div className="space-y-0.5 sm:space-y-2 text-gray-600 text-xs sm:text-base">
                                <p className="flex items-start">
                                  <MapPin className="w-3 h-3 sm:w-4 sm:h-4 mr-1 sm:mr-2 text-red-500 flex-shrink-0 mt-0.5" />
                                  <span className="break-words leading-snug">{booking.outing.venue}</span>
                                </p>
                                <p className="flex items-center">
                                  <CalendarDays className="w-3 h-3 sm:w-4 sm:h-4 mr-1 sm:mr-2 text-green-500 flex-shrink-0" />
                                  <span>{formatDateUK(booking.outing.date)} at {booking.outing.time || 'TBC'}</span>
                                </p>
                              </div>
                            </div>
                            
                            {/* Cost Display - Mobile optimized */}
                            <div className="flex-shrink-0 ml-3">
                              <div className="bg-blue-600 text-white rounded-lg p-2 sm:p-4 shadow-md">
                                <div className="text-sm sm:text-2xl font-bold">
                                  £{(booking.costOverride ?? booking.totalCost).toFixed(2)}
                                  {booking.costOverride !== null && (
                                    <span className="ml-1 text-xs sm:text-sm line-through opacity-60">
                                      £{booking.totalCost.toFixed(0)}
                                    </span>
                                  )}
                                </div>
                                <div className="text-xs text-blue-100">
                                  {guests.length === 0 ? 'Solo' : `+${guests.length} guest${guests.length !== 1 ? 's' : ''}`}
                                </div>
                              </div>
                            </div>
                          </div>

                          {/* Payment Reference - Subtle Display */}
                          {booking.paymentReference && (
                            <div className="px-2 py-1 bg-gray-50 border border-gray-200 rounded-lg">
                              <p className="text-xs text-gray-500 text-center">
                                Payment Ref: <span className="font-mono font-semibold text-gray-700">{booking.paymentReference}</span>
                              </p>
                            </div>
                          )}

                          {/* Manage Button - Visible for current events (today or future) */}
                          {isEventDayCurrent(booking.outing.date) && (
                            <div className="w-full">
                              <Link href={`/manage-booking/${booking.id}`}>
                                <Button className="w-full bg-green-600 hover:bg-green-700 text-white shadow-md font-medium py-2 sm:py-1">
                                  <Settings className="w-4 h-4 mr-2" />
                                  Manage Booking
                                </Button>
                              </Link>
                            </div>
                          )}
                        </div>

                        {/* Compact Booking Details */}
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-2 sm:gap-4">
                          {/* Your Details & Meals */}
                          <div className="bg-green-50 rounded-lg p-2 sm:p-4 border border-green-200">
                            <h5 className="font-semibold text-green-800 mb-2 sm:mb-3 flex items-center text-xs sm:text-sm">
                              <Users className="w-3 h-3 sm:w-4 sm:h-4 mr-1 sm:mr-2" />
                              Your Booking
                            </h5>
                            <div className="space-y-1 sm:space-y-2 text-xs sm:text-sm">
                              {booking.outing.eventType !== 'christmas_dinner' && booking.memberHandicap && (
                                <div className="flex justify-between items-center">
                                  <span className="text-gray-600">
                                    {session.user.handicapCut > 0 ? 'Playing:' : 'Handicap:'}
                                  </span>
                                  <span className="font-medium flex items-center gap-1">
                                    {session.user.handicapCut > 0 ? (
                                      <>
                                        {(session.user.handicap - session.user.handicapCut).toFixed(1)}
                                        <span className="inline-flex items-center gap-0.5 text-amber-600">
                                          <Trophy className="w-3 h-3" />
                                          <span className="text-[10px] font-semibold">↓{session.user.handicapCut}</span>
                                        </span>
                                      </>
                                    ) : (
                                      session.user.handicap
                                    )}
                                  </span>
                                </div>
                              )}
                              {memberMeals.starter && (
                                <div>
                                  <span className="text-gray-600 text-xs">Starter:</span>
                                  <p className="font-medium text-xs sm:text-sm leading-tight mt-0.5 sm:mt-1">
                                    {memberMeals.starter}
                                  </p>
                                </div>
                              )}
                              {memberMeals.mainCourse && (
                                <div>
                                  <span className="text-gray-600 text-xs">Main Course:</span>
                                  <p className="font-medium text-xs sm:text-sm leading-tight mt-0.5 sm:mt-1">
                                    {memberMeals.mainCourse}
                                  </p>
                                </div>
                              )}
                              {memberMeals.dessert && (
                                <div>
                                  <span className="text-gray-600 text-xs">Dessert:</span>
                                  <p className="font-medium text-xs sm:text-sm leading-tight mt-0.5 sm:mt-1">
                                    {memberMeals.dessert}
                                  </p>
                                </div>
                              )}
                            </div>
                          </div>

                          {/* Compact Guest Details */}
                          {guests.length > 0 && (
                            <div className="bg-blue-50 rounded-lg p-2 sm:p-4 border border-blue-200">
                              <h5 className="font-semibold text-blue-800 mb-2 sm:mb-3 flex items-center text-xs sm:text-sm">
                                <Users className="w-3 h-3 sm:w-4 sm:h-4 mr-1 sm:mr-2" />
                                Guest{guests.length > 1 ? 's' : ''} ({guests.length})
                              </h5>
                              <div className="space-y-2 sm:space-y-3">
                                {guests.map((guest: any, index: number) => {
                                  const guestMeal = guestMeals[index] || {}
                                  return (
                                    <div key={index} className="bg-white rounded p-2 sm:p-3 border border-blue-100">
                                      <div className="flex justify-between items-center mb-1 sm:mb-2">
                                        <span className="font-medium text-xs sm:text-sm">{guest.name}</span>
                                        {booking.outing.eventType !== 'christmas_dinner' && (
                                          <span className="text-xs text-gray-500">HC: {guest.handicap}</span>
                                        )}
                                      </div>
                                      {(guestMeal.starter || guestMeal.mainCourse || guestMeal.dessert) && (
                                        <div className="space-y-1 sm:space-y-2 text-xs text-gray-600 mt-1 sm:mt-2">
                                          {guestMeal.starter && (
                                            <div>
                                              <span className="text-gray-500">Starter:</span>
                                              <p className="font-medium text-gray-800 leading-tight">
                                                {guestMeal.starter}
                                              </p>
                                            </div>
                                          )}
                                          {guestMeal.mainCourse && (
                                            <div>
                                              <span className="text-gray-500">Main Course:</span>
                                              <p className="font-medium text-gray-800 leading-tight">
                                                {guestMeal.mainCourse}
                                              </p>
                                            </div>
                                          )}
                                          {guestMeal.dessert && (
                                            <div>
                                              <span className="text-gray-500">Dessert:</span>
                                              <p className="font-medium text-gray-800 leading-tight">
                                                {guestMeal.dessert}
                                              </p>
                                            </div>
                                          )}
                                        </div>
                                      )}
                                    </div>
                                  )
                                })}
                              </div>
                            </div>
                          )}
                        </div>

                        {/* Compact Special Requests */}
                        {memberMeals.specialRequests && (
                          <div className="bg-yellow-50 rounded-lg p-2 sm:p-3 border border-yellow-200">
                            <h6 className="font-semibold text-yellow-800 text-xs sm:text-sm mb-1 sm:mb-2">Special Requests:</h6>
                            <p className="text-xs sm:text-sm text-gray-700">{memberMeals.specialRequests}</p>
                          </div>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}

            {/* Previous User Bookings - Subtle and Collapsible */}
            {pastUserBookings.length > 0 && (
              <div className="mt-8 pt-6 border-t border-gray-200">
                <details className="group">
                  <summary className="cursor-pointer list-none">
                    <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors border border-gray-200">
                      <div className="flex items-center">
                        <History className="w-4 h-4 mr-2 text-gray-600" />
                        <h3 className="font-semibold text-gray-700">Previous Bookings</h3>
                        <span className="ml-2 text-sm text-gray-500">({pastUserBookings.length})</span>
                      </div>
                      <div className="text-gray-500 group-open:rotate-180 transition-transform">
                        <ChevronDown className="w-5 h-5" />
                      </div>
                    </div>
                  </summary>
                  
                  <div className="mt-4 space-y-4">
                    {pastUserBookings.map((booking: any) => {
                      const guests = JSON.parse(booking.guests || '[]')
                      const eventConfig = getEventConfig(booking.outing.eventType)
                      const EventIcon = eventConfig.icon

                      return (
                        <div key={booking.id} className="bg-white border border-gray-200 rounded-lg p-4 hover:shadow-md transition-shadow">
                          <div className="space-y-3">
                            {/* Mobile-First Header */}
                            <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start space-y-2 sm:space-y-0">
                              <div className="flex-1">
                                <div className="flex items-center space-x-2 mb-1">
                                  <EventIcon className="w-4 h-4 text-gray-600" />
                                  <h4 className="font-semibold text-gray-900 text-base">{booking.outing.name}</h4>
                                </div>
                                <p className="text-sm text-gray-600">{formatDateUK(booking.outing.date)}</p>
                              </div>
                              <div className="flex flex-row sm:flex-col sm:text-right justify-between sm:justify-start items-center sm:items-end space-x-2 sm:space-x-0">
                                <div className="text-lg font-semibold text-gray-900">
                                  £{(booking.costOverride ?? booking.totalCost).toFixed(2)}
                                  {booking.costOverride !== null && (
                                    <span className="ml-1 text-sm line-through text-gray-400">
                                      £{booking.totalCost.toFixed(0)}
                                    </span>
                                  )}
                                </div>
                                <span className="text-xs bg-green-100 text-green-800 px-2 py-1 rounded whitespace-nowrap">
                                  Attended
                                </span>
                              </div>
                            </div>
                            
                            {/* Mobile-Optimized Details */}
                            <div className="flex justify-between items-center pt-2 border-t text-sm text-gray-600">
                              <div className="flex items-center">
                                <Users className="w-4 h-4 mr-1 text-gray-500" />
                                <span>{1 + guests.length} people</span>
                              </div>
                              <div className="text-xs text-gray-500">
                                Event completed
                              </div>
                            </div>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </details>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
} 