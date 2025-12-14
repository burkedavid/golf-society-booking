import { redirect } from 'next/navigation'
import { getServerSession } from 'next-auth'
import Link from 'next/link'
import Image from 'next/image'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { ClientUserMenu } from '@/components/client-user-menu'
import { CalendarDays, Users, PoundSterling, UserCog, Trophy, Star, TrendingUp, Settings, Plus, TreePine, UserCheck, ChevronDown, ChevronUp, History, CreditCard, Swords, MapPin, ClipboardList, ClipboardCheck } from 'lucide-react'
import { UserMenu } from '@/components/user-menu'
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

  const totalRevenue = await prisma.booking.aggregate({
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
                  className="sm:w-[60px] sm:h-[83px] rounded-lg shadow-md bg-white p-1"
                />
              </div>
              <div>
                <h1 className="text-xl sm:text-3xl font-bold text-white flex items-center">
                  <Settings className="w-5 h-5 sm:w-8 sm:h-8 mr-2 sm:mr-3 text-yellow-400" />
                  <span className="hidden sm:inline">Admin Dashboard</span>
                  <span className="sm:hidden">Admin</span>
                </h1>
                <p className="text-green-100 text-sm sm:text-lg hidden sm:block">Irish Golf Society Scotland - Management Portal</p>
              </div>
            </div>
            <div className="flex items-center space-x-2 sm:space-x-6">
              <div className="text-right text-xs text-green-100 bg-green-900/30 rounded-lg p-1 sm:p-2 backdrop-blur-sm">
                <div className="flex items-center">
                  <Star className="w-3 h-3 mr-1 text-yellow-400" />
                  <span className="hidden sm:inline">Admin #{session.user.memberNumber}</span>
                  <span className="sm:hidden">#{session.user.memberNumber}</span>
                </div>
              </div>
              <Link href="/admin/members" className="hidden sm:block">
                <Button variant="outline" className="bg-white/10 border-white/30 text-white hover:bg-white/20">
                  <UserCog className="w-4 h-4 mr-2" />
                  Members
                </Button>
              </Link>
              <Link href="/admin/competitions" className="hidden sm:block">
                <Button variant="outline" className="bg-white/10 border-white/30 text-white hover:bg-white/20">
                  <Trophy className="w-4 h-4 mr-2" />
                  Competitions
                </Button>
              </Link>
              <Link href="/admin/courses" className="hidden lg:block">
                <Button variant="outline" className="bg-white/10 border-white/30 text-white hover:bg-white/20">
                  <MapPin className="w-4 h-4 mr-2" />
                  Courses
                </Button>
              </Link>
              <Link href="/admin/outings/create" className="hidden sm:block">
                <Button className="bg-emerald-600 hover:bg-emerald-700 text-white shadow-lg border border-emerald-500">
                  <Plus className="w-4 h-4 mr-2" />
                  Create Outing
                </Button>
              </Link>
              <ClientUserMenu variant="header" />
            </div>
          </div>
        </div>
      </div>

      {/* Hero Section */}
      <div className="bg-gradient-to-r from-green-600 via-emerald-600 to-teal-600 text-white py-6 sm:py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h2 className="text-xl sm:text-2xl font-bold">
                Welcome back, {session.user.name?.split(' ')[0]}
              </h2>
              <p className="text-green-100 text-sm sm:text-base mt-1">
                {new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
              </p>
            </div>
            <div className="flex items-center gap-3 text-sm">
              {pendingApproval > 0 && (
                <div className="bg-white/20 backdrop-blur-sm rounded-lg px-3 py-2 flex items-center gap-2">
                  <span className="w-2 h-2 bg-yellow-400 rounded-full animate-pulse"></span>
                  <span>{pendingApproval} score{pendingApproval !== 1 ? 's' : ''} to approve</span>
                </div>
              )}
              {openOutings.length > 0 && (
                <div className="hidden sm:flex bg-white/20 backdrop-blur-sm rounded-lg px-3 py-2 items-center gap-2">
                  <span className="w-2 h-2 bg-green-300 rounded-full"></span>
                  <span>{openOutings.length} open outing{openOutings.length !== 1 ? 's' : ''}</span>
                </div>
              )}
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
            <CardHeader className="bg-gradient-to-r from-yellow-600 to-orange-600 text-white rounded-t-lg p-2 sm:p-3 lg:p-4">
              <CardTitle className="text-xs sm:text-sm font-medium flex items-center justify-center lg:justify-start">
                <PoundSterling className="w-3 h-3 sm:w-4 sm:h-4 mr-1 sm:mr-2" />
                Revenue
              </CardTitle>
            </CardHeader>
            <CardContent className="p-3 sm:p-4 lg:p-6 text-center lg:text-left">
              <div className="text-lg sm:text-2xl lg:text-3xl font-bold text-gray-900">£{totalRevenue._sum.totalCost?.toFixed(2) || '0.00'}</div>
              <p className="text-xs sm:text-sm text-gray-600">All time</p>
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
          <Card className="shadow-xl border-0 bg-white/80 backdrop-blur-sm mb-8 border-2 border-purple-200">
            <CardHeader className="bg-gradient-to-r from-purple-600 to-indigo-600 text-white rounded-t-lg p-4 sm:p-6">
              <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center space-y-2 sm:space-y-0">
                <div>
                  <CardTitle className="text-xl sm:text-2xl flex items-center">
                    <Trophy className="w-5 h-5 sm:w-6 sm:h-6 mr-2 sm:mr-3" />
                    Active Competitions
                  </CardTitle>
                  <CardDescription className="text-purple-100 text-sm sm:text-base">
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
                {activeCompetitions.map((comp: any) => (
                  <Link key={comp.id} href={`/admin/competitions/${comp.id}`}>
                    <div className="p-4 bg-emerald-50 border border-emerald-100 rounded-lg hover:shadow-md hover:border-emerald-300 transition-all cursor-pointer">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <div className="p-2 bg-emerald-100 rounded-lg">
                            <Trophy className="w-5 h-5 text-yellow-600" />
                          </div>
                          <div>
                            <h4 className="font-semibold text-gray-800">{comp.name}</h4>
                            <div className="flex items-center gap-4 text-sm text-gray-600 mt-1">
                              <div className="flex items-center">
                                <Users className="w-3 h-3 mr-1" />
                                {comp._count.entries} entries
                              </div>
                              {comp._count.matches > 0 && (
                                <div className="flex items-center">
                                  <Swords className="w-3 h-3 mr-1" />
                                  {comp._count.matches} matches
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                        <span className={`text-xs px-2 py-1 rounded whitespace-nowrap ${
                          comp.status === 'open' ? 'bg-green-100 text-green-700' :
                          comp.status === 'draw_made' ? 'bg-blue-100 text-blue-700' :
                          'bg-amber-100 text-amber-700'
                        }`}>
                          {comp.status === 'open' ? 'Open' :
                           comp.status === 'draw_made' ? 'Draw Made' : 'In Progress'}
                        </span>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Enhanced Outings List */}
        <Card className="shadow-xl border-0 bg-white/80 backdrop-blur-sm">
          <CardHeader className="bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-t-lg p-4 sm:p-6">
            <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center space-y-2 sm:space-y-0">
              <div>
                <CardTitle className="text-xl sm:text-2xl flex items-center">
                  <CalendarDays className="w-5 h-5 sm:w-6 sm:h-6 mr-2 sm:mr-3" />
                  Upcoming Outings
                </CardTitle>
                <CardDescription className="text-blue-100 text-sm sm:text-base">
                  Manage your golf outings and view detailed booking information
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
              <div className="space-y-6 sm:space-y-8">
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
                    <div key={outing.id} className="bg-gradient-to-br from-white via-gray-50 to-green-50/30 border border-gray-200 rounded-2xl overflow-hidden shadow-lg hover:shadow-xl transition-all duration-300 hover:border-green-300">
                      {/* Header Section */}
                      <div className={`bg-gradient-to-r ${eventConfig.colors.bg} p-4 sm:p-6`}>
                        <div className="flex flex-col lg:flex-row lg:justify-between lg:items-start space-y-3 lg:space-y-0">
                          <div className="flex-1">
                            <h3 className="text-xl sm:text-2xl font-bold text-white mb-2 flex items-center">
                              <EventIcon className={`w-5 h-5 sm:w-6 sm:h-6 mr-2 sm:mr-3 ${eventConfig.colors.iconColor}`} />
                              {outing.name}
                            </h3>
                            <p className="text-green-100 text-sm sm:text-base leading-relaxed">{outing.description}</p>
                          </div>
                          
                          <div className="flex flex-col space-y-2 lg:ml-6 lg:flex-shrink-0">
                            <div className="bg-white/20 backdrop-blur-sm rounded-lg p-3 text-center">
                              {outing.memberPrice === 0 && (outing.guestPrice === 0 || outing.guestPrice === null) ? (
                                <div className="text-lg font-bold text-white">
                                  Pricing TBC
                                </div>
                              ) : (
                                <div className="space-y-1">
                                  <div className="text-sm font-bold text-white">
                                    £{outing.memberPrice} <span className="text-xs font-normal text-green-200">member</span>
                                  </div>
                                  {outing.guestPrice !== null && outing.eventType !== 'agm' && (
                                    <div className="text-sm font-bold text-white">
                                      £{outing.guestPrice} <span className="text-xs font-normal text-green-200">guest</span>
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                            <Link href={`/admin/bookings/${outing.id}`}>
                              <Button size="sm" className="w-full bg-blue-600 hover:bg-blue-700 text-white shadow-lg">
                                <Settings className="w-4 h-4 mr-2" />
                                Manage
                              </Button>
                            </Link>
                          </div>
                        </div>
                      </div>

                      {/* Content Section */}
                      <div className="p-4 sm:p-6">
                        {/* Event Details Grid */}
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4 mb-6">
                          <div className="bg-blue-50 rounded-xl p-3 sm:p-4 border border-blue-100">
                            <div className="flex items-center mb-2">
                              <CalendarDays className="w-4 h-4 mr-2 text-blue-600" />
                              <span className="text-xs font-semibold text-blue-800 uppercase tracking-wide">Date</span>
                            </div>
                            <p className="font-bold text-gray-900 text-sm sm:text-base">{formatDateUK(outing.date)}</p>
                            <p className="text-xs text-gray-600">{outing.time}</p>
                          </div>

                          <div className="bg-red-50 rounded-xl p-3 sm:p-4 border border-red-100 col-span-2 sm:col-span-1">
                            <div className="flex items-center mb-2">
                              <div className="w-4 h-4 mr-2 text-red-600 flex-shrink-0">📍</div>
                              <span className="text-xs font-semibold text-red-800 uppercase tracking-wide">Venue</span>
                            </div>
                            <p className="font-bold text-gray-900 text-sm leading-snug break-words">{outing.venue}</p>
                          </div>

                          <div className="bg-green-50 rounded-xl p-3 sm:p-4 border border-green-100">
                            <div className="flex items-center mb-2">
                              <Users className="w-4 h-4 mr-2 text-green-600" />
                              <span className="text-xs font-semibold text-green-800 uppercase tracking-wide">Capacity</span>
                            </div>
                            <p className="font-bold text-gray-900 text-sm sm:text-base">{totalPeople}/{outing.capacity}</p>
                            <p className="text-xs text-gray-600">{availableSpaces} available</p>
                          </div>

                          <div className="bg-yellow-50 rounded-xl p-3 sm:p-4 border border-yellow-100">
                            <div className="flex items-center mb-2">
                              <PoundSterling className="w-4 h-4 mr-2 text-yellow-600" />
                              <span className="text-xs font-semibold text-yellow-800 uppercase tracking-wide">Revenue</span>
                            </div>
                            <p className="font-bold text-gray-900 text-sm sm:text-base">£{totalRevenue.toFixed(2)}</p>
                            <p className="text-xs text-gray-600">{outing.bookings.length} booking{outing.bookings.length !== 1 ? 's' : ''}</p>
                          </div>
                        </div>

                        {/* Progress Section */}
                        <div className="bg-gray-50 rounded-xl p-4 sm:p-5 border border-gray-100">
                          <div className="flex justify-between items-center mb-3">
                            <h4 className="font-semibold text-gray-800 flex items-center">
                              <TrendingUp className="w-4 h-4 mr-2 text-green-600" />
                              Booking Progress
                            </h4>
                            <span className="text-sm font-medium text-green-600">
                              {Math.round(progressPercentage)}% Full
                            </span>
                          </div>
                          <div className="w-full bg-gray-200 rounded-full h-3 shadow-inner mb-3">
                            <div 
                              className="bg-gradient-to-r from-green-500 to-emerald-500 h-3 rounded-full transition-all duration-700 shadow-sm" 
                              style={{ width: `${progressPercentage}%` }}
                            ></div>
                          </div>
                          <div className="grid grid-cols-3 gap-4 text-center">
                            <div>
                              <div className="text-lg font-bold text-gray-900">{totalPeople}</div>
                              <div className="text-xs text-gray-600">Total Players</div>
                            </div>
                            <div>
                              <div className="text-lg font-bold text-green-600">£{totalRevenue.toFixed(2)}</div>
                              <div className="text-xs text-gray-600">Revenue</div>
                            </div>
                            <div>
                              <div className="text-lg font-bold text-blue-600">{formatDateUK(outing.registrationDeadline)}</div>
                              <div className="text-xs text-gray-600">Deadline</div>
                            </div>
                          </div>
                        </div>

                        {/* Booking Details - Collapsible */}
                        {outing.bookings.length > 0 && (
                          <div className="mt-6 border-t border-gray-200 pt-6">
                            <details className="group">
                              <summary className="cursor-pointer list-none">
                                <div className="flex items-center justify-between p-3 bg-blue-50 rounded-lg hover:bg-blue-100 transition-colors">
                                  <h4 className="font-semibold text-blue-900 flex items-center">
                                    <Users className="w-4 h-4 mr-2" />
                                    View Booking Details ({outing.bookings.length}) - {totalPeople} {totalPeople === 1 ? 'Person' : 'People'}
                                  </h4>
                                  <div className="text-blue-600 group-open:rotate-180 transition-transform">
                                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                                    </svg>
                                  </div>
                                </div>
                              </summary>
                              <div className="mt-4 space-y-3 max-h-96 overflow-y-auto">
                                {outing.bookings.map((booking: any) => {
                                  const guests = JSON.parse(booking.guests || '[]')
                                  return (
                                    <div key={booking.id} className="bg-white border border-gray-200 rounded-lg p-4 shadow-sm hover:shadow-md transition-shadow">
                                      <div className="flex justify-between items-start mb-3">
                                        <div className="flex items-center space-x-3">
                                          <div className="w-10 h-10 bg-gradient-to-br from-green-400 to-blue-500 rounded-full flex items-center justify-center">
                                            <span className="text-white font-bold text-sm">
                                              {booking.user.name.split(' ').map((n: string) => n[0]).join('')}
                                            </span>
                                          </div>
                                          <div>
                                            <span className="font-semibold text-gray-900">{booking.user.name}</span>
                                            <div className="flex items-center space-x-2 text-sm text-gray-500">
                                              <span>#{booking.user.memberNumber}</span>
                                              <span>•</span>
                                              <span>HC: {booking.memberHandicap}</span>
                                            </div>
                                          </div>
                                        </div>
                                        <div className="text-right">
                                          <span className="bg-green-100 text-green-800 px-3 py-1 rounded-full text-sm font-medium">
                                            £{booking.totalCost.toFixed(2)}
                                          </span>
                                          <div className="text-xs text-gray-500 mt-1">
                                            {guests.length} guest{guests.length !== 1 ? 's' : ''}
                                          </div>
                                        </div>
                                      </div>
                                      {guests.length > 0 && (
                                        <div className="mt-3 pt-3 border-t border-gray-100">
                                          <div className="text-sm text-gray-700 mb-2 font-medium">Guests:</div>
                                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                            {guests.map((guest: any, index: number) => (
                                              <div key={index} className="text-sm bg-gray-50 rounded px-3 py-2 flex justify-between">
                                                <span className="font-medium">{guest.name}</span>
                                                {outing.eventType === 'golf_outing' && guest.handicap !== null && (
                                                  <span className="text-gray-500">HC: {guest.handicap}</span>
                                                )}
                                              </div>
                                            ))}
                                          </div>
                                        </div>
                                      )}
                                    </div>
                                  )
                                })}
                              </div>
                            </details>
                          </div>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Past Outings Section - Subtle and Collapsible */}
        {pastOutings.length > 0 && (
          <Card className="shadow-lg border-0 bg-white/60 backdrop-blur-sm mt-8">
            <CardContent className="p-4 sm:p-6">
              <details className="group">
                <summary className="cursor-pointer list-none">
                  <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors border border-gray-200">
                    <div className="flex items-center">
                      <History className="w-4 h-4 mr-2 text-gray-600" />
                      <h3 className="font-semibold text-gray-700">Previous Outings</h3>
                      <span className="ml-2 text-sm text-gray-500">({pastOutings.length})</span>
                    </div>
                    <div className="text-gray-500 group-open:rotate-180 transition-transform">
                      <ChevronDown className="w-5 h-5" />
                    </div>
                  </div>
                </summary>
                
                <div className="mt-4 space-y-4">
                  {pastOutings.map((outing: any) => {
                    const totalPeople = outing.bookings.reduce((total: number, booking: any) => {
                      const guests = JSON.parse(booking.guests || '[]')
                      return total + 1 + guests.length
                    }, 0)
                    const totalRevenue = outing.bookings.reduce((sum: number, booking: any) => sum + booking.totalCost, 0)
                    const eventConfig = getEventConfig(outing.eventType)
                    const EventIcon = eventConfig.icon

                    return (
                      <div key={outing.id} className="bg-white border border-gray-200 rounded-lg p-4 hover:shadow-md transition-shadow opacity-75">
                        {/* Mobile: Stack vertically, Desktop: Single row */}
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between space-y-3 sm:space-y-0">
                          {/* Event name and date */}
                          <div className="flex items-center space-x-2">
                            <EventIcon className="w-4 h-4 text-gray-500 flex-shrink-0" />
                            <h4 className="font-medium text-gray-800">{outing.name}</h4>
                            <span className="text-sm text-gray-500 hidden sm:inline">•</span>
                            <span className="text-sm text-gray-600 hidden sm:inline">{formatDateUK(outing.date)}</span>
                          </div>

                          {/* Mobile: Date on separate line */}
                          <div className="text-sm text-gray-600 sm:hidden pl-6">
                            {formatDateUK(outing.date)}
                          </div>

                          {/* Stats and button - always visible */}
                          <div className="flex items-center justify-between sm:justify-end space-x-3 sm:space-x-4 text-sm text-gray-500">
                            <div className="flex items-center space-x-3 sm:space-x-4">
                              <div className="flex items-center">
                                <Users className="w-3 h-3 mr-1" />
                                {totalPeople}/{outing.capacity}
                              </div>
                              <div className="flex items-center">
                                <PoundSterling className="w-3 h-3 mr-1" />
                                £{totalRevenue.toFixed(2)}
                              </div>
                            </div>
                            <Link href={`/admin/bookings/${outing.id}`}>
                              <Button size="sm" variant="outline" className="text-xs whitespace-nowrap">
                                View Details
                              </Button>
                            </Link>
                          </div>
                        </div>
                      </div>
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