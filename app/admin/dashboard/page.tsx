import { redirect } from 'next/navigation'
import { getServerSession } from 'next-auth'
import Link from 'next/link'
import Image from 'next/image'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { calculatePlayingHandicap, getHoleCount } from '@/lib/stableford'
import { formatGBP } from '@/lib/utils'
import { isGolfEvent } from '@/lib/booking'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { AdminOutingTabs } from '@/components/admin-outing-tabs'
import { Button } from '@/components/ui/button'
import { ClientUserMenu } from '@/components/client-user-menu'
import { ScrollToTop } from '@/components/scroll-to-top'
import { CalendarDays, Users, PoundSterling, UserCog, Trophy, Plus, TreePine, UserCheck, ChevronDown, ChevronRight, History, CreditCard, Swords, MapPin, ClipboardList, ClipboardCheck, Clock, Scissors, Home, Shield, Star, Armchair } from 'lucide-react'
import { OwedStatCard, SubsStatCard } from '@/components/admin-stat-dialogs'
import { ManageOutingButton } from '@/components/manage-outing-button'
import { CompetitionCardLink } from '@/components/competition-card-link'
import { PastOutingCardLink } from '@/components/past-outing-card-link'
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
    case 'captains_pick':
      return {
        icon: Star,
        colors: {
          bg: 'from-amber-500 to-amber-700',
          iconColor: 'text-yellow-100'
        },
        displayName: "Captain's Pick"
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
  const cutNow = new Date()
  const allOutings = await prisma.outing.findMany({
    include: {
      bookings: {
        include: {
          user: {
            include: {
              // Active cuts so the card can show each booked member's HI and PH
              handicapCuts: {
                where: { expiresAt: { gt: cutNow } },
                select: { amount: true, outingId: true }
              }
            }
          }
        }
      },
      // Tee ratings needed to derive the playing handicap on the card
      courseSetup: {
        include: { tee: { select: { name: true, par: true, courseRating: true, slopeRating: true, holes: true } } }
      },
      // Captain's Pick: active interest registrations, in sign-up order,
      // so the dashboard can show who's interested like the member view does
      interests: {
        where: { withdrawn: false },
        include: { user: { select: { name: true } } },
        orderBy: { registeredAt: 'asc' }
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
  const pastOutings = allOutings.filter(outing => new Date(outing.date) < today)

  // Separate open vs draft outings
  const openOutings = upcomingOutings.filter(outing => outing.status === 'open')
  const draftOutings = upcomingOutings.filter(outing => outing.status === 'draft')

  // Service account to exclude from member counts (admins are real members with extra privileges)
  const serviceAccountEmail = process.env.REPLY_TO_EMAIL || 'igss1994@yahoo.co.uk'

  const totalMembers = await prisma.user.count({
    where: {
      email: { not: serviceAccountEmail }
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

  // Pending bookings with who/what for the Owed breakdown dialog
  const pendingBookings = await prisma.booking.findMany({
    where: {
      paymentStatus: 'pending'
    },
    select: {
      id: true,
      totalCost: true,
      costOverride: true,
      paymentReference: true,
      user: { select: { name: true } },
      outing: { select: { id: true, name: true, date: true } }
    }
  })

  const owedBreakdown = pendingBookings.map(booking => ({
    id: booking.id,
    member: booking.user.name,
    outingId: booking.outing.id,
    outingName: booking.outing.name,
    outingDate: booking.outing.date.toISOString(),
    // Effective cost: costOverride takes precedence over totalCost
    amount: booking.costOverride ?? booking.totalCost,
    reference: booking.paymentReference
  }))

  // Subs breakdown: every member's paid flag plus their golf/CP activity in
  // THIS subscription year (subs run the calendar year, 1 Jan - 31 Dec), so
  // unpaid-but-active members can be flagged for chasing - including anyone
  // who already played earlier in the year
  const startOfYear = new Date(today.getFullYear(), 0, 1)
  const endOfYear = new Date(today.getFullYear(), 11, 31, 23, 59, 59)
  const subsMembers = await prisma.user.findMany({
    where: {
      email: { not: serviceAccountEmail }
    },
    select: {
      id: true,
      name: true,
      memberNumber: true,
      subscriptionPaid: true,
      subscriptionPaidDate: true,
      bookings: {
        where: {
          outing: {
            date: { gte: startOfYear, lte: endOfYear },
            eventType: { in: ['golf_outing', 'captains_pick'] }
          }
        },
        select: { outing: { select: { name: true, date: true } } }
      },
      outingInterests: {
        where: {
          withdrawn: false,
          outing: { date: { gte: startOfYear, lte: endOfYear }, eventType: 'captains_pick' }
        },
        select: { outing: { select: { name: true } } }
      }
    },
    orderBy: { name: 'asc' }
  })

  const subsBreakdown = subsMembers.map(member => {
    // Booked outings (dated, past ones included) + CP interest; a
    // picked-and-booked member shows the outing once (booking wins over
    // the "(interested)" form)
    const bookedNames = Array.from(new Set(member.bookings.map(b => b.outing.name)))
    const bookedDisplay = Array.from(
      new Set(
        member.bookings.map(
          b => `${b.outing.name} (${new Date(b.outing.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })})`
        )
      )
    )
    const interestNames = member.outingInterests
      .filter(i => !bookedNames.includes(i.outing.name))
      .map(i => `${i.outing.name} (interested)`)
    return {
      id: member.id,
      name: member.name,
      memberNumber: member.memberNumber,
      paid: member.subscriptionPaid,
      paidDate: member.subscriptionPaidDate?.toISOString() ?? null,
      upcoming: [...bookedDisplay, ...Array.from(new Set(interestNames))]
    }
  })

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
      <div className="app-header bg-gradient-to-r from-green-800 via-green-700 to-emerald-800 shadow-xl">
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
                <h1 className="text-lg sm:text-xl font-bold text-white flex items-center">
                  <Shield className="w-4 h-4 mr-1.5 sm:hidden text-white/80" />
                  <span className="sm:hidden">IGSS</span>
                  <span className="hidden sm:inline">Irish Golf Society Scotland</span>
                </h1>
                <p data-testid="admin-dashboard-header" className="text-green-200 text-xs sm:text-sm">Admin Dashboard</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Link href="/dashboard">
                <Button size="sm" className="bg-white text-green-800 hover:bg-green-50 border-2 border-white shadow-lg h-9 px-2 sm:px-3 font-semibold">
                  <Home className="w-4 h-4 mr-1" />
                  <span className="text-xs sm:text-sm">Member</span>
                </Button>
              </Link>
              <Link href="/admin/members" className="hidden desk:block">
                <Button variant="outline" size="sm" className="bg-white/10 border-white/30 text-white hover:bg-white/20 h-9">
                  <UserCog className="w-4 h-4 mr-1" />
                  Members
                </Button>
              </Link>
              <Link href="/admin/competitions" className="hidden desk:block">
                <Button variant="outline" size="sm" className="bg-white/10 border-white/30 text-white hover:bg-white/20 h-9">
                  <Trophy className="w-4 h-4 mr-1" />
                  Competitions
                </Button>
              </Link>
              <Link href="/admin/courses" className="hidden desk:block">
                <Button variant="outline" size="sm" className="bg-white/10 border-white/30 text-white hover:bg-white/20 h-9">
                  <MapPin className="w-4 h-4 mr-1" />
                  Courses
                </Button>
              </Link>
              <Link href="/admin/cuts" className="hidden desk:block">
                <Button variant="outline" size="sm" className="bg-white/10 border-white/30 text-white hover:bg-white/20 h-9">
                  <Scissors className="w-4 h-4 mr-1" />
                  Cuts
                </Button>
              </Link>
              <Link href="/casual-rounds" className="hidden desk:block">
                <Button variant="outline" size="sm" className="bg-white/10 border-white/30 text-white hover:bg-white/20 h-9">
                  <Swords className="w-4 h-4 mr-1" />
                  Casual
                </Button>
              </Link>
              <Link href="/admin/outings/create" className="hidden desk:block" data-testid="create-outing-link">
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
        {/* Admin Stats Cards - 4 cols mobile, 8 cols desktop (all in one row) */}
        <div className="grid grid-cols-4 lg:grid-cols-8 gap-1.5 sm:gap-3 lg:gap-4 mb-6 sm:mb-8 lg:mb-12">
          <Card className="shadow-lg border-0 bg-white/80 backdrop-blur-sm hover:shadow-xl transition-all duration-300" title="Upcoming outings currently open for members to book">
            <CardHeader className="bg-gradient-to-r from-green-600 to-emerald-600 text-white rounded-t-lg p-1.5 sm:p-3 lg:p-4">
              <CardTitle className="text-[10px] sm:text-sm font-medium flex items-center justify-center">
                <CalendarDays className="w-3 h-3 sm:w-4 sm:h-4 mr-0.5 sm:mr-2" />
                <span className="hidden sm:inline">Open</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="p-1.5 sm:p-4 lg:p-6 text-center">
              <div className="text-sm sm:text-2xl lg:text-3xl font-bold text-gray-900">{openOutings.length}</div>
              <p className="text-[9px] sm:text-sm text-gray-600 truncate">Open</p>
            </CardContent>
          </Card>

          <Card className="shadow-lg border-0 bg-white/80 backdrop-blur-sm hover:shadow-xl transition-all duration-300" title="Upcoming outings saved as drafts - not yet visible to members">
            <CardHeader className="bg-gradient-to-r from-blue-500 to-blue-600 text-white rounded-t-lg p-1.5 sm:p-3 lg:p-4">
              <CardTitle className="text-[10px] sm:text-sm font-medium flex items-center justify-center">
                <CalendarDays className="w-3 h-3 sm:w-4 sm:h-4 mr-0.5 sm:mr-2" />
                <span className="hidden sm:inline">Draft</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="p-1.5 sm:p-4 lg:p-6 text-center">
              <div className="text-sm sm:text-2xl lg:text-3xl font-bold text-gray-900">{draftOutings.length}</div>
              <p className="text-[9px] sm:text-sm text-gray-600 truncate">Draft</p>
            </CardContent>
          </Card>

          <Card className="shadow-lg border-0 bg-white/80 backdrop-blur-sm hover:shadow-xl transition-all duration-300" title="Registered members (excluding the society service account)">
            <CardHeader className="bg-gradient-to-r from-indigo-600 to-purple-600 text-white rounded-t-lg p-1.5 sm:p-3 lg:p-4">
              <CardTitle className="text-[10px] sm:text-sm font-medium flex items-center justify-center">
                <Users className="w-3 h-3 sm:w-4 sm:h-4 mr-0.5 sm:mr-2" />
                <span className="hidden sm:inline">Members</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="p-1.5 sm:p-4 lg:p-6 text-center">
              <div className="text-sm sm:text-2xl lg:text-3xl font-bold text-gray-900">{totalMembers}</div>
              <p className="text-[9px] sm:text-sm text-gray-600 truncate">Members</p>
            </CardContent>
          </Card>

          <Card className="shadow-lg border-0 bg-white/80 backdrop-blur-sm hover:shadow-xl transition-all duration-300" title="Matchplay matches with both players drawn but no result yet">
            <CardHeader className="bg-gradient-to-r from-amber-500 to-orange-500 text-white rounded-t-lg p-1.5 sm:p-3 lg:p-4">
              <CardTitle className="text-[10px] sm:text-sm font-medium flex items-center justify-center">
                <Swords className="w-3 h-3 sm:w-4 sm:h-4 mr-0.5 sm:mr-2" />
                <span className="hidden sm:inline">Matches</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="p-1.5 sm:p-4 lg:p-6 text-center">
              <div className="text-sm sm:text-2xl lg:text-3xl font-bold text-gray-900">{pendingMatches}</div>
              <p className="text-[9px] sm:text-sm text-gray-600 truncate">Matches</p>
            </CardContent>
          </Card>

          <OwedStatCard bookings={owedBreakdown} />

          <SubsStatCard members={subsBreakdown} totalMembers={totalMembers} />

          <Card className="shadow-lg border-0 bg-white/80 backdrop-blur-sm hover:shadow-xl transition-all duration-300" title="Member-entered scorecards awaiting admin approval">
            <CardHeader className="bg-gradient-to-r from-rose-500 to-pink-600 text-white rounded-t-lg p-1.5 sm:p-3 lg:p-4">
              <CardTitle className="text-[10px] sm:text-sm font-medium flex items-center justify-center">
                <ClipboardCheck className="w-3 h-3 sm:w-4 sm:h-4 mr-0.5 sm:mr-2" />
                <span className="hidden sm:inline">Approval</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="p-1.5 sm:p-4 lg:p-6 text-center">
              <div className="text-sm sm:text-2xl lg:text-3xl font-bold text-gray-900">{pendingApproval}</div>
              <p className="text-[9px] sm:text-sm text-gray-600 truncate">Approval</p>
            </CardContent>
          </Card>

          <Card className="shadow-lg border-0 bg-white/80 backdrop-blur-sm hover:shadow-xl transition-all duration-300" title="Past golf outings still missing some or all scores">
            <CardHeader className="bg-gradient-to-r from-slate-500 to-slate-600 text-white rounded-t-lg p-1.5 sm:p-3 lg:p-4">
              <CardTitle className="text-[10px] sm:text-sm font-medium flex items-center justify-center">
                <ClipboardList className="w-3 h-3 sm:w-4 sm:h-4 mr-0.5 sm:mr-2" />
                <span className="hidden sm:inline">Scores</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="p-1.5 sm:p-4 lg:p-6 text-center">
              <div className="text-sm sm:text-2xl lg:text-3xl font-bold text-gray-900">{outingsNeedingScores}</div>
              <p className="text-[9px] sm:text-sm text-gray-600 truncate">Scores</p>
            </CardContent>
          </Card>
        </div>

        {/* Competitions Quick Card */}
        {activeCompetitions.length > 0 && (
          <Card className="shadow-xl border-0 bg-white/80 backdrop-blur-sm mb-6 sm:mb-8 border-2 border-emerald-200">
            <CardHeader className="bg-gradient-to-r from-emerald-600 to-green-600 text-white rounded-t-lg p-3 sm:p-6">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 min-w-0">
                  <Trophy className="w-4 h-4 sm:w-6 sm:h-6 flex-shrink-0" />
                  <div className="min-w-0">
                    <CardTitle className="text-base sm:text-2xl">Competitions</CardTitle>
                    <CardDescription className="text-emerald-100 text-xs sm:text-base hidden sm:block">
                      Matchplay tournaments in progress
                    </CardDescription>
                  </div>
                </div>
                <Link href="/admin/competitions">
                  <Button size="sm" className="bg-white/20 hover:bg-white/30 text-white border-white/30 h-8 px-2 sm:px-4 text-xs sm:text-sm">
                    <span className="hidden sm:inline">Manage </span>All
                  </Button>
                </Link>
              </div>
            </CardHeader>
            <CardContent className="p-3 sm:p-6">
              <div className="space-y-2 sm:space-y-3">
                {activeCompetitions.map((comp: any, index: number) => {
                  // Alternate colors for visual distinction
                  const cardColors = [
                    { bg: 'bg-emerald-50', border: 'border-emerald-200 hover:border-emerald-400', icon: 'bg-emerald-100', accent: 'text-emerald-700' },
                    { bg: 'bg-blue-50', border: 'border-blue-200 hover:border-blue-400', icon: 'bg-blue-100', accent: 'text-blue-700' },
                    { bg: 'bg-amber-50', border: 'border-amber-200 hover:border-amber-400', icon: 'bg-amber-100', accent: 'text-amber-700' },
                  ]
                  const colors = cardColors[index % cardColors.length]

                  return (
                    <CompetitionCardLink
                      key={comp.id}
                      id={comp.id}
                      name={comp.name}
                      status={comp.status}
                      entriesCount={comp._count.entries}
                      matchesCount={comp._count.matches}
                      colors={colors}
                    />
                  )
                })}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Outings with Tabs */}
        <AdminOutingTabs
          upcomingCount={upcomingOutings.length}
          pastCount={pastOutings.length}
          upcomingContent={
            <Card className="shadow-lg border-0 bg-white/80 backdrop-blur-sm">
              <CardContent className="p-3 sm:p-6">
            {upcomingOutings.length === 0 ? (
              <div className="text-center py-4 sm:py-12">
                <div className="bg-gradient-to-br from-gray-100 to-gray-200 rounded-full w-12 h-12 sm:w-20 sm:h-20 flex items-center justify-center mx-auto mb-2 sm:mb-4">
                  <CalendarDays className="h-6 w-6 sm:h-10 sm:w-10 text-gray-400" />
                </div>
                <h3 className="text-base sm:text-xl font-semibold text-gray-900 mb-1 sm:mb-2">No upcoming outings</h3>
                <p className="text-gray-600 mb-3 sm:mb-6 max-w-md mx-auto text-xs sm:text-base">
                  Schedule a new outing to open bookings for members.
                </p>
                <Link href="/admin/outings/create">
                  <Button className="bg-blue-600 hover:bg-blue-700 text-white px-4 sm:px-8 py-2 sm:py-3 rounded-lg shadow-lg text-sm sm:text-base">
                    <Plus className="w-4 h-4 mr-1 sm:mr-2" />
                    Create Outing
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
                  const totalRevenue = outing.bookings.reduce((sum: number, booking: any) => sum + (booking.costOverride ?? booking.totalCost), 0)

                  // Get event-specific configuration
                  const eventConfig = getEventConfig(outing.eventType)
                  const EventIcon = eventConfig.icon

                  return (
                    <div key={outing.id} data-testid="admin-outing-card" className="bg-white border border-gray-200 rounded-xl overflow-hidden shadow-md hover:shadow-lg transition-all">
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
                        {outing.eventType === 'christmas_dinner' && (
                          <Link
                            href={`/admin/bookings/${outing.id}#seating`}
                            className="mb-3 flex items-center justify-center gap-2 w-full min-h-[44px] rounded-lg border border-red-200 bg-red-50 text-red-800 text-sm font-semibold hover:bg-red-100"
                            data-testid="dashboard-seating-plan-link"
                          >
                            <Armchair className="w-4 h-4" /> Seating plan
                          </Link>
                        )}
                        {/* Stats Grid - 4 cols */}
                        <div className="grid grid-cols-4 gap-2 sm:gap-4 mb-3">
                          <div className="text-center p-2 sm:p-4 bg-blue-50 rounded-lg">
                            <CalendarDays className="w-4 h-4 sm:w-6 sm:h-6 mx-auto text-blue-600 mb-1" />
                            <p className="text-xs sm:text-sm font-semibold text-gray-900">{new Date(outing.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</p>
                            <p className="text-[10px] sm:text-xs text-gray-500">{outing.time}</p>
                          </div>
                          <div className="text-center p-2 sm:p-4 bg-green-50 rounded-lg">
                            <Users className="w-4 h-4 sm:w-6 sm:h-6 mx-auto text-green-600 mb-1" />
                            {outing.eventType === 'captains_pick' && totalPeople === 0 ? (
                              <>
                                <p className="text-xs sm:text-sm font-semibold text-gray-900">{outing.interests?.length ?? 0}/{outing.capacity}</p>
                                <p className="text-[10px] sm:text-xs text-gray-500">interested</p>
                              </>
                            ) : (
                              <>
                                <p className="text-xs sm:text-sm font-semibold text-gray-900">{totalPeople}/{outing.capacity}</p>
                                <p className="text-[10px] sm:text-xs text-gray-500">{availableSpaces} left</p>
                              </>
                            )}
                          </div>
                          <div className="text-center p-2 sm:p-4 bg-amber-50 rounded-lg">
                            <PoundSterling className="w-4 h-4 sm:w-6 sm:h-6 mx-auto text-amber-600 mb-1" />
                            <p className="text-xs sm:text-sm font-semibold text-gray-900">{formatGBP(totalRevenue)}</p>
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

                        {/* Captain's Pick: who's interested - Collapsible (parity
                            with the member dashboard's "Who's Interested" list) */}
                        {outing.eventType === 'captains_pick' && outing.interests?.length > 0 && (
                          <details className="group border-t border-gray-100 pt-3 mb-3">
                            <summary className="cursor-pointer list-none">
                              <div className="flex items-center justify-between p-2 bg-amber-50 rounded-lg hover:bg-amber-100 transition-colors">
                                <span className="text-xs font-medium text-amber-900 flex items-center">
                                  <Star className="w-3.5 h-3.5 mr-1.5" />
                                  {outing.interests.length} interested
                                  {outing.interests.filter((i: any) => i.picked).length > 0
                                    ? ` · ${outing.interests.filter((i: any) => i.picked).length} picked`
                                    : ''}
                                </span>
                                <ChevronDown className="w-4 h-4 text-amber-600 group-open:rotate-180 transition-transform" />
                              </div>
                            </summary>
                            <div className="mt-3 space-y-2 max-h-64 overflow-y-auto" data-testid="interested-list">
                              {outing.interests.map((interest: any) => (
                                <div key={interest.id} className="bg-gray-50 rounded-lg p-2 sm:p-3">
                                  <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-2 min-w-0">
                                      <div className="w-7 h-7 bg-gradient-to-br from-amber-400 to-orange-500 rounded-full flex items-center justify-center flex-shrink-0">
                                        <span className="text-white font-bold text-[10px]">
                                          {interest.user.name.split(' ').map((n: string) => n[0]).join('')}
                                        </span>
                                      </div>
                                      <div className="min-w-0">
                                        <p className="text-xs font-semibold text-gray-900 truncate">{interest.user.name}</p>
                                        <p className="text-[10px] text-gray-500">
                                          Registered {new Date(interest.registeredAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}
                                          {interest.addedByAdmin ? ' · added by admin' : ''}
                                        </p>
                                      </div>
                                    </div>
                                    {interest.picked && (
                                      <span className="text-xs font-semibold text-green-700 bg-green-100 px-2 py-0.5 rounded-full whitespace-nowrap flex items-center gap-1">
                                        <UserCheck className="w-3 h-3" />
                                        Picked
                                      </span>
                                    )}
                                  </div>
                                </div>
                              ))}
                            </div>
                          </details>
                        )}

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
                                // Golf events: show the member's handicap index (cut-adjusted unless the
                                // outing ignores cuts) and, once a tee is set, their playing handicap.
                                const golf = isGolfEvent(outing.eventType)
                                const cut = outing.applyHandicapCuts
                                  ? (booking.user.handicapCuts || [])
                                      .filter((c: any) => c.outingId !== outing.id)
                                      .reduce((sum: number, c: any) => sum + c.amount, 0)
                                  : 0
                                const hi = booking.user.handicap - cut
                                const tee = outing.courseSetup?.tee
                                const ph = golf && tee && tee.courseRating != null && tee.slopeRating != null
                                  ? calculatePlayingHandicap(hi, tee.courseRating, tee.slopeRating, tee.par, getHoleCount(tee))
                                  : null
                                return (
                                  <div key={booking.id} className="bg-gray-50 rounded-lg p-2 sm:p-3" data-testid="dashboard-booking-row">
                                    <div className="flex items-center justify-between gap-2">
                                      <div className="flex items-center gap-2 min-w-0">
                                        <div className="w-7 h-7 bg-gradient-to-br from-green-400 to-blue-500 rounded-full flex items-center justify-center flex-shrink-0">
                                          <span className="text-white font-bold text-[10px]">
                                            {booking.user.name.split(' ').map((n: string) => n[0]).join('')}
                                          </span>
                                        </div>
                                        <div className="min-w-0">
                                          <p className="text-xs font-semibold text-gray-900 truncate">{booking.user.name}</p>
                                          <p className="text-[11px] text-gray-500 truncate">
                                            {golf && (
                                              <span className="text-gray-700">
                                                HI <span className="font-semibold">{hi.toFixed(1)}</span>
                                                {cut > 0 && <span className="text-amber-600"> ↓{cut}</span>}
                                                {ph !== null && <span className="text-blue-700 font-semibold"> · PH {ph}</span>}
                                              </span>
                                            )}
                                            {golf && guests.length > 0 && ' · '}
                                            {guests.length > 0 ? `+${guests.length} guest${guests.length > 1 ? 's' : ''}` : (golf ? '' : 'No guests')}
                                          </p>
                                        </div>
                                      </div>
                                      <span className="text-xs font-semibold text-green-700 bg-green-100 px-2 py-0.5 rounded-full whitespace-nowrap">
                                        {formatGBP(booking.costOverride ?? booking.totalCost)}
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
          }
          pastContent={
            <Card className="shadow-lg border-0 bg-white/80 backdrop-blur-sm">
              <CardContent className="p-3 sm:p-6">
                {pastOutings.length === 0 ? (
                  <div className="text-center py-8 text-gray-500">
                    <History className="w-8 h-8 mx-auto mb-2 text-gray-300" />
                    <p className="text-sm">No previous outings yet</p>
                  </div>
                ) : (
                  <div className="space-y-2 sm:space-y-3">
                    {pastOutings.map((outing: any) => {
                      const totalPeople = outing.bookings.reduce((total: number, booking: any) => {
                        const guests = JSON.parse(booking.guests || '[]')
                        return total + 1 + guests.length
                      }, 0)
                      const totalRevenue = outing.bookings.reduce((sum: number, booking: any) => sum + (booking.costOverride ?? booking.totalCost), 0)
                      const unpaidCount = outing.bookings.filter((b: any) => b.paymentStatus === 'pending').length

                      return (
                        <PastOutingCardLink
                          key={outing.id}
                          id={outing.id}
                          name={outing.name}
                          date={new Date(outing.date)}
                          totalPeople={totalPeople}
                          totalRevenue={totalRevenue}
                          unpaidCount={unpaidCount}
                          eventType={outing.eventType}
                        />
                      )
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          }
        />
      </div>
    </div>
  )
} 