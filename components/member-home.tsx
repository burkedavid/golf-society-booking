import Link from 'next/link'
import { ArrowRight, CalendarDays, ChevronRight, ClipboardList, Clock, Trophy } from 'lucide-react'
import { TransferReference } from './transfer-reference'
import { DashboardLeaderboardCard } from './dashboard-leaderboard-card'
import { DashboardLink } from './dashboard-link'

type EventSummary = {
  id: string
  name: string
  venue: string | null
  date: Date
  time: string | null
}

type Reservation = {
  id: string
  outing: EventSummary
  totalCost: number
  costOverride: number | null
  guests: string
  paymentReference: string | null
}

export type HomeOuting = EventSummary & {
  spaces: number
  memberPrice: number | null
  action: 'Book now' | 'Complete booking' | 'Register interest' | 'View interest'
}

const calendar = (date: Date, options: Intl.DateTimeFormatOptions) =>
  date.toLocaleDateString('en-GB', { ...options, timeZone: 'Europe/London' })

function OutingRow({ outing }: { outing: HomeOuting }) {
  const places = `${outing.spaces} ${outing.spaces === 1 ? 'place' : 'places'} left`
  return (
    <Link className="outing-row" href={`/book/${outing.id}`}>
      <time dateTime={outing.date.toISOString()}>
        <b>{calendar(outing.date, { day: '2-digit' })}</b>
        {calendar(outing.date, { month: 'short' })}
      </time>
      <div className="min-w-0 flex-1">
        <strong className="block break-words font-semibold">{outing.venue || outing.name}</strong>
        {outing.venue && outing.venue !== outing.name && <span className="block text-sm">{outing.name}</span>}
        <span className="block text-sm text-club-muted">
          {outing.action === 'Book now' ? places : outing.action}
          {outing.memberPrice != null && ` · Member £${outing.memberPrice}`}
        </span>
      </div>
      <ChevronRight aria-hidden className="h-5 w-5 shrink-0 text-club-muted" />
    </Link>
  )
}

export function MemberHome({ booking, openings, scoring, hasOtherEvents, bookingCount, leaderboard }: {
  leaderboard?: { outingId: string; outingName: string; currentUserId: string }
  booking?: Reservation
  openings: HomeOuting[]
  scoring?: { href: string; label: string; leaderboard: boolean }
  hasOtherEvents: boolean
  bookingCount: number
}) {
  const first = !booking ? openings[0] : undefined
  const outing = booking?.outing ?? first
  const guests = booking ? JSON.parse(booking.guests || '[]').length : 0
  const remaining = openings.slice(first ? 1 : 0)
  return (
    <div className="member-home">
      {outing && (
        <section className="next-outing" aria-label="Featured outing">
          <div className="outing-banner">
            <p>{scoring ? 'Playing today' : booking ? 'Your next outing' : 'Upcoming outing'}</p>
            <h2>{outing.venue || outing.name}</h2>
            {outing.venue && outing.venue !== outing.name && <span>{outing.name}</span>}
          </div>
          <div className="px-5 pb-4 sm:px-7 sm:pb-5">
            <div className="outing-when">
              <span><CalendarDays aria-hidden />{calendar(outing.date, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}</span>
              <span><Clock aria-hidden />{outing.time || 'Time TBC'}</span>
            </div>
            {scoring && (
              <div className="mt-4 flex flex-wrap gap-2">
                <Link className="club-primary flex-1" href={scoring.href}><ClipboardList className="w-5" />{scoring.label}</Link>
                {scoring.leaderboard && <Link className="club-secondary" href={`/outings/${outing.id}/leaderboard`}><Trophy className="w-4" />Leaderboard</Link>}
              </div>
            )}
            {booking && (
              <>
                <div className="flex items-center justify-between gap-3 py-2 sm:py-3">
                  <div>
                    <div className="font-semibold">Booking total</div>
                    <div className="text-sm text-club-muted">{guests ? `You and ${guests} guest${guests === 1 ? '' : 's'}` : 'Just you'}</div>
                  </div>
                  <div className="text-xl font-semibold tracking-tight tabular-nums">£{(booking.costOverride ?? booking.totalCost).toFixed(2)}</div>
                </div>
                {booking.paymentReference && <TransferReference reference={booking.paymentReference} />}
                <Link className={scoring ? 'club-secondary w-full' : 'club-primary w-full'} href={`/manage-booking/${booking.id}`}>
                  Manage booking <ArrowRight className="h-4 w-4" />
                </Link>
              </>
            )}
            {first && (
              <>
                <div className="flex flex-wrap justify-between gap-2 py-3 text-sm sm:py-4">
                  <span>{first.action.includes('interest') ? 'Captain’s Pick' : `${first.spaces} ${first.spaces === 1 ? 'place' : 'places'} left`}</span>
                  {first.memberPrice != null && <strong>Member £{first.memberPrice.toFixed(2)}</strong>}
                </div>
                <Link className="club-primary" href={`/book/${first.id}`}>{first.action}<ArrowRight className="h-4 w-4" /></Link>
              </>
            )}
          </div>
        </section>
      )}
      <section className="home-outings">
        {leaderboard && <DashboardLeaderboardCard {...leaderboard} />}
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-semibold tracking-tight">{remaining.length ? (remaining.every(o => o.action === 'Book now') ? 'Open for booking' : 'Coming up') : 'Society outings'}</h2>
          <DashboardLink href="/dashboard?view=events" className="club-link" data-testid="tab-events">All outings <ChevronRight className="h-4 w-4" /></DashboardLink>
        </div>
        {remaining.map(item => <OutingRow key={item.id} outing={item} />)}
        {!remaining.length && <p className="py-4 text-sm text-club-muted">{hasOtherEvents ? 'See all outings for dates and availability.' : 'No other outings scheduled yet.'}</p>}
        <DashboardLink href="/dashboard?view=bookings" className="club-link w-full justify-between border-t border-club-line py-4" data-testid="tab-bookings">
          My bookings ({bookingCount}) <ChevronRight className="h-4 w-4" />
        </DashboardLink>
      </section>
    </div>
  )
}
