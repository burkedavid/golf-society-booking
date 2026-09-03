import { redirect } from 'next/navigation'
import { getServerSession } from 'next-auth'
import Link from 'next/link'
import Image from 'next/image'
import { authOptions } from '@/lib/auth'
import { prisma, withRetry } from '@/lib/db'
import { getEffectiveCut } from '@/lib/handicap-cuts'
import { isGolfEvent } from '@/lib/booking'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { ClientUserMenu } from '@/components/client-user-menu'
import { ScrollToTop } from '@/components/scroll-to-top'
import { ViewModeMarker } from '@/components/view-mode-marker'
import { DashboardTabsClient } from '@/components/dashboard-tabs-client'
import { CalendarDays, Users, Clock, Trophy, Star, Shield, Flag, ClipboardList } from 'lucide-react'

// Force dynamic rendering — booking state is per-user and changes frequently
export const dynamic = 'force-dynamic'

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

  // Run queries in parallel with retry for transient Neon connection failures
  const [allOutings, allUserBookings, freshHandicapCut, freshHandicap] = await withRetry(() => Promise.all([
    prisma.outing.findMany({
      select: {
        id: true,
        name: true,
        date: true,
        status: true,
        eventType: true,
        capacity: true,
        venue: true,
        memberPrice: true,
        guestPrice: true,
        guestsEnabled: true,
        showLiveLeaderboard: true,
        mealOrderingEnabled: true,
        registrationDeadline: true,
        teamAnnouncedAt: true,
        time: true,
        bookings: {
          select: { guests: true, user: { select: { name: true } } }
        },
        // Captain's Pick: active interest names - members see who's interested
        // pre-announce, and the picked team after the announcement
        interests: {
          where: { withdrawn: false },
          select: { picked: true, user: { select: { name: true } } }
        },
        _count: {
          select: {
            bookings: true,
            interests: { where: { withdrawn: false } }
          }
        }
      },
      orderBy: {
        date: 'desc'
      }
    }),
    prisma.booking.findMany({
      where: {
        userId: session.user.id
      },
      include: {
        outing: {
          include: {
            courseSetup: {
              include: {
                tee: { select: { name: true, par: true, courseRating: true, slopeRating: true, holes: true, course: { select: { name: true } } } }
              }
            }
          }
        }
      },
      orderBy: {
        createdAt: 'desc'
      }
    }),
    getEffectiveCut(session.user.id),
    prisma.user.findUnique({ where: { id: session.user.id }, select: { handicap: true } }).then(u => u?.handicap ?? session.user.handicap)
  ]))

  // Captain's Pick: this member's interest entries (drives card states)
  const myInterests = await withRetry(() => prisma.outingInterest.findMany({
    where: { userId: session.user.id, withdrawn: false },
    select: { outingId: true, picked: true }
  }))

  // Enrich user bookings with attendee names for "Who's Going"
  const outingIds = Array.from(new Set(allUserBookings.map(b => b.outingId)))
  const attendeeBookings = outingIds.length > 0 ? await prisma.booking.findMany({
    where: { outingId: { in: outingIds } },
    select: { outingId: true, user: { select: { name: true } }, guests: true }
  }) : []
  const attendeesByOuting = new Map<string, { names: string[]; guestCount: number }>()
  for (const b of attendeeBookings) {
    if (!attendeesByOuting.has(b.outingId)) attendeesByOuting.set(b.outingId, { names: [], guestCount: 0 })
    const entry = attendeesByOuting.get(b.outingId)!
    entry.names.push(b.user.name)
    entry.guestCount += JSON.parse((b.guests as string) || '[]').length
  }
  attendeesByOuting.forEach(v => v.names.sort())

  // Attach attendees to each user booking
  const enrichedUserBookings = allUserBookings.map(b => ({
    ...b,
    outing: {
      ...b.outing,
      attendees: attendeesByOuting.get(b.outingId)?.names || [],
      guestCount: attendeesByOuting.get(b.outingId)?.guestCount || 0,
    }
  }))

  // Find today's most recent outing with live leaderboard enabled
  const todayLeaderboardOutings = allOutings.filter(o => {
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const tomorrow = new Date(today)
    tomorrow.setDate(tomorrow.getDate() + 1)
    const d = new Date(o.date)
    d.setHours(0, 0, 0, 0)
    return o.showLiveLeaderboard && d >= today && d < tomorrow
  })
  // CUIDs are time-sortable — largest ID = most recently created
  const liveLeaderboardOuting = todayLeaderboardOutings.length > 0
    ? todayLeaderboardOutings.sort((a, b) => b.id.localeCompare(a.id))[0]
    : undefined

  // Detect today's active outing where member has a booking and can enter scores
  const activeTodayStart = new Date()
  activeTodayStart.setHours(0, 0, 0, 0)
  const activeTodayEnd = new Date(activeTodayStart)
  activeTodayEnd.setDate(activeTodayEnd.getDate() + 1)

  const todayActiveBookings = allUserBookings.filter(booking => {
    const d = new Date(booking.outing.date)
    d.setHours(0, 0, 0, 0)
    return d >= activeTodayStart && d < activeTodayEnd
      && isGolfEvent(booking.outing.eventType)
      && booking.outing.allowMemberScoreEntry
      && booking.outing.courseSetup
  })
  // Pick the most recently created outing (cuid IDs are time-sortable)
  const activeOutingBooking = todayActiveBookings.length > 0
    ? todayActiveBookings.sort((a, b) => b.outing.id.localeCompare(a.outing.id))[0]
    : undefined

  let activeOuting: {
    id: string
    name: string
    venue: string | null
    hasGuests: boolean
    showLiveLeaderboard: boolean
  } | null = null

  if (activeOutingBooking) {
    let hasGuests = false
    try {
      const guests = JSON.parse(activeOutingBooking.guests as string || '[]')
      hasGuests = Array.isArray(guests) && guests.length > 0
    } catch {}
    activeOuting = {
      id: activeOutingBooking.outing.id,
      name: activeOutingBooking.outing.name,
      venue: activeOutingBooking.outing.venue,
      hasGuests,
      showLiveLeaderboard: !!activeOutingBooking.outing.showLiveLeaderboard,
    }
  }

  // Filter user bookings to only show current events (today or future)
  // Past events are shown in Previous Events section - events move to "past" at midnight AFTER the event day
  const now = new Date()
  const userBookings = enrichedUserBookings.filter(booking => isEventDayCurrent(booking.outing.date))
  const pastUserBookings = enrichedUserBookings.filter(booking => !isEventDayCurrent(booking.outing.date)).slice(0, 5) // Last 5 past bookings

  // Get IDs of outings the user has already booked (use all bookings, not just upcoming ones)
  const bookedOutingIds = new Set(allUserBookings.map(booking => booking.outing.id))
  
  // Separate upcoming and past outings, excluding ones the user has already booked
  // Also hide cancelled events from members
  // Compare dates only (ignore time) to include today's events
  const todayStart = new Date(now)
  todayStart.setHours(0, 0, 0, 0)

  const upcomingOutings = allOutings
    .filter(outing => {
      const outingDate = new Date(outing.date)
      outingDate.setHours(0, 0, 0, 0)
      const isUpcoming = outingDate >= todayStart
      const notBooked = !bookedOutingIds.has(outing.id)
      const notCancelled = outing.status !== 'cancelled'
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
      <ViewModeMarker mode="member" />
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
                  <span>Member #{session.user.memberNumber} • HC: {freshHandicap}</span>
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
          <h2 data-testid="upcoming-events-header" className="text-xl sm:text-3xl font-bold mb-1 sm:mb-2">Irish Golf Society Scotland</h2>
          <p className="text-xs sm:text-base text-green-100 max-w-3xl mx-auto leading-tight">
            Join us celebrating golf and Irish connections in Scotland through our events.
          </p>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2 sm:py-6">
        {/* Active Outing Banner — shown on outing day */}
        {activeOuting && (
          <div className="mb-4 sm:mb-6 rounded-xl bg-gradient-to-r from-green-600 to-emerald-600 text-white p-4 shadow-lg">
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center flex-shrink-0">
                <Flag className="w-5 h-5 text-white" />
              </div>
              <div className="min-w-0">
                <h3 className="font-bold text-lg truncate">{activeOuting.name}</h3>
                <p className="text-green-100 text-sm">You&apos;re playing today{activeOuting.venue ? ` at ${activeOuting.venue}` : ''}</p>
              </div>
            </div>
            <div className="flex gap-2">
              <Link href={activeOuting.hasGuests ? `/outings/${activeOuting.id}/scoring-group` : `/member/scorecard/${activeOuting.id}`} className="flex-1">
                <Button className="w-full bg-white text-green-700 hover:bg-green-50 font-semibold h-11">
                  <ClipboardList className="w-4 h-4 mr-2" />
                  {activeOuting.hasGuests ? 'Score Group' : 'Enter Scores'}
                </Button>
              </Link>
              {activeOuting.showLiveLeaderboard && (
                <Link href={`/outings/${activeOuting.id}/leaderboard`} className="flex-1">
                  <Button className="w-full bg-white/20 hover:bg-white/30 text-white font-semibold h-11 border border-white/30">
                    <Trophy className="w-4 h-4 mr-2" />
                    Leaderboard
                  </Button>
                </Link>
              )}
            </div>
          </div>
        )}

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
            freshHandicapCut > 0
              ? 'bg-gradient-to-br from-amber-50 to-yellow-100 border-amber-300 ring-2 ring-amber-200'
              : 'bg-gradient-to-br from-yellow-50 to-yellow-100 border-yellow-200'
          }`}>
            <CardContent className="p-1.5 sm:p-3 lg:p-6">
              <div className="flex flex-col items-center text-center space-y-0.5 sm:space-y-1">
                <div className={`p-1 sm:p-2 lg:p-3 rounded-full ${
                  freshHandicapCut > 0 ? 'bg-amber-500' : 'bg-yellow-600'
                }`}>
                  <Trophy className="w-3 h-3 sm:w-4 sm:h-4 lg:w-6 lg:h-6 text-white" />
                </div>
                <div>
                  <p className={`text-[10px] sm:text-xs font-medium leading-tight ${
                    freshHandicapCut > 0 ? 'text-amber-700' : 'text-yellow-700'
                  }`}>Handicap</p>
                  <p className="text-base sm:text-lg lg:text-2xl font-bold text-gray-900 flex items-center justify-center gap-0.5">
                    {freshHandicapCut > 0
                      ? (freshHandicap - freshHandicapCut).toFixed(1)
                      : freshHandicap
                    }
                    {freshHandicapCut > 0 && (
                      <span className="text-[10px] sm:text-xs text-amber-600 font-semibold">↓{freshHandicapCut}<span className="hidden sm:inline"> cut</span></span>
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
            session={{ user: { handicap: freshHandicap, handicapCut: freshHandicapCut } }}
            liveLeaderboardOutingId={liveLeaderboardOuting?.id}
            currentUserId={session.user.id}
            myInterests={JSON.parse(JSON.stringify(myInterests))}
          />
        </Card>
      </div>
    </div>
  )
} 