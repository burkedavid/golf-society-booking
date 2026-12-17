import Link from 'next/link'
import { ArrowRight, ChevronRight, ClipboardList, Flag, Trophy } from 'lucide-react'
import { OutingDate } from './outing-date'
import { TransferReference } from './transfer-reference'
import { DashboardLeaderboardCard } from './dashboard-leaderboard-card'
import { DashboardLink } from './dashboard-link'

type EventSummary = {
  id: string
  name: string
  description: string | null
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
} & (
  | { action: 'Book now' | 'Complete booking' | 'Register interest' | 'View interest'; note?: never; draft?: never }
  | { action?: never; note: string; draft?: never }
  | { action?: never; note?: never; draft: true }
)

const calendar = (date: Date, options: Intl.DateTimeFormatOptions) =>
  date.toLocaleDateString('en-GB', { ...options, timeZone: 'Europe/London' })

function OutingRow({ outing }: { outing: HomeOuting }) {
  const bookNow = outing.action === 'Book now'
  const places = `${outing.spaces} ${outing.spaces === 1 ? 'place' : 'places'} left`
  const content = (
    <>
      <OutingDate date={outing.date} />
      <div className="min-w-0 flex-1 break-words">
        <strong className="block font-semibold">{outing.venue || outing.name}</strong>
        {outing.venue && outing.venue !== outing.name && <span className="block text-sm">{outing.name}</span>}
        {!outing.draft && (
          <span className="block text-sm text-club-muted">
            {bookNow ? places : outing.action ?? outing.note}
            {!bookNow && outing.action && outing.memberPrice != null && ` · Member £${outing.memberPrice}`}
          </span>
        )}
      </div>
      {outing.action && (
        <span className="shrink-0 text-right text-sm">
          <span className="flex items-center justify-end font-semibold text-club-green">
            {bookNow && outing.action}
            <ChevronRight aria-hidden className="h-4 w-4" />
          </span>
          {bookNow && outing.memberPrice != null && <span className="text-club-muted">Member £{outing.memberPrice}</span>}
        </span>
      )}
    </>
  )
  return outing.action
    ? <Link className="outing-row" href={`/book/${outing.id}`}>{content}</Link>
    : <div className="outing-row">{content}</div>
}

export function MemberHome({ booking, openings, dates, scoring, otherBookings, leaderboard }: {
  leaderboard?: { outingId: string; outingName: string; currentUserId: string }
  booking?: Reservation
  openings: HomeOuting[]
  scoring?: { href: string; label: string; leaderboard: boolean }
  dates: HomeOuting[]
  otherBookings: Reservation[]
}) {
  const first = !booking ? openings[0] : undefined
  const announced = !booking && !first ? dates.find(item => item.draft) ?? dates[0] : undefined
  const outing = booking?.outing ?? first ?? announced
  const description = outing?.description?.trim()
  const guests = booking ? JSON.parse(booking.guests || '[]').length : 0
  const remaining = openings.slice(first ? 1 : 0)
  const drafts = dates.filter(item => item.draft && item !== announced)
  const otherDates = dates.filter(item => !item.draft && item !== announced)
  const allOutings = (
    <DashboardLink href="/dashboard?view=events" className="club-link" data-testid="tab-events">
      All outings <ChevronRight aria-hidden className="h-4 w-4" />
    </DashboardLink>
  )
  const hasList = remaining.length > 0 || drafts.length > 0 || otherDates.length > 0
  const draftHeading = announced?.draft ? 'More dates' : 'Save the date'
  const listHeading = remaining.length
    ? remaining.every(o => o.action === 'Book now') ? 'Open for booking' : 'Upcoming outings'
    : drafts.length ? draftHeading : 'Society dates'
  const showSidebar = hasList || otherBookings.length > 0 || leaderboard || !outing
  const title = scoring ? 'Playing today' : booking ? 'Your next outing'
    : first?.action === 'Book now' ? 'Next available outing' : first ? 'Captain’s Pick'
    : announced?.draft ? 'Save the date' : 'Society outing'
  const detail = booking ? (guests ? `You and ${guests} guest${guests === 1 ? '' : 's'}` : 'Just you')
    : announced?.draft ? calendar(announced.date, { month: 'long', year: 'numeric' })
    : announced ? announced.note : first?.action === 'Book now'
      ? `${first.spaces} ${first.spaces === 1 ? 'place' : 'places'} left` : first ? calendar(first.date, { month: 'long', year: 'numeric' }) : null
  const price = booking ? booking.costOverride ?? booking.totalCost : first?.memberPrice
  return (
    <div className={`member-home${showSidebar ? '' : ' member-home-single'}`}>
      {outing ? (
        <section className="next-outing" aria-label="Featured outing">
          <div className="outing-banner">
            <p>{title}</p>
            <h2>{outing.venue || outing.name}</h2>
            {outing.venue && outing.venue !== outing.name && <span>{outing.name}</span>}
            {description && description !== outing.name && description !== outing.venue && (
              <p className="whitespace-pre-line text-sm leading-5 text-[#e3f2e9] sm:text-[15px] sm:leading-snug">{description}</p>
            )}
          </div>
          <div className="px-5 pb-4 sm:px-7 sm:pb-5">
            <div className="outing-when">
              <OutingDate date={outing.date} />
              <div className="min-w-0 flex-1">
                <span>{calendar(outing.date, { weekday: 'long' })}{outing.time && ` · ${outing.time}`}</span>
                <span className="text-sm font-normal text-club-muted">{detail}</span>
              </div>
              {price != null && (
                <span className="text-right">
                  <small className="block text-sm font-normal text-club-muted">{booking ? 'Booking total' : 'Member'}</small>
                  £{price.toFixed(2)}
                </span>
              )}
            </div>
            {scoring && (
              <div className="mb-3 flex flex-wrap gap-2">
                <Link className="club-primary flex-1" href={scoring.href}><ClipboardList className="w-5" />{scoring.label}</Link>
                {scoring.leaderboard && <Link className="club-secondary" href={`/outings/${outing.id}/leaderboard`}><Trophy className="w-4" />Leaderboard</Link>}
              </div>
            )}
            {booking && (
              <>
                {booking.paymentReference && <TransferReference reference={booking.paymentReference} />}
                <Link className={scoring ? 'club-secondary w-full' : 'club-primary w-full'} href={`/manage-booking/${booking.id}`}>
                  Manage booking <ArrowRight className="h-4 w-4" />
                </Link>
              </>
            )}
            {first && (
              <Link className="club-primary" href={`/book/${first.id}`}>{first.action}<ArrowRight className="h-4 w-4" /></Link>
            )}
            {booking && (
              <DashboardLink href="/dashboard?view=bookings" className="club-link mt-2 w-full justify-between" data-testid="tab-bookings">
                My bookings ({otherBookings.length + 1}) <ChevronRight aria-hidden className="h-4 w-4" />
              </DashboardLink>
            )}
            {!hasList && (first || announced) && <div className="mt-1 text-center">{allOutings}</div>}
          </div>
        </section>
      ) : (
        <section className="next-outing">
          <div className="outing-banner">
            <p>Society diary</p>
            <h2>Outings</h2>
          </div>
          <p className="px-5 py-5 leading-relaxed sm:px-7">We’ll post the next dates here as soon as they’re announced.</p>
        </section>
      )}
      {showSidebar && <section className="home-outings">
        {leaderboard && <DashboardLeaderboardCard {...leaderboard} />}
        {hasList && (
          <div className="outing-list-title">
            <h2>{listHeading}</h2>
            {allOutings}
          </div>
        )}
        {remaining.map(item => <OutingRow key={item.id} outing={item} />)}
        {remaining.length > 0 && drafts.length > 0 && (
          <div className="outing-list-title border-t border-club-line pt-4"><h2>{draftHeading}</h2></div>
        )}
        {drafts.map(item => <OutingRow key={item.id} outing={item} />)}
        {(remaining.length > 0 || drafts.length > 0) && (otherBookings.length > 0 || otherDates.length > 0) && (
          <div className="outing-list-title border-t border-club-line pt-4"><h2>Other dates</h2></div>
        )}
        {!hasList && otherBookings.length > 0 && <div className="outing-list-title pt-2"><h2>Also booked</h2></div>}
        {otherBookings.map(item => (
          <Link className="outing-row" key={item.id} href={`/manage-booking/${item.id}`}>
            <OutingDate date={item.outing.date} />
            <div className="min-w-0 flex-1">
              <strong className="block break-words font-semibold">{item.outing.venue || item.outing.name}</strong>
              <span className="block text-sm text-club-green">Booked · Manage booking</span>
            </div>
            <ChevronRight aria-hidden className="h-5 w-5 shrink-0 text-club-muted" />
          </Link>
        ))}
        {otherDates.map(item => <OutingRow key={item.id} outing={item} />)}
        {!outing && (
          <>
            <Link className="outing-row" href="/casual-rounds"><Flag aria-hidden />Casual rounds<ChevronRight className="ml-auto" aria-hidden /></Link>
            <Link className="outing-row" href="/matchplay"><Trophy aria-hidden />Competitions<ChevronRight className="ml-auto" aria-hidden /></Link>
          </>
        )}
      </section>}
    </div>
  )
}
