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
import { CalendarDays, Users, PoundSterling, UserCog, Trophy, Plus, TreePine, UserCheck, ChevronDown, ChevronRight, History, CreditCard, Swords, MapPin, ClipboardList, ClipboardCheck, Clock, Scissors, Activity } from 'lucide-react'
import { ManageOutingButton } from '@/components/manage-outing-button'
import { formatDateUK } from '@/lib/utils'

// Helper function to get event-specific styling and icons
function getEventConfig(eventType: string) {
  switch (eventType) {
    case 'agm':
      return {
        icon: UserCheck,
        colors: {
          bg: 'from-blue-600 to-indigo-600',
          iconColor: 'text-blue-300'
        },
        displayName: 'AGM'
      }
    case 'christmas_dinner':
      return {
        icon: TreePine,
        colors: {
          bg: 'from-red-700 to-red-500',
          iconColor: 'text-yellow-300'
        },
        displayName: 'Christmas Dinner'
      }
    default:
      return {
        icon: Trophy,
        colors: {
          bg: 'from-green-600 to-emerald-600',
          iconColor: 'text-yellow-300'
        },
        displayName: 'Golf Outing'
      }
  }
}

export default async function AdminDashboard() {
  const session = await getServerSession(authOptions)

  if (!session || session.user.role !== 'admin') {
    redirect('/auth/signin')
  }

  // Fetch dashboard data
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

  // Separate upcoming and past outings
  // Use start of today (midnight) so today's outings stay in "upcoming" until tomorrow
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const upcomingOutings = allOutings.filter(outing => new Date(outing.date) >= today).reverse() // Reverse to show earliest upcoming first
  const pastOutings = allOutings.filter(outing => new Date(outing.date) < today).slice(0, 5) // Limit to last 5 past events

  // Separate open vs draft outings
  const openOutings = upcomingOutings.filter(outing => outing.status === 'open')
  const draftOutings = upcomingOutings.filter(outing => outing.status === 'draft')

  const totalMembers = await prisma.user.count({
    where: {
      role: 'member'
    }
  })

  // Count pending matchplay matches (matches without a winner in active competitions)
  const pendingMatches = await prisma.match.count({
    where: {
      winnerId: null,
      competition: {
        status: { in: ['draw_made', 'in_progress'] }
      },
      // Only count matches where both players are assigned (not byes or waiting for opponent)
      player1Id: { not: null },
      player2Id: { not: null }
    }
  })

  const totalOwed = await prisma.booking.aggregate({
    where: {
      paymentStatus: 'pending'
    },
    _sum: {
      totalCost: true
    }
  })

  const subscriptionStats = await prisma.user.groupBy({
    by: ['subscriptionPaid'],
    where: {
      role: 'member'
    },
    _count: {
      subscriptionPaid: true
    }
  })

  const paidMembers = subscriptionStats.find(stat => stat.subscriptionPaid)?._count.subscriptionPaid || 0
  const unpaidMembers = subscriptionStats.find(stat => !stat.subscriptionPaid)?._count.subscriptionPaid || 0

  // Count scorecards pending admin approval
  const pendingApproval = await prisma.score.count({
    where: {
      enteredByMember: true,
      isVerified: false,
      totalPoints: { not: null }
    }
  })

  // Count past golf outings needing scores
  const outingsNeedingScores = await prisma.outing.count({
    where: {
      eventType: 'golf_outing',
      date: { lt: today },
      scoresStatus: { in: ['no_scores', 'partial'] }
    }
  })

  // Fetch active competitions
  const activeCompetitions = await prisma.competition.findMany({
    where: {
      status: { in: ['open', 'draw_made', 'in_progress'] }
    },
    include: {
      _count: {
        select: {
          entries: { where: { withdrawn: false } },
          matches: true
        }
      }
    },
    orderBy: { startDate: 'asc' },
    take: 3
  })

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 via-white to-emerald-50">
      <ScrollToTop />

      {/* Header */}
      <div className="bg-gradient-to-r from-green-800 via-green-700 to-emerald-800 shadow-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-4">
            <div className="flex items-center space-x-3">
              <Image
                src="/image-640x886.png"
                alt="Irish Golf Society Scotland Logo"
                width={40}
                height={55}
                priority
                className="sm:w-[50px] sm:h-[69px] rounded-lg shadow-md"
              />
              <div>
                <h1 className="text-lg sm:text-xl font-bold text-white">Irish Golf Society Scotland</h1>
                <p data-testid="admin-dashboard-header" className="text-green-200 text-xs sm:text-sm">Admin Dashboard</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Link href="/admin/members" className="hidden sm:block">
                <Button variant="outline" size="sm" className="bg-white/10 border-white/30 text-white hover:bg-white/20 h-9">
                  <UserCog className="w-4 h-4 mr-1" />
                  Members
                </Button>
              </Link>
              <Link href="/admin/competitions" className="hidden sm:block">
                <Button variant="outline" size="sm" className="bg-white/10 border-white/30 text-white hover:bg-white/20 h-9">
                  <Trophy className="w-4 h-4 mr-1" />
                  Competitions
                </Button>
              </Link>
              <Link href="/admin/courses" className="hidden lg:block">
                <Button variant="outline" size="sm" className="bg-white/10 border-white/30 text-white hover:bg-white/20 h-9">
                  <MapPin className="w-4 h-4 mr-1" />
                  Courses
                </Button>
              </Link>
              <Link href="/admin/cuts" className="hidden lg:block">
                <Button variant="outline" size="sm" className="bg-white/10 border-white/30 text-white hover:bg-white/20 h-9">
                  <Scissors className="w-4 h-4 mr-1" />
                  Cuts
                </Button>
              </Link>
              <Link href="/admin/logins" className="hidden lg:block">
                <Button variant="outline" size="sm" className="bg-white/10 border-white/30 text-white hover:bg-white/20 h-9">
                  <Activity className="w-4 h-4 mr-1" />
                  Activity
                </Button>
              </Link>
              <Link href="/admin/outings/create" className="hidden sm:block" data-testid="create-outing-link">
                <Button size="sm" className="bg-emerald-600 hover:bg-emerald-700 text-white h-9">
                  <Plus className="w-4 h-4 mr-1" />
                  New Outing
                </Button>
              </Link>
              <ClientUserMenu variant="header" />
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-12">
        {/* Mobile-Optimized Admin Stats Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-4 gap-3 sm:gap-3 lg:gap-4 mb-8 sm:mb-8 lg:mb-12">
          <Card className="shadow-xl border-0 bg-white/80 backdrop-blur-sm hover:shadow-2xl transition-all duration-300">
            <CardHeader className="bg-gradient-to-r from-green-600 to-emerald-600 text-white rounded-t-lg p-2 sm:p-3 lg:p-4">
              <CardTitle className="text-xs sm:text-sm font-medium flex items-center justify-center lg:justify-start">
                <CalendarDays className="w-3 h-3 sm:w-4 sm:h-4 mr-1 sm:mr-2" />
                Open
              </CardTitle>
            </CardHeader>
            <CardContent className="p-3 sm:p-4 lg:p-6 text-center lg:text-left">
              <div className="text-lg sm:text-2xl lg:text-3xl font-bold text-gray-900">{openOutings.length}</div>
              <p className="text-xs sm:text-sm text-gray-600">Bookable</p>
            </CardContent>
          </Card>

          <Card className="shadow-xl border-0 bg-white/80 backdrop-blur-sm hover:shadow-2xl transition-all duration-300">
            <CardHeader className="bg-gradient-to-r from-blue-500 to-blue-600 text-white rounded-t-lg p-2 sm:p-3 lg:p-4">
              <CardTitle className="text-xs sm:text-sm font-medium flex items-center justify-center lg:justify-start">
                <CalendarDays className="w-3 h-3 sm:w-4 sm:h-4 mr-1 sm:mr-2" />
                Draft
              </CardTitle>
            </CardHeader>
            <CardContent className="p-3 sm:p-4 lg:p-6 text-center lg:text-left">
              <div className="text-lg sm:text-2xl lg:text-3xl font-bold text-gray-900">{draftOutings.length}</div>
              <p className="text-xs sm:text-sm text-gray-600">Coming soon</p>
            </CardContent>
          </Card>

          <Card className="shadow-xl border-0 bg-white/80 backdrop-blur-sm hover:shadow-2xl transition-all duration-300">
            <CardHeader className="bg-gradient-to-r from-indigo-600 to-purple-600 text-white rounded-t-lg p-2 sm:p-3 lg:p-4">
              <CardTitle className="text-xs sm:text-sm font-medium flex items-center justify-center lg:justify-start">
                <Users className="w-3 h-3 sm:w-4 sm:h-4 mr-1 sm:mr-2" />
                Members
              </CardTitle>
            </CardHeader>
            <CardContent className="p-3 sm:p-4 lg:p-6 text-center lg:text-left">
              <div className="text-lg sm:text-2xl lg:text-3xl font-bold text-gray-900">{totalMembers}</div>
              <p className="text-xs sm:text-sm text-gray-600">Registered</p>
            </CardContent>
          </Card>

          <Card className="shadow-xl border-0 bg-white/80 backdrop-blur-sm hover:shadow-2xl transition-all duration-300">
            <CardHeader className="bg-gradient-to-r from-amber-500 to-orange-500 text-white rounded-t-lg p-2 sm:p-3 lg:p-4">
              <CardTitle className="text-xs sm:text-sm font-medium flex items-center justify-center lg:justify-start">
                <Swords className="w-3 h-3 sm:w-4 sm:h-4 mr-1 sm:mr-2" />
                Matches
              </CardTitle>
            </CardHeader>
            <CardContent className="p-3 sm:p-4 lg:p-6 text-center lg:text-left">
              <div className="text-lg sm:text-2xl lg:text-3xl font-bold text-gray-900">{pendingMatches}</div>
              <p className="text-xs sm:text-sm text-gray-600">Pending</p>
            </CardContent>
          </Card>

          <Card className="shadow-xl border-0 bg-white/80 backdrop-blur-sm hover:shadow-2xl transition-all duration-300">
            <CardHeader className="bg-gradient-to-r from-red-600 to-rose-600 text-white rounded-t-lg p-2 sm:p-3 lg:p-4">
              <CardTitle className="text-xs sm:text-sm font-medium flex items-center justify-center lg:justify-start">
                <PoundSterling className="w-3 h-3 sm:w-4 sm:h-4 mr-1 sm:mr-2" />
                Owed
              </CardTitle>
            </CardHeader>
            <CardContent className="p-3 sm:p-4 lg:p-6 text-center lg:text-left">
              <div className="text-lg sm:text-2xl lg:text-3xl font-bold text-gray-900">£{totalOwed._sum.totalCost?.toFixed(0) || '0'}</div>
              <p className="text-xs sm:text-sm text-gray-600">Unpaid</p>
            </CardContent>
          </Card>

          <Card className="shadow-xl border-0 bg-white/80 backdrop-blur-sm hover:shadow-2xl transition-all duration-300">
            <CardHeader className="bg-gradient-to-r from-teal-600 to-cyan-600 text-white rounded-t-lg p-2 sm:p-3 lg:p-4">
              <CardTitle className="text-xs sm:text-sm font-medium flex items-center justify-center lg:justify-start">
                <CreditCard className="w-3 h-3 sm:w-4 sm:h-4 mr-1 sm:mr-2" />
                Subs Paid
              </CardTitle>
            </CardHeader>
            <CardContent className="p-3 sm:p-4 lg:p-6 text-center lg:text-left">
              <div className="text-lg sm:text-2xl lg:text-3xl font-bold text-gray-900">{paidMembers}/{totalMembers}</div>
              <p className="text-xs sm:text-sm text-gray-600">{Math.round((paidMembers / totalMembers) * 100)}% paid</p>
            </CardContent>
          </Card>

          <Card className="shadow-xl border-0 bg-white/80 backdrop-blur-sm hover:shadow-2xl transition-all duration-300">
            <CardHeader className="bg-gradient-to-r from-rose-500 to-pink-600 text-white rounded-t-lg p-2 sm:p-3 lg:p-4">
              <CardTitle className="text-xs sm:text-sm font-medium flex items-center justify-center lg:justify-start">
                <ClipboardCheck className="w-3 h-3 sm:w-4 sm:h-4 mr-1 sm:mr-2" />
                Approval
              </CardTitle>
            </CardHeader>
            <CardContent className="p-3 sm:p-4 lg:p-6 text-center lg:text-left">
              <div className="text-lg sm:text-2xl lg:text-3xl font-bold text-gray-900">{pendingApproval}</div>
              <p className="text-xs sm:text-sm text-gray-600">Scores pending</p>
            </CardContent>
          </Card>

          <Card className="shadow-xl border-0 bg-white/80 backdrop-blur-sm hover:shadow-2xl transition-all duration-300">
            <CardHeader className="bg-gradient-to-r from-slate-500 to-slate-600 text-white rounded-t-lg p-2 sm:p-3 lg:p-4">
              <CardTitle className="text-xs sm:text-sm font-medium flex items-center justify-center lg:justify-start">
                <ClipboardList className="w-3 h-3 sm:w-4 sm:h-4 mr-1 sm:mr-2" />
                Scores
              </CardTitle>
            </CardHeader>
            <CardContent className="p-3 sm:p-4 lg:p-6 text-center lg:text-left">
              <div className="text-lg sm:text-2xl lg:text-3xl font-bold text-gray-900">{outingsNeedingScores}</div>
              <p className="text-xs sm:text-sm text-gray-600">Outings need entry</p>
            </CardContent>
          </Card>
        </div>

        {/* Competitions Quick Card */}
        {activeCompetitions.length > 0 && (
          <Card className="shadow-xl border-0 bg-white/80 backdrop-blur-sm mb-8 border-2 border-amber-200">
            <CardHeader className="bg-gradient-to-r from-amber-600 to-orange-600 text-white rounded-t-lg p-4 sm:p-6">
              <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center space-y-2 sm:space-y-0">
                <div>
                  <CardTitle className="text-xl sm:text-2xl flex items-center">
                    <Trophy className="w-5 h-5 sm:w-6 sm:h-6 mr-2 sm:mr-3" />
                    Active Competitions
                  </CardTitle>
                  <CardDescription className="text-amber-100 text-sm sm:text-base">
                    Matchplay tournaments in progress
                  </CardDescription>
                </div>
                <Link href="/admin/competitions">
                  <Button className="bg-white/20 hover:bg-white/30 text-white border-white/30">
                    Manage All
                  </Button>
                </Link>
              </div>
            </CardHeader>
            <CardContent className="p-4 sm:p-6">
              <div className="space-y-3">
                {activeCompetitions.map((comp: any, index: number) => {
                  // Alternate colors for visual distinction
                  const cardColors = [
                    { bg: 'bg-emerald-50', border: 'border-emerald-200 hover:border-emerald-400', icon: 'bg-emerald-100', accent: 'text-emerald-700' },
                    { bg: 'bg-blue-50', border: 'border-blue-200 hover:border-blue-400', icon: 'bg-blue-100', accent: 'text-blue-700' },
                    { bg: 'bg-amber-50', border: 'border-amber-200 hover:border-amber-400', icon: 'bg-amber-100', accent: 'text-amber-700' },
                  ]
                  const colors = cardColors[index % cardColors.length]

                  return (
                    <Link key={comp.id} href={`/admin/competitions/${comp.id}`}>
                      <div className={`p-3 sm:p-4 ${colors.bg} border-2 ${colors.border} rounded-lg hover:shadow-md transition-all cursor-pointer`}>
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
                            <div className={`p-1.5 sm:p-2 ${colors.icon} rounded-lg flex-shrink-0`}>
                              <Trophy className="w-4 h-4 sm:w-5 sm:h-5 text-yellow-600" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <h4 className="font-semibold text-gray-800 text-sm sm:text-base truncate">{comp.name}</h4>
                              <div className="flex items-center gap-2 sm:gap-3 text-xs sm:text-sm text-gray-600 mt-0.5">
                                <span className="flex items-center whitespace-nowrap">
                                  <Users className="w-3 h-3 mr-0.5 sm:mr-1 flex-shrink-0" />
                                  <span>{comp._count.entries}</span>
                                </span>
                                {comp._count.matches > 0 && (
                                  <span className="flex items-center whitespace-nowrap">
                                    <Swords className="w-3 h-3 mr-0.5 sm:mr-1 flex-shrink-0" />
                                    <span>{comp._count.matches}</span>
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                          <span className={`text-xs px-2 py-1 rounded-full font-medium whitespace-nowrap flex-shrink-0 ${
                            comp.status === 'open' ? 'bg-green-100 text-green-700 border border-green-200' :
                            comp.status === 'draw_made' ? 'bg-blue-100 text-blue-700 border border-blue-200' :
                            'bg-amber-100 text-amber-700 border border-amber-200'
                          }`}>
                            {comp.status === 'open' ? 'Open' :
                             comp.status === 'draw_made' ? 'Draw' : 'Active'}
                          </span>
                        </div>
                      </div>
                    </Link>
                  )
                })}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Enhanced Outings List */}
        <Card className="shadow-xl border-0 bg-white/80 backdrop-blur-sm">
          <CardHeader className="bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-t-lg p-4 sm:p-6">
            <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center space-y-2 sm:space-y-0">
              <div>
                <CardTitle data-testid="upcoming-outings-header" className="text-xl sm:text-2xl flex items-center">
                  <CalendarDays className="w-5 h-5 sm:w-6 sm:h-6 mr-2 sm:mr-3" />
                  Upcoming Outings
                </CardTitle>
                <CardDescription className="text-blue-100 text-xs sm:text-sm">
                  Events open for booking
                </CardDescription>
              </div>
              <div className="flex items-center space-x-2 text-blue-100">
                <div className="bg-blue-500/30 rounded-lg px-3 py-1 text-sm">
                  {upcomingOutings.length} Active Event{upcomingOutings.length !== 1 ? 's' : ''}
                </div>
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-4 sm:p-8">
            {upcomingOutings.length === 0 ? (
              <div className="text-center py-12 sm:py-16">
                <div className="bg-gradient-to-br from-gray-100 to-gray-200 rounded-full w-20 h-20 sm:w-24 sm:h-24 flex items-center justify-center mx-auto mb-4 sm:mb-6">
                  <CalendarDays className="h-10 w-10 sm:h-12 sm:w-12 text-gray-400" />
                </div>
                <h3 className="text-lg sm:text-xl font-semibold text-gray-900 mb-2">No upcoming outings</h3>
                <p className="text-gray-600 mb-4 sm:mb-6 max-w-md mx-auto text-sm sm:text-base">
                  Create your first golf outing to start managing bookings and events.
                </p>
                <Link href="/admin/outings/create">
                  <Button className="bg-blue-600 hover:bg-blue-700 text-white px-6 sm:px-8 py-3 rounded-lg shadow-lg">
                    <Plus className="w-4 h-4 mr-2" />
                    Create First Outing
                  </Button>
                </Link>
              </div>
            ) : (
              <div className="space-y-4">
                {upcomingOutings.map((outing: any) => {
                  // Calculate total people (members + guests) not just bookings
                  const totalPeople = outing.bookings.reduce((total: number, booking: any) => {
                    const guests = JSON.parse(booking.guests || '[]')
                    return total + 1 + guests.length // 1 member + number of guests
                  }, 0)
                  const availableSpaces = outing.capacity - totalPeople
                  const progressPercentage = (totalPeople / outing.capacity) * 100
                  const totalRevenue = outing.bookings.reduce((sum: number, booking: any) => sum + booking.totalCost, 0)

                  // Get event-specific configuration
                  const eventConfig = getEventConfig(outing.eventType)
                  const EventIcon = eventConfig.icon

                  return (
                    <div key={outing.id} className="bg-white border border-gray-200 rounded-xl overflow-hidden shadow-md hover:shadow-lg transition-all">
                      {/* Compact Header */}
                      <div className={`bg-gradient-to-r ${eventConfig.colors.bg} p-3 sm:p-4`}>
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0 flex-1">
                            <EventIcon className={`w-5 h-5 flex-shrink-0 ${eventConfig.colors.iconColor}`} />
                            <h3 className="font-bold text-white text-base sm:text-lg">{outing.name}</h3>
                          </div>
                          <div className="flex items-center gap-2 flex-shrink-0">
                            {outing.memberPrice === 0 && (outing.guestPrice === 0 || outing.guestPrice === null) ? (
                              <span className="text-xs bg-white/20 px-2 py-1 rounded text-white whitespace-nowrap">TBC</span>
                            ) : (
                              <span className="text-xs bg-white/20 px-2 py-1 rounded text-white whitespace-nowrap">
                                £{outing.memberPrice}{outing.guestPrice !== null && outing.eventType !== 'agm' ? `/${outing.guestPrice}` : ''}
                              </span>
                            )}
                            <ManageOutingButton outingId={outing.id} />
                          </div>
                        </div>
                      </div>

                      {/* Content */}
                      <div className="p-3 sm:p-4">
                        {/* Stats Grid - 4 cols */}
                        <div className="grid grid-cols-4 gap-2 sm:gap-4 mb-3">
                          <div className="text-center p-2 sm:p-4 bg-blue-50 rounded-lg">
                            <CalendarDays className="w-4 h-4 sm:w-6 sm:h-6 mx-auto text-blue-600 mb-1" />
                            <p className="text-xs sm:text-sm font-semibold text-gray-900">{new Date(outing.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</p>
                            <p className="text-[10px] sm:text-xs text-gray-500">{outing.time}</p>
                          </div>
                          <div className="text-center p-2 sm:p-4 bg-green-50 rounded-lg">
                            <Users className="w-4 h-4 sm:w-6 sm:h-6 mx-auto text-green-600 mb-1" />
                            <p className="text-xs sm:text-sm font-semibold text-gray-900">{totalPeople}/{outing.capacity}</p>
                            <p className="text-[10px] sm:text-xs text-gray-500">{availableSpaces} left</p>
                          </div>
                          <div className="text-center p-2 sm:p-4 bg-amber-50 rounded-lg">
                            <PoundSterling className="w-4 h-4 sm:w-6 sm:h-6 mx-auto text-amber-600 mb-1" />
                            <p className="text-xs sm:text-sm font-semibold text-gray-900">£{totalRevenue.toFixed(0)}</p>
                            <p className="text-[10px] sm:text-xs text-gray-500">{outing.bookings.length} bookings</p>
                          </div>
                          <div className="text-center p-2 sm:p-4 bg-red-50 rounded-lg">
                            <Clock className="w-4 h-4 sm:w-6 sm:h-6 mx-auto text-red-600 mb-1" />
                            <p className="text-xs sm:text-sm font-semibold text-gray-900">
                              {outing.status === 'draft' || !outing.registrationDeadline || new Date(outing.registrationDeadline).getFullYear() < 2020
                                ? 'TBC'
                                : new Date(outing.registrationDeadline).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}
                            </p>
                            <p className="text-[10px] sm:text-xs text-gray-500">Deadline</p>
                          </div>
                        </div>

                        {/* Progress Bar */}
                        <div className="flex items-center gap-2 mb-2">
                          <div className="flex-1 bg-gray-200 rounded-full h-2">
                            <div
                              className={`h-2 rounded-full transition-all ${
                                progressPercentage >= 90 ? 'bg-red-500' :
                                progressPercentage >= 70 ? 'bg-amber-500' : 'bg-green-500'
                              }`}
                              style={{ width: `${Math.min(progressPercentage, 100)}%` }}
                            ></div>
                          </div>
                          <span className="text-xs font-medium text-gray-500 w-10 text-right">{Math.round(progressPercentage)}%</span>
                        </div>

                        {/* Venue */}
                        <p className="text-xs text-gray-500 truncate mb-3">📍 {outing.venue}</p>

                        {/* Booking Details - Collapsible */}
                        {outing.bookings.length > 0 && (
                          <details className="group border-t border-gray-100 pt-3">
                            <summary className="cursor-pointer list-none">
                              <div className="flex items-center justify-between p-2 bg-blue-50 rounded-lg hover:bg-blue-100 transition-colors">
                                <span className="text-xs font-medium text-blue-900 flex items-center">
                                  <Users className="w-3.5 h-3.5 mr-1.5" />
                                  {outing.bookings.length} bookings ({totalPeople} people)
                                </span>
                                <ChevronDown className="w-4 h-4 text-blue-600 group-open:rotate-180 transition-transform" />
                              </div>
                            </summary>
                            <div className="mt-3 space-y-2 max-h-64 overflow-y-auto">
                              {outing.bookings.map((booking: any) => {
                                const guests = JSON.parse(booking.guests || '[]')
                                return (
                                  <div key={booking.id} className="bg-gray-50 rounded-lg p-2 sm:p-3">
                                    <div className="flex items-center justify-between">
                                      <div className="flex items-center gap-2 min-w-0">
                                        <div className="w-7 h-7 bg-gradient-to-br from-green-400 to-blue-500 rounded-full flex items-center justify-center flex-shrink-0">
                                          <span className="text-white font-bold text-[10px]">
                                            {booking.user.name.split(' ').map((n: string) => n[0]).join('')}
                                          </span>
                                        </div>
                                        <div className="min-w-0">
                                          <p className="text-xs font-semibold text-gray-900 truncate">{booking.user.name}</p>
                                          <p className="text-[10px] text-gray-500">
                                            {guests.length > 0 ? `+${guests.length} guest${guests.length > 1 ? 's' : ''}` : 'No guests'}
                                          </p>
                                        </div>
                                      </div>
                                      <span className="text-xs font-semibold text-green-700 bg-green-100 px-2 py-0.5 rounded-full whitespace-nowrap">
                                        £{booking.totalCost.toFixed(0)}
                                      </span>
                                    </div>
                                  </div>
                                )
                              })}
                            </div>
                          </details>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Past Outings Section */}
        {pastOutings.length > 0 && (
          <Card className="shadow-lg border-0 bg-white/80 backdrop-blur-sm mt-6">
            <CardContent className="p-3 sm:p-4">
              <details className="group">
                <summary className="cursor-pointer list-none">
                  <div className="flex items-center justify-between p-2 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors">
                    <div className="flex items-center">
                      <History className="w-4 h-4 mr-2 text-gray-600" />
                      <h3 className="font-semibold text-gray-700 text-sm">Previous Outings</h3>
                      <span className="ml-2 text-xs text-gray-500">({pastOutings.length})</span>
                    </div>
                    <ChevronDown className="w-4 h-4 text-gray-500 group-open:rotate-180 transition-transform" />
                  </div>
                </summary>

                <p className="mt-2 text-xs text-gray-500 flex items-center px-1">
                  <span>Tap any event to view details and manage bookings</span>
                </p>
                <div className="mt-2 space-y-2">
                  {pastOutings.map((outing: any) => {
                    const totalPeople = outing.bookings.reduce((total: number, booking: any) => {
                      const guests = JSON.parse(booking.guests || '[]')
                      return total + 1 + guests.length
                    }, 0)
                    const totalRevenue = outing.bookings.reduce((sum: number, booking: any) => sum + booking.totalCost, 0)
                    const unpaidCount = outing.bookings.filter((b: any) => b.paymentStatus === 'pending').length
                    const eventConfig = getEventConfig(outing.eventType)
                    const EventIcon = eventConfig.icon

                    return (
                      <Link key={outing.id} href={`/admin/bookings/${outing.id}`}>
                        <div className={`bg-white border-2 rounded-lg p-3 hover:shadow-md hover:border-blue-400 transition-all cursor-pointer group ${unpaidCount > 0 ? 'border-red-200 bg-red-50/50 hover:border-red-400' : 'border-gray-200'}`}>
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0 flex-1">
                              <EventIcon className="w-4 h-4 text-gray-500 flex-shrink-0" />
                              <div className="min-w-0">
                                <h4 className="font-medium text-gray-800 text-sm truncate">{outing.name}</h4>
                                <p className="text-xs text-gray-500">{new Date(outing.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</p>
                              </div>
                            </div>
                            <div className="flex items-center gap-2 flex-shrink-0">
                              <span className="text-xs text-gray-500">{totalPeople} booked</span>
                              <span className="text-xs font-medium text-green-700">£{totalRevenue.toFixed(0)}</span>
                              {unpaidCount > 0 && (
                                <span className="text-xs font-semibold text-red-700 bg-red-100 px-2 py-0.5 rounded-full">
                                  {unpaidCount} unpaid
                                </span>
                              )}
                              <ChevronRight className="w-4 h-4 text-gray-400 group-hover:text-blue-500 transition-colors flex-shrink-0" />
                            </div>
                          </div>
                        </div>
                      </Link>
                    )
                  })}
                </div>
              </details>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  )
} 