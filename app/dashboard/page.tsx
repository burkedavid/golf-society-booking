import { redirect } from 'next/navigation'
import { getServerSession } from 'next-auth'
import Link from 'next/link'
import { SocietyBrand } from '@/components/society-brand'
import { authOptions } from '@/lib/auth'
import { prisma, withRetry } from '@/lib/db'
import { getEffectiveCut } from '@/lib/handicap-cuts'
import { MemberHome, type HomeOuting } from '@/components/member-home'
import { memberAttendance, memberBooking } from '@/lib/member-booking'
import { getCaptainsPickPhase } from '@/lib/captains-pick'
import { isGolfEvent, calculateCurrentCapacity } from '@/lib/booking'
import { ViewModeMarker } from '@/components/view-mode-marker'
import { DashboardTabsClient } from '@/components/dashboard-tabs-client'
import { DashboardLink } from '@/components/dashboard-link'
import { Shield, User } from 'lucide-react'
import { PageHeader } from '@/components/page-header'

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
        description: true,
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
    ...memberBooking(b),
    outing: {
      ...b.outing,
      attendees: attendeesByOuting.get(b.outingId)?.names || [],
      guestCount: attendeesByOuting.get(b.outingId)?.guestCount || 0,
    }
  }))

  // Use the society's local day even when the server runs in UTC.
  const now = new Date()
  const localDate = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London' })
  const today = localDate.format(now)
  const liveLeaderboardOuting = allOutings
    .filter(o => o.showLiveLeaderboard && o.status !== 'cancelled'
      && isGolfEvent(o.eventType) && localDate.format(o.date) === today)
    .sort((a, b) => b.id.localeCompare(a.id))[0]

  // Detect today's active outing where member has a booking and can enter scores
  const activeTodayStart = new Date()
  activeTodayStart.setHours(0, 0, 0, 0)
  const activeTodayEnd = new Date(activeTodayStart)
  activeTodayEnd.setDate(activeTodayEnd.getDate() + 1)

  const todayActiveBookings = allUserBookings.filter(booking => {
    const d = new Date(booking.outing.date)
    d.setHours(0, 0, 0, 0)
    return d >= activeTodayStart && d < activeTodayEnd
      && booking.outing.status !== 'cancelled' && booking.status !== 'cancelled'
      && isGolfEvent(booking.outing.eventType)
      && booking.outing.allowMemberScoreEntry
      && booking.outing.courseSetup
  })
  // Pick the most recently created outing (cuid IDs are time-sortable)
  const activeOutingBooking = todayActiveBookings.length > 0
    ? todayActiveBookings.sort((a, b) => b.outing.id.localeCompare(a.outing.id))[0]
    : undefined

  // Filter user bookings to only show current events (today or future)
  // Past events are shown in Previous Events section - events move to "past" at midnight AFTER the event day
  const userBookings = enrichedUserBookings
    .filter(b => isEventDayCurrent(b.outing.date) && b.outing.status !== 'cancelled' && b.status !== 'cancelled')
    .sort((a, b) => a.outing.date.getTime() - b.outing.date.getTime() ||
      (a.outing.time ?? '').localeCompare(b.outing.time ?? ''))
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
    .map(({ bookings, ...outing }) => ({ ...outing, ...memberAttendance(bookings) }))
    .reverse() // Show earliest upcoming first

  const next = userBookings.find(b => b.id === activeOutingBooking?.id) ?? userBookings[0]

  // Use the same availability for Home and Bookings. Keep announced dates
  // visible even when the secretary hasn't released any places yet.
  const diary = upcomingOutings.map((outing): HomeOuting => {
    const { id, venue, name, date, time, memberPrice } = outing
    const spaces = outing.capacity - outing._count.bookings - outing.guestCount
    const details = { id, venue, name, date, time, memberPrice, spaces }
    if (outing.status === 'draft') return { ...details, note: 'Booking opens soon' }
    if (outing.status !== 'open') return { ...details, note: 'Booking closed' }
    if (outing.eventType === 'captains_pick') {
      const phase = getCaptainsPickPhase(outing, now)
      const interest = myInterests.find(item => item.outingId === id)
      if (phase === 'interest_open') return { ...details, action: interest ? 'View interest' : 'Register interest' }
      if (phase === 'team_announced' && interest?.picked && spaces > 0) return { ...details, action: 'Complete booking' }
      return { ...details, note: phase === 'picking' ? 'Team selection in progress' : 'Team selected' }
    }
    if (spaces < 1) return { ...details, note: 'Fully booked' }
    if (!outing.registrationDeadline || outing.registrationDeadline < now) return { ...details, note: 'Booking closed' }
    return { ...details, action: 'Book now' }
  })
  const openings = diary.filter(item => item.action)
  const dates = diary.filter(item => !item.action)
  const availableIds = new Set(openings.map(item => item.id))
  const orderedOutings = [...upcomingOutings].sort((a, b) => Number(availableIds.has(b.id)) - Number(availableIds.has(a.id)))

  const hasGuests = activeOutingBooking && calculateCurrentCapacity([activeOutingBooking]) > 1
  const scoring = activeOutingBooking && {
    href: hasGuests
      ? '/outings/' + activeOutingBooking.outingId + '/scoring-group'
      : '/member/scorecard/' + activeOutingBooking.outingId,
    label: hasGuests ? 'Score Group' : 'Enter Scores',
    leaderboard: activeOutingBooking.outing.showLiveLeaderboard,
  }

  return (
    <div className="club-page">
      <ViewModeMarker mode="member" />
      <PageHeader
        sticky
        maxWidth="max-w-6xl"
        title={<DashboardLink href="/dashboard" data-testid="upcoming-events-header"><SocietyBrand compact={session.user.role === 'admin'} /></DashboardLink>}
        actions={
          <>
            <Link href="/profile" className="member-identity" title="Profile">
              <span>{session.user.name}</span>
              <small>Handicap <b>{(freshHandicap - freshHandicapCut).toFixed(1)}</b></small>
              {freshHandicapCut > 0 && <small>{freshHandicapCut} cut</small>}
              <span className="flex items-center justify-end gap-1 text-xs text-club-gold desk:hidden">
                <User aria-hidden className="h-3.5 w-3.5" />Profile
              </span>
            </Link>
            {session.user.role === 'admin' && (
              <Link href="/admin/dashboard" aria-label="Admin" className="hidden h-11 items-center gap-1 px-1 text-club-gold desk:flex">
                <Shield className="h-5 w-5" /><span className="hidden sm:inline">Admin</span>
              </Link>
            )}
          </>
        }
      />
      <main className="mx-auto max-w-6xl sm:px-6 sm:py-6 lg:px-8">
        <DashboardTabsClient
          upcomingOutings={JSON.parse(JSON.stringify(orderedOutings))}
          hasOpenings={openings.length > 0}
          userBookings={JSON.parse(JSON.stringify(userBookings))}
          pastUserBookings={JSON.parse(JSON.stringify(pastUserBookings))}
          session={{ user: { handicap: freshHandicap, handicapCut: freshHandicapCut } }}
          myInterests={myInterests}
        >
          <MemberHome
            leaderboard={liveLeaderboardOuting && {
              outingId: liveLeaderboardOuting.id, outingName: liveLeaderboardOuting.name, currentUserId: session.user.id,
            }}
            booking={next}
            openings={openings}
            scoring={scoring}
            dates={dates}
            otherBookings={userBookings.filter(item => item.id !== next?.id)}
          />
        </DashboardTabsClient>
      </main>
    </div>
  )
}
